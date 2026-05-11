import { useState } from "react";
import { getTorrentMetadata } from "../../services/torrentService";
import { resolveMetadata } from "../../services/discoveryService";
import { registerHandle } from "../../services/vaultRegistry";
import { useDispatch, useSelector } from "react-redux";
import { enqueueDownload } from "../../app/downloadSlice";

export default function AddTorrentModal({ isOpen, onClose }) {
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState(null);
  const { lastDownloadTimestamp } = useSelector(state => state.downloads);
  const dispatch = useDispatch();

  if (!isOpen) return null;

  const parseInput = (input) => {
    const lower = input.toLowerCase();
    // 🧲 SUPPORT: Magnet link format (magnet:?xt=urn:btih:XXXX)
    if (lower.includes("btih:")) {
      const match = input.match(/btih:([a-zA-Z0-9]+)/i);
      return match ? match[1] : input.trim();
    }
    // 📄 SUPPORT: TOX link format (tox:XXXX)
    if (lower.includes("tox:")) {
       return input.replace(/tox:/i, "").trim();
    }
    // DEFAULT: Treat as raw ID
    return input.trim();
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!inputValue) return;

    // 🧹 REFRESH_COOLDOWN_STATE
    dispatch({ type: 'downloads/refreshCooldowns' });

    // 🛡️ PHASE 19: DUAL_LOCKOUT_LOGIC
    const activeCount = Object.keys(activeDownloads).length;
    if (activeCount >= 7) {
        setError("QUEUE_FULL: MAX_7_ACTIVE_NODES");
        return;
    }

    if (cooldowns.length >= 2) {
       const nextExpiry = Math.min(...cooldowns.map(c => c.expiresAt));
       const remainingMs = nextExpiry - Date.now();
       const hours = Math.floor(remainingMs / (1000 * 60 * 60));
       const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
       setError(`GLOBAL_LOCKOUT: WAIT_${hours}H_${mins}M`);
       return;
    }

    setLoading(true);
    setError(null);

    try {
      const torrentId = parseInput(inputValue);
      
      // PHASE 1: MESH_LOOKUP (Fast Firestore Context)
      setStatus("MESH_HANDSHAKE...");
      let metadata = await getTorrentMetadata(torrentId);
      
      // PHASE 2: GLOBAL_LOOKUP (Hybrid Fallback via DHT/Trackers)
      const isMagnet = inputValue.toLowerCase().startsWith('magnet:');
      if (!metadata && (isMagnet || torrentId.length >= 40)) {
          console.log("🛰️ HYBRID_ENGAGE: MESH_MISS_FALLBACK_TO_GLOBAL_SWARM...");
          setStatus("ENGAGING_GLOBAL_SWARM...");
          metadata = await resolveMetadata(inputValue);
      }

      if (!metadata) {
          throw new Error("PROTOCOL_ERROR: NODE_NOT_FOUND_IN_MESH_OR_SWARM");
      }

      setStatus("HANDSHAKE_COMPLETE");

      // DISK_HANDSHAKE
      const fileName = metadata.name || metadata.fileName || "TOX_VOID_DATA.bin";
      const success = await registerHandle(torrentId, fileName);
      if (!success) {
          throw new Error("STORAGE_DENIED: USER_ABORTED_HANDSHAKE");
      }

      // ENQUEUE
      dispatch(enqueueDownload({
          fileId: torrentId,
          fileName: fileName,
          size: metadata.size || metadata.sizeBytes || "SYNCING...",
          source: metadata.source || 'mesh',
          magnet: inputValue.toLowerCase().startsWith('magnet:') ? inputValue : null
      }));

      onClose();
      setInputValue("");
    } catch (err) {
      setError(err.message.toUpperCase());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={onClose}></div>
      
      <div className="bg-black border border-white/10 rounded-[2.5rem] p-10 max-w-xl w-full relative z-10 shadow-[0_50px_100px_rgba(0,0,0,0.9)] animate-in zoom-in-95 duration-300">
        <header className="flex justify-between items-start mb-8">
          <div>
            <span className="text-[0.6rem] font-black text-primary tracking-[0.3em] uppercase mb-2 block animate-pulse">Mesh Handshake</span>
            <h2 className="font-headline text-3xl font-bold uppercase tracking-tighter text-on-surface">ADD_MESH_NODE</h2>
          </div>
          <button onClick={onClose} className="material-symbols-outlined text-on-surface-variant/40 hover:text-white transition-colors">close</button>
        </header>

        <form onSubmit={handleAdd} className="space-y-8">
          <div className="space-y-4">
            <p className="font-label text-on-surface-variant/60 text-[0.65rem] uppercase tracking-widest leading-relaxed">
              Paste a magnet link, TOX address, or raw node identifier to initialize a P2P data stream.
            </p>
            
            <div className="relative group">
               <span className="material-symbols-outlined absolute left-5 top-1/2 -translate-y-1/2 text-primary/40 group-focus-within:text-primary transition-colors text-xl">link</span>
                <input 
                 autoFocus
                 value={inputValue}
                 onChange={(e) => setInputValue(e.target.value)}
                 className="w-full bg-white/5 border border-white/10 rounded-2xl py-6 pl-14 pr-6 text-sm font-headline tracking-widest text-on-surface focus:outline-none focus:border-primary/40 focus:bg-white/[0.08] transition-all placeholder:text-on-surface-variant/20"
                 placeholder="magnet:?xt=urn:btih:..."
               />
            </div>
            {error && (
              <div className="flex items-center gap-2 p-4 bg-error/10 border border-error/20 rounded-xl">
                 <span className="material-symbols-outlined text-sm text-error animate-pulse">priority_high</span>
                 <p className="text-[0.6rem] font-black text-error tracking-widest uppercase">{error}</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <button 
              type="button"
              onClick={onClose}
              className="py-4 rounded-2xl font-label text-[0.65rem] font-black tracking-widest uppercase border border-white/5 hover:bg-white/5 text-on-surface-variant/60 transition-all active:scale-95"
            >
              Cancel_Transmission
            </button>
            <button 
              type="submit"
              disabled={loading || !inputValue}
              className={`py-4 rounded-2xl font-label text-[0.65rem] font-black tracking-widest uppercase transition-all active:scale-95 flex items-center justify-center gap-3 ${
                loading || !inputValue 
                ? 'bg-white/5 text-on-surface-variant/40 cursor-not-allowed border border-white/5' 
                : 'bg-primary text-on-primary shadow-[0_10px_30px_rgba(0,252,154,0.3)] hover:scale-[1.02]'
              }`}
            >
              {loading ? (
                <>
                  <span className="material-symbols-outlined text-sm animate-spin">refresh</span>
                  {status || "Syncing_Mesh..."}
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-sm">download</span>
                  Initialize_Node
                </>
              )}
            </button>
          </div>
        </form>

        <footer className="mt-12 pt-8 border-t border-white/5 flex flex-col items-center">
           <div className="flex gap-4 mb-4">
              <div className="flex items-center gap-1">
                 <span className="w-1.5 h-1.5 rounded-full bg-secondary shadow-[0_0_8px_#6bff8f]"></span>
                 <span className="text-[0.55rem] font-black text-on-surface-variant uppercase tracking-widest">TLS_Secured</span>
              </div>
              <div className="flex items-center gap-1">
                 <span className="w-1.5 h-1.5 rounded-full bg-primary/40"></span>
                 <span className="text-[0.55rem] font-black text-on-surface-variant uppercase tracking-widest">AES-256_Active</span>
              </div>
           </div>
           <p className="text-[0.5rem] font-black text-on-surface-variant/20 uppercase tracking-[0.2em]">Validated mesh handshake required for retrieval initiation</p>
        </footer>
      </div>
    </div>
  );
}
