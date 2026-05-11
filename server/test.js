(async () => {
  const { default: WebTorrent } = await import('webtorrent');

  const client = new WebTorrent({
    dht: true,
    tracker: true,
    lsd: true
  });

  // 🎯 Test Case: Ubuntu Hybrid Swarm
  const magnet = "magnet:?xt=urn:btih:3b245504cf5f11bbdb8a9b3f9d6e5d5b8d7b9e3c&dn=ubuntu-22.04.3-desktop-amd64.iso&tr=udp://tracker.opentrackr.org:1337/announce&tr=udp://tracker.openbittorrent.com:6969/announce&tr=udp://tracker.internetwarriors.net:1337/announce";

  console.log("🚀 STARTING_SWARM_DIAGNOSTICS...");
  console.log("--------------------------------------------------");

  client.add(magnet, (torrent) => {
    console.log(`📦 SWARM_INITIALIZED: ${torrent.infoHash}`);

    torrent.on('wire', (wire) => {
      console.log(`⚡ PEER_CONNECTED: ${wire.remoteAddress} (Speed: ${wire.downloadSpeed()})`);
    });

    torrent.on('metadata', () => {
      console.log(`✅ METADATA_ACQUIRED: ${torrent.name}`);
      console.log("--------------------------------------------------");
    });

    torrent.on('error', (err) => {
      console.error(`❌ SWARM_ERROR: ${err.message}`);
    });

    setInterval(() => {
      console.log(`[STATUS] Peers: ${torrent.numPeers} | Progress: ${(torrent.progress * 100).toFixed(2)}% | Nodes: ${client.dht?.nodes ? 'Online' : 'Searching'}`);
    }, 5000);
  });
})();
