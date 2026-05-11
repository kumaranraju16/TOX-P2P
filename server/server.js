const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const chokidar = require('chokidar');
// ⚡ ARCHITECTURE_NOTE: WebTorrent is CLIENT-SIDE ONLY (Electron engine).
// Server handles Vault uploads + governance. No torrent execution here.

const app = express();
const port = 4000;

// 🛡️ ROBUST_NETWORK_ADAPTER (Handles local DNS/Timeout ENOTFOUND errors)
const PROJECT_ID = "tox-p2p";
const REST_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

const fetchWithRetry = async (url, options = {}, retries = 3) => {
    for (let i = 0; i < retries; i++) {
        try {
            const res = await fetch(url, options);
            return res;
        } catch (err) {
            if (i === retries - 1) throw err;
            console.log(`⚠️ NETWORK_RETRY: Failed to reach Firestore (${err.message}). Retrying...`);
            await new Promise(r => setTimeout(r, 1500 * (i + 1))); // Exponential backoff
        }
    }
};

// PHYSICAL_STORAGE_PATH (Dynamic relative path so it works on any computer)
const BASE_PATH = path.join(__dirname, 'tox_allstorage');

// 🧪 SYSTEM_LOG_BUFFER (Memory-resident for high-speed observability)
const systemLogs = [];
const logEvent = (type, message, metadata = {}) => {
    const log = { timestamp: new Date().toISOString(), type, message, ...metadata };
    systemLogs.push(log);
    if (systemLogs.length > 500) systemLogs.shift(); // FIFO Buffer
    console.log(`[${log.timestamp}] [${type}] ${message}`);
};

// ⚖️ GOVERNANCE_PROTOCOL_CONSTANTS
const GOVERNANCE = Object.freeze({
    MAX_BYTES_PER_DAY: 2 * 1024 * 1024 * 1024, // 2GB (Vault & Global Cap)
    MAX_COOLDOWN_SLOTS: 2, // Torrent System 2 restriction
    COOLDOWN_DURATION_MS: 6 * 60 * 60 * 1000, // 6 Hours
    MAX_RETRY_FAILURES: 3,
    PENALTY_DURATION_MS: 24 * 60 * 60 * 1000, 
    STALL_TIMEOUT_MS: 60 * 1000 
});

// 🔥 UPLOAD_FIREWALL: In-memory registry of files written by the /upload endpoint.
// The chokidar watcher will skip these files completely to prevent duplicates.
const serverUploadedPaths = new Set();

// Ensure base storage folder exists
fs.ensureDirSync(BASE_PATH);

const getAllTorrents = async () => {
    let allDocs = [];
    let nextPageToken = null;
    try {
        do {
            const url = `${REST_BASE}/torrents?pageSize=100${nextPageToken ? `&pageToken=${nextPageToken}` : ''}`;
            const res = await fetchWithRetry(url);
            if (!res.ok) break;
            const data = await res.json();
            if (data.documents) allDocs = allDocs.concat(data.documents);
            nextPageToken = data.nextPageToken;
        } while (nextPageToken);
        return allDocs;
    } catch (e) {
        return allDocs;
    }
};

app.use(cors());
app.use(express.json());

// 🛡️ GLOBAL_EXCEPTION_SHIELD
process.on('unhandledRejection', (reason, promise) => {
    console.error('🚨 UNHANDLED_REJECTION:', reason);
});
process.on('uncaughtException', (error) => {
    console.error('🚨 UNCAUGHT_EXCEPTION:', error);
});

// 📊 PHYSICAL_STORAGE_TRACKER (v30.0)
let currentDiskUsage = 0;
const calculateDiskUsage = async () => {
    try {
        let total = 0;
        const items = await fs.readdir(BASE_PATH);
        for (const item of items) {
            const fullPath = path.join(BASE_PATH, item);
            const stats = await fs.stat(fullPath);
            if (stats.isFile()) {
                total += stats.size;
            } else if (stats.isDirectory()) {
                const subFiles = await fs.readdir(fullPath, { recursive: true });
                for (const sub of subFiles) {
                    const subPath = path.join(fullPath, sub);
                    const s = await fs.stat(subPath);
                    if (s.isFile()) total += s.size;
                }
            }
        }
        currentDiskUsage = total;
    } catch (e) { console.error("STORAGE_SCAN_FAIL:", e); }
};


