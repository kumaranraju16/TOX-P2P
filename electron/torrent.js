import WebTorrent from 'webtorrent';

const STATES = {
  QUEUED: 'QUEUED',
  DISCOVERING: 'DISCOVERING_TRACKERS',
  METADATA: 'METADATA_LOCKED',
  HANDSHAKE: 'PEER_HANDSHAKE',
  DOWNLOADING: 'DOWNLOADING',
  PAUSED: 'PAUSED',
  STALLED: 'STALLED',
  NO_PEERS: 'NO PEERS',
  DONE: 'DONE',
  FAILED: 'INGEST_FAILURE',
  ERROR: 'ERROR'
};

const client = new WebTorrent({
  tracker: {
    rtcConfig: {
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    }
  }
});

client.on('error', err => {
  console.error('CRITICAL CLIENT ERROR:', err.message);
});

const activeTorrents = new Map();
const queue = [];

async function tryStartNext() {
  if (activeTorrents.size >= 7) return;

  const next = queue.shift();
  if (!next) return;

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
             status: STATES.ERROR,
             name: 'GOVERNANCE_LOCKOUT',
             progress: 0,
             speed: '0.00 MB/s',
             peers: 0
           });
        }
        return tryStartNext();
    }
  } catch (e) {
    queue.unshift(next);
    return;
  }

  executeDownload(next.magnet, next.path, next.onDone, next.onProgress);
}

function executeDownload(magnet, path, onDone, onProgress) {
  let finished = false;
  let torrent;

  const safeEmit = (data) => {
    if (finished && data.status !== STATES.DONE && data.status !== STATES.FAILED && data.status !== STATES.ERROR) return;
    if (onProgress) onProgress(data);
  };

  try {
    torrent = client.add(magnet, { path });
  } catch (err) {
    onProgress({
      id: magnet, magnet: magnet, name: 'Invalid Payload', progress: 0, speed: '0.00 MB/s', peers: 0, status: STATES.ERROR
    });
    return;
  }

  torrent.magnet_uri = magnet; 
  torrent.cxOnProgress = onProgress;
  activeTorrents.set(torrent.infoHash, torrent);

  // ⏲️ WATCHDOG 1: METADATA TIMEOUT (45s)
  const discoveryTimeout = setTimeout(() => {
    if (finished) return;
    if (!torrent.name || torrent.name === 'Resolving Bits...') {
      finished = true;
      safeEmit({
        id: torrent.infoHash,
        status: STATES.FAILED,
        name: 'Metadata Discovery Timed Out',
        progress: 0, speed: '0.00 MB/s', peers: 0
      });
      if (!torrent.destroyed) torrent.destroy();
      activeTorrents.delete(torrent.infoHash);
      tryStartNext();
    }
  }, 45000);

  // ⏲️ WATCHDOG 2: EMPTY SWARM DETECTION (20s)
  const peerTimeout = setTimeout(() => {
    if (finished) return;
    if (torrent.numPeers === 0) {
      finished = true;
      safeEmit({
        id: torrent.infoHash,
        status: STATES.FAILED,
        name: 'No Peers Found In Swarm',
        progress: 0, speed: '0.00 MB/s', peers: 0
      });
      if (!torrent.destroyed) torrent.destroy();
      activeTorrents.delete(torrent.infoHash);
      tryStartNext();
    }
  }, 20000);

  safeEmit({
    id: torrent.infoHash,
    magnet: magnet,
    name: 'Initializing Protocol...',
    progress: 0,
    speed: '0.00 MB/s',
    peers: 0,
    status: STATES.DISCOVERING 
  });

  torrent.on('metadata', () => {
    if (finished) return;
    safeEmit({
      id: torrent.infoHash,
      magnet: magnet,
      name: torrent.name,
      status: STATES.METADATA,
      progress: 0,
      speed: '0.00 MB/s',
      peers: torrent.numPeers
    });
  });

  torrent.on('wire', () => {
    if (finished) return;
    safeEmit({
      id: torrent.infoHash,
      magnet: magnet,
      name: torrent.name || 'Resolving Bits...',
      status: STATES.HANDSHAKE,
      progress: Number((torrent.progress * 100).toFixed(2)),
      speed: (torrent.downloadSpeed / 1024 / 1024).toFixed(2) + ' MB/s',
      peers: torrent.numPeers
    });
  });

  torrent.on('download', () => {
    if (finished) return;
    let status = torrent.paused ? STATES.PAUSED : STATES.DOWNLOADING;
    safeEmit({
      id: torrent.infoHash,
      magnet: magnet,
      name: torrent.name || 'Resolving Bits...',
      progress: Number((torrent.progress * 100).toFixed(2)),
      speed: (torrent.downloadSpeed / 1024 / 1024).toFixed(2) + ' MB/s',
      peers: torrent.numPeers,
      status: status
    });
  });

  torrent.on('error', err => {
    if (finished) return;
    finished = true;
    clearTimeout(discoveryTimeout);
    clearTimeout(peerTimeout);
    console.error(`TORRENT_ERROR [${torrent.infoHash}]:`, err.message);
    safeEmit({
      id: torrent.infoHash,
      magnet: magnet,
      status: STATES.ERROR,
      name: err.message.toUpperCase(),
      progress: 0, speed: '0.00 MB/s', peers: 0
    });
  });

  torrent.on('done', async () => {
    if (finished) return;
    finished = true;
    clearTimeout(discoveryTimeout);
    clearTimeout(peerTimeout);
    
    safeEmit({
      id: torrent.infoHash,
      magnet: magnet,
      name: torrent.name,
      progress: 100,
      speed: '0.00 MB/s',
      peers: torrent.numPeers,
      status: STATES.DONE
    });

    activeTorrents.delete(torrent.infoHash);
    if (onDone) await onDone(torrent.length);
    tryStartNext();
  });

  return torrent.infoHash;
}

