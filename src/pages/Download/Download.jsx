import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useToxDownloadEngine } from "../../hooks/useToxDownloadEngine";
import { removeDownload, DOWNLOAD_STATES } from "../../app/downloadSlice";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";
import DeleteModal from "../../components/Modals/DeleteModal";
import { voluntaryDelete } from "../../services/torrentService";
import TorrentIngestManager from "../../components/Torrent/TorrentIngestManager";
import { useToxGovernance } from "../../hooks/useToxGovernance";

export default function Download() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { activeDownloads } = useSelector((state) => state.downloads);
  const { pauseDownload, resumeDownload, cancelDownload, isHandleMissing } = useToxDownloadEngine();
  
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  // Merge active downloads into the list view
  const downloads = Object.values(activeDownloads).sort((a, b) => b.startTime - a.startTime);
  const loading = useSelector(state => state.data.loading);
  
  // Real-time telemetry connection for usage metrics
  const { govState } = useToxGovernance();

  const handleDeleteTrigger = (item) => {
    setSelectedItem(item);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem || !user) return;
    try {
      cancelDownload(selectedItem.fileId);
      setIsDeleteModalOpen(false);
    } catch (err) {
      alert("Purge failed: " + err.message.toUpperCase());
    }
  };


  return (
    <div className="bg-black text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="Download Manager" />

      <main className="lg:ml-64 pt-24 px-6 md:px-12 pb-12 min-h-screen animate-in">
        <header className="mb-12">
            <h1 className="font-headline text-4xl md:text-5xl font-bold tracking-tighter text-on-surface uppercase">DOWNLOAD_MANAGER</h1>
        </header>

        {/* 🧬 TORRENT_GOVERNANCE_INTERFACE: System-Specific Command Center */}
        <section className="mb-12">
            <TorrentIngestManager />
        </section>

        <div className="w-full h-px bg-white/5 mb-12"></div>

        {/* Download List Container */}
        <div className="space-y-4 max-w-5xl">
          {loading ? (
             <div className="flex flex-col items-center justify-center h-64">
                <div className="w-12 h-12 border-2 border-primary/20 border-t-primary rounded-full animate-spin mb-4"></div>
                <span className="font-label text-[0.6rem] tracking-[0.3em] font-black text-primary uppercase">Syncing Handshakes...</span>
             </div>
          ) : (
            downloads.map((item) => (
              <div 
                key={item.fileId} 
                className={`bg-black p-8 rounded-2xl border ${item.state === DOWNLOAD_STATES.DOWNLOADING ? "border-primary/20 shadow-[0_0_40px_rgba(0,255,156,0.05)]" : "border-outline-variant/10"} flex flex-col md:flex-row items-center gap-8 transition-all hover:border-primary/40 group active:scale-[0.99] duration-300 ${
                  item.state === DOWNLOAD_STATES.COMPLETED ? "opacity-60" : ""
                }`}
              >
                <div className="w-16 h-16 rounded-xl bg-black flex items-center justify-center text-primary border border-primary/20 group-hover:scale-110 transition-transform shadow-2xl">
                  <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: item.state === DOWNLOAD_STATES.COMPLETED ? "'FILL' 1" : "" }}>
                    {item.state === DOWNLOAD_STATES.COMPLETED ? "check_circle" : 
                     item.state === DOWNLOAD_STATES.PAUSED ? "pause_circle" : "cloud_download"}
                  </span>
                </div>
                
                <div className="flex-1 w-full">
                  <div className="flex justify-between items-start mb-4">
                    <div className="max-w-[70%]">
                      <h3 className={`font-headline text-lg font-bold tracking-tight uppercase truncate ${item.state === DOWNLOAD_STATES.COMPLETED ? "text-on-surface-variant opacity-60" : "text-on-surface"}`}>
                        {item.fileName}
                      </h3>
                      <div className="flex items-center gap-4 mt-2">
                        <p className={`font-label text-[0.65rem] font-black uppercase tracking-widest flex items-center gap-2 ${item.state === DOWNLOAD_STATES.DOWNLOADING ? "text-secondary" : item.state === DOWNLOAD_STATES.PAUSED ? "text-tertiary" : "text-on-surface-variant"}`}>
                          {item.state === DOWNLOAD_STATES.DOWNLOADING && <span className="w-2 h-2 rounded-full bg-secondary animate-pulse shadow-[0_0_8px_#6bff8f]"></span>}
                          {item.state?.toUpperCase() || "IDLE"}
                        </p>
                        {item.state === DOWNLOAD_STATES.COMPLETED && (
                          <>
                            <span className="text-outline-variant opacity-20">•</span>
                            <p className="font-label text-[0.65rem] text-primary flex items-center gap-2 font-black tracking-widest uppercase">
                              <span className="material-symbols-outlined text-[0.8rem]">verified</span> NODE_VERIFIED
                            </p>
                          </>
                        )}
                        <span className="text-outline-variant opacity-20">•</span>
                        <div className="font-label text-[0.6rem] text-primary-container px-2 py-0.5 rounded-md border border-primary-container/20">
                            SWARM_v1
                        </div>
                        {isHandleMissing(item.fileId) && item.state === DOWNLOAD_STATES.PAUSED && (
                             <p className="font-label text-[0.6rem] text-error flex items-center gap-2 font-black tracking-widest uppercase">
                               <span className="material-symbols-outlined text-[0.8rem] animate-pulse">lock_open</span> RE_HANDSHAKE_REQUIRED
                             </p>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`font-headline text-2xl font-bold tracking-tighter ${item.state === DOWNLOAD_STATES.DOWNLOADING ? "text-primary" : "text-on-surface-variant opacity-40"}`}>{item.progress || 0}%</span>
                      <p className="font-label text-[0.625rem] text-on-surface-variant opacity-30 font-black uppercase tracking-[0.2em] mt-1">{item.speed || item.size || "SYNCING..."}</p>
                    </div>
                  </div>
                  
                  <div className="h-1 w-full bg-primary/5 rounded-full overflow-hidden border border-white/5">
                    <div className={`h-full transition-all duration-[2s] ease-out ${item.state === DOWNLOAD_STATES.DOWNLOADING ? "bg-primary shadow-[0_0_12px_rgba(0,255,156,0.6)]" : "bg-on-surface-variant/20"}`} style={{ width: `${item.progress || 0}%` }}></div>
                  </div>
                </div>

                <div className="flex gap-4">
                  {item.state === DOWNLOAD_STATES.DOWNLOADING && (
                    <button onClick={() => pauseDownload(item.fileId)} className="p-4 rounded-xl border border-outline-variant/10 text-on-surface-variant hover:text-tertiary hover:border-tertiary/40 transition-all active:scale-95">
                        <span className="material-symbols-outlined">pause_circle</span>
                    </button>
                  )}
                  {item.state === DOWNLOAD_STATES.PAUSED && (
                    <button onClick={() => resumeDownload(item.fileId)} className="p-4 rounded-xl border border-outline-variant/10 text-on-surface-variant hover:text-primary hover:border-primary/40 transition-all active:scale-95">
                        <span className="material-symbols-outlined">play_circle</span>
                    </button>
                  )}

                  <button onClick={() => handleDeleteTrigger(item)} className="p-4 rounded-xl border border-outline-variant/10 text-on-surface-variant hover:text-error hover:border-error/40 transition-all active:scale-95 group/btn" title="Voluntary Purge">
                    <span className="material-symbols-outlined group-hover/btn:scale-110 transition-transform">delete_forever</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      <DeleteModal 
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        itemName={selectedItem?.fileName || "ACTIVE_NODE_STREAM"}
      />
    </div>
  );
}