// ==========================================
// TOX v13 GLOBAL_SIGNALING_RELAY (FIRESTORE)
// ==========================================

// 📡 GLOBAL_SIGNALING_MAILBOX (Phase 13 Firestore-Based Relay)
app.post('/signal', async (req, res) => {
  const { target, sender, data } = req.body;
  if (!target || !sender || !data) return res.status(400).send("INVALID_SIGNAL_ENVELOPE");

  try {
    const payload = {
        fields: {
            target: { stringValue: target },
            sender: { stringValue: sender },
            data: { stringValue: JSON.stringify(data) },
            timestamp: { integerValue: Date.now().toString() }
        }
    };
    await fetchWithRetry(`${REST_BASE}/signals`, { method: 'POST', body: JSON.stringify(payload) });
    res.json({ status: "SENT_TO_MESH" });
  } catch (err) {
    res.status(500).send("SIGNAL_DISPATCH_FAILURE");
  }
});

app.get('/signal/:userId', async (req, res) => {
  // Demo fallback since we don't query via REST for signals here cleanly without structured query
  res.json([]); 
});

// ==========================================
// NODE_HEARTBEAT_PROTOCOL (PEER_REGISTRY)
// ==========================================
app.post('/heartbeat', async (req, res) => {
  try {
    const { userId, token } = req.body;
    if (!userId) return res.status(400).send("INCOMPLETE_HANDSHAKE");

    const peerData = {
      fields: {
        online: { booleanValue: true },
        lastSeen: { integerValue: Date.now().toString() }
      }
    };

    fetchWithRetry(`${REST_BASE}/peers/${userId}?updateMask.fieldPaths=online&updateMask.fieldPaths=lastSeen`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${token || ""}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(peerData)
    }).catch(err => console.error("HEARTBEAT_PATCH_ERROR:", err.message));

    res.json({ status: "ALIVE", node: userId });
  } catch (err) {
    console.error("HEARTBEAT_CRASH:", err);
    res.status(500).json({ error: "HEARTBEAT_CRASH" });
  }
});

// ==========================================
// PEER_DISCOVERY_API (SEEDER_LOOKUP)
// ==========================================
app.get('/peers/:fileId', async (req, res) => {
  try {
    const fileId = req.params.fileId;
    const response = await fetchWithRetry(`${REST_BASE}/torrents/${fileId}`);
    
    if (!response.ok) return res.status(404).send("FILE_NOT_FOUND_IN_MESH");

    const docData = await response.json();
    const seederValues = docData.fields?.seeders?.arrayValue?.values || [];
    const seeders = seederValues.map(v => v.stringValue);
    
    const activePeers = [];
    const now = Date.now();
    
    for (const uid of seeders.slice(0, 10)) {
      const pResp = await fetchWithRetry(`${REST_BASE}/peers/${uid}`);
      if (pResp.ok) {
        const pData = await pResp.json();
        const lastSeen = parseInt(pData.fields?.lastSeen?.integerValue || "0");
        if (now - lastSeen < 45000) { 
           activePeers.push(uid);
        }
      }
    }

    res.json({ fileId, peers: activePeers, count: activePeers.length });
  } catch (err) {
    console.error("DISCOVERY_PROTOCOL_FAILURE:", err.message);
    res.status(500).send("DISCOVERY_PROTOCOL_FAILURE");
  }
});

// ⚡ ARCHITECTURE_REFINEMENT: Server no longer executes torrent swarms.
// Swarm management is handled by the Electron Client engine.
// Server focus is now: Storage Management, Data Ingestion, and Governance.

const activeTorrents = new Map();