export function enqueueDownload(data) {
  const existing = [...activeTorrents.values()].find(t => t.magnet_uri === data.magnet);
  if (existing) {
     if (data.onProgress) {
        data.onProgress({
           id: existing.infoHash,
           magnet: existing.magnet_uri,
           name: existing.name || "Resolving...",
           progress: Number((existing.progress * 100).toFixed(2)),
           speed: (existing.downloadSpeed / 1024 / 1024).toFixed(2) + ' MB/s',
           peers: existing.numPeers,
           status: STATES.DOWNLOADING
        });
     }
     return;
  }
  
  if (queue.some(q => q.magnet === data.magnet)) {
     return; // Already queued, ignore
  }

  if (activeTorrents.size < 7) {
    executeDownload(data.magnet, data.path, data.onDone, data.onProgress);
  } else {
    queue.push(data);
    if (data.onProgress) {
       data.onProgress({
         id: data.magnet,
         magnet: data.magnet,
         name: 'AWAITING LOCAL SLOT',
         progress: 0,
         speed: '0.00 MB/s',
         peers: 0,
         status: STATES.QUEUED
       });
    }
  }
}

export function pauseDownload(infoHash) {
  const t = activeTorrents.get(infoHash);
  if (t && !t.paused && !t.done) {
    t.pause();
    return true;
  }
  return false;
}

export function resumeDownload(infoHash) {
  const t = activeTorrents.get(infoHash);
  if (t && t.paused && !t.done) {
    t.resume();
    return true;
  }
  return false;
}

export function destroyTorrent(infoHash) {
  const t = activeTorrents.get(infoHash);
  if (t) {
    if (!t.destroyed) t.destroy();
    activeTorrents.delete(infoHash);
    tryStartNext();
    return true;
  }
  return false;
}

setInterval(() => {
  activeTorrents.forEach((t) => {
    let newStatus = null;
    if (t.downloadSpeed === 0 && !t.done && !t.paused && t.numPeers > 0) {
      newStatus = STATES.STALLED;
    } else if (t.numPeers === 0 && t.progress < 0.01 && !t.paused) {
      newStatus = STATES.NO_PEERS;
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
