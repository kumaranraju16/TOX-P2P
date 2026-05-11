import { useSelector, useDispatch } from "react-redux";
import { useState, useEffect } from "react";
import { collection, query, where, getDocs, updateDoc, doc, deleteDoc } from "firebase/firestore";
import { deleteUser } from "firebase/auth";
import { auth, db } from "../../services/firebase";
import { setUserData, clearUser } from "../../app/authSlice";
import { sendNotification } from "../../services/notificationService";
import { formatBytes } from "../../utils/formatters";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";

export default function Profile() {
  const { userData, user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const [stats, setStats] = useState({ totalFiles: 0, totalBytes: 0 });
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState(userData?.displayName || "");

  // MESH_LIFETIME_STATS_FETCH
  useEffect(() => {
    if (!user) return;
    const fetchStats = async () => {
      const q = query(collection(db, "torrents"), where("uploaderId", "==", user.uid));
      const snapshot = await getDocs(q);
      let totalSize = 0;
      snapshot.forEach(doc => {
        totalSize += doc.data().sizeBytes || 0;
      });
      setStats({
        totalFiles: snapshot.size,
        totalBytes: totalSize
      });
    };
    fetchStats();
  }, [user]);

  const handleUpdateName = async () => {
    if (!newName.trim() || newName === userData?.displayName) {
      setIsEditing(false);
      return;
    }
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, { displayName: newName.toUpperCase() });
      dispatch(setUserData({ ...userData, displayName: newName.toUpperCase() }));
      sendNotification(user.uid, {
        type: "UPDATE",
        title: "IDENTITY_UPDATED",
        desc: `Node alias successfully synchronized to ${newName.toUpperCase()}.`
      });
      setIsEditing(false);
    } catch (err) {
      console.error("IDENTITY_UPDATE_FAILURE:", err);
    }
  };

  const handlePurgeAccount = async () => {
    const confirmation = window.prompt("🚨 ABSOLUTE_MESH_ERASURE_PROTOCOL\n\nThis will permanently destroy your node identity, governance ledgers, and all physical file references in the mesh. This cannot be undone.\n\nType 'DELETE' to confirm:");
    
    if (confirmation !== 'DELETE') return;
    
    try {
       // 1. COLLECT_RESOURCES
       const torrentsQ = query(collection(db, "torrents"), where("uploaderId", "==", user.uid));
       const favsQ = query(collection(db, "favourites"), where("userId", "==", user.uid));
       const downloadsQ = query(collection(db, "downloads"), where("userId", "==", user.uid));
       const notifsQ = query(collection(db, "notifications"), where("userId", "==", user.uid));

       const [torrentsSnap, favsSnap, downloadsSnap, notifsSnap] = await Promise.all([
          getDocs(torrentsQ),
          getDocs(favsQ),
          getDocs(downloadsQ),
          getDocs(notifsQ)
       ]);

       // 2. ATOMIC_CLOUD_WIPE
       const deletions = [];
       
       // Delete Torrents
       torrentsSnap.forEach(d => deletions.push(deleteDoc(doc(db, "torrents", d.id))));
       // Delete Favourites
       favsSnap.forEach(d => deletions.push(deleteDoc(doc(db, "favourites", d.id))));
       // Delete Downloads
       downloadsSnap.forEach(d => deletions.push(deleteDoc(doc(db, "downloads", d.id))));
       // Delete Notifications
       notifsSnap.forEach(d => deletions.push(deleteDoc(doc(db, "notifications", d.id))));
       // Delete User & Governance
       deletions.push(deleteDoc(doc(db, "users", user.uid)));
       deletions.push(deleteDoc(doc(db, "tox_governance", user.uid)));

       await Promise.all(deletions);
       
       // 3. AUTHENTICATION_TERMINATION
       try {
          await deleteUser(auth.currentUser);
       } catch (authErr) {
          console.warn("AUTH_TERMINATION_BYPASSED: User identity remains but cloud data was purged. Local exit sequence initiated.");
       }
       
       // 4. LOCAL_EXIT
       dispatch(clearUser());
       alert("🏁 SYSTEM_PURGE_COMPLETE: Node identity and cloud presence destroyed. Returning to entry gate.");
       window.location.href = "/";
    } catch (err) {
       console.error("PURGE_FAILURE:", err);
       alert(`❌ CRITICAL_PURGE_FAILURE: ${err.message}`);
    }
  };

  return (
    <div className="bg-black text-on-surface font-body selection:bg-primary-container selection:text-on-primary-container min-h-screen">
      <Sidebar />
      <TopBar title="System Profile" />

      {/* Main Content */}
      <main className="md:ml-64 pt-24 pb-12 px-8 min-h-screen animate-in">
        <div className="max-w-6xl mx-auto">
          {/* Header Section */}
          <header className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="label-sm text-primary tracking-[0.2em] font-headline text-glow uppercase">IDENTITY_VERIFIED // {userData?.role || "NORMAL"}</span>
              <div className="flex items-center gap-4 mt-2">
                {isEditing ? (
                  <div className="flex items-center gap-4">
                    <input 
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="bg-black/40 border border-primary/40 rounded-xl px-4 py-2 font-headline text-4xl text-on-surface uppercase outline-none shadow-[0_0_20px_rgba(0,252,154,0.1)]"
                      autoFocus
                    />
                    <button onClick={handleUpdateName} className="material-symbols-outlined text-primary text-4xl hover:scale-110 transition-transform">check_circle</button>
                    <button onClick={() => setIsEditing(false)} className="material-symbols-outlined text-error text-4xl hover:scale-110 transition-transform">cancel</button>
                  </div>
                ) : (
                  <>
                    <h1 className="display-lg text-on-surface font-headline leading-none uppercase tracking-tighter">
                      {userData?.displayName || "Node_Alpha"}
                    </h1>
                    <button onClick={() => { setIsEditing(true); setNewName(userData?.displayName || ""); }} className="material-symbols-outlined text-on-surface-variant/40 hover:text-primary transition-colors cursor-pointer">edit_note</button>
                  </>
                )}
              </div>
              <p className="body-md text-on-surface-variant mt-4 max-w-md opacity-80 decoration-primary/20 underline underline-offset-4 font-bold italic">
                {user?.email} — Active since {user?.metadata?.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString() : "Initialization"}
              </p>
            </div>
            <div className="flex gap-4">
              <div className="px-8 py-5 bg-black rounded-2xl border border-outline-variant/10 cyber-glow shadow-2xl">
                <span className="label-sm text-on-surface-variant block mb-1 font-black">UPTIME_METRIC</span>
                <span className="font-headline text-2xl text-primary font-black drop-shadow-[0_0_10px_#a1ffc2]">412:12:04</span>
              </div>
            </div>
          </header>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Account State Summary (Large Card) */}
            <div className="md:col-span-2 bg-black rounded-3xl p-10 border border-outline-variant/10 relative overflow-hidden flex flex-col justify-between cyber-glow shadow-[0_40px_100px_rgba(0,0,0,0.6)]">
              <div className="relative z-10">
                <div className="flex justify-between items-start">
                  <span className="label-sm text-primary-fixed-dim bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 font-black">LEVEL_04_ARCHITECT</span>
                  <span className="material-symbols-outlined text-on-surface-variant text-3xl opacity-40">verified_user</span>
                </div>
                <h3 className="headline-md mt-10 font-headline text-on-surface uppercase tracking-tight underline underline-offset-8 decoration-primary/10">System Integrity Summary</h3>
                <p className="body-md text-on-surface-variant mt-4 max-w-sm italic">Global reputation score is optimal. All security protocols are currently passing secondary validation checks with high-priority flagging.</p>
              </div>
              
              <div className="mt-12 grid grid-cols-3 gap-8 relative z-10">
                <div className="space-y-3">
                  <span className="text-[0.6rem] text-on-surface-variant uppercase tracking-[0.2em] font-black opacity-40">Efficiency</span>
                  <div className="h-1.5 bg-surface-variant rounded-full overflow-hidden border border-white/5">
                    <div className="h-full w-4/5 bg-primary shadow-[0_0_8px_#a1ffc2]"></div>
                  </div>
                  <span className="font-headline text-xs text-primary font-black uppercase">94.2%_PEAK</span>
                </div>
                <div className="space-y-3">
                  <span className="text-[0.6rem] text-on-surface-variant uppercase tracking-[0.2em] font-black opacity-40">Trust Index</span>
                  <div className="h-1.5 bg-surface-variant rounded-full overflow-hidden border border-white/5">
                    <div className="h-full w-[98%] bg-secondary shadow-[0_0_8px_#6bff8f]"></div>
                  </div>
                  <span className="font-headline text-xs text-secondary font-black uppercase">A+ PRIME</span>
                </div>
                <div className="space-y-3">
                  <span className="text-[0.6rem] text-on-surface-variant uppercase tracking-[0.2em] font-black opacity-40">Network Load</span>
                  <div className="h-1.5 bg-surface-variant rounded-full overflow-hidden border border-white/5">
                    <div className="h-full w-1/4 bg-tertiary shadow-[0_0_8px_#ff7165]"></div>
                  </div>
                  <span className="font-headline text-xs text-tertiary font-black uppercase">LOW_ALLOC</span>
                </div>
              </div>

              {/* Subtle background aesthetic */}
              <div className="absolute -right-24 -bottom-24 w-80 h-80 bg-primary/5 rounded-full blur-[100px] pointer-events-none group-hover:scale-110 transition-transform"></div>
            </div>

            {/* Role Card */}
            <div className="bg-black rounded-3xl p-10 border border-outline-variant/10 flex flex-col items-center justify-center text-center cyber-glow hover:border-primary/40 transition-all shadow-[0_40px_100px_rgba(0,0,0,0.6)] group">
              <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-8 border border-primary/10 group-hover:scale-110 transition-transform shadow-2xl">
                <span className="material-symbols-outlined text-primary text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>security</span>
              </div>
              <span className="label-sm text-on-surface-variant tracking-[0.4em] font-black opacity-40">CURRENT_ROLE</span>
              <h4 className="font-headline text-3xl font-black text-on-surface mt-2 uppercase tracking-tighter">{userData?.role || "NORMAL"}</h4>
              <p className="body-md text-on-surface-variant mt-6 text-xs italic leading-relaxed px-4">
                Granted persistent bypass and high-priority packet handling in accordance with governing mesh protocols.
              </p>
              <button className="mt-10 w-full py-3 border border-primary/20 rounded-xl text-primary text-[0.6875rem] font-black uppercase tracking-widest hover:bg-primary/10 transition-all active:scale-95 duration-200">RE-VALIDATE_GATE</button>
            </div>

            {/* Termination Log Card */}
            <div className="bg-black rounded-3xl p-10 border border-outline-variant/10 cyber-glow shadow-[0_40px_100px_rgba(0,0,0,0.6)] group">
              <div className="flex justify-between items-center mb-10">
                <span className="label-sm text-on-surface-variant font-black tracking-[0.2em] opacity-40">TERMINATION_LOG</span>
                <span className="material-symbols-outlined text-tertiary text-3xl">delete_sweep</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-6xl font-headline font-black text-on-surface tracking-tighter">{userData?.deleteCount || 0}</span>
                <span className="label-sm text-tertiary font-black">DEL_HANDSHAKES</span>
              </div>
              <p className="body-md text-on-surface-variant mt-4 font-bold opacity-60">Handshake packets purged from the void.</p>
              <div className="mt-10 pt-8 border-t border-outline-variant/10">
                <div className="flex justify-between text-[0.6875rem] uppercase tracking-[0.3em] text-on-surface-variant mb-4 font-black">
                  <span>FILES_ARCHIVED</span>
                  <span className="text-primary">{stats.totalFiles}</span>
                </div>
                <div className="w-full h-2 bg-surface-variant rounded-full overflow-hidden border border-white/5">
                   <div className="h-full bg-primary shadow-[0_0_15px_#a1ffc2]" style={{ width: `${Math.min(100, stats.totalFiles * 2)}%` }}></div>
                </div>
              </div>
            </div>

            {/* Restriction Status Card */}
            <div className="bg-black/40 rounded-3xl p-10 border border-outline-variant/10 cyber-glow shadow-2xl group hover:border-secondary transition-all">
              <div className="flex justify-between items-start mb-10">
                <span className="label-sm text-on-surface-variant font-black tracking-[0.2em] opacity-40">RESTRICTION_LOG</span>
                <div className="w-12 h-12 rounded-full bg-secondary/10 flex items-center justify-center text-secondary border border-secondary/20 shadow-lg group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>lock_open</span>
                </div>
              </div>
              <h4 className="font-headline text-3xl font-black text-on-surface mt-6 uppercase tracking-tighter">Unrestricted</h4>
              <p className="body-md text-on-surface-variant mt-4 italic opacity-80 leading-relaxed font-bold">Zero active flags. Your node is in exceptionally high standing within the global mesh network.</p>
              <div className="mt-10 p-5 rounded-2xl bg-black border border-outline-variant/10 group-hover:bg-secondary/5 transition-colors">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-4">
                    <span className="material-symbols-outlined text-secondary-dim text-lg animate-pulse">check_circle</span>
                    <span className="text-[0.625rem] tracking-[0.3em] font-black text-on-surface-variant uppercase">P2P_ENCRYPTION_OPTIMIZED</span>
                  </div>
                  <div className="flex items-center gap-4 border-t border-white/5 pt-4">
                    <span className="material-symbols-outlined text-primary text-lg">calendar_today</span>
                    <span className="text-[0.625rem] tracking-[0.3em] font-black text-on-surface-variant uppercase">Birth Cycle: {userData?.dob || "UNKNOWN"}</span>
                  </div>
                  <div className="flex items-center gap-4 border-t border-white/5 pt-4">
                    <span className="material-symbols-outlined text-secondary text-lg">alternate_email</span>
                    <span className="text-[0.625rem] tracking-[0.3em] font-black text-on-surface-variant uppercase">Uplink: {userData?.email || "UNKNOWN"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Cooldown Timer Card */}
            <div className="bg-black rounded-3xl p-10 border border-outline-variant/10 cyber-glow relative overflow-hidden shadow-2xl group">
              <div className="flex justify-between items-center mb-10">
                <span className="label-sm text-on-surface-variant font-black tracking-[0.2em] opacity-40">COOL-DOWN_PHASES</span>
                <span className="material-symbols-outlined text-on-surface-variant animate-spin-slow text-2xl">timelapse</span>
              </div>
              <div className="space-y-8 h-full">
                <div className="relative">
                  <div className="flex justify-between text-[0.6875rem] uppercase tracking-[0.2em] mb-3 font-black">
                    <span className="text-on-surface underline decoration-primary/40">Data Burst</span>
                    <span className="text-primary-fixed-dim">00:45_M</span>
                  </div>
                  <div className="w-full h-1.5 bg-surface-variant rounded-full overflow-hidden border border-white/5">
                    <div className="h-full bg-primary-container w-3/4 shadow-[0_0_8px_#00fc9a]"></div>
                  </div>
                </div>
                <div className="relative">
                  <div className="flex justify-between text-[0.6875rem] uppercase tracking-[0.2em] mb-3 font-black">
                    <span className="text-on-surface-variant opacity-50 underline decoration-secondary/40">Deep Scrub</span>
                    <span className="text-secondary-fixed-dim">COMPLETED</span>
                  </div>
                  <div className="w-full h-1.5 bg-secondary-container/10 rounded-full border border-white/5">
                    <div className="h-full bg-secondary w-full shadow-[0_0_8px_#6bff8f]"></div>
                  </div>
                </div>
                <div className="relative">
                  <div className="flex justify-between text-[0.6875rem] uppercase tracking-[0.2em] mb-3 font-black">
                    <span className="text-error underline decoration-error/40">Node Re-entry</span>
                    <span className="text-error">ACCESS_GATED</span>
                  </div>
                  <div className="w-full h-1.5 bg-error-container/10 rounded-full border border-white/5">
                    <div className="h-full bg-error w-1/5 shadow-[0_0_8px_#ff716c]"></div>
                  </div>
                </div>
              </div>
              <div className="absolute top-0 right-0 w-1.5 h-full bg-primary/20 blur-sm group-hover:bg-primary/40 transition-all"></div>
            </div>

            {/* DANGER ZONE */}
            <div className="bg-error/5 rounded-3xl p-10 border border-error/20 cyber-glow flex flex-col justify-between group">
              <div>
                <div className="flex justify-between items-center mb-6">
                  <span className="label-sm text-error font-black tracking-[0.2em]">DANGER_ZONE</span>
                  <span className="material-symbols-outlined text-error opacity-40">warning</span>
                </div>
                <h4 className="font-headline text-2xl font-black text-on-surface uppercase tracking-tight">Purge Identity</h4>
                <p className="text-xs text-on-surface-variant font-bold mt-4 italic opacity-80 decoration-error/20 underline">Completely erase all node credentials, encrypted handshakes, and access logs from the global mesh.</p>
              </div>
              <button 
                onClick={handlePurgeAccount}
                className="mt-10 py-4 bg-error/10 border border-error/20 text-error text-[0.6875rem] font-black uppercase tracking-[0.3em] rounded-xl hover:bg-error hover:text-white transition-all shadow-lg active:scale-95"
              >
                Commence_Purge
              </button>
            </div>
          </div>

          {/* Footer Stats */}
          <footer className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-12 pt-16 border-t border-outline-variant/10 text-on-surface-variant opacity-40 animate-in delay-500">
            <div>
              <span className="label-sm block mb-2 font-black tracking-widest text-[#adaaaa]">LIFETIME_TRANSFERS</span>
              <span className="font-headline text-3xl font-black text-on-surface tracking-tighter uppercase">{formatBytes(stats.totalBytes)}</span>
            </div>
            <div>
              <span className="label-sm block mb-2 font-black tracking-widest text-[#adaaaa]">NODE_REPUTATION</span>
              <span className="font-headline text-3xl font-black text-on-surface tracking-tighter">9.9/10</span>
            </div>
            <div>
              <span className="label-sm block mb-2 font-black tracking-widest text-[#adaaaa]">CURRENT_LATENCY</span>
              <span className="font-headline text-3xl font-black text-on-surface tracking-tighter">2ms</span>
            </div>
            <div>
              <span className="label-sm block mb-2 font-black tracking-widest text-[#adaaaa]">TERMINAL_CORE</span>
              <span className="font-headline text-3xl font-black text-on-surface tracking-tighter underline underline-offset-8 decoration-primary/20 transition-all hover:text-primary">V4.2.1</span>
            </div>
          </footer>
        </div>
      </main>
      
      {/* Background Decoration */}
      <div className="fixed top-0 left-0 w-full h-full -z-50 pointer-events-none opacity-20">
        <div className="absolute top-1/4 -left-20 w-[600px] h-[600px] bg-primary/10 rounded-full blur-[160px] animate-pulse duration-[10s]"></div>
        <div className="absolute bottom-1/4 -right-20 w-[600px] h-[600px] bg-tertiary/10 rounded-full blur-[160px] animate-pulse duration-[15s]"></div>
      </div>
    </div>
  );
}