// ⚖️ GOVERNANCE STATUS_UPLINK (Real-time Mesh_Buffer Sync)
app.get('/governance/status/:userId', async (req, res) => {
    const { userId } = req.params;
    if (!userId) return res.status(400).send("MISSING_USER_ID");

    try {
        const gov = await getGovernance(userId);
        if (!gov) return res.status(404).send("GOVERNANCE_DATA_NOT_FOUND");

        // 🔄 SELF_HEALING_AUDIT: Re-calculate actual mesh usage for this user
        // This fixes corrupted data from previous "collision" bugs.
        let actualUsage = 0;
        try {
            const docs = await getAllTorrents();
            const userFiles = docs.filter(d => d.fields?.uploaderId?.stringValue === userId);
            actualUsage = userFiles.reduce((acc, d) => acc + parseInt(d.fields?.sizeBytes?.integerValue || "0"), 0);
            
            if (gov.bytesUsed !== actualUsage) {
                console.log(`🛡️ SELF_HEAL: Synchronizing quota for ${userId} [${gov.bytesUsed} -> ${actualUsage}]`);
                gov.bytesUsed = actualUsage;
                await updateGovernance(userId, gov);
            }
        } catch (auditErr) {
            console.warn("⚠️ AUDIT_SKIPPED: Mesh catalog unreachable. Using cached quota.");
        }

        // ⏲️ TIMER_ENRICHMENT: Map cooldowns to remaining durations
        const now = Date.now();
        gov.cooldownDetails = (gov.cooldowns || []).map(ts => ({
            startTime: ts,
            endsAt: ts + GOVERNANCE.COOLDOWN_DURATION_MS,
            remainingMs: Math.max(0, (ts + GOVERNANCE.COOLDOWN_DURATION_MS) - now)
        }));

        res.json(gov);
    } catch (err) {
        console.error("GOV_STATUS_CRASH:", err);
        res.status(500).send("INTERNAL_GOV_ERROR");
    }
});

// ⚖️ GOVERNANCE PRE-FLIGHT CHECK (Used by Electron Client)
app.post('/governance/check', async (req, res) => {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ allowed: false, message: 'MISSING_USER_ID' });

    try {
        const gov = await getGovernance(userId);
        if (!gov) return res.status(500).json({ allowed: false, message: 'GOVERNANCE_OFFLINE' });

        const isElite = gov.plan === "elite";
        const now = Date.now();

        if (!isElite) {
            if (gov.penaltyUntil > now) {
                return res.status(403).json({ allowed: false, message: "Node under 24-hour security penalty box." });
            }

            const activeCooldowns = gov.cooldowns.filter(ts => (now - ts) < GOVERNANCE.COOLDOWN_DURATION_MS);
            if (activeCooldowns.length >= GOVERNANCE.MAX_COOLDOWN_SLOTS) {
                // 🚀 UX_UPGRADE: Allow queuing instead of hard blocking intent
                return res.json({ 
                    allowed: false, 
                    reason: "COOLDOWN_FULL", 
                    canQueue: true, 
                    message: "Execution slots at capacity. Sequence will be queued for auto-start." 
                });
            }
        }

        res.json({ allowed: true });
    } catch (e) {
        res.status(500).json({ allowed: false, message: e.message });
    }
});

// ⚖️ GOVERNANCE POST-FLIGHT RECONCILE (Used by Electron Client)
app.post('/governance/complete', async (req, res) => {
    const { userId, byteSize, type } = req.body;
    if (!userId) return res.status(400).json({ status: "ERROR" });

    try {
        const finalGov = await getGovernance(userId);
        if (finalGov) {
            // LAW: Torrent completions only trigger cooldown slots, not bandwidth quota.
            finalGov.cooldowns.push(Date.now());
            
            // LAW: byteSize only affects the ledger if it was a server-side storage event (Vault).
            if (type === 'vault' && byteSize) {
                finalGov.bytesUsed += byteSize;
            }
            
            await updateGovernance(userId, finalGov);
            logEvent('GOVERNANCE_LEDGER', `RECONCILE: [${type || 'torrent'}] ${userId} updated. Usage: ${finalGov.bytesUsed} bytes.`);
            res.json({ status: "RECONCILED" });
        } else {
            res.status(500).json({ status: "ERROR", message: "GOVERNANCE_FETCH_FAILED" });
        }
    } catch (e) {
        res.status(500).json({ status: "ERROR", message: e.message });
    }
});

// STORAGE_CONFIGURATION
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        // Create unique subfolder for every upload
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const folderName = `${timestamp}_${file.originalname.replace(/\s+/g, '_')}`;
        const finalPath = path.join(BASE_PATH, folderName);
        
        fs.ensureDirSync(finalPath);
        cb(null, finalPath);
    },
    filename: function (req, file, cb) {
        cb(null, file.originalname);
    }
});

const upload = multer({ storage: storage });

