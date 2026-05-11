import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { collection, getDocs, query, where, orderBy, limit } from "firebase/firestore";
import { db } from "../../services/firebase";
import { canCreateTorrent } from "../../services/rules";
import { createTorrent } from "../../services/torrentService";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";
import { formatMB, formatBytes } from "../../utils/formatters";

export default function Dashboard() {
  const { userData, user } = useSelector((state) => state.auth);
  const { stats, torrents } = useSelector((state) => state.data);

  // Derived history from global torrents bank
  const history = torrents
    .filter(t => t.uploaderId === user?.uid)
    .slice(0, 2)
    .map(t => ({
      ...t,
      time: t.createdAt?.toDate ? t.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "SYNCED"
    }));


  const isRestricted = userData?.restrictedUntil > Date.now() || (userData?.cooldownEnd > Date.now());

  return (
    <div className="bg-black text-on-surface font-body selection:bg-primary-container selection:text-on-primary-container min-h-screen">
      <Sidebar />
      <TopBar title="System Terminal" />

      {/* Main Content */}
      <main className="lg:ml-64 pt-24 pb-12 px-8 min-h-screen animate-in">
        <div className="max-w-6xl mx-auto space-y-12">
          
          {/* Hero Section */}
          <section className="relative overflow-hidden rounded-[2.5rem] bg-black p-12 md:p-16 border border-outline-variant/10 shadow-[0_40px_100px_rgba(0,0,0,0.8)] group">
             <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(circle_at_70%_20%,rgba(0,255,156,0.03),transparent_50%)] pointer-events-none"></div>
             <div className="relative z-10 flex flex-col md:flex-row justify-between gap-12 text-on-surface">
                <div className="max-w-2xl">
                   <div className="flex items-center gap-4 mb-8">
                      <span className="w-3 h-3 rounded-full bg-primary animate-pulse shadow-[0_0_15px_#a1ffc2]"></span>
                      <span className="font-label text-primary tracking-[0.4em] text-[0.6875rem] font-bold uppercase text-glow">
                        Terminal Hub // Live_Active
                      </span>
                   </div>
                   <h1 className="font-headline text-5xl md:text-7xl font-bold tracking-tighter uppercase leading-[0.9] mb-8">
                      Welcome Back,<br/>
                      <span className="text-secondary italic underline underline-offset-8 decoration-primary/20 decoration-2">{userData?.displayName || "Node_04"}</span>
                   </h1>
                   <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10 inline-flex items-center gap-6 mb-12">
                      <div className="flex flex-col">
                        <span className="text-[0.6rem] font-black tracking-widest text-on-surface-variant uppercase mb-1">Access_Tier</span>
                        <span className="text-on-surface font-headline font-medium uppercase tracking-tight">{userData?.role || userData?.plan || "NORMAL"} ROLE</span>
                      </div>
                      <div className="w-px h-8 bg-outline-variant/10"></div>
                      <div className="flex flex-col">
                        <span className="text-[0.6rem] font-black tracking-widest text-on-surface-variant uppercase mb-1">Current_Auth</span>
                        <span className="text-on-surface font-headline font-medium uppercase tracking-tight">{isRestricted ? "LOCKED" : "Unlocked"}</span>
                      </div>
                   </div>
                </div>

                <div className="flex flex-col gap-4 min-w-[280px]">
                   <div className="p-4 rounded-xl bg-black border border-outline-variant/10 hover:border-primary/20 transition-all shadow-lg">
                      <span className="label-sm text-on-surface-variant block mb-2 font-black uppercase tracking-widest opacity-40">System_Efficiency</span>
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-secondary text-sm">database</span>
                        <span className="text-3xl font-headline font-bold text-on-surface">98.4<span className="text-on-surface-variant/40 ml-1">%</span></span>
                      </div>
                   </div>
                </div>
             </div>
          </section>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="bg-white/[0.01] rounded-3xl p-8 border border-white/5 hover:border-primary transition-all group group-hover:shadow-2xl h-64 flex flex-col justify-between">
              <span className="label-sm text-on-surface-variant uppercase tracking-widest font-black opacity-30">Global Ingests</span>
              <div className="flex items-end gap-3">
                <span className="text-7xl font-headline font-bold text-on-surface tracking-tighter group-hover:text-primary transition-colors">{stats.totalTorrents}</span>
                <span className="text-primary font-label text-[0.6rem] font-black mb-2 opacity-60 italic">INGESTS</span>
              </div>
            </div>

            <div className="bg-white/[0.01] rounded-3xl p-8 border border-white/5 hover:border-secondary transition-all group group-hover:shadow-2xl h-64 flex flex-col justify-between">
              <span className="label-sm text-on-surface-variant uppercase tracking-widest font-black opacity-30">Live Peers</span>
              <div className="flex items-end gap-3">
                <span className="text-7xl font-headline font-bold text-on-surface tracking-tighter group-hover:text-secondary transition-colors">{stats.totalPeers}</span>
                <span className="text-secondary font-label text-[0.6rem] font-black mb-2 opacity-60 italic">ID_NODES</span>
              </div>
            </div>

            <div className="bg-white/[0.01] rounded-3xl p-8 border border-white/5 hover:border-tertiary transition-all group group-hover:shadow-2xl h-64 flex flex-col justify-between">
              <span className="label-sm text-on-surface-variant uppercase tracking-widest font-black opacity-30">Mesh Live Traffic</span>
              <div className="flex items-end gap-3 truncate">
                <span className="text-5xl font-headline font-bold text-on-surface tracking-tighter group-hover:text-tertiary transition-colors whitespace-nowrap">{stats.meshTraffic || "0 KB"}</span>
              </div>
            </div>

            <div className="bg-white/[0.01] rounded-3xl p-8 border border-white/5 hover:border-primary/20 transition-all group group-hover:shadow-2xl h-64 flex flex-col justify-center text-center">
              <div className="mx-auto w-12 h-12 rounded-full bg-primary/5 border border-primary/20 flex items-center justify-center mb-4">
                 <span className="material-symbols-outlined text-primary text-3xl animate-pulse">check_circle</span>
              </div>
              <p className="font-headline text-xs font-bold text-on-surface uppercase tracking-widest">Mesh Stability: 100%</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-black rounded-[2.5rem] p-12 border border-white/5 relative overflow-hidden flex flex-col justify-between shadow-2xl min-h-[440px]">
               <h3 className="font-headline text-3xl text-on-surface uppercase tracking-tight mb-10 decoration-primary/20 underline underline-offset-8 decoration-2">Node_Activity_Monitor</h3>
               <div className="space-y-6">
                  {history.length > 0 ? (
                    history.map((item) => (
                     <div key={item.id} className="flex items-center justify-between p-6 bg-white/[0.02] rounded-3xl border border-white/5 hover:bg-white/10 transition-all cursor-pointer group/item">
                       <div className="flex items-center gap-6">
                         <span className="material-symbols-outlined text-primary text-3xl group-hover/item:scale-110 transition-transform">
                            {item.type?.includes("movie") ? "movie" : "data_object"}
                         </span>
                         <div className="flex flex-col">
                            <span className="font-headline text-lg font-bold text-on-surface uppercase tracking-tight truncate max-w-[250px]">{item.name}</span>
                            <span className="text-[0.6rem] text-on-surface-variant/40 font-black uppercase tracking-[0.3em]">Protocol Success // MESH_UPLINK</span>
                         </div>
                       </div>
                       <span className="text-[0.65rem] font-label font-black text-primary uppercase tracking-widest border border-primary/10 px-4 py-1.5 rounded-full bg-primary/5">{item.time}</span>
                     </div>
                    ))
                  ) : (
                    <div className="py-20 opacity-20 text-center uppercase tracking-widest font-black italic">Awaiting_Initial_Ingestion</div>
                  )}
               </div>
               <div className="absolute -right-24 -bottom-24 w-80 h-80 bg-primary/5 rounded-full blur-[100px] pointer-events-none group-hover:scale-110 transition-transform duration-[3s]"></div>
            </div>

            <div className="bg-black rounded-[2.5rem] p-12 border border-white/5 flex flex-col justify-center items-center text-center group hover:border-error transition-all duration-500 shadow-2xl relative overflow-hidden h-full">
              <span className="label-sm text-on-surface-variant mb-10 uppercase tracking-[0.4em] font-black opacity-30">System Redistributions</span>
              <span className={`text-7xl font-headline font-black ${userData?.deleteCount >= 2 ? "text-error" : "text-on-surface"} tracking-tighter transition-all group-hover:scale-110`}>{userData?.deleteCount || 0}</span>
              <div className="mt-10 flex items-center gap-3 text-on-surface-variant text-[0.65rem] font-black uppercase tracking-widest bg-white/5 px-6 py-2.5 rounded-full border border-white/5">
                <span className="material-symbols-outlined text-base text-error animate-pulse">priority_high</span>
                <span>Purge_Handshake_Active</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
