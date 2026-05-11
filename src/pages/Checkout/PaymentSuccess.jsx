import { Link } from "react-router-dom";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";

export default function PaymentSuccess() {
  return (
    <div className="bg-[#000000] text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="Transaction Finalized" />

      <main className="lg:ml-64 pt-32 px-8 flex flex-col items-center text-center animate-in">
        <div className="w-24 h-24 rounded-full bg-primary/10 border border-primary/40 flex items-center justify-center mb-10 shadow-[0_0_50px_rgba(0,252,154,0.1)]">
           <span className="material-symbols-outlined text-primary text-5xl font-bold">check</span>
        </div>

        <h1 className="font-headline text-6xl font-bold tracking-tighter text-on-surface uppercase mb-4">Transaction Authorized</h1>
        <p className="text-on-surface-variant font-light text-lg mb-16 opacity-60">Elite status active. All system restrictions have been lifted.</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl w-full mb-6">
           <div className="bg-black p-8 rounded-2xl border border-white/5 text-left">
              <span className="text-[0.6rem] font-black text-primary tracking-widest uppercase mb-6 block opacity-60">Receipt Summary</span>
              <div className="space-y-4">
                 <div className="flex justify-between items-center">
                    <span className="text-[0.65rem] font-bold text-on-surface-variant/40 uppercase tracking-widest">Network ID</span>
                    <span className="font-headline font-bold text-on-surface tracking-widest">TX-9902-X</span>
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-[0.65rem] font-bold text-on-surface-variant/40 uppercase tracking-widest">Gateway</span>
                    <span className="font-headline font-bold text-on-surface tracking-widest uppercase">Encrypted_SSL</span>
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-[0.65rem] font-bold text-on-surface-variant/40 uppercase tracking-widest">Timestamp</span>
                    <span className="font-headline font-bold text-on-surface tracking-widest">2024.05.12 14:02</span>
                 </div>
              </div>
           </div>

           <div className="bg-black p-8 rounded-2xl border border-white/5 text-left relative overflow-hidden">
              <span className="text-[0.6rem] font-black text-primary tracking-widest uppercase mb-6 block opacity-60">Tier Status</span>
              <h4 className="font-headline text-4xl font-black text-primary tracking-tighter mb-8 drop-shadow-[0_0_15px_rgba(0,252,154,0.3)]">ELITE_NODE</h4>
              <div className="flex items-center gap-2">
                 <div className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse shadow-[0_0_8px_#6bff8f]"></div>
                 <span className="text-[0.6rem] font-black text-secondary tracking-widest uppercase">Active Everywhere</span>
              </div>
           </div>
        </div>

        <div className="max-w-2xl w-full bg-black p-6 rounded-2xl border border-white/5 flex items-center justify-between mb-12">
            <div className="flex items-center gap-6">
               <div className="w-12 h-12 rounded-xl bg-primary/5 flex items-center justify-center border border-primary/10">
                  <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>gpp_good</span>
               </div>
               <div className="text-left">
                  <h5 className="font-headline text-sm font-bold text-on-surface uppercase">Security Clearance</h5>
                  <p className="text-[0.65rem] text-on-surface-variant/40 font-black uppercase tracking-widest">Level 4 — Maximum Access Granted</p>
               </div>
            </div>
            <span className="material-symbols-outlined text-white/5">verified</span>
        </div>

        <Link to="/dashboard" className="px-12 py-5 bg-primary text-[#00643a] font-headline font-black text-xs tracking-[0.3em] uppercase rounded-2xl shadow-[0_20px_40px_rgba(0,255,156,0.2)] hover:scale-105 active:scale-95 transition-all flex items-center gap-4 group">
            Access Dashboard
            <span className="material-symbols-outlined text-lg group-hover:translate-x-1 transition-transform">arrow_forward</span>
        </Link>
        <button className="mt-8 text-on-surface-variant/40 text-[0.6rem] font-black tracking-widest uppercase hover:text-on-surface transition-colors">
            Save Confirmation (PDF)
        </button>
      </main>
    </div>
  );
}