// UPLOAD_HANDSHAKE
app.post('/upload', upload.single('file'), async (req, res) => {
    const { userId } = req.body;
    if (!req.file) return res.status(400).json({ error: 'NO_PAYLOAD_DETECTED' });
    if (!userId) return res.status(400).json({ error: 'MISSING_USER_ID' });

    // ⚖️ VAULT_GOVERNANCE_CHECK (Upload Mode)
    const gov = await getGovernance(userId);
    if (!gov) return res.status(500).json({ error: "GOVERNANCE_SYSTEM_OFFLINE", message: "Cloud sync failed. Check server network." });

    const isStudent = gov.plan === "student";
    const maxBytes = isStudent ? 5 * 1024 * 1024 * 1024 : GOVERNANCE.MAX_BYTES_PER_DAY;
    const fileSize = req.file.size;
    const remaining = maxBytes - gov.bytesUsed;

    if (fileSize > remaining) {
        // Cleanup file if it was already written by multer
        try { fs.removeSync(req.file.path); } catch (e) {}
        return res.status(403).json({ 
            error: "QUOTA_EXCEEDED", 
            message: `Ingestion rejected. This file (${(fileSize / (1024*1024)).toFixed(2)} MB) exceeds your remaining daily quota of ${(remaining / (1024*1024)).toFixed(2)} MB.`
        });
    }

    // ⚖️ UPDATE_LEDGER: Log upload size (does NOT affect download count)
    gov.bytesUsed += fileSize;
    await updateGovernance(userId, gov);
    
    // 🔥 REGISTER: Add to the UPLOAD_FIREWALL
    const normalizedPath = path.normalize(req.file.path).toLowerCase();
    serverUploadedPaths.add(normalizedPath);
    
    // 🧬 INTEGRITY_PASSOVER (SHA-256 for Vault)
    const sha256 = await calculateFileHash(req.file.path).catch(() => "HASH_FAILED");
    
    logEvent('VAULT_EVENT', `INGEST_SUCCESS: ${req.file.originalname}`, { size: fileSize, hash: sha256 });
    
    res.json({
        status: 'SUCCESS',
        path: req.file.path,
        sha256: sha256,
        timestamp: new Date().toISOString()
    });
});

// 🗑️ PHYSICAL_SHREDDER (v34.0)
app.delete('/delete-node/:id', async (req, res) => {
    try {
        const { id } = req.params;
        console.log(`🗑️ SHRED_REQUEST: Initiating purge for node ${id}`);

        // 1. Locate Metadata
        const response = await fetchWithRetry(`${REST_BASE}/torrents/${id}`);
        if (!response.ok) return res.status(404).send("NODE_NOT_FOUND");

        const docData = await response.json();
        const filePath = docData.fields?.filePath?.stringValue;

        // 2. Physical Deletion
        if (filePath && fs.existsSync(filePath)) {
            const folderPath = path.dirname(filePath);
            // Safety check: ensure we are only deleting inside the BASE_PATH
            if (folderPath.startsWith(BASE_PATH)) {
                await fs.remove(folderPath);
                console.log(`✅ PHYSICAL_PURGE: Removed ${folderPath}`);
            }
        }

        // 3. Mesh Deletion
        await fetchWithRetry(`${REST_BASE}/torrents/${id}`, { method: 'DELETE' });
        
        // 4. Force quota recalculation for uploader
        const uploaderId = docData.fields?.uploaderId?.stringValue;
        if (uploaderId) {
            const gov = await getGovernance(uploaderId);
            if (gov) {
                // The next status check will auto-heal the quota thanks to my previous fix.
            }
        }

        res.json({ success: true, message: "NODE_SHREDDED" });
    } catch (err) {
        console.error("SHRED_FAILURE:", err);
        res.status(500).send("SHRED_FAILURE");
    }
});

// STATUS_CHECK
app.get('/status', (req, res) => {
    res.json({ 
        node: 'TOX_STORAGE_HUB', 
        active: true, 
        base_path: BASE_PATH,
        version: 'v4.0.0',
        swarms: activeTorrents.size
    });
});

// 📊 OBSERVABILITY_UPLINK (Real-time Audit Trail)
app.get('/system/logs', (req, res) => {
    res.json(systemLogs.reverse().slice(0, 100)); // Show latest 100 events
});

