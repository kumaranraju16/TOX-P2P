import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { formatBytes } from "../../utils/formatters";

export default function Share() {
  const { id } = useParams();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchFile = async () => {
      try {
        const docRef = doc(db, "torrents", id);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          setFile({ id: docSnap.id, ...docSnap.data() });
        } else {
          setError("NODE_NOT_FOUND: The requested hash does not exist in the mesh index.");
        }
      } catch (err) {
        console.error("SHARE_FETCH_ERROR:", err);
        setError("UPLINK_FAILURE: Protocol handshake timed out.");
      } finally {
        setLoading(false);
      }
    };

    fetchFile();
  }, [id]);

  const handleDownload = () => {
    window.open(`http://localhost:4000/download/${id}`, "_blank");
  };

  if (loading) {
     return (
        <div className="bg-black min-h-screen text-primary flex flex-col items-center justify-center font-body">
           <span className="material-symbols-outlined text-4xl animate-spin">refresh</span>
           <p className="font-label text-[0.6rem] tracking-[0.2em] font-black uppercase mt-4">Handshaking Mesh...</p>
        </div>
     );
  }

  if (error) {
     return (
        <div className="bg-black min-h-screen text-error flex flex-col items-center justify-center font-body p-8 text-center">
           <span className="material-symbols-outlined text-6xl mb-6">link_off</span>
           <h1 className="font-headline text-3xl font-bold uppercase tracking-tight">UPLINK_TERMINATED</h1>
           <p className="text-on-surface-variant text-sm mt-4 italic max-w-xs">{error}</p>
           <Link to="/" className="mt-10 px-8 py-3 bg-error/10 border border-error/20 text-error rounded-xl text-xs uppercase tracking-widest font-black hover:bg-error/20 transition-all">Back to Terminal</Link>
        </div>
     );
  }

  return (
    <div className="bg-black text-on-surface font-body min-h-screen flex items-center justify-center p-6 bg-[radial-gradient(circle_at_50%_0%,rgba(0,252,154,0.08)_0%,transparent_60%)]">
      
      {/* Decorative Blur Layers */}
      <div className="fixed inset-0 pointer-events-none opacity-20 overflow-hidden">
         <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-primary/20 blur-[150px] rounded-full"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/10 blur-[150px] rounded-full"></div>
      </div>

      <div className="w-full max-w-xl relative z-10 animate-in fade-in zoom-in-95 duration-500">
        <div className="bg-surface-container-high/40 backdrop-blur-3xl border border-white/10 rounded-[3rem] p-10 md:p-14 shadow-[0_50px_100px_rgba(0,0,0,0.8)]">
           <div className="flex flex-col items-center text-center mb-12">
              <div className="w-20 h-20 rounded-3xl bg-black border border-primary/20 flex items-center justify-center text-primary mb-8 shadow-2xl relative group">
                 <div className="absolute inset-0 bg-primary/5 rounded-3xl group-hover:bg-primary/10 transition-all"></div>
                 <span className="material-symbols-outlined text-4xl group-hover:scale-110 transition-transform">cloud_download</span>
              </div>
              <span className="text-primary text-[0.625rem] font-black tracking-[0.4em] uppercase mb-4 opacity-60">Verified Transmission Portal</span>
              <h1 className="font-headline text-4xl font-bold tracking-tight text-on-surface uppercase break-all leading-tight mb-4">
                 {file.name || file.fileName}
              </h1>
              <div className="flex items-center gap-4 py-2 px-6 bg-black/40 rounded-full border border-white/5">
                 <span className="text-[0.6rem] font-black text-on-surface-variant/40 tracking-widest uppercase">SHA-256 HASH:</span>
                 <span className="text-[0.6rem] font-black text-primary tracking-widest uppercase truncate max-w-[120px]">{id}</span>
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4 mb-10">
              <div className="p-6 bg-black/60 rounded-3xl border border-white/5 flex flex-col items-center text-center">
                 <span className="text-on-surface-variant/40 text-[0.55rem] font-black tracking-widest uppercase mb-1">Payload Size</span>
                 <span className="text-on-surface font-headline text-xl font-bold">{file.size || formatBytes(file.sizeBytes)}</span>
              </div>
              <div className="p-6 bg-black/60 rounded-3xl border border-white/5 flex flex-col items-center text-center">
                 <span className="text-on-surface-variant/40 text-[0.55rem] font-black tracking-widest uppercase mb-1">Mesh Cycle</span>
                 <span className="text-secondary font-headline text-xl font-bold drop-shadow-[0_0_10px_#6bff8f]">ACTIVE</span>
              </div>
           </div>

           <button 
             onClick={handleDownload}
             className="w-full py-6 bg-primary text-black rounded-[2rem] font-headline text-lg font-black tracking-widest uppercase shadow-[0_20px_50px_rgba(0,252,154,0.3)] hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-4 group"
           >
              <span className="material-symbols-outlined animate-bounce">download</span>
              DOWNLOAD_BINARY
           </button>

           <footer className="mt-12 text-center">
              <p className="text-[0.55rem] text-on-surface-variant/20 font-black tracking-[0.4em] uppercase">TOX SECURE SHARE PROTOCOL // V2.9.22</p>
              <div className="flex justify-center gap-4 mt-6 opacity-30">
                 <span className="material-symbols-outlined text-[14px]">shield</span>
                 <span className="material-symbols-outlined text-[14px]">terminal</span>
                 <span className="material-symbols-outlined text-[14px]">token</span>
              </div>
           </footer>
        </div>
      </div>
    </div>
  );
}
