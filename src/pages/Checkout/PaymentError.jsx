import { Link } from "react-router-dom";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";

export default function PaymentError() {
  return (
    <div className="bg-[#000000] text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="Transaction Terminated" />

      <main className="lg:ml-64 pt-32 px-8 flex flex-col items-center text-center animate-in">
        <div className="w-24 h-24 rounded-full bg-error/10 border border-error/40 flex items-center justify-center mb-10 shadow-[0_0_50px_rgba(255,113,108,0.1)] relative group">
           <div className="absolute -top-1 -right-1 w-3 h-3 bg-error rounded-full animate-ping"></div>
           <span className="material-symbols-outlined text-error text-5xl font-bold">warning</span>
        </div>

        <span className="text-[0.6rem] font-black text-error tracking-[0.4em] uppercase mb-4 opacity-100">System Response: 402</span>
        <h1 className="font-headline text-6xl font-bold tracking-tighter text-on-surface uppercase mb-6 leading-none">Transaction Terminated</h1>
        <p className="text-on-surface-variant font-light text-lg mb-16 opacity-60 leading-relaxed max-w-xl">
           Payment could not be processed by the gateway. The secure handshake was interrupted by an external authority.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl w-full mb-16">
           <div className="bg-black p-8 rounded-2xl border border-white/5 text-left">
              <span className="text-[0.6rem] font-black text-on-surface-variant/40 tracking-widest uppercase mb-4 block">Error Code</span>
              <h4 className="font-headline text-2xl font-bold text-error tracking-[0.1em] uppercase">ERR_GTW_AUTH_FAIL</h4>
           </div>

           <div className="bg-black p-8 rounded-2xl border border-white/5 text-left">
              <span className="text-[0.6rem] font-black text-on-surface-variant/40 tracking-widest uppercase mb-4 block">Endpoint</span>
              <h4 className="font-headline text-2xl font-bold text-on-surface tracking-[0.1em] uppercase">Payment_Node_04</h4>
           </div>
        </div>

        <Link to="/checkout" className="px-12 py-5 bg-black border border-primary/20 text-primary font-headline font-black text-xs tracking-[0.3em] uppercase rounded-2xl shadow-[0_20px_40px_rgba(0,252,154,0.05)] hover:bg-primary/5 active:scale-95 transition-all flex items-center gap-4 group">
            Retry Transaction
            <span className="material-symbols-outlined text-lg group-hover:rotate-180 transition-transform duration-700 font-black">refresh</span>
        </Link>
        <button className="mt-8 text-on-surface-variant/40 text-[0.6rem] font-black tracking-widest uppercase hover:text-error transition-colors">
            Cancel Operation
        </button>
      </main>
    </div>
  );
}