// ==========================================
// BINARY_RETRIEVAL_STREAM (ORCHESTRA_HANDSHAKE)
// ==========================================
app.get('/download/:id', async (req, res) => {
  try {
    const fileId = req.params.id;
    const { userId, token } = req.query;
    const projectId = "tox-p2p";
    
    // 🔍 PHASE 17.3: UNIVERSAL_GATEWAY_LOOKUP
    console.log(`🛰️ GATEWAY_HANDSHAKE: INCOMING_REQUEST for node ${fileId}`);

    // 📡 REST_UPLINK_FETCH (With Retries)
    const firestoreUrl = `${REST_BASE}/torrents/${fileId}`;
    const response = await fetchWithRetry(firestoreUrl);
    
    if (!response.ok) {
        return res.status(404).send(`PROTOCOL_ERROR: Node ${fileId} not found.`);
    }

    const docData = await response.json();
    const fields = docData.fields || {};
    
    // ⏱️ TTL_GHOST_HANDSHAKE (Link expires after 1 hour)
    const createTime = new Date(docData.createTime).getTime();
    const currentTime = Date.now();
    const oneHourMs = 60 * 60 * 1000;

    if (currentTime - createTime > oneHourMs) {
        console.warn(`HANDSHAKE_EXPIRED: Node ${fileId} link reached 1-hour TTL limit.`);
        return res.status(403).send("ACCESS_DENIED: Mesh link has reached 1-hour TTL. Re-generate link to proceed.");
    }

    const filePath = fields.filePath?.stringValue;
    const fileName = fields.name?.stringValue || "void_payload.data";
    const visibility = fields.visibility?.stringValue || "public";
    const uploaderId = fields.uploaderId?.stringValue;

    // 🛡️ GOVERNANCE_ENFORCEMENT (Strict Isolation Check)
    if (visibility === "private" && userId !== uploaderId) {
        console.warn(`SECURITY_ALERT: Unauthorized private extraction attempt on node ${fileId}`);
        return res.status(403).send("ACCESS_DENIED: Private node isolation active. Extraction prohibited.");
    }

    // 📁 PHYSICAL_EXAMINATION
    if (!filePath || !fs.existsSync(filePath)) {
        return res.status(404).send("STORAGE_ERROR: Binary payload missing from vault.");
    }

    // 📊 DOWNLOAD_TRACKING_LEDGER
    const logData = {
        fields: {
            fileId: { stringValue: fileId },
            fileName: { stringValue: fileName },
            userId: { stringValue: userId || "SYSTEM_NODE" },
            ip: { stringValue: req.headers['x-forwarded-for'] || req.socket.remoteAddress || "UNKNOWN" },
            timestamp: { timestampValue: new Date().toISOString() }
        }
    };
    fetchWithRetry(`${REST_BASE}/downloads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(logData)
    }).catch(err => console.error("TRACKING_LOG_FAILURE:", err.message));

    // 🚀 STREAM_PIPELINE_INITIATION
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunksize = (end - start) + 1;
        const file = fs.createReadStream(filePath, { start, end });
        const head = {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunksize,
            'Content-Type': 'application/octet-stream',
        };
        res.writeHead(206, head);
        file.pipe(res);
    } else {
        res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Content-Length", fileSize);
        console.log(`STREAMING_ACTIVE: Broadcasting ${fileName} to node...`);
        const fileStream = fs.createReadStream(filePath);
        fileStream.pipe(res);
    }

  } catch (err) {
    console.error("STREAM_CRITICAL_FAILURE:", err);
    res.status(500).send(`INTERNAL_SERVER_ERROR: Stream collapse (${err.message})`);
  }
});

// ==========================================
// TOX v18 PREMIUM_GOVERNANCE_BYPASS (Razorpay Gateway)
// ==========================================

const RZP_KEY_ID = "rzp_test_SZ0Ep5dMZ3hlxf";
const RZP_KEY_SECRET = "jAvonSrou9OBlTeWKtPIfvxC";

const razorpay = new Razorpay({
  key_id: RZP_KEY_ID,
  key_secret: RZP_KEY_SECRET
});

// 1. CREATE_ORDER (Elite Upgrade Intent)
app.post('/create-order', async (req, res) => {
  try {
    const { userId } = req.body;
    const options = {
      amount: 100, // ₹1 (Testing Value in Paise)
      currency: "INR",
      receipt: `tox_premium_${userId}_${Date.now()}`
    };
    const order = await razorpay.orders.create(options);
    res.json({ orderId: order.id, amount: order.amount, key: RZP_KEY_ID, userId });
  } catch (error) {
    res.status(500).json({ error: "RAZORPAY_ORDER_FAILURE" });
  }
});

// 2. VERIFY_PAYMENT (Cryptographic Signature + Replay Protection)
app.post('/verify-payment', async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, userId } = req.body;
    
    // 🛡️ REPLAY_PROTECTION: Check if payment_id already registered
    const paymentCheck = await fetchWithRetry(`${REST_BASE}/tox_payments/${razorpay_payment_id}`);
    if (paymentCheck.ok) {
        logEvent('SECURITY_ALERT', `REPLAY_ATTEMPT: Payment ${razorpay_payment_id} already processed.`);
        return res.status(403).json({ error: "PAYMENT_REPLAY_DETECTED" });
    }

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", RZP_KEY_SECRET)
      .update(body.toString())
      .digest("hex");

    if (expectedSignature === razorpay_signature) {
      // ✅ VALID_PAYMENT: Update Plan + Register Payment
      const gov = await getGovernance(userId);
      gov.plan = "elite";
      gov.planExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000;
      
      await updateGovernance(userId, gov);
      
      // Register payment ID for replay protection
      await fetchWithRetry(`${REST_BASE}/tox_payments/${razorpay_payment_id}`, {
          method: 'POST',
          body: JSON.stringify({ fields: { userId: { stringValue: userId }, status: { stringValue: 'PROCESSED' } } })
      });

      logEvent('ECONOMY_EVENT', `ELITE_UPGRADE: User ${userId} successfully authorized.`, { paymentId: razorpay_payment_id });
      res.json({ success: true, message: "ELITE_PLAN_AUTHORIZED" });
    } else {
      res.status(400).json({ success: false, error: "SIGNATURE_MISMATCH" });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: "VERIFICATION_CRASH" });
  }
});

// 🧬 FILE_INTEGRITY_INDEXER (SHA-256)
const calculateFileHash = (filePath) => {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath);
        stream.on('data', data => hash.update(data));
        stream.on('end', () => resolve(hash.digest('hex')));
        stream.on('error', err => reject(err));
    });
};

// ==========================================
// TOX v22 ATOMIC_GOVERNANCE (Race Condition Shields)
// ==========================================

const reserveDownloadSlot = async (userId) => {
    const today = new Date().toISOString().split('T')[0];
    
    // 🛡️ ATOMIC_TRANSACTION: Increment count via Firestore Commit API
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`;
    const payload = {
        writes: [
            {
                transform: {
                    document: `projects/${PROJECT_ID}/databases/(default)/documents/tox_governance/${userId}`,
                    fieldTransforms: [
                        { fieldPath: "downloadsCount", increment: { integerValue: "1" } },
                        { fieldPath: "date", setToServerValue: "REQUEST_TIME" } // We'll verify date manually
                    ]
                }
            }
        ]
    };

    try {
        const res = await fetchWithRetry(url, { method: 'POST', body: JSON.stringify(payload) });
        return res.ok;
    } catch (e) {
        return false;
    }
};

// Update Governance persistence to handle Plan logic
const getGovernance = async (userId) => {
    const today = new Date().toISOString().split('T')[0];
    try {
        const res = await fetchWithRetry(`${REST_BASE}/tox_governance/${userId}`);
        const defaultGov = {
            date: today,
            bytesUsed: 0,
            downloadsCount: 0, // Legacy
            cooldowns: [], // Array of completion timestamps (v28)
            retryFailures: 0,
            penaltyUntil: 0,
            plan: "free",
            planExpiry: 0
        };

        if (!res.ok) return defaultGov;
        
        const data = await res.json();
        const doc = data.fields;
        
        const cooldowns = (doc.cooldowns?.arrayValue?.values || []).map(v => parseInt(v.integerValue));
        const now = Date.now();
        const activeCooldowns = cooldowns.filter(ts => now - ts < GOVERNANCE.COOLDOWN_DURATION_MS);

        // Date check for manual reset of daily bytes
        const docDate = doc.date?.stringValue || today;
        const currentBytes = docDate === today ? parseInt(doc.bytesUsed?.integerValue || "0") : 0;

        const planExpiry = parseInt(doc.planExpiry?.integerValue || "0");
        return {
            date: today,
            bytesUsed: currentBytes,
            cooldowns: activeCooldowns,
            retryFailures: parseInt(doc.retryFailures?.integerValue || "0"),
            penaltyUntil: parseInt(doc.penaltyUntil?.integerValue || "0"),
            plan: doc.plan?.stringValue === "student" ? "student" : (planExpiry > now ? (doc.plan?.stringValue || "free") : "free"),
            planExpiry
        };
    } catch (e) {
        return null;
    }
};

const updateGovernance = async (userId, data) => {
    const payload = {
        fields: {
            date: { stringValue: data.date },
            bytesUsed: { integerValue: Math.floor(data.bytesUsed).toString() },
            cooldowns: { arrayValue: { values: (data.cooldowns || []).map(ts => ({ integerValue: ts.toString() })) } },
            retryFailures: { integerValue: (data.retryFailures || 0).toString() },
            penaltyUntil: { integerValue: (data.penaltyUntil || 0).toString() },
            plan: { stringValue: data.plan || "free" },
            planExpiry: { integerValue: (data.planExpiry || 0).toString() }
        }
    };
    await fetchWithRetry(`${REST_BASE}/tox_governance/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
    });
};

app.listen(port, () => {
    console.log(`
    --------------------------------------------------
    TOX_PHYSICAL_STORAGE_SERVER // ONLINE
    --------------------------------------------------
    NODE_ID: LOCAL_BRIDGE_NODE_01
    GATEWAY: http://localhost:${port}
    D_STORAGE: ${BASE_PATH}
    --------------------------------------------------
    `);

    // Bootstrap physical usage count
    calculateDiskUsage();

    // ==========================================
    // 🛡️ DYNAMIC_STORAGE_SYNC (Phase 15 Resilience)
    // ==========================================
    const watcher = chokidar.watch(BASE_PATH, {
        ignored: /(^|[\/\\])\../, 
        persistent: true,
        ignoreInitial: false
    });


    console.log(`📡 STORAGE_WATCHER: Actively monitoring ${BASE_PATH} for changes...`);

    watcher.on('all', (event) => {
       if (['add', 'unlink', 'unlinkDir', 'change'].includes(event)) {
           calculateDiskUsage();
       }
    });

    watcher.on('add', async (filePath) => {
        try {
            const normPath = path.normalize(filePath).toLowerCase();

            // 🔥 UPLOAD_FIREWALL: Immediately skip files uploaded by the /upload endpoint.
            if (serverUploadedPaths.has(normPath)) {
                console.log(`🔥 FIREWALL_BLOCKED: Skipping duplicate index for '${path.basename(filePath)}'`);
                return;
            }

            // ⏱️ For genuine manual drops only, wait then re-verify
            await new Promise(r => setTimeout(r, 2000));
            if (serverUploadedPaths.has(normPath)) return; // Double-check after delay

            const fileName = path.basename(filePath);
            const stats = fs.statSync(filePath);
            if (stats.isDirectory()) return;

            const docs = await getAllTorrents();
            
            // 🛡️ TRIPLE_VECTOR_DEDUPLICATION (fallback safety net)
            const exists = docs.some(d => {
                const docPath = d.fields.filePath?.stringValue?.toLowerCase();
                const docName = d.fields.name?.stringValue?.toUpperCase();
                const docFileName = d.fields.fileName?.stringValue;

                const pathMatch = docPath === normPath;
                const nameMatch = (docFileName === fileName) || (docName === fileName.toUpperCase());
                const sizeMatch = d.fields.sizeBytes?.integerValue === stats.size.toString();
                
                return pathMatch || (nameMatch && sizeMatch);
            });
            
            if (!exists) {
                console.log(`✨ SYNC_DISCOVERY: Manually added file detected: ${path.basename(filePath)}`);
                const stats = fs.statSync(filePath);
                if (stats.isDirectory()) return;

                const fileName = path.basename(filePath);
                const payload = {
                    fields: {
                        name: { stringValue: fileName.toUpperCase() },
                        fileName: { stringValue: fileName },
                        size: { stringValue: (stats.size / (1024 * 1024)).toFixed(2) + " MB" },
                        sizeBytes: { integerValue: stats.size.toString() },
                        type: { stringValue: path.extname(filePath).slice(1).toUpperCase() || "DATA" },
                        peers: { integerValue: "1" },
                        visibility: { stringValue: "private" },
                        uploaderId: { stringValue: "SYSTEM_NODE" },
                        filePath: { stringValue: path.normalize(filePath) },
                        status: { stringValue: "ACTIVE" },
                        source: { stringValue: "server" },
                        createdAt: { timestampValue: new Date().toISOString() }
                    }
                };
                
                await fetchWithRetry(`${REST_BASE}/torrents`, { method: 'POST', body: JSON.stringify(payload) });
                console.log(`✅ SYNC_AUTO_INDEX: ${fileName} added to Mesh Catalog.`);
            }
        } catch (e) {
            console.error("❌ SYNC_ADD_FAILURE:", e.message);
        }
    });

    const purgeByPath = async (deletedPath) => {
        const normDeleted = path.normalize(deletedPath).toLowerCase();
        try {
            const docs = await getAllTorrents();
            let count = 0;

            for (const doc of docs) {
                const docPath = (doc.fields.filePath?.stringValue || doc.fields.path?.stringValue || "").toLowerCase();
                if (docPath === normDeleted || docPath.startsWith(normDeleted)) {
                    await fetchWithRetry(`https://firestore.googleapis.com/v1/${doc.name}`, { method: 'DELETE' });
                    count++;
                }
            }

            if (count > 0) {
                console.log(`✅ SYNC_CLEANUP_SUCCESS: Purged ${count} dead links from catalog.`);
            }
        } catch (e) {
            console.error("❌ SYNC_PURGE_FAILURE:", e.message);
        }
    };

    watcher.on('unlink', (filePath) => purgeByPath(filePath));
    watcher.on('unlinkDir', (dirPath) => purgeByPath(dirPath));

    // 🚀 RUTHLESS_COLD_START_SYNC: Enforce 100% Physical Parity
    (async () => {
        console.log("🔬 COLD_START_SYNC: Orchestrating catalog verification...");
        const docs = await getAllTorrents();
        let purged = 0;

        for (const doc of docs) {
            const fPath = doc.fields.filePath?.stringValue || doc.fields.path?.stringValue;
            const name = doc.fields.name?.stringValue || "UNKNOWN_NODE";

            // RUTHLESS_CONDITION: If it's in the Mesh but not on THIS disk, it is a Ghost.
            if (!fPath || !fs.existsSync(path.resolve(fPath))) {
                try {
                    console.log(`🗑️ RUTHLESS_PURGE: Removing ghost record [${name}] - No physical parity found.`);
                    await fetchWithRetry(`https://firestore.googleapis.com/v1/${doc.name}`, { method: 'DELETE' });
                    purged++;
                } catch (e) {
                    console.error(`❌ PURGE_FAILED: [${name}] - ${e.message}`);
                }
            }
        }

        if (purged > 0) {
            console.log(`🛡️ COLD_START_SUCCESS: Cleaned up ${purged} orphaned metadata objects. Parity Restored.`);
        } else {
            console.log(`🛡️ COLD_START_SUCCESS: System Vault is perfectly synchronized with Physical Disk.`);
        }
    })();

    // 🔬 NETWORK_HEALTH_DIAGNOSTIC (v14.4)
    (async () => {
        console.log("🔬 STARTING_NETWORK_HEALTH_CHECK...");
        
        const googlePing = await fetch('https://google.com').then(() => "✅ CONNECTED").catch(() => "❌ BLOCKED");
        const trackerPing = await fetch('http://tracker.opentrackr.org:1337/announce').then(() => "✅ CONNECTED").catch(() => "⚠️ RESTRICTED");
        
        console.log(`
        [HEALTHREPORT]
        → Cloud Connectivity: ${googlePing}
        → Tracker Visibility: ${trackerPing}
        --------------------------------------------------
        `);

        if (googlePing === "❌ BLOCKED" || trackerPing === "⚠️ RESTRICTED") {
            console.warn("🚨 WARNING: Node configuration may be blocked by Windows Firewall.");
        }
    })();
});
