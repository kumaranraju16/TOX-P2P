import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { collection, query, where, addDoc, deleteDoc, getDocs, doc, serverTimestamp } from "firebase/firestore";
import { db } from "../../services/firebase";
import { enqueueDownload, DOWNLOAD_STATES } from "../../app/downloadSlice";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";
import { formatBytes } from "../../utils/formatters";
import { registerHandle } from "../../services/vaultRegistry";
import TorrentIngestManager from "../../components/Torrent/TorrentIngestManager";
import { BASE_URL } from "../../config";

export default function Explore() {
  const dispatch = useDispatch();
  const { user, userData } = useSelector((state) => state.auth);
  const globalTorrents = useSelector((state) => state.data.torrents);
  const [activeTab, setActiveTab] = useState("GLOBAL");
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCard, setSelectedCard] = useState(null);
  const [favIds, setFavIds] = useState([]);

  const { cooldowns, activeDownloads } = useSelector((state) => state.downloads);
  
  const handleSync = async (torrent) => {
    if (!user) return;

    // 🛡️ PHASE 19: DUAL_LOCKOUT_LOGIC
    const activeCount = Object.values(activeDownloads).filter(t => t.state !== DOWNLOAD_STATES.COMPLETED).length;
    if (activeCount >= 7) {
        alert("🚨 QUEUE_FULL: You have reached the maximum of 7 concurrent synchronized nodes. Finish one to proceed.");
        return;
    }

    if (cooldowns.length >= 2) {
       const nextExpiry = Math.min(...cooldowns.map(c => c.expiresAt));
       const remainingMs = nextExpiry - Date.now();
       const hours = Math.floor(remainingMs / (1000 * 60 * 60));
       const mins = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
       alert(`🚨 GLOBAL_LOCKOUT_ACTIVE\n\nTOX protocol allows only 2 completed downloads per 6-hour window. Please wait ${hours}h ${mins}m for a protocol slot to open.`);
       return;
    }

    // 🛡️ INTENTIONAL_ACCESS_HURDLE
    if (torrent.uploaderId !== user.uid) {
        const proceed = window.confirm(
            `🛡️ SECURE_ACCESS_HANDSHAKE\n\n` +
            `This file was shared via a secure capability link.\n\n` +
            `Proceed with Handshake?`
        );
        if (!proceed) return;
    }

    const fileName = torrent.name || torrent.fileName;
    const success = await registerHandle(torrent.id, fileName);
    if (!success) return; 

    dispatch(enqueueDownload({
        fileId: torrent.id,
        fileName: fileName,
        size: torrent.size || "0 KB",
        source: torrent.source || 'server', 
        isEncrypted: torrent.isEncrypted,
        uploaderId: torrent.uploaderId 
    }));
  };

  const handleCopyDirectLink = (e, id) => {
    e.stopPropagation();
    const vaultKey = `tox_vault_${user?.uid}`;
    const vault = JSON.parse(localStorage.getItem(vaultKey) || '{}');
    const b64Key = vault[id];

    const origin = window.location.origin;
    let link = `${origin}/explore?download=${id}`;
    if (b64Key) link += `#key=${b64Key}`;

    navigator.clipboard.writeText(link);
    alert(`🔗 CAPABILITY_LINK_COPIED`);
  };

  const torrents = globalTorrents.filter(item => {
      const vaultKey = `tox_vault_${user?.uid}`;
      const sessionVault = JSON.parse(sessionStorage.getItem(vaultKey) || '{}');
      const localVault = JSON.parse(localStorage.getItem(vaultKey) || '{}');
      const isUnlocked = !!(sessionVault[item.id] || localVault[item.id]);

      if (activeTab === "UPLOADED") return item.uploaderId === user?.uid;
      if (activeTab === "DOWNLOADED") return item.uploaderId === user?.uid;
      if (activeTab === "FAVOURITES") return favIds.includes(item.id);
      
      const isMine = item.uploaderId === user?.uid;
      const isPublic = item.visibility === "public";
      return isMine || isPublic || isUnlocked;
  });

  useEffect(() => {
    if (!user) return;
    const syncFavs = async () => {
        try {
          const q = query(collection(db, "favourites"), where("userId", "==", user.uid));
          const snap = await getDocs(q);
          setFavIds(snap.docs.map(doc => doc.data().torrentId));
        } catch (e) {}
    };
    syncFavs(); 
  }, [user]);

  useEffect(() => {
     if (!user) return;
     const params = new URLSearchParams(window.location.search);
     const downloadId = params.get("download");
     const hashParams = new URLSearchParams(window.location.hash.slice(1));
     const hashKey = hashParams.get('key');

     if (downloadId && hashKey) {
        const vaultKey = `tox_vault_${user.uid}`;
        const vault = JSON.parse(sessionStorage.getItem(vaultKey) || '{}');
        vault[downloadId] = hashKey;
        sessionStorage.setItem(vaultKey, JSON.stringify(vault));
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
        alert("🔓 ZERO-KNOWLEDGE PAYLOAD UNLOCKED");
     }
  }, [user]);

  const toggleFavourite = async (e, torrentId) => {
    e.stopPropagation();
    try {
        const q = query(collection(db, "favourites"), where("userId", "==", user.uid), where("torrentId", "==", torrentId));
        const snap = await getDocs(q);
        if (snap.empty) {
            await addDoc(collection(db, "favourites"), { userId: user.uid, torrentId, createdAt: serverTimestamp() });
        } else {
            await deleteDoc(doc(db, "favourites", snap.docs[0].id));
        }
    } catch (err) { console.error("FAV_ERROR:", err); }
  };

  const filteredTorrents = (torrents || []).filter(t => {
    const query = (searchQuery || "").toLowerCase();
    const fName = (t.fileName || "").toLowerCase();
    const fTitle = (t.title || "").toLowerCase();
    return fName.includes(query) || fTitle.includes(query);
  });

  return (
    <div className="bg-black text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="System Vault" />

      <main className="lg:ml-64 pt-24 px-8 pb-12 min-h-screen">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 animate-in pb-4 border-b border-white/5 gap-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between w-full gap-8">
            <div>
              <h1 className="font-headline text-5xl font-bold tracking-tighter text-on-surface uppercase decoration-primary/20 underline underline-offset-8 decoration-2">SYSTEM_VAULT</h1>
            </div>

            <div className="relative w-full md:w-[400px] group">
               <span className="material-symbols-outlined absolute left-5 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-xl">search</span>
               <input 
                 type="text" 
                 value={searchQuery}
                 onChange={(e) => setSearchQuery(e.target.value)}
                 className="w-full bg-black/40 border border-outline-variant/10 rounded-2xl py-4 pl-14 pr-6 text-sm font-headline tracking-widest text-on-surface focus:outline-none focus:border-primary/40 focus:bg-white/5 transition-all placeholder:text-on-surface-variant/20 uppercase"
                 placeholder="SEARCH_MESH_VAULT..."
               />
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2 mt-4 md:mt-0 p-1 bg-black rounded-2xl border border-white/5">
            {[
              { id: "GLOBAL", label: "GLOBAL_MESH" },
              { id: "UPLOADED", label: "MY_INGESTS" },
              { id: "FAVOURITES", label: "PRIORITY_VAULT" }
            ].map(tab => (
              <button 
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-8 py-3 rounded-xl text-[0.65rem] font-black tracking-widest uppercase transition-all ${activeTab === tab.id ? "bg-primary text-black shadow-[0_0_20px_rgba(0,252,154,0.3)]" : "text-on-surface-variant hover:bg-white/5"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </header>

        {loading ? (
          <div className="flex flex-col items-center justify-center min-h-[400px]">
            <span className="material-symbols-outlined text-primary text-4xl animate-spin">sync</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in">
            {filteredTorrents.map((item) => {
              const vaultKey = `tox_vault_${user?.uid}`;
              const sessionVault = JSON.parse(sessionStorage.getItem(vaultKey) || '{}');
              const localVault = JSON.parse(localStorage.getItem(vaultKey) || '{}');
              const isUnlocked = !!(sessionVault[item.id] || localVault[item.id]);

              return (
                <div 
                  key={item.id} 
                  className={`bg-black p-8 rounded-2xl border flex flex-col justify-between min-h-[380px] transition-all group relative overflow-hidden hover:shadow-[0_20px_50px_rgba(0,0,0,0.5)] active:scale-[0.98] ${
                      activeTab === 'GLOBAL' ? 'border-primary/5 hover:border-primary/40' : 'border-outline-variant/10'
                  }`}
                >
                  {/* 💖 FAVOURITE_HEART */}
                  <div className="absolute top-4 right-4 z-20 transition-all cursor-pointer hover:scale-125" onClick={(e) => toggleFavourite(e, item.id)}>
                     <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: favIds.includes(item.id) ? "'FILL' 1" : "'FILL' 0" }}>
                       {favIds.includes(item.id) ? 'favorite' : 'favorite'}
                     </span>
                  </div>

                  <div className="relative z-10 flex flex-col h-full justify-between">
                    <div>
                      <div className="flex justify-between items-start mb-6">
                        <div className="flex flex-col gap-2">
                           <span className="text-[0.6rem] px-3 py-1 rounded-full font-label font-bold border tracking-widest uppercase bg-primary/10 text-primary border-primary/20 w-fit">
                             {item.uploaderId === user?.uid ? 'STORAGE_MODE' : 'MESH_DISTRIBUTION'}
                           </span>
                           {item.isEncrypted && (
                             <div className={`flex items-center gap-2 text-[0.6rem] font-black tracking-[0.2em] uppercase ${isUnlocked ? 'text-primary' : 'text-on-surface-variant/40'}`}>
                               <span className="material-symbols-outlined text-xs">
                                 {isUnlocked ? 'lock_open' : 'lock'}
                               </span>
                               {isUnlocked ? 'HANDSHAKE_ACTIVE' : 'ENCRYPTED_NODE'}
                             </div>
                           )}
                        </div>
                        <span className="text-on-surface-variant/40 text-[0.625rem] font-bold tracking-widest">{formatBytes(item.sizeBytes || 0)}</span>
                      </div>
                      
                      <h3 className="font-headline text-xl font-medium text-on-surface mb-2 group-hover:text-primary transition-colors tracking-tight line-clamp-2">
                        {item.fileName}
                      </h3>
                    </div>

                    <div className="mt-auto pt-6">
                      <div className="flex items-center gap-4 mb-6">
                         {/* 🔗 SHARE_LINK */}
                         <button 
                           onClick={(e) => handleCopyDirectLink(e, item.id)}
                           className="flex-1 py-3 bg-white/5 border border-white/5 rounded-xl text-[0.6rem] font-black tracking-widest uppercase hover:bg-white/10 hover:border-white/20 transition-all flex items-center justify-center gap-2"
                         >
                           <span className="material-symbols-outlined text-sm">share</span>
                           Copy_Link
                         </button>

                         {/* 🗑️ PURGE_BUTTON (Owner Only) */}
                         {item.uploaderId === user?.uid && (
                           <button 
                             onClick={(e) => {
                                e.stopPropagation();
                                if(window.confirm("🚨 PURGE_WARNING: This will permanently shred this node from the mesh and physical disk. Continue?")) {
                                   fetch(`${BASE_URL}/delete-node/${item.id}`, { method: 'DELETE' })
                                   .then(() => alert("PURGE_SUCCESSFUL"));
                                }
                             }}
                             className="w-12 py-3 bg-error/5 border border-error/10 rounded-xl text-error hover:bg-error hover:text-black transition-all flex items-center justify-center"
                           >
                             <span className="material-symbols-outlined text-sm">delete_forever</span>
                           </button>
                         )}
                      </div>

                      <div className="space-y-3">
                        {(() => {
                            const active = activeDownloads[item.id];
                            const isSyncing = !!active && active.state !== DOWNLOAD_STATES.COMPLETED;
                            const isDone = !!active && active.state === DOWNLOAD_STATES.COMPLETED;

                            return (
                              <button 
                                  onClick={(e) => { 
                                      e.stopPropagation(); 
                                      if (isDone) { window.toxAPI?.openFolder(active.savePath); return; }
                                      handleSync(item); 
                                  }}
                                  disabled={isSyncing}
                                  className={`w-full py-4 rounded-xl font-label text-[0.65rem] font-black tracking-widest uppercase transition-all flex flex-col items-center justify-center gap-1.5 ${
                                      isSyncing ? 'bg-primary/5 text-primary border border-primary/20' :
                                      isDone ? 'bg-secondary/10 text-secondary border border-secondary/20 hover:bg-secondary hover:text-black shadow-[0_0_15px_rgba(165,255,0,0.2)]' :
                                      'bg-primary text-black hover:shadow-[0_0_20px_rgba(0,252,154,0.4)]'
                                  }`}
                              >
                                  <div className="flex items-center gap-2">
                                      {isSyncing ? <>
                                          <span className="material-symbols-outlined text-sm animate-spin">sync</span>
                                          {active.state === 'DOWNLOADING' ? `${active.progress}%` : active.state}
                                      </> : isDone ? <>
                                          <span className="material-symbols-outlined text-sm">folder_open</span>
                                          OPEN_LOCAL_NODE
                                      </> : <>
                                          <span className="material-symbols-outlined text-sm">bolt</span>
                                          INITIALIZE_SYNC
                                      </>}
                                  </div>
                                  {isSyncing && active.speed && <span className="text-[0.5rem] opacity-60 tracking-widest">{active.speed}</span>}
                              </button>
                            );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
