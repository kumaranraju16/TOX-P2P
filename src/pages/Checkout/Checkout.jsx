import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import Sidebar from "../../components/Sidebar/Sidebar";
import TopBar from "../../components/TopBar/TopBar";
import { sendNotification } from "../../services/notificationService";
import { BASE_URL } from "../../config";

export default function Checkout() {
  const { user } = useSelector((state) => state.auth);
  const [upiId, setUpiId] = useState("");
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const navigate = useNavigate();

  const handleAuthorize = async () => {
    setIsAuthorizing(true);
    
    try {
      // 1. Create order on the server
      const res = await fetch(`${BASE_URL}/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid })
      });

      const data = await res.json();
      
      if (!data.orderId) throw new Error("Order creation failed on server.");

      // 2. Open Razorpay options
      const options = {
        key: data.key,
        amount: data.amount,
        currency: "INR",
        name: "TOX - Torrent Orchestra Xchange",
        description: "Premium Identity Upgrade v4",
        order_id: data.orderId,
        theme: {
          color: "#00fc9a"
        },
        handler: async function (response) {
          // 3. SECURE VERIFICATION (Call custom backend, backend tests signature)
          try {
            const verifyRes = await fetch(`${BASE_URL}/verify-payment`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...response,
                userId: user.uid
              })
            });
            const verifyData = await verifyRes.json();
            
            if (verifyData.success) {
              // Note: A real app uses Firebase Admin on the backend to do this safely.
              // We are issuing it from here for local demonstration flow, since the backend allowed it.
              const userRef = doc(db, "users", user.uid);
              await updateDoc(userRef, {
                  plan: "premium",
                  role: "Elite",
                  cooldownEnd: 0,
                  limitReached: false,
                  restrictedUntil: 0
              });

              sendNotification(user.uid, {
                type: "UPDATE",
                title: "ELITE_STATUS_ACTIVE",
                desc: "Payment verified. Neural bandwidth restrictions have been permanently lifted."
              });

              setIsAuthorizing(false);
              navigate("/payment-success");
            } else {
              throw new Error("Signature verification failed.");
            }
          } catch(err) {
            console.error("Verification failed", err);
            setIsAuthorizing(false);
            navigate("/payment-error");
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function(response) {
         console.error("Payment failure", response.error);
         setIsAuthorizing(false);
         navigate("/payment-error");
      });
      rzp.open();
      
    } catch (err) {
      console.error(err);
      setIsAuthorizing(false);
      navigate("/payment-error");
    }
  };

  return (
    <div className="bg-surface-container-lowest text-on-surface font-body min-h-screen">
      <Sidebar />
      <TopBar title="Secure Checkout v4.0" />

      <main className="lg:ml-64 pt-24 px-8 pb-12 min-h-screen animate-in">
        <header className="mb-12 relative flex justify-between items-end">
          <div>
            <span className="font-label text-primary text-[0.6rem] tracking-[0.3em] uppercase mb-2 block font-black opacity-60">SECURE CHECKOUT V4.0</span>
            <h1 className="font-headline text-6xl font-bold tracking-tighter text-on-surface uppercase leading-none">
              Upgrade to <span className="text-primary italic">Elite Protocol</span>
            </h1>
            <p className="body-md text-on-surface-variant max-w-xl mt-4 font-light opacity-60 leading-relaxed">
              Unlock hyper-threaded processing, advanced neural encryption, and priority node access. Your transaction is protected by TOX-Grade security.
            </p>
          </div>
          <div className="text-right hidden md:block">
             <div className="flex items-center gap-2 px-4 py-2 bg-primary/5 border border-primary/20 rounded-full">
               <div className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_10px_#00fc9a]"></div>
               <span className="text-[0.6rem] font-black text-primary tracking-[0.2em] uppercase">STATUS // SECURE_TUNNEL_ACTIVE</span>
             </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          
          {/* LEFT COLUMN: Payment Methods */}
          <div className="lg:col-span-7 space-y-8">
            
            {/* QR SCAN CARD */}
            <section className="bg-black rounded-3xl p-10 border border-outline-variant/10 shadow-2xl relative overflow-hidden group">
               <div className="flex justify-between items-center mb-10">
                 <div className="flex items-center gap-4">
                    <span className="material-symbols-outlined text-primary text-3xl">qr_code_2</span>
                    <h3 className="font-headline text-2xl font-bold uppercase tracking-tight">Scan QR Code</h3>
                 </div>
                 <span className="text-[0.55rem] font-black tracking-widest uppercase bg-white/5 px-3 py-1 rounded-full border border-white/5 opacity-40">Recommended</span>
               </div>
               
               <div className="flex flex-col md:flex-row gap-10 items-center">
                 <div className="relative p-3 bg-white rounded-3xl group-hover:scale-105 transition-transform duration-700 shadow-[0_0_40px_rgba(255,255,255,0.05)] cursor-pointer" onClick={handleAuthorize}>
                    <img 
                      src="https://lh3.googleusercontent.com/aida-public/AB6AXuDt8-9tK4y_D0S8S6Z-7D_rY7A8W-y8X8V0v8_8L0v8R8U8I8O0u6W_8v0v0R"
                      alt="Payment QR" 
                      className="w-48 h-48 object-cover rounded-xl grayscale hover:grayscale-0 transition-all duration-500"
                    />
                    <div className="absolute inset-0 border-4 border-primary/20 rounded-3xl pointer-events-none"></div>
                 </div>
                 
                 <div className="flex-1 space-y-6">
                    <h4 className="text-[0.6rem] font-black text-on-surface-variant tracking-[0.3em] uppercase opacity-40 mb-6">Instructions</h4>
                    {[
                      { num: "01.", text: "Open your mobile crypto or banking terminal" },
                      { num: "02.", text: "Focus lens on the encrypted QR signature" },
                      { num: "03.", text: "Confirm the ₹99.00 authorization request" }
                    ].map(step => (
                      <div key={step.num} className="flex gap-4 items-start">
                        <span className="font-headline text-primary font-bold text-sm">{step.num}</span>
                        <p className="text-on-surface-variant font-light text-sm tracking-wide">{step.text}</p>
                      </div>
                    ))}
                 </div>
               </div>
            </section>

            {/* UPI CARD */}
            <section className="bg-black rounded-3xl p-10 border border-outline-variant/10 shadow-2xl relative">
              <div className="flex items-center gap-4 mb-8">
                  <span className="material-symbols-outlined text-secondary text-3xl">account_balance_wallet</span>
                  <h3 className="font-headline text-2xl font-bold uppercase tracking-tight">Pay via UPI</h3>
              </div>
              <p className="text-on-surface-variant/60 text-xs font-bold uppercase tracking-widest mb-10 leading-relaxed">Direct transfer through Unified Payments Interface</p>
              
              <div className="space-y-8">
                <div className="relative group">
                  <label className="absolute -top-3 left-6 px-2 bg-surface-container-low text-[0.6rem] font-black text-primary tracking-widest uppercase z-10">VPA / UPI ID</label>
                  <input 
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full bg-black/40 border border-outline-variant/20 rounded-2xl p-6 font-headline text-lg tracking-[0.2em] focus:border-primary/60 outline-none transition-all placeholder:text-on-surface-variant/10 text-on-surface"
                    placeholder="yourname@bank"
                  />
                  <div className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    <span className="text-[0.6rem] font-black text-secondary tracking-widest uppercase opacity-40">SYSTEM_VERIFIED</span>
                    <span className="material-symbols-outlined text-secondary text-sm">verified</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-4">
                  {["G-PAY", "PHONEPE", "PAYTM"].map(app => (
                    <button key={app} onClick={handleAuthorize} className="px-8 py-3.5 bg-white/5 border border-white/5 rounded-xl text-[0.6rem] font-black tracking-widest text-on-surface-variant hover:text-primary hover:border-primary/20 transition-all uppercase">
                      {app}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Order Summary */}
          <div className="lg:col-span-5">
            <section className="bg-black rounded-3xl p-10 border border-outline-variant/10 shadow-[0_40px_100px_rgba(0,0,0,0.6)] sticky top-32">
              <div className="flex justify-between items-center mb-12">
                 <h3 className="font-headline text-3xl font-bold uppercase tracking-tighter">Order Summary</h3>
                 <span className="material-symbols-outlined text-on-surface-variant/40">receipt_long</span>
              </div>

              <div className="space-y-8 mb-12">
                <div className="flex justify-between items-start">
                   <div>
                      <h4 className="text-on-surface font-headline font-bold text-xl uppercase mb-1">Protocol: Elite</h4>
                      <p className="text-on-surface-variant/40 text-[0.65rem] font-black uppercase tracking-widest">Full system override capabilities</p>
                   </div>
                   <span className="text-primary font-headline font-bold text-2xl drop-shadow-[0_0_10px_rgba(0,252,156,0.3)]">₹99.00/mo</span>
                </div>

                <div className="space-y-4 border-t border-white/5 pt-8">
                   {[
                     { label: "Network Fee", val: "₹0.00" },
                     { label: "Cloud Storage (Unlimited)", val: "Included", highlight: true },
                     { label: "Priority Node Route", val: "Active", highlight: true },
                     { label: "Autopay Acceptance", val: "Enabled", highlight: true }
                   ].map(row => (
                    <div key={row.label} className="flex justify-between text-sm">
                      <span className="text-on-surface-variant/60 font-bold uppercase tracking-widest text-[0.625rem]">{row.label}</span>
                      <span className={`font-headline font-bold ${row.highlight ? "text-secondary" : "text-on-surface-variant"}`}>{row.val}</span>
                    </div>
                   ))}
                </div>
              </div>

              <div className="flex justify-between items-end mb-12 border-t border-white/5 pt-8">
                 <h4 className="font-headline text-3xl font-bold uppercase tracking-tighter">Total Due</h4>
                 <div className="text-right">
                    <span className="text-primary font-headline font-extrabold text-5xl tracking-tighter block mb-2 drop-shadow-[0_0_10px_rgba(0,252,156,0.5)]">₹99.00</span>
                    <span className="text-[0.6rem] font-black text-on-surface-variant tracking-widest uppercase opacity-40">BILLED MONTHLY</span>
                 </div>
              </div>

              <button 
                onClick={handleAuthorize}
                disabled={isAuthorizing}
                className="w-full py-6 bg-primary text-[#00643a] font-headline font-black text-lg tracking-[0.3em] uppercase rounded-2xl shadow-[0_20px_50px_rgba(0,255,156,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-4 group disabled:opacity-50 disabled:grayscale"
              >
                 {isAuthorizing ? "Commencing Secure Handshake..." : "Authorize Transaction"}
                 {!isAuthorizing && <span className="material-symbols-outlined text-2xl group-hover:rotate-12 transition-transform">lock_open</span>}
              </button>

              <div className="mt-10 flex flex-col items-center gap-6 opacity-30">
                <div className="flex gap-10">
                   <span className="material-symbols-outlined text-3xl">verified_user</span>
                   <span className="material-symbols-outlined text-3xl">security</span>
                   <span className="material-symbols-outlined text-3xl">vpn_key</span>
                </div>
                <p className="text-[0.55rem] font-black text-center text-on-surface-variant uppercase tracking-[0.2em] leading-relaxed max-w-xs">
                  By clicking authorize, you initiate an immutable handshake on the TOX network. Transactions are finalized within 12 network pulses.
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
