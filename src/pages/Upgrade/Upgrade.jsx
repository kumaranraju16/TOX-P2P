import { useSelector, useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { updateUserData } from "../../app/authSlice";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";

export default function Upgrade() {
  const { userData, user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const handleUpgrade = async () => {
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, { role: "PREMIUM" });
      dispatch(updateUserData({ role: "PREMIUM" }));
      alert("System Protocol Upgraded to PREMIUM. All mesh restrictions lifted.");
    } catch (err) {
      alert("Upgrade failed: " + err.message);
    }
  };

  return (
    <div className="bg-surface-container-lowest text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="Unlock Freedom" />

      <main className="md:ml-64 pt-24 pb-12 px-8 min-h-screen flex items-center justify-center relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[160px] pointer-events-none"></div>

        <div className="max-w-4xl w-full z-10 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="font-label text-primary tracking-[0.2em] text-[0.6875rem] uppercase mb-4 block">System_Optimization_Upgrade</span>
            <h1 className="font-headline text-5xl md:text-6xl font-bold tracking-tight text-on-surface uppercase mb-6 leading-tight">
              Unlock the <span className="text-primary italic">Mesh.</span>
            </h1>
            <p className="text-on-surface-variant text-lg leading-relaxed mb-10 max-w-md font-light italic">
              "Freedom is not just the absence of limits, but the presence of power to overcome them."
              Upgrade your terminal to bypass all mesh governance and cooldown protocols.
            </p>

            <ul className="space-y-6">
              {[
                { icon: "infinite", title: "Unlimited Storage", desc: "Bypass the 48h upload cooldown. Store any volume, any time." },
                { icon: "timer_off", title: "Zero Download Cooldowns", desc: "No 20h file locks. Transfer freely across all nodes instantly." },
                { icon: "verified_user", title: "Max Bandwidth", desc: "Access priority P2P nodes with no restriction on active downloads." }
              ].map((feature) => (
                <li key={feature.title} className="flex gap-4">
                  <span className="material-symbols-outlined text-primary">{feature.icon}</span>
                  <div>
                    <h4 className="font-headline font-bold text-sm uppercase tracking-widest">{feature.title}</h4>
                    <p className="text-on-surface-variant text-xs mt-1">{feature.desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-black border border-outline-variant/20 rounded-[2.5rem] p-12 shadow-[0_40px_100px_rgba(0,0,0,0.8)] relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-50"></div>

            <div className="relative z-10 text-center">
              <span className="font-label text-on-surface-variant text-[0.6rem] uppercase tracking-widest block mb-4">Single Node Authorization</span>
              <div className="flex items-baseline justify-center gap-2 mb-12">
                <span className="font-headline text-6xl font-bold text-on-surface">₹99</span>
                <span className="font-label text-on-surface-variant text-sm uppercase tracking-widest">/ Month</span>
              </div>

              <div className="space-y-4 mb-12">
                <div className="p-4 rounded-2xl bg-black border border-outline-variant/10 flex items-center justify-between text-left group-hover:border-primary/20 transition-all">
                  <div>
                    <p className="font-headline font-bold text-xs uppercase tracking-widest">Priority Bandwidth</p>
                    <p className="text-on-surface-variant text-[0.625rem]">Allocated Node Slot: #0421-Prime</p>
                  </div>
                  <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
                </div>
                <div className="p-4 rounded-2xl bg-black border border-outline-variant/10 flex items-center justify-between text-left group-hover:border-primary/20 transition-all">
                  <div>
                    <p className="font-headline font-bold text-xs uppercase tracking-widest">Mesh Shielding</p>
                    <p className="text-on-surface-variant text-[0.625rem]">Zero Identity Retention Logs</p>
                  </div>
                  <span className="material-symbols-outlined text-primary">security</span>
                </div>
              </div>

              {userData?.role === "PREMIUM" ? (
                <div className="w-full py-5 bg-primary/10 border border-primary/20 rounded-2xl text-primary font-headline font-bold text-sm tracking-widest uppercase flex items-center justify-center gap-3">
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>diamond</span>
                  Protocol Already Active
                </div>
              ) : (
                <Link 
                  to="/checkout"
                  className="w-full bg-[#00FF9C] text-[#00643a] font-['Space_Grotesk'] font-bold py-5 rounded-2xl text-[0.875rem] uppercase tracking-[20%] hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_20px_40px_rgba(0,255,156,0.3)] flex items-center justify-center gap-4 group"
                >
                  Authorize System Upgrade
                </Link>
              )}

              <p className="text-on-surface-variant text-[0.6rem] uppercase tracking-[0.2em] mt-8 font-bold opacity-40">
                Cancel any time / Manual mesh override available
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
