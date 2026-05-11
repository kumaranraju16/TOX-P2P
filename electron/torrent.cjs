let client;
(async () => {
  const { default: WebTorrent } = await import('webtorrent');
  client = new WebTorrent();
})();

let activeTorrents = new Map();
let queue = [];

async function tryStartNext() {
  if (activeTorrents.size >= 7) return;

  const next = queue.shift();
  if (!next) return;

  // ⚠️ GOVERNANCE BEFORE STARTING QUEUED ITEM
  try {
    const res = await fetch('http://localhost:4000/governance/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: next.userId })
    });
    const info = await res.json();
    if (!info.allowed) {
        console.warn('Queue item rejected by governance:', next.magnet);
        if (next.onProgress) {
           next.onProgress({
             id: next.magnet,
             magnet: next.magnet,
             status: 'GOVERNANCE_BLOCKED',
             name: 'Blocked Payload',
             progress: 0,
             speed: '0.00 MB/s',
             peers: 0
           });
        }
        return tryStartNext();
    }
  } catch (e) {
    queue.unshift(next); // push back on error
    return;
  }

  executeDownload(next.magnet, next.path, next.onDone, next.onProgress);
}

function executeDownload(magnet, path, onDone, onProgress) {
  let torrent;
  try {
    torrent = client.add(magnet, { path });
  } catch (err) {
    if (onProgress) {
       onProgress({
         id: magnet, magnet: magnet, name: 'Invalid Payload / Parse Failure', progress: 0, speed: '0.00 MB/s', peers: 0, status: 'ERROR'
       });
    }
    return;
  }

  torrent.magnet_uri = magnet; 
  torrent.cxOnProgress = onProgress;

  activeTorrents.set(torrent.infoHash, torrent);

  // Emit immediate state so UI registers it immediately 
  if (onProgress) {
    onProgress({
      id: torrent.infoHash,
      magnet: magnet,
      name: 'Initializing Protocol...',
      progress: 0,
      speed: '0.00 MB/s',
      peers: 0,
      status: 'DOWNLOADING' // Starts straight away in execution
    });
  }

  torrent.on('download', () => {
    let status = torrent.paused ? 'PAUSED' : 'DOWNLOADING';
    if (torrent.numPeers === 0 && torrent.progress < 0.01) {
       status = 'NO PEERS';
    }

    if (onProgress) {
      onProgress({
        id: torrent.infoHash,
        magnet: magnet,
        name: torrent.name || 'Resolving Bits...',
        progress: Number((torrent.progress * 100).toFixed(2)),
        speed: (torrent.downloadSpeed / 1024 / 1024).toFixed(2) + ' MB/s',
        peers: torrent.numPeers,
        status: status
      });
    }
  });

  torrent.on('done', async () => {
    if (onProgress) {
      onProgress({
        id: torrent.infoHash,
        magnet: magnet,
        name: torrent.name,
        progress: 100,
        speed: '0.00 MB/s',
        peers: torrent.numPeers,
        status: 'DONE'
      });
    }

    activeTorrents.delete(torrent.infoHash);
    if (onDone) await onDone(torrent.length);

    tryStartNext(); // Phase 5: Shift queue
  });

  return torrent.infoHash;
}

function enqueueDownload(data) {
  // FIX 2: Prevent Duplicates
  if ([...activeTorrents.values()].some(t => t.magnet_uri === data.magnet)) {
    throw new Error("ALREADY_DOWNLOADING");
  }
  if (queue.some(q => q.magnet === data.magnet)) {
    throw new Error("ALREADY_QUEUED");
  }

  if (activeTorrents.size < 7) {
    executeDownload(data.magnet, data.path, data.onDone, data.onProgress);
  } else {
    queue.push(data);
    if (data.onProgress) {
       data.onProgress({
         id: data.magnet, // Use magnet as temporary queue identifier
         magnet: data.magnet,
         name: 'AWAITING LOCAL SLOT',
         progress: 0,
         speed: '0.00 MB/s',
         peers: 0,
         status: 'QUEUED'
       });
    }
  }
}

function pause(infoHash) {
  const t = activeTorrents.get(infoHash);
  if (t && !t.paused && !t.done) {
    t.pause();
    return true;
  }
  return false;
}

function resume(infoHash) {
  const t = activeTorrents.get(infoHash);
  if (t && t.paused && !t.done) {
    t.resume();
    return true;
  }
  return false;
}

function destroyTorrent(infoHash) {
  // FIX 3: Cleanup on delete
  const t = activeTorrents.get(infoHash);
  if (t) {
    t.destroy();
    activeTorrents.delete(infoHash);
    
    // Trigger queue progression if a slot opens
    tryStartNext();
    return true;
  }
  return false;
}

setInterval(() => {
  activeTorrents.forEach((t) => {
    let newStatus = null;
    if (t.downloadSpeed === 0 && !t.done && !t.paused && t.numPeers > 0) {
      newStatus = 'STALLED';
    } else if (t.numPeers === 0 && t.progress < 0.01 && !t.paused) {
      newStatus = 'NO PEERS';
    }

    if (newStatus && t.cxOnProgress) {
       t.cxOnProgress({
         id: t.infoHash,
         magnet: t.magnet_uri,
         name: t.name || 'Resolving...',
         progress: Number((t.progress * 100).toFixed(2)),
         speed: '0.00 MB/s',
         peers: t.numPeers,
         status: newStatus
       });
    }
  });
}, 20000);

module.exports = { enqueueDownload, pause, resume, destroyTorrent };
