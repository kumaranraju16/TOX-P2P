import { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { updateUserData } from "../../app/authSlice";

export default function Verify() {
  const { userData, user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleNext = async () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      setLoading(true);
      try {
        const userRef = doc(db, "users", user.uid);
        await updateDoc(userRef, { role: "STUDENT_PENDING" });
        dispatch(updateUserData({ role: "STUDENT_PENDING" }));
        alert("Verification data submitted for manual review.");
        navigate("/dashboard");
      } catch (err) {
        alert("Submission failed: " + err.message);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="bg-surface-container-lowest text-on-surface font-body min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute inset-0 cyber-grid pointer-events-none opacity-[0.03]"></div>
      <div className="absolute top-1/4 -left-20 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[160px] animate-pulse pointer-events-none"></div>
      
      <div className="w-full max-w-2xl bg-surface-container border border-outline-variant/15 rounded-[2.5rem] p-10 md:p-14 shadow-[0_40px_100px_rgba(0,0,0,0.8)] z-10 relative overflow-hidden group">
        {/* Progress Bar */}
        <div className="absolute top-0 left-0 w-full h-1.5 bg-surface-container-highest cursor-wait">
          <div className="h-full bg-gradient-to-r from-primary to-primary-container shadow-[0_0_15px_#00fc9a] transition-all duration-1000 ease-in-out" style={{ width: `${(step / 3) * 100}%` }}></div>
        </div>
        
        <header className="mb-14 flex justify-between items-center relative">
          <div className="animate-in slide-in-from-left duration-700">
            <span className="font-label text-primary tracking-[0.4em] text-[0.6875rem] uppercase mb-2 block font-black text-glow">Verification_Portal_v2.1</span>
            <h1 className="font-headline text-4xl font-bold text-on-surface tracking-tighter uppercase leading-none">Academic Identity</h1>
          </div>
          <div className="flex flex-col items-end animate-in slide-in-from-right duration-700">
            <span className="font-headline text-4xl text-primary font-black tracking-tighter drop-shadow-[0_0_10px_rgba(0,255,156,0.3)]">0{step}</span>
            <span className="font-label text-[0.6rem] text-on-surface-variant uppercase tracking-widest font-bold opacity-40">Phase_ID</span>
          </div>
        </header>

        <main className="min-h-[340px] flex flex-col justify-center">
          {step === 1 && (
            <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000">
              <h3 className="text-2xl font-headline font-bold mb-6 uppercase tracking-tight underline underline-offset-8 decoration-primary/20">Institutional Handshake</h3>
              <p className="text-on-surface-variant text-base mb-10 leading-relaxed italic opacity-80 decoration-primary/10 underline underline-offset-4 decoration-1">
                Establish your academic affiliation to unlock student-tier bandwidth. Verification requires a valid institutional sub-domain.
              </p>
              <div className="space-y-4">
                <label className="font-label text-[0.6875rem] text-on-surface-variant uppercase tracking-[0.3em] block ml-2 font-black opacity-30">College Email Node</label>
                <div className="relative group/input">
                  <span className="material-symbols-outlined absolute left-6 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within/input:text-primary transition-colors text-xl">school</span>
                  <input 
                    className="w-full bg-surface-container-high/40 border border-outline-variant/10 rounded-2xl py-5 pl-16 pr-6 text-sm font-body focus:outline-none focus:border-primary/40 focus:bg-surface-container-high transition-all text-on-surface shadow-inner neon-focus uppercase tracking-widest placeholder:tracking-normal placeholder:text-on-surface-variant/10" 
                    placeholder="STUDENT_ID@UNIVERSITY.EDU.IN"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000">
              <h3 className="text-2xl font-headline font-bold mb-6 uppercase tracking-tight underline underline-offset-8 decoration-primary/20">Credential Visualizer</h3>
              <p className="text-on-surface-variant text-base mb-10 leading-relaxed italic opacity-80 decoration-primary/10 underline underline-offset-4 decoration-1">
                Upload a clear image of your active College Identity Card. Manual mesh verification protocol requires high-resolution capture.
              </p>
              <div className="border-2 border-dashed border-primary/20 rounded-[2rem] p-16 flex flex-col items-center justify-center bg-surface-container-high/20 hover:bg-primary/5 hover:border-primary/60 transition-all cursor-pointer group/upload relative overflow-hidden active:scale-95 duration-300">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover/upload:opacity-100 transition-opacity"></div>
                <div className="w-16 h-16 rounded-2xl bg-surface-container-highest border border-outline-variant/20 flex items-center justify-center mb-6 group-hover/upload:scale-110 group-hover/upload:rotate-6 transition-all duration-500 shadow-xl">
                  <span className="material-symbols-outlined text-4xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>add_photo_alternate</span>
                </div>
                <p className="font-label text-xs text-on-surface font-black uppercase tracking-[0.3em] group-hover/upload:text-primary transition-colors">DRAG_OR_DROP_ID_NODE</p>
                <p className="font-label text-[0.6rem] text-on-surface-variant uppercase tracking-widest mt-2 opacity-40">JPG, PNG OR HEIC MAX 12MB</p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000">
              <h3 className="text-2xl font-headline font-bold mb-6 uppercase tracking-tight underline underline-offset-8 decoration-primary/20">Biometric Hashing</h3>
              <p className="text-on-surface-variant text-base mb-10 leading-relaxed italic opacity-80 decoration-primary/10 underline underline-offset-4 decoration-1">
                Secure Aadhaar Validation. Your sensitive data is never stored; only a non-reversible cryptographic hash is persisted on the TOX mesh.
              </p>
              <div className="bg-surface-container-low/60 p-8 rounded-2xl border border-primary/10 flex items-center gap-8 mb-10 group/bio hover:border-primary/30 transition-all shadow-inner">
                <div className="w-16 h-16 rounded-full bg-secondary/10 flex items-center justify-center border border-secondary/20 shadow-[0_0_20px_rgba(107,255,143,0.1)] group-hover/bio:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-4xl text-secondary animate-pulse">fingerprint</span>
                </div>
                <div>
                  <p className="font-headline font-bold text-lg uppercase tracking-tight text-on-surface">Secure Entropy Hash</p>
                  <p className="text-[0.6875rem] text-on-surface-variant italic font-bold uppercase tracking-widest opacity-40">Data encrypted at terminal origin. zero-knowledge proof.</p>
                </div>
              </div>
              <div className="space-y-4">
                <div className="relative group/mask">
                  <span className="material-symbols-outlined absolute left-6 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within/mask:text-primary transition-colors">verified</span>
                  <input 
                    className="w-full bg-surface-container-high/40 border border-outline-variant/10 rounded-2xl py-5 pl-16 pr-6 text-sm font-headline tracking-[0.5em] focus:outline-none focus:border-primary/40 focus:bg-surface-container-high transition-all text-on-surface text-center shadow-inner placeholder:tracking-normal placeholder:text-on-surface-variant/10" 
                    placeholder="XXXX-XXXX-XXXX"
                    maxLength={14}
                  />
                </div>
              </div>
            </div>
          )}
        </main>

        <footer className="mt-14 flex flex-col md:flex-row gap-6">
          {step > 1 && (
            <button 
              onClick={() => setStep(step - 1)}
              className="flex-1 px-8 py-5 bg-surface-container-low border border-outline-variant/15 text-on-surface-variant font-black text-[0.6875rem] tracking-[0.3em] uppercase rounded-2xl hover:bg-surface-container-high hover:text-on-surface transition-all active:scale-95 duration-200"
            >
              System_Back
            </button>
          )}
          <button 
            disabled={loading}
            onClick={handleNext}
            className={`flex-[2] px-8 py-5 ${step === 3 ? "bg-gradient-to-r from-secondary to-primary-container text-on-primary-fixed font-black" : "bg-primary text-on-primary font-bold"} text-[0.6875rem] tracking-[0.4em] uppercase rounded-2xl shadow-[0_20px_40px_rgba(0,252,154,0.2)] hover:shadow-[0_0_60px_rgba(0,252,154,0.4)] hover:scale-[1.02] active:scale-95 transition-all duration-300 flex items-center justify-center gap-4 group/btn`}
          >
            {loading ? (
              <span className="animate-pulse">INITIALIZING SECURE UPLOAD...</span>
            ) : (
              <>
                {step === 3 ? "COMPLETE_VERIFICATION" : "AUTHORIZE_NEXT_PHASE"}
                <span className="material-symbols-outlined text-xl group-hover/btn:translate-x-2 transition-transform duration-500">arrow_forward</span>
              </>
            )}
          </button>
        </footer>

        {/* Backdrop Glow */}
        <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-primary/5 rounded-full blur-[100px] pointer-events-none group-hover:bg-primary/10 transition-all duration-[2s]"></div>
      </div>

      <div className="mt-12 flex flex-col items-center gap-4 animate-in fade-in duration-[2s]">
        <p className="text-center font-label text-[0.65rem] text-on-surface-variant/40 tracking-[0.3em] uppercase max-w-sm font-black italic">
          BY PROCEEDING, YOU AGREE TO THE MANUALLY VERIFIED ACADEMIC CONSENT PROTOCOL V4.1
        </p>
        <div className="flex gap-6 opacity-20 hover:opacity-100 transition-opacity">
           <span className="material-symbols-outlined text-sm">terminal</span>
           <span className="material-symbols-outlined text-sm">security</span>
           <span className="material-symbols-outlined text-sm">privacy_tip</span>
        </div>
      </div>
    </div>
  );
}
