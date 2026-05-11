import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { collection, query, where, getDocs, doc, updateDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../../services/firebase";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";
import { canCreateTorrent, getNextCooldownEnd } from "../../services/rules";
import { createTorrent } from "../../services/torrentService";
import { formatMB, formatBytes } from "../../utils/formatters";
import { sendNotification } from "../../services/notificationService";
import { generateRandomKey, keyToBase64, encryptChunkedFile, buildAAD } from "../../utils/crypto";
import { useToxGovernance } from "../../hooks/useToxGovernance";
import { BASE_URL } from "../../config";

export default function Upload() {
  const { userData, user } = useSelector((state) => state.auth);
  const globalTorrents = useSelector((state) => state.data.torrents);
  const [loading, setLoading] = useState(false);
  
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(""); // MB
  const [file, setFile] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [simStatus, setSimStatus] = useState("");
  const [simProgress, setSimProgress] = useState(0);
  const [isUploaded, setIsUploaded] = useState(false);
  const [visibility, setVisibility] = useState("public"); // public | private
  
  const { govState, status, refreshGov } = useToxGovernance();
  const [time, setTime] = useState({ h: "00", m: "00", s: "00" });

  // TOX_v2_DYN_METRICS
  const ruleCheck = canCreateTorrent(userData, parseFloat(fileSize) || 0);
  const isBlocked = !ruleCheck.allowed || (userData?.dailyUsageMB >= 2048 && !ruleCheck.allowed);

  // AUTO_TRIGGER_COOLDOWN (If blocked but no timer started)
  useEffect(() => {
    if (isBlocked && !userData?.cooldownEnd && user) {
      updateDoc(doc(db, "users", user.uid), { 
        cooldownEnd: getNextCooldownEnd(), 
        limitReached: true 
      }).catch(console.error);
    }
  }, [isBlocked, userData?.cooldownEnd, user]);

  // RESET_COUNTDOWN_CLOCK
  useEffect(() => {
    const rawEnd = userData?.cooldownEnd;
    const cooldownEnd = rawEnd?.toMillis ? rawEnd.toMillis() : rawEnd;

    if (cooldownEnd && cooldownEnd > Date.now()) {
      const interval = setInterval(() => {
        const diff = cooldownEnd - Date.now();
        if (diff <= 0) {
          setTime({ h: "00", m: "00", s: "00" });
          clearInterval(interval);
        } else {
          const hours = Math.floor(diff / (1000 * 60 * 60));
          const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
          const secs = Math.floor((diff % (1000 * 60)) / 1000);
          setTime({ 
            h: hours.toString().padStart(2, "0"), 
            m: mins.toString().padStart(2, "0"), 
            s: secs.toString().padStart(2, "0") 
          });
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [userData?.cooldownEnd]);

  // Derive history from global bank
  const history = globalTorrents
    .filter(t => t.uploaderId === user?.uid)
    .slice(0, 5)
    .map(t => ({
      ...t,
      timeStr: t.createdAt?.toDate ? t.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "SYNCED"
    }));



  const handleUpload = async (fileObj) => {
    if (!ruleCheck.allowed || !fileObj) return;

    // ⚖️ PRE_FLIGHT_QUOTA_CHECK (Integrated Governance)
    if (govState) {
        const maxLimit = 2 * 1024 * 1024 * 1024;
        const remaining = maxLimit - govState.bytesUsed;
        
        if (fileObj.size > remaining) {
            alert(`🚨 QUOTA_EXCEEDED: This ingestion (${formatBytes(fileObj.size)}) exceeds your remaining daily storage ceiling of ${formatBytes(remaining)}.`);
            return;
        }
    }
    
    setFile(fileObj);
    const fName = fileObj.name.toUpperCase();
    const fSize = (fileObj.size / (1024 * 1024)).toFixed(2);
    setFileName(fName);
    setFileSize(fSize);

    setLoading(true);
    setSimulating(true);
    setSimStatus("ESTABLISHING_ENCRYPTED_UPLINK");
    
    try {
      // 🔐 STAGE 1: CLIENT-SIDE ENCRYPTION (CAPABILITY-BASED / PATH B)
      setSimProgress(10);
      setSimStatus("GENERATING_RANDOM_AES_KEY");
      
      const aesKey = await generateRandomKey();
      const b64Key = await keyToBase64(aesKey);
      
      await new Promise(r => setTimeout(r, 600));

      setSimStatus("ENCRYPTING_FILE_PAYLOAD");
      
      // 🧬 CONTEXT_BINDING: Pre-generate identity for AAD (v1 Protocol)
      const torrentRef = doc(collection(db, "torrents"));
      const torrentId = torrentRef.id;
      const aad = buildAAD(torrentId, user.uid);

      const encryptedBlob = await encryptChunkedFile(fileObj, aesKey, (pct) => {
          setSimProgress(10 + (pct * 0.4)); // Scaled to 50%
      }, aad);
      
      const hashedName = `encrypted_${crypto.randomUUID ? crypto.randomUUID() : Date.now()}.tox`;
      const secureFile = new File([encryptedBlob], hashedName, { type: 'application/octet-stream' });

      // ☁️ STAGE 2: TRANSMIT ENCRYPTED BLOCK
      setSimStatus("UPLOADING_SECURE_BLOCK");
      setSimProgress(70);

      const formData = new FormData();
      formData.append('file', secureFile);
      formData.append('userId', user.uid); // MUST PASS FOR GOVERNANCE

      const response = await fetch(`${BASE_URL}/upload`, {
        method: 'POST',
        body: formData
      });
      
      const uploadResult = await response.json();
      
      if (response.status === 403) {
          throw new Error(uploadResult.message || "GOVERNANCE_REJECTION");
      }

      setSimProgress(90);
      setSimStatus("INDEXING_ZERO_KNOWLEDGE_VAULT");

      // FIRESTORE_INDEX (TOX v2)
      const fileData = {
        name: fName,
        fileName: fileObj.name,
        size: formatBytes(fileObj.size), 
        type: fileObj.type || "DATA/VOID",
        peers: 1,
        isEncrypted: true, 
        visibility: "private", // Default to private for zero-knowledge model
        uploaderName: userData?.displayName || user?.email?.split('@')[0] || "Mesh Node",
        encVersion: "v1", // Professional protocol versioning
      };
      
      await setDoc(torrentRef, {
          ...fileData,
          uploaderId: user.uid,
          path: uploadResult.path,
          sizeBytes: fileObj.size,
          totalSize: fileObj.size,
          createdAt: serverTimestamp(),
          id: torrentId
      });

      // 🔐 STORE KEY LOCALLY IN ZERO-KNOWLEDGE VAULT (UID-SCOPED TO PREVENT CROSS-ACCOUNT LEAKS)
      const vaultKey = `tox_vault_${user.uid}`;
      const vault = JSON.parse(localStorage.getItem(vaultKey) || '{}');
      vault[torrentId] = b64Key;
      localStorage.setItem(vaultKey, JSON.stringify(vault));

      // ⚖️ SUCCESS_GOVERNANCE_REFRESH
      if (typeof refreshGov === 'function') await refreshGov();

      setSimProgress(100);
      // 4. NOTIFY_SUCCESS
      sendNotification(user.uid, {
        type: "COMPLETE",
        title: "ENCRYPTION_COMPLETE",
        desc: `${fName} securely encrypted and archived in Zero-Knowledge Vault.`
      });

      setSimProgress(100);
      setSimStatus("STORED_PRIVATELY_(ZERO_KNOWLEDGE)");
      setIsUploaded(true);
      
      setTimeout(() => {
        setSimulating(false);
        setFile(null);
        setFileName("");
        setFileSize("");
        setSimProgress(0);
        setIsUploaded(false);
        setLoading(false);
      }, 3000);

    } catch (err) {
      console.error("INGESTION_FAILURE:", err.message);
      
      const errMsg = err.message || "UNKNOWN_ERROR";
      if (errMsg.includes("QUOTA_EXCEEDED")) setSimStatus(`QUOTA_REACHED: ${errMsg}`);
      else if (errMsg.includes("SERVER_UNREACHABLE")) setSimStatus("NET_DISRUPTION: SERVER_OFFLINE");
      else if (errMsg.includes("REJECTED")) setSimStatus(`GOVERNANCE_REJECTED: ${errMsg}`);
      else setSimStatus(`FAILURE: ${errMsg}`);

      setTimeout(() => {
        setSimulating(false);
        setLoading(false);
      }, 6000);
    }
  };

  return (
    <div className="bg-surface-container-lowest text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="Upload" />

      <main className="md:ml-64 pt-24 min-h-screen px-8 pb-12 relative overflow-hidden">
        {/* Header Section */}
        <header className="mb-12 relative animate-in">
          <div className="flex justify-between items-end">
            <div>
              <h1 className="font-headline text-5xl font-bold tracking-tighter text-on-surface uppercase">DATA_UPLOADER</h1>
            </div>
            <div className="text-right hidden sm:block">
              <p className="font-label text-on-surface-variant text-[0.6875rem] tracking-widest uppercase">Encryption Status</p>
              <p className="font-headline text-primary-container font-bold text-lg">AES-256 ACTIVE</p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start animate-in">
          
          {/* STATE 1: ALLOWED / ACTIVE UPLOAD UI */}
          <section className="space-y-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-headline text-xl text-on-surface flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full ${isBlocked ? 'bg-outline-variant shadow-none' : 'bg-primary shadow-[0_0_10px_#a1ffc2]'}`}></span>
                ACTIVE_NODE
              </h2>
              <span className={`font-label text-[0.6rem] px-3 py-1 rounded-full uppercase ${isBlocked ? 'text-on-surface-variant bg-outline-variant/10' : 'text-primary-dim bg-primary/10'}`}>Ready for transmission</span>
            </div>
            
            <div className={`group relative bg-surface-container-high/40 backdrop-blur-md rounded-2xl border-2 border-dashed ${isBlocked ? 'border-outline-variant/30 grayscale opacity-60 cursor-not-allowed pointer-events-none' : 'border-primary/30 hover:border-primary hover:bg-primary/5 hover:shadow-[0_0_40px_rgba(0,255,156,0.1)'} p-12 flex flex-col items-center justify-center text-center transition-all duration-500`}>
              {/* The Glow Ring */}
              <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none bg-[radial-gradient(circle_at_50%_50%,rgba(0,255,156,0.05)_0%,transparent_70%)]"></div>
              
              {simulating ? (
                 <div className="w-full flex flex-col items-center justify-center space-y-10 z-10">
                   <div className="relative w-40 h-40 flex items-center justify-center">
                      <div className="absolute inset-0 border-2 border-primary/20 rounded-full"></div>
                      <div className="absolute inset-0 border-2 border-primary rounded-full shadow-[0_0_20px_rgba(161,255,194,0.5)]" style={{ clipPath: `inset(0 0 0 ${100 - simProgress}%)`, transition: 'clip-path 0.5s ease' }}></div>
                      <span className="font-headline text-4xl font-black text-primary">{simProgress}%</span>
                   </div>
                   <div className="text-center">
                      <p className="font-label text-[0.65rem] tracking-[0.3em] font-black text-primary animate-pulse uppercase mb-2">{simStatus}</p>
                      <p className="font-body text-on-surface-variant text-[0.55rem] tracking-widest opacity-60 uppercase">Node_ID: {fileName || "PENDING"}</p>
                   </div>
                 </div>
              ) : isUploaded ? (
                 <div className="animate-in zoom-in text-center space-y-6 z-10">
                  <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20 mx-auto shadow-2xl">
                    <span className="material-symbols-outlined text-4xl">check_circle</span>
                  </div>
                  <h3 className="font-headline text-3xl font-bold text-on-surface uppercase tracking-tight">Transmission Success</h3>
                  <p className="font-body text-on-surface-variant text-xs uppercase tracking-widest opacity-60">Handshake index recorded in mesh.</p>
                </div>
              ) : (
                 <div className="z-10 flex flex-col items-center w-full">
                    <div className="w-20 h-20 rounded-full bg-surface-container-highest border border-primary/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                      <span className="material-symbols-outlined text-4xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>cloud_upload</span>
                    </div>
                    <h3 className="font-headline text-2xl font-medium text-on-surface mb-2">DRAG & DROP SECURE PAYLOAD</h3>
                    <p className="font-body text-on-surface-variant text-sm max-w-xs mb-8">
                        Quantum-encrypted buffers are primed. Max file size <span className="text-primary-container font-bold">4.2GB</span> per packet.
                    </p>

                    <div className="h-4"></div>

                    <input type="file" id="f" className="hidden" disabled={isBlocked} onChange={(e) => {
                        if(e.target.files[0]) handleUpload(e.target.files[0]);
                    }} />
                    <button 
                        onClick={() => !isBlocked && document.getElementById('f').click()} 
                        disabled={isBlocked}
                        className={`relative px-8 py-3 bg-gradient-to-br from-primary to-primary-container text-on-primary font-label font-bold rounded-2xl tracking-[0.1em] hover:scale-105 transition-all group-active:scale-95 uppercase ${isBlocked ? 'grayscale cursor-not-allowed opacity-20' : ''}`}
                    >
                        {isBlocked ? "CHANNEL_FROZEN" : "SELECT_FILES"}
                    </button>
                    
                    {/* Stats Footer in Card */}
                    <div className="mt-12 w-full grid grid-cols-3 gap-4 border-t border-outline-variant/10 pt-8 opacity-60 group-hover:opacity-100 transition-opacity">
                      <div className="text-center">
                        <p className="text-[0.6rem] font-label text-on-surface-variant uppercase tracking-widest">Protocol</p>
                        <p className="font-headline text-xs text-on-surface font-bold">SFTPv3</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[0.6rem] font-label text-on-surface-variant uppercase tracking-widest">Latency</p>
                        <p className="font-headline text-xs text-on-surface font-bold">12ms</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[0.6rem] font-label text-on-surface-variant uppercase tracking-widest">Availability</p>
                        <p className="font-headline text-xs text-on-surface font-bold">100%</p>
                      </div>
                    </div>
                 </div>
              )}
            </div>

            {/* Recent Activity Context */}
            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/5">
              <h4 className="font-label text-[0.6875rem] text-on-surface-variant tracking-[0.2em] uppercase mb-4">Transmission History</h4>
              <div className="space-y-3">
                 {history.length > 0 ? history.map(item => (
                   <div key={item.id} className="flex items-center justify-between text-sm py-2 border-b border-outline-variant/10 last:border-0 hover:bg-white/5 transition-all px-2 rounded-lg -mx-2">
                     <div className="flex items-center gap-3">
                       <span className="material-symbols-outlined text-primary text-lg">{item.type?.includes('movie') ? 'movie' : 'description'}</span>
                       <span className="font-body text-on-surface truncate max-w-[200px]">{item.name}</span>
                     </div>
                     <span className="text-[0.65rem] font-label text-on-surface-variant">SUCCESS // {item.timeStr}</span>
                   </div>
                 )) : (
                   <div className="text-[0.65rem] font-label text-on-surface-variant uppercase tracking-widest opacity-50 py-4 italic">Awaiting_Initial_Ingestion</div>
                 )}
              </div>
            </div>
          </section>

          {/* STATE 2: BLOCKED / COOLDOWN UI */}
          <section className="space-y-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-headline text-xl text-on-surface-variant flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full ${!isBlocked ? 'bg-error opacity-40 shadow-none' : 'bg-error shadow-[0_0_10px_#ff716c]'}`}></span>
                INACTIVE_NODE
              </h2>
              <span className={`font-label text-error text-[0.6rem] bg-error/10 px-3 py-1 rounded-full uppercase ${!isBlocked ? 'opacity-40' : ''}`}>Bandwidth Throttled</span>
            </div>
            
            <div className={`relative bg-surface-container-high/20 backdrop-blur-sm rounded-2xl border ${!isBlocked ? 'border-outline-variant/30 grayscale opacity-40 cursor-not-allowed pointer-events-none' : 'border-error/20 shadow-[0_0_40px_rgba(255,113,108,0.1)]'} p-12 flex flex-col items-center justify-center text-center overflow-hidden transition-all duration-500`}>
              {/* The Locked Overlay Grid */}
              <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_20px,rgba(255,113,108,0.03)_20px,rgba(255,113,108,0.03)_40px)]"></div>
              
              <div className="w-20 h-20 rounded-full bg-surface-container-highest border border-error/20 flex items-center justify-center mb-6 relative z-10">
                <span className="material-symbols-outlined text-4xl text-error">lock_clock</span>
              </div>
              <h3 className="font-headline text-2xl font-medium text-error mb-2 relative z-10">QUOTA_REACHED</h3>
              <p className="font-body text-on-surface-variant text-sm max-w-xs mb-10 relative z-10">
                  System cooling required. Your account tier limits have been exceeded for this cycle.
              </p>
              
              {/* Countdown UI */}
              <div className="w-full max-w-md bg-surface-container-lowest border border-error/20 rounded-2xl p-6 relative z-10">
                <p className="font-label text-error text-[0.6875rem] tracking-[0.2em] uppercase mb-4">System Reactivation In:</p>
                <div className="flex justify-center gap-6">
                  <div className="flex flex-col items-center">
                    <span className="font-headline text-4xl font-bold text-on-surface">{isBlocked ? time.h : '--'}</span>
                    <span className="font-label text-[0.5rem] text-on-surface-variant tracking-widest uppercase mt-1">Hours</span>
                  </div>
                  <span className="font-headline text-4xl font-bold text-error/40">:</span>
                  <div className="flex flex-col items-center">
                    <span className="font-headline text-4xl font-bold text-on-surface">{isBlocked ? time.m : '--'}</span>
                    <span className="font-label text-[0.5rem] text-on-surface-variant tracking-widest uppercase mt-1">Minutes</span>
                  </div>
                  <span className="font-headline text-4xl font-bold text-error/40">:</span>
                  <div className="flex flex-col items-center">
                    <span className="font-headline text-4xl font-bold text-on-surface">{isBlocked ? time.s : '--'}</span>
                    <span className="font-label text-[0.5rem] text-on-surface-variant tracking-widest uppercase mt-1">Seconds</span>
                  </div>
                </div>
              </div>
              
              <button disabled className="mt-8 px-8 py-3 bg-surface-container-highest border border-outline-variant text-on-surface-variant font-label font-bold rounded-2xl tracking-[0.1em] uppercase cursor-not-allowed relative z-10">
                  UPLOADS_LOCKED
              </button>
            </div>

            {/* Upgrade CTA Bento */}
            <Link to="/upgrade" className={`block relative group cursor-pointer overflow-hidden rounded-2xl border ${!isBlocked ? 'border-primary/10 bg-gradient-to-br from-primary/5 to-transparent opacity-60' : 'border-primary/20 bg-gradient-to-br from-primary/10 to-transparent hover:shadow-[0_0_30px_rgba(0,255,156,0.1)]'} p-8 transition-all`}>
              <div className="flex justify-between items-center relative z-10">
                <div className="space-y-2">
                  <h4 className="font-headline text-xl text-primary font-bold">BYPASS_LIMITS</h4>
                  <p className="font-body text-sm text-on-surface-variant max-w-[240px]">Upgrade to Elite for infinite bandwidth and priority cluster access.</p>
                  <div className="pt-4 flex items-center gap-2 text-primary font-label text-[0.6rem] tracking-widest group-hover:gap-4 transition-all uppercase">
                      VIEW PLANS <span className="material-symbols-outlined text-sm">arrow_forward</span>
                  </div>
                </div>
                <div className="w-24 h-24 opacity-20 hidden sm:block">
                  <img className="w-full h-full object-cover rounded-full" alt="Bypass Nodes" src="https://lh3.googleusercontent.com/aida-public/AB6AXuCu5SPjqj72TeHhhGexpRyOPJCG6dxnFQS_VIFbc3WXH6LI0L97dG_CUCh_pMKWN1K9DV-zU9xwsT1-foVryCK_rDUxJiH-teaghtrzUwQPmmzYh4nlVu9Is81T4fT18-egI-wdD2EnZI6njL94xx2rot9vstqErAeKW7y6XsUi5CbyoSHTVjuunNT0cJkmFGvw8iOI1LEg_7GBzwHp4wPQzQlRMAruCbUxZ5P0_mivd9ATabxKRyYpqhWhvxGPubkUkF-guQEUVEg"/>
                </div>
              </div>
              {/* Decorative element */}
              <div className="absolute -right-12 -bottom-12 w-48 h-48 bg-primary/10 blur-[80px] rounded-full group-hover:bg-primary/20 transition-all duration-700"></div>
            </Link>
          </section>

        </div>

        {/* Global Status Bar */}
        <footer className="mt-20 border-t border-outline-variant/10 pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-on-surface-variant animate-in">
          <div className="flex gap-6 items-center">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
              <span className="font-label text-[0.6rem] tracking-widest uppercase">System: OK</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-container"></span>
              <span className="font-label text-[0.6rem] tracking-widest uppercase">Nodes: 142/142</span>
            </div>
          </div>
          <div className="font-label text-[0.6rem] tracking-widest uppercase">
              TOX ARCHITECTURE © 2024 // ALL RIGHTS ENCRYPTED
          </div>
          <div className="flex gap-4">
            <span className="material-symbols-outlined text-sm cursor-pointer hover:text-primary transition-colors">terminal</span>
            <span className="material-symbols-outlined text-sm cursor-pointer hover:text-primary transition-colors">security</span>
            <span className="material-symbols-outlined text-sm cursor-pointer hover:text-primary transition-colors">database</span>
          </div>
        </footer>

      </main>
    </div>
  );
}
