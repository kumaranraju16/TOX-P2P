import { useState, useEffect } from "react";
import { useToxGovernance } from "../../hooks/useToxGovernance";
import { useToxDownloadEngine } from "../../hooks/useToxDownloadEngine";
import { DOWNLOAD_STATES, enqueueDownload } from "../../app/downloadSlice";
import { useDispatch, useSelector } from "react-redux";
import { formatBytes } from "../../utils/formatters";

/**
 * 🛰️ TORRENT_INGEST_MANAGER (v17.5)
 * System 2: Local Execution Engine Dashboard.
 * Strictly decoupled from Vault logic.
 */
export default function TorrentIngestManager() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [magnet, setMagnet] = useState("");
  const [downloadPath, setDownloadPath] = useState("");
  const [loading, setLoading] = useState(false);
  const [systemLogs, setSystemLogs] = useState([]);

  const { govState, status, refreshGov } = useToxGovernance();
  const { activeDownloads, cooldowns, queue } = useSelector(state => state.downloads);
  const { startDownload, pauseDownload, resumeDownload, cancelDownload } = useToxDownloadEngine();

  const addLog = (msg) => setSystemLogs(p => [{ time: new Date().toLocaleTimeString(), msg }, ...p].slice(0, 50));

  const selectFolder = async () => {
    try {
      const path = await window.fileAPI.selectFolder();
      if (path) setDownloadPath(path);
    } catch (e) { console.error("Folder selection failed", e); }
  };

  const handleStartIngest = async () => {
    if (!magnet.trim().startsWith("magnet:")) {
        alert("❌ INVALID_PAYLOAD: System requires a valid Magnet URI.");
        return;
    }
    if (status?.isBlocked) {
        alert(`🚨 GOVERNANCE_LOCKOUT: ${status.message}`);
        return;
    }
    if (!downloadPath) {
        alert("❌ DESTINATION_REQUIRED: Please select local path.");
        return;
    }

    setLoading(true);
    try {
       addLog(`[UPLINK] Requesting execution permission...`);
       const res = await fetch('http://localhost:4000/governance/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user?.uid })
       });
       const data = await res.json();
       
       if (!data.allowed) {
          if (data.canQueue) {
             addLog(`[QUEUE] Capacity reached. Node queued for execution.`);
             dispatch(enqueueDownload({
                 fileId: `queue_${Date.now()}`, // Temporary ID for UI tracking
                 magnet,
                 downloadPath,
                 fileName: magnet.includes("dn=") ? decodeURIComponent(magnet.split("dn=")[1].split("&")[0]) : "QUEUED_NODE",
                 state: 'QUEUED'
             }));
             setMagnet("");
             return;
          }
          alert(`🚨 DENIED: ${data.message || "Parallel limits reached"}`);
          return;
       }

       addLog(`[ENGINE] Permission GRANTED. Running local swarm...`);
       await startDownload(magnet, downloadPath, user?.uid);
       setMagnet("");
       if (typeof refreshGov === 'function') {
          setTimeout(() => refreshGov(), 1000); 
       }
    } catch (e) {
       addLog(`[ERR] ENGINE_FAIL: ${e.message}`);
       alert(`❌ INGEST_FAILURE: ${e.message}`);
    } finally {
       setLoading(false);
    }
  };

  const swarms = Object.values(activeDownloads);
  
  // 🛰️ SYSTEM_2_LOGIC: Max 7 Parallel, Max 2 Cooldown
  const activeCount = swarms.filter(t => 
    [DOWNLOAD_STATES.DOWNLOADING, 'INITIALIZING', 'DISCOVERING_TRACKERS', 'METADATA_LOCKED', 'PEER_HANDSHAKE', 'STALLED'].includes(t.state)
  ).length;

  const cooldownCount = (cooldowns || []).length;

  return (
    <div className="animate-in fade-in duration-700">
      
      {/* 🧬 SYSTEM_2_GOVERNANCE_READOUTS */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
           {/* COOLDOWN_SLOTS: pacing execution with timer enrichment */}
           <div className={`p-8 rounded-3xl border transition-all relative overflow-hidden group ${Math.max(govState?.cooldowns?.length || 0, cooldowns?.length || 0) >= 2 || status?.isBlocked ? 'bg-error/10 border-error/20' : 'bg-black/40 border-white/5 hover:border-white/10'}`}>
              <div className="flex justify-between items-start mb-6">
                 <span className="text-[0.55rem] font-black tracking-widest uppercase opacity-40">COOLDOWN SLOTS</span>
                 <span className="material-symbols-outlined text-sm opacity-40">hourglass_empty</span>
              </div>
              <div className="flex items-baseline gap-4 mb-4">
                <p className="font-headline text-4xl font-bold text-on-surface tracking-tighter">
                    {Math.max(0, 2 - Math.max(govState?.cooldowns?.length || 0, cooldowns?.length || 0))} / 2
                </p>
                <span className="text-[0.6rem] font-black text-primary uppercase tracking-widest bg-primary/10 px-3 py-1 rounded-full border border-primary/20">Available</span>
              </div>
              
              {/* ⏲️ LIVE_REMAINING_TIMERS */}
              <div className="space-y-2 mt-6">
                  {(govState?.cooldownDetails || []).map((slot, i) => (
                    <div key={i} className="flex justify-between items-center py-2 border-t border-white/5">
                        <span className="text-[0.5rem] font-black text-on-surface-variant/40 uppercase tracking-widest">Slot {i+1}:</span>
                        <span className="text-[0.6rem] font-headline font-bold text-secondary uppercase tracking-tighter">
                            {slot.remainingMs > 0 ? `${Math.floor(slot.remainingMs / 3600000)}h ${Math.floor((slot.remainingMs % 3600000) / 60000)}m left` : "Clearing..."}
                        </span>
                    </div>
                  ))}
                  {(!govState?.cooldownDetails || govState.cooldownDetails.length === 0) && (
                    <div className="text-[0.5rem] font-black text-on-surface-variant/20 uppercase tracking-widest py-2">System cleared. No active cooldowns.</div>
                  )}
              </div>
              
              <div className="w-full h-[1px] bg-white/5 mt-6"></div>
           </div>

           {/* PARALLEL_ENGINE: system capacity */}
           <div className={`p-8 rounded-3xl border transition-all relative overflow-hidden group ${status?.isBlocked ? 'bg-error/10 border-error/40' : 'bg-black/40 border-white/5 hover:border-white/10'}`}>
              <div className="flex justify-between items-start mb-6">
                 <span className="text-[0.55rem] font-black tracking-widest uppercase opacity-40">PARALLEL EXECUTION</span>
                 <span className="material-symbols-outlined text-sm text-secondary animate-pulse">wifi_tethering</span>
              </div>
              <p className={`font-headline text-4xl font-bold uppercase tracking-tighter ${status?.isBlocked ? 'text-error' : 'text-on-surface'}`}>
                  {status?.isBlocked ? "ENG_BLOCKED" : `${activeCount} / 7 ACTIVE`}
              </p>
              <div className="flex items-center gap-2 mt-4">
                  <span className="text-[0.5rem] font-black text-on-surface-variant/40 uppercase tracking-widest">REAL-TIME MESH SYNCHRONIZATION ACTIVE</span>
              </div>
              <div className="w-full h-[1px] bg-white/5 mt-6"></div>
           </div>
      </section>

      {/* 🚀 MAGNET_INGESTION_GATEWAY (SYSTEM 2) */}
      <section className={`bg-black/20 border p-12 rounded-[3.5rem] mb-12 relative overflow-hidden transition-all duration-500 border-white/5`}>
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/5 rounded-full blur-[100px] pointer-events-none"></div>
          
          <div className="relative z-10">
            <h2 className="font-headline text-4xl font-bold tracking-tighter text-on-surface uppercase mb-10 flex items-center gap-4">
                <span className="w-12 h-[2px] bg-primary"></span>
                MAGNET_INGESTION_GATEWAY
            </h2>
            
            <div className={`flex flex-col md:flex-row gap-4 p-3 bg-black rounded-3xl border transition-all border-white/10 focus-within:border-primary/40`}>
                <button 
                    onClick={selectFolder}
                    className="px-8 py-5 bg-white/5 border border-white/5 text-on-surface rounded-2xl font-label text-[0.7rem] font-black tracking-widest uppercase hover:bg-white/10 transition-all flex items-center gap-3"
                >
                    <span className="material-symbols-outlined">folder</span>
                    {downloadPath ? downloadPath.split('\\').pop() : "SELECT_PATH"}
                </button>
                <input 
                    type="text" 
                    value={magnet}
                    onChange={(e) => setMagnet(e.target.value)}
                    placeholder="PASTE_MAGNET_URI_HERE"
                    className="flex-grow bg-transparent px-6 py-5 text-sm font-headline tracking-[0.2em] text-on-surface focus:outline-none placeholder:text-on-surface-variant/20 uppercase"
                />
                <button 
                    onClick={handleStartIngest}
                    disabled={loading || !magnet}
                    className="px-12 py-5 bg-white text-black rounded-2xl font-label text-[0.7rem] font-black tracking-widest uppercase hover:bg-primary transition-all group/btn flex items-center gap-3"
                >
                    <span className="material-symbols-outlined group-hover/btn:rotate-12 transition-transform">bolt</span>
                    START_SWARM_CLONE
                </button>
            </div>
          </div>
      </section>

      {/* 📥 PENDING_EXECUTION_QUEUE (v17.5) */}
      <section className="mb-12">
          <div className="flex items-center gap-4 mb-10">
             <h3 className="font-label text-[0.6rem] font-black text-secondary/40 tracking-[0.4em] uppercase">PENDING_EXECUTION_QUEUE ({queue.length})</h3>
             <div className="h-[1px] flex-grow bg-white/5"></div>
          </div>
          {queue.length === 0 ? (
             <div className="py-8 text-center border border-dashed border-white/5 rounded-3xl opacity-20 text-[0.6rem] font-black uppercase tracking-widest">
                 Queue Clear. No pending executions.
             </div>
          ) : (
             <div className="space-y-4">
                 {queue.map(item => (
                     <div key={item.fileId} className="flex justify-between items-center p-6 bg-white/[0.02] rounded-2xl border border-dashed border-white/5 animate-pulse">
                         <div className="flex items-center gap-6">
                             <span className="material-symbols-outlined text-secondary text-2xl">history</span>
                             <div className="flex flex-col">
                                <span className="font-headline text-sm font-bold text-on-surface uppercase tracking-tight">{item.fileName}</span>
                                <span className="text-[0.5rem] text-on-surface-variant/40 font-black uppercase tracking-widest mt-1">Status: WAITING_FOR_COOLDOWN_EXPIRY</span>
                             </div>
                         </div>
                         <div className="flex flex-col items-end">
                            <span className="text-[0.55rem] font-black text-secondary uppercase tracking-[0.2em] bg-secondary/10 px-4 py-1.5 rounded-full border border-secondary/20">QUEUED_IN_MESH</span>
                         </div>
                     </div>
                 ))}
             </div>
          )}
      </section>

      {/* 📊 ACTIVE_SWARM_PULSES */}
      <section>
         <div className="flex items-center gap-4 mb-10">
            <h3 className="font-label text-[0.6rem] font-black text-on-surface-variant/40 tracking-[0.4em] uppercase">ACTIVE_SWARM_PULSES ({swarms.length})</h3>
            <div className="h-[1px] flex-grow bg-white/5"></div>
         </div>

         {swarms.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-20 bg-black/20 border border-dashed border-white/5 rounded-[3rem] opacity-20 transition-opacity">
                <span className="material-symbols-outlined text-5xl mb-6">leak_remove</span>
                <p className="font-headline text-[0.7rem] font-black tracking-[0.3em] uppercase">Awaiting Network Handshake...</p>
            </div>
         ) : (
            <div className="flex gap-6 overflow-x-auto pb-8 scrollbar-hide">
                {swarms.map((t) => (
                    <div key={t.fileId} className="min-w-[440px] bg-black border border-white/5 p-10 rounded-[3rem] relative overflow-hidden group shadow-2xl">
                        <div className="absolute top-0 left-0 h-[3px] bg-primary animate-pulse transition-all duration-1000" style={{ width: `${t.progress}%` }}></div>
                        
                        <div className="flex justify-between items-start mb-10">
                            <div className="max-w-[85%]">
                                <span className={`text-[0.6rem] px-4 py-1.5 rounded-full font-label font-bold border tracking-[0.2em] uppercase mb-5 inline-block ${t.state === 'INGEST_FAILURE' ? 'bg-error/10 text-error border-error/20' : 'bg-primary/10 text-primary border-primary/20'}`}>
                                    {t.state}
                                </span>
                                <h4 className="font-headline text-2xl font-bold text-on-surface truncate uppercase tracking-tight">{t.fileName}</h4>
                            </div>
                            <button onClick={() => cancelDownload(t.fileId)} className="p-3 text-on-surface-variant/20 hover:text-error transition-all hover:rotate-90">
                                <span className="material-symbols-outlined text-xl">close</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-4 mb-10">
                            <div className="bg-white/[0.03] p-6 rounded-[2rem] border border-white/5 shadow-inner">
                                <p className="text-[0.55rem] font-black text-on-surface-variant/30 uppercase tracking-widest mb-1 text-center">SPEED</p>
                                <p className="font-headline text-xl font-bold text-primary text-center">{t.speed || "0.00 MB/s"}</p>
                            </div>
                            <div className="bg-white/[0.03] p-6 rounded-[2rem] border border-white/5 shadow-inner">
                                <p className="text-[0.55rem] font-black text-on-surface-variant/30 uppercase tracking-widest mb-1 text-center">PEERS</p>
                                <p className="font-headline text-xl font-bold text-on-surface text-center">{t.peers || '0'}</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                             <div className="flex justify-between text-[0.7rem] font-black uppercase tracking-[0.3em] opacity-40">
                                <span>INGEST_PROGRESS</span>
                                <span>{t.progress}%</span>
                             </div>
                             <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                                <div className="h-full bg-primary shadow-[0_0_20px_rgba(0,252,154,0.5)] transition-all duration-700" style={{ width: `${t.progress}%` }}></div>
                             </div>
                        </div>
                    </div>
                ))}
            </div>
         )}
      </section>
    </div>
  );
}
