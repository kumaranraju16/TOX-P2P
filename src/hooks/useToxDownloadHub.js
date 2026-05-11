import { useState, useEffect, useRef, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { startDownload, updateProgress, setDownloadState, hydrateDownloads, DOWNLOAD_STATES, removeDownload } from "../app/downloadSlice";
import { saveDownloadProgress, getAllDownloads, deleteDownloadProgress } from "../services/persistence";
import { VAULT_REGISTRY } from "../services/vaultRegistry";
import client from "../services/discoveryService";
import { base64ToKey, decryptFile, buildAAD } from "../utils/crypto";
import { BASE_URL } from "../config";

/**
 * PHASE 13.3 — TRUE_RESUME_KERNEL (Refined)
 * Background orchestrator with IndexedDB persistence and local state enforcement.
 */
export const useToxDownloadHub = () => {
    const dispatch = useDispatch();
    const { user, userData } = useSelector(state => state.auth);
    const { queue, activeDownloads } = useSelector(state => state.downloads);
    const [govState, setGovState] = useState(null);
    const activeDownloadsRef = useRef(activeDownloads);
    useEffect(() => { activeDownloadsRef.current = activeDownloads; }, [activeDownloads]);

    const pcsRef = useRef({}); 
    const channelsRef = useRef({}); 
    const availabilityRef = useRef({}); // { fileId: number[] }
    const peerInventories = useRef({}); // { fileId: { peerId: Set<number> } }
    const pendingRequests = useRef({}); // { fileId: Map<number, timestamp> }
    const wtStreams = useRef({}); // { fileId: WebTorrent.Torrent }

    // 🧠 SYSTEM_BOOT: Hydrate Persistent Downloads
    useEffect(() => {
        const hydrate = async () => {
            const saved = await getAllDownloads();
            const map = {};
            saved.forEach(d => {
                map[d.fileId] = { ...d, state: DOWNLOAD_STATES.PAUSED }; 
                if (d.writtenChunks) {
                    VAULT_REGISTRY.bitmaps[d.fileId] = new Uint8Array(d.writtenChunks);
                }
                availabilityRef.current[d.fileId] = new Array(d.totalChunks).fill(0);
                peerInventories.current[d.fileId] = {};
                pendingRequests.current[d.fileId] = new Map();
            });
            dispatch(hydrateDownloads(map));
        };
        hydrate();
    }, []);

    // ⚖️ HUB_PRIVATE_GOVERNANCE: Self-managed status tracking for execution efficiency
    useEffect(() => {
        if (!user) return;
        const fetchGov = async () => {
            try {
                const res = await fetch(`${BASE_URL}/governance/status/${user.uid}`);
                const data = await res.json();
                setGovState(data);
            } catch (e) {}
        };
        fetchGov();
        const poll = setInterval(fetchGov, 3000);
        return () => clearInterval(poll);
    }, [user]);

    // 🌊 SIGNALING_UPLINK (Poller)
    useEffect(() => {
        if (!user) return;
        const poll = setInterval(async () => {
            try {
                const resp = await fetch(`${BASE_URL}/signal/${user.uid}`);
                const messages = await resp.json();
                for (const msg of messages) {
                    if (msg.data.type === 'offer') handleOffer(msg.sender, msg.data);
                }
            } catch (e) {}
        }, 3000);

        // 🧠 TACTICAL SCHEDULER: RAREST-FIRST PULSE
        const scheduler = setInterval(() => {
            Object.keys(VAULT_REGISTRY.bitmaps).forEach(fileId => scheduleRarestChunks(fileId));
        }, 500);

        return () => {
            clearInterval(poll);
            clearInterval(scheduler);
        };
    }, [user]);

    // 🧠 QUEUE_WATCHER: Enhanced with Governance-Aware Auto-Start (v17.5)
    useEffect(() => {
        if (queue.length === 0 || !user || !govState) return;

        const processQueue = async () => {
            const next = queue[0];
            const now = Date.now();

            // ⚖️ GOVERNANCE_GATEKEEPER: Check slots before starting
            const isElite = userData?.plan === "elite";
            const cooldownCount = (govState.cooldowns || []).length;
            
            if (!isElite && cooldownCount >= 2) {
                // Keep in queue, wait for poll refresh
                return;
            }

            if (VAULT_REGISTRY.writables[next.fileId] || next.magnet) {
                 if (next.isEncrypted) {
                     activateServerStream(next.fileId, true);
                 } else if (next.magnet) {
                     // Start Manual Ingest from System 2
                     activateGlobalSwarm(next.fileId, next.magnet);
                 } else if (next.source === 'global') {
                     activateGlobalSwarm(next.fileId, next.magnet || next.fileId);
                 } else if (next.source === 'server' || next.source === 'mesh') {
                     activateServerStream(next.fileId, false);
                 } else {
                     activateMeshSwarm(next.fileId);
                 }
            }
        };
        processQueue();
    }, [queue, govState, user, userData]);

    const activateServerStream = async (fileId, isEncrypted = false) => {
        console.log("⚡ SERVER_HANDSHAKE: DIRECT_RETRIEVAL_STARTING...", fileId);
        try {
            const resp = await fetch(`${BASE_URL}/download/${fileId}?userId=${user.uid}`);
            if (!resp.ok) {
                 console.warn("⚠️ SERVER_MISS: FALLING_BACK_TO_MESH_SWARM...");
                 return activateMeshSwarm(fileId);
            }

            let blob = await resp.blob();

            // 🔐 ZERO-KNOWLEDGE DECRYPTION PHASE (PATH B: CAPABILITY)
            if (isEncrypted) {
                console.log("🔐 CAPABILITY_CHECK: Finding payload decryption key...");
                
                const vaultKey = `tox_vault_${user?.uid}`;
                const sessionVault = JSON.parse(sessionStorage.getItem(vaultKey) || '{}');
                const localVault = JSON.parse(localStorage.getItem(vaultKey) || '{}');
                let b64Key = sessionVault[fileId] || localVault[fileId];

                if (!b64Key) {
                    b64Key = window.prompt("🔐 ZERO-KNOWLEDGE REQUEST:\nYou do not have the key for this file.\n\nEnter the Decryption Key (Base64) provided by the sender:");
                    if (b64Key) {
                        sessionVault[fileId] = b64Key;
                        sessionStorage.setItem(vaultKey, JSON.stringify(sessionVault));
                    }
                }
                
                if (!b64Key) {
                    alert("❌ ZERO-KNOWLEDGE DENIAL [ERR_MISSING_KEY]: Decryption aborted. You lack the capability key.");
                    throw new Error("ERR_MISSING_KEY");
                }

                try {
                    const aesKey = await base64ToKey(b64Key);
                    const aad = buildAAD(fileId, activeDownloadsRef.current[fileId]?.uploaderId);
                    blob = await decryptFile(blob, aesKey, aad);
                } catch (err) {
                    alert("❌ DECRYPTION_FAILED [ERR_KEY_MISMATCH]");
                    throw new Error("ERR_KEY_MISMATCH");
                }
            }

            const writable = VAULT_REGISTRY.writables[fileId];
            if (writable) {
                await writable.write(blob);
                await writable.close();
                delete VAULT_REGISTRY.writables[fileId];
            }

            dispatch(updateProgress({ fileId, progress: 100 }));
            dispatch(setDownloadState({ fileId, newState: DOWNLOAD_STATES.COMPLETED }));
            deleteDownloadProgress(fileId);

            console.log("✅ SERVER_SYNC_COMPLETE");
        } catch (e) {
            console.error("❌ SERVER_STREAM_FAILURE:", e);
            activateMeshSwarm(fileId);
        }
    };

    const activateGlobalSwarm = (fileId, magnet) => {
        const torrent = client.add(magnet, { 
            announce: [
               'wss://tracker.openwebtorrent.com',
               'wss://tracker.btorrent.xyz',
               'wss://tracker.fastcast.nz'
            ]
        });
        wtStreams.current[fileId] = torrent;
        torrent.on('metadata', () => {
             dispatch(startDownload({ fileId, fileName: torrent.name, size: torrent.length, totalChunks: Math.ceil(torrent.length / (64 * 1024)) }));
        });
        torrent.on('download', (bytes) => {
             const progress = Math.round(torrent.progress * 100);
             dispatch(updateProgress({ fileId, progress }));
        });
        torrent.on('done', async () => {
             const file = torrent.files[0];
             const blob = await file.blob();
             const writable = VAULT_REGISTRY.writables[fileId];
             if (writable) {
                 await writable.write(blob);
                 await writable.close();
                 delete VAULT_REGISTRY.writables[fileId];
             }
             dispatch(setDownloadState({ fileId, newState: DOWNLOAD_STATES.COMPLETED }));
             deleteDownloadProgress(fileId);
             torrent.destroy();
        });
    };

    const activateMeshSwarm = async (fileId) => {
        const peerResp = await fetch(`${BASE_URL}/peers/${fileId}`);
        const { peers } = await peerResp.json();
        const targets = (peers || []).filter(p => p !== user.uid);

        targets.slice(0, 5).forEach((pId, idx) => {
            const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
            const channel = pc.createDataChannel("tox");
            if (!pcsRef.current[fileId]) pcsRef.current[fileId] = {};
            if (!channelsRef.current[fileId]) channelsRef.current[fileId] = {};
            pcsRef.current[fileId][pId] = pc;
            channelsRef.current[fileId][pId] = channel;
            setupLeecherHandlers(channel, pId, fileId);
            pc.createOffer().then(offer => {
                pc.setLocalDescription(offer);
                fetch(`${BASE_URL}/signal`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ target: pId, sender: user.uid, data: { ...offer.toJSON(), requestedFileId: fileId, peerIdx: idx, totalPeers: Math.min(targets.length, 5) } })
                });
            });
        });
    };

    const handleOffer = async (senderId, signalData) => {
        const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
        pc.ondatachannel = (e) => setupSeederHandlers(e.channel, senderId, signalData.requestedFileId);
        await pc.setRemoteDescription(new RTCSessionDescription(signalData));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await fetch(`${BASE_URL}/signal`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ target: senderId, sender: user.uid, data: answer })
        });
    };

    const scheduleRarestChunks = (fileId) => {
        const dl = activeDownloadsRef.current[fileId];
        if (!dl || dl.state !== DOWNLOAD_STATES.DOWNLOADING) return;
        const bitmap = VAULT_REGISTRY.bitmaps[fileId];
        const availability = availabilityRef.current[fileId];
        const pending = pendingRequests.current[fileId];
        if (!bitmap || !availability || !pending) return;

        const rarestChunks = [...Array(dl.totalChunks).keys()]
            .filter(i => bitmap[i] === 0 && !pending.has(i))
            .sort((a, b) => availability[a] - availability[b]);

        const peerChannels = channelsRef.current[fileId] || {};
        const inventories = peerInventories.current[fileId] || {};
        for (const i of rarestChunks) {
            for (const [pId, inventory] of Object.entries(inventories)) {
                if (!inventory.has(i)) continue;
                const channel = peerChannels[pId];
                if (channel && channel.readyState === "open" && channel.bufferedAmount < 200000) {
                    channel.send(JSON.stringify({ type: "TOX_REQUEST", index: i }));
                    pending.set(i, Date.now());
                    break;
                }
            }
        }
    };

    const setupLeecherHandlers = (channel, peerId, fileId) => {
        channel.binaryType = "arraybuffer";
        let localIdx, localHash;
        channel.onmessage = async (e) => {
            const dl = activeDownloadsRef.current[fileId];
            if (typeof e.data === 'string') {
                const msg = JSON.parse(e.data);
                if (msg.type === "TOX_META") {
                    if (!dl) dispatch(startDownload({ fileId, ...msg }));
                    VAULT_REGISTRY.bitmaps[fileId] = new Uint8Array(msg.totalChunks);
                    availabilityRef.current[fileId] = new Array(msg.totalChunks).fill(0);
                }
                if (msg.type === "TOX_HAVE") {
                    peerInventories.current[fileId][peerId] = new Set(msg.chunks);
                    msg.chunks.forEach(idx => availabilityRef.current[fileId][idx]++);
                }
                if (msg.type === "TOX_CHUNK") { localIdx = msg.index; localHash = msg.hash; }
            } else {
                const bitmap = VAULT_REGISTRY.bitmaps[fileId];
                const hash = await crypto.subtle.digest("SHA-256", e.data);
                const actual = Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
                if (actual === localHash) {
                    const writable = VAULT_REGISTRY.writables[fileId];
                    if (writable) {
                        await writable.write({ type: 'write', position: localIdx * 64 * 1024, data: e.data });
                        bitmap[localIdx] = 1;
                        pendingRequests.current[fileId].delete(localIdx);
                        const progress = Math.round((bitmap.reduce((a, b) => a + b, 0) / dl.totalChunks) * 100);
                        dispatch(updateProgress({ fileId, progress }));
                        if (progress >= 100) finalize(fileId);
                    }
                }
            }
        };
    };

    const setupSeederHandlers = async (channel, peerId, fileId) => {
        const resp = await fetch(`${BASE_URL}/download/${fileId}?userId=${user.uid}`);
        if (!resp.ok) return;
        const blob = await resp.blob();
        const CHUNK_SIZE = 64 * 1024;
        const total = Math.ceil(blob.size / CHUNK_SIZE);
        channel.send(JSON.stringify({ type: "TOX_META", totalChunks: total }));
        channel.send(JSON.stringify({ type: "TOX_HAVE", chunks: Array.from({length: total}, (_, i) => i) }));
        channel.onmessage = async (e) => {
            const msg = JSON.parse(e.data);
            if (msg.type === "TOX_REQUEST") {
                const i = msg.index;
                const buffer = await blob.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE).arrayBuffer();
                const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
                const hash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
                channel.send(JSON.stringify({ type: "TOX_CHUNK", index: i, hash }));
                channel.send(buffer);
            }
        };
    };

    const finalize = async (fileId) => {
        const writable = VAULT_REGISTRY.writables[fileId];
        if (writable) {
            await writable.close();
            delete VAULT_REGISTRY.writables[fileId];
            dispatch(setDownloadState({ fileId, newState: DOWNLOAD_STATES.COMPLETED }));
            deleteDownloadProgress(fileId);
        }
    };

    useEffect(() => {
        VAULT_REGISTRY.syncChannel.onmessage = (e) => {
            const { type, fileId } = e.data;
            if (type === "CANCEL_DOWNLOAD") dispatch(removeDownload(fileId));
        };
    }, [dispatch]);

    return { };
};
