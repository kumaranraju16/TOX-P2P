import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { loginUser, registerUser, checkPhoneExists } from "../../services/auth";
import { setUser, updateUserData } from "../../app/authSlice";

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState("");
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isStudent, setIsStudent] = useState(false);
  const [success, setSuccess] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (isLogin) {
        await loginUser(email, password);
        const pendingLink = sessionStorage.getItem("tox_pending_link");
        if (pendingLink) {
            sessionStorage.removeItem("tox_pending_link");
            navigate(`/explore${pendingLink}`);
        } else {
            navigate("/dashboard");
        }
      } else {
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            setLoading(false);
            return;
        }

        const phoneExists = await checkPhoneExists(phone);
        if (phoneExists) {
            setError("This phone number is already registered to another Node.");
            setLoading(false);
            return;
        }

        let plan = "free";
        if (isStudent) {
            const emailLower = email.toLowerCase();
            if (emailLower.endsWith(".edu") || emailLower.endsWith(".ac.in") || emailLower.endsWith(".edu.in")) {
                plan = "student";
            } else {
                setError("Academic verification failed: Please use a valid .edu, .ac.in, or .edu.in institutional email.");
                setLoading(false);
                return;
            }
        }
        await registerUser(email, password, displayName.toUpperCase(), dob, plan, phone);
        // Manual Sign-out to force login attempt
        import("../../services/firebase").then(({ auth }) => auth.signOut());
        setSuccess("PROTOCOL_SUCCESS: Node Profile Initialized. You may now commence session.");
        setIsLogin(true);
      }
    } catch (err) {
      setError(err.message.replace("Firebase: ", ""));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-black font-body text-on-surface selection:bg-primary-container selection:text-on-primary-container h-screen overflow-hidden flex flex-col relative transition-colors duration-1000">
      
      {/* Autofill CSS Fix */}
      <style>{`
        input:-webkit-autofill,
        input:-webkit-autofill:hover, 
        input:-webkit-autofill:focus, 
        input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 30px #000 inset !important;
          -webkit-text-fill-color: white !important;
        }
      `}</style>

      {/* Background Decor */}
      <div className="absolute inset-0 cyber-grid pointer-events-none opacity-20"></div>
      <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[160px] -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-tertiary/5 rounded-full blur-[160px] -z-10 animate-pulse duration-[10s]"></div>

      {/* Top Nav */}
      <nav className="fixed top-0 w-full flex justify-between items-center px-8 h-16 bg-black/60 backdrop-blur-3xl border-b border-white/5 z-50 shadow-2xl">
        <div className="flex items-center gap-4 group cursor-pointer active:scale-95 transition-all">
          <span className="text-2xl font-headline font-bold tracking-tighter text-[#00FF9C] uppercase underline underline-offset-4 decoration-primary/20">TOX</span>
          <div className="w-1.5 h-1.5 rounded-full bg-secondary pulse-dot"></div>
        </div>
        <div className="flex items-center gap-8 text-on-surface-variant font-bold text-[0.6875rem] uppercase tracking-widest opacity-60">
           MESH_NODE_V4.1
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-grow flex items-center justify-center relative px-6 pt-16 z-10">
        <div className={`w-full ${!isLogin ? 'max-w-4xl' : 'max-w-md'} animate-in mt-4 transition-all duration-700`}>
          <div className="flex flex-col items-center mb-4 text-center">
            <span className="font-label text-[0.6rem] text-primary tracking-[0.3em] uppercase mb-2 font-black text-glow">Secure Gateway Protocol</span>
            <h1 className="font-headline text-4xl md:text-5xl font-black tracking-tighter mb-2 leading-none uppercase">Initialize<br/>Access</h1>
            <p className="text-on-surface-variant text-xs font-light italic max-w-xs opacity-60">Enter your encrypted credentials to interface with the global TOX terminal mesh.</p>
          </div>

          <div className="bg-gradient-to-b from-[#0a1511] to-black border border-primary/30 rounded-3xl p-6 md:p-8 shadow-[0_0_50px_rgba(0,255,156,0.08)] relative overflow-hidden group transition-all hover:shadow-[0_0_80px_rgba(0,255,156,0.15)] hover:border-primary/50 backdrop-blur-xl">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary-container to-transparent opacity-30 shadow-[0_0_15px_#00fc9a]"></div>
            
            <div className="flex p-1 bg-black rounded-2xl mb-6 border border-outline-variant/10 shadow-inner">
              <button 
                onClick={() => setIsLogin(true)}
                className={`flex-1 py-3 text-center rounded-xl font-label text-[0.6rem] font-black tracking-widest uppercase transition-all duration-500 ${isLogin ? "text-primary border border-primary/20 shadow-lg bg-white/5" : "text-on-surface-variant/40 hover:text-on-surface"}`}
              >
                Login_Node
              </button>
              <button 
                onClick={() => setIsLogin(false)}
                className={`flex-1 py-3 text-center rounded-xl font-label text-[0.6rem] font-black tracking-widest uppercase transition-all duration-500 ${!isLogin ? "text-primary border border-primary/20 shadow-lg bg-white/5" : "text-on-surface-variant/40 hover:text-on-surface"}`}
              >
                Sign_Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && (
                <div className="space-y-4 animate-in slide-in-top">
                  
                  {/* Row 1: Name, DOB, Phone */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                     <div className="space-y-1.5">
                      <label className="font-label text-[0.6rem] text-on-surface-variant tracking-[0.3em] uppercase block ml-2 font-black opacity-30">Identity Name</label>
                      <div className="relative group">
                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[18px]">badge</span>
                        <input 
                          className="w-full bg-black border border-outline-variant/10 rounded-2xl py-3 pl-12 pr-4 text-sm font-body focus:outline-none focus:border-primary/40 focus:bg-white/5 transition-all placeholder:text-on-surface-variant/5 text-on-surface shadow-md uppercase" 
                          placeholder="NAME_SURNAME" 
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          required={!isLogin}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-label text-[0.6rem] text-on-surface-variant tracking-[0.3em] uppercase block ml-2 font-black opacity-30">Birth Cycle (DOB)</label>
                      <div className="relative group">
                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[18px]">calendar_today</span>
                        <input 
                          className="w-full bg-black border border-outline-variant/10 rounded-2xl py-3 pl-12 pr-4 text-sm font-body focus:outline-none focus:border-primary/40 focus:bg-white/5 transition-all placeholder:text-on-surface-variant/5 text-on-surface shadow-md" 
                          type="date"
                          value={dob}
                          onChange={(e) => setDob(e.target.value)}
                          required={!isLogin}
                          style={{ colorScheme: 'dark' }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-label text-[0.6rem] text-on-surface-variant tracking-[0.3em] uppercase block ml-2 font-black opacity-30">Phone Number</label>
                      <div className="relative group">
                        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[18px] pointer-events-none">call</span>
                        <input 
                          className="w-full bg-black border border-outline-variant/10 rounded-2xl py-3 pl-12 pr-4 text-sm font-body focus:outline-none focus:border-primary/40 focus:bg-white/5 transition-all placeholder:text-on-surface-variant/5 text-on-surface shadow-md" 
                          placeholder="+1234567890" 
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required={!isLogin}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 ml-2 mt-2">
                    <div className="relative flex items-center">
                      <input 
                        type="checkbox" 
                        id="studentVerification" 
                        checked={isStudent} 
                        onChange={(e) => setIsStudent(e.target.checked)} 
                        className="peer appearance-none w-4 h-4 border-2 border-primary/50 rounded bg-white/5 hover:border-primary checked:bg-secondary checked:border-secondary transition-colors cursor-pointer shadow-[0_0_10px_rgba(0,255,156,0.1)] hover:shadow-[0_0_15px_rgba(0,255,156,0.2)]"
                      />
                      <span className="material-symbols-outlined absolute left-[1px] top-[1px] text-[14px] text-black opacity-0 peer-checked:opacity-100 pointer-events-none transition-opacity">check</span>
                    </div>
                    <label htmlFor="studentVerification" className="font-label text-[0.55rem] text-secondary tracking-[0.2em] uppercase font-black cursor-pointer select-none mt-0.5">
                      Verify as Student (.edu / .ac.in / .edu.in)
                    </label>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-label text-[0.6rem] text-on-surface-variant tracking-[0.3em] uppercase block ml-2 font-black opacity-30">Identity (Email)</label>
                <div className="relative group">
                  <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[18px]">alternate_email</span>
                  <input 
                    className="w-full bg-black border border-outline-variant/10 rounded-2xl py-3 pl-12 pr-4 text-sm font-body focus:outline-none focus:border-primary/40 focus:bg-white/5 transition-all placeholder:text-on-surface-variant/5 text-on-surface shadow-md" 
                    placeholder="USER@TOX.MESH" 
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              
              <div className={`grid ${!isLogin ? 'grid-cols-1 md:grid-cols-2 gap-4 space-y-0' : 'grid-cols-1 space-y-1.5'}`}>
                <div className="space-y-1.5">
                  <div className="flex justify-between items-end ml-2">
                    <label className="font-label text-[0.6rem] text-on-surface-variant tracking-[0.3em] uppercase block font-black opacity-30">Auth_Phase (Key)</label>
                    {isLogin && <a className="font-label text-[0.55rem] text-tertiary tracking-[0.1em] uppercase hover:underline opacity-60 font-black mb-0.5" href="#">FORGOT_PASSWORD_?</a>}
                  </div>
                  <div className="relative group">
                    <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[18px] pointer-events-none z-10">lock</span>
                    <input 
                      className="w-full bg-black border border-outline-variant/10 rounded-2xl py-3 pl-12 pr-12 text-sm font-body focus:outline-none focus:border-primary/40 focus:bg-white/5 transition-all placeholder:text-on-surface-variant/5 text-on-surface shadow-md" 
                      placeholder="••••••••••••" 
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {!isLogin && (
                  <div className="space-y-1.5">
                    <label className="font-label text-[0.6rem] text-on-surface-variant tracking-[0.3em] uppercase block font-black opacity-30 ml-2">Re-Enter Auth Key</label>
                    <div className="relative group">
                      <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant group-focus-within:text-primary transition-colors text-[18px] pointer-events-none z-10">lock_reset</span>
                      <input 
                        className="w-full bg-black border border-outline-variant/10 rounded-2xl py-3 pl-12 pr-12 text-sm font-body focus:outline-none focus:border-primary/40 focus:bg-white/5 transition-all placeholder:text-on-surface-variant/5 text-on-surface shadow-md" 
                        placeholder="••••••••••••" 
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required={!isLogin}
                      />
                    </div>
                  </div>
                )}
              </div>

              {success && (
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-2xl animate-pulse">
                  <p className="text-primary font-label text-[0.55rem] text-center font-black uppercase tracking-widest leading-relaxed">
                    {success}
                  </p>
                </div>
              )}

              {error && (
                <div className="p-3 bg-error/10 border border-error/20 rounded-2xl animate-bounce">
                  <p className="text-error font-label text-[0.55rem] text-center font-black uppercase tracking-widest leading-relaxed">
                    Protocol_Anomaly: {error}
                  </p>
                </div>
              )}

              <div className="pt-2">
                <button 
                  disabled={loading}
                  className={`w-full py-4 bg-gradient-to-br from-primary to-primary-container text-on-primary font-headline font-black text-sm tracking-[0.4em] uppercase rounded-2xl shadow-[0_20px_50px_rgba(0,252,154,0.3)] hover:shadow-[0_0_80px_rgba(0,252,154,0.5)] hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 group/btn ${loading ? 'opacity-50' : ''}`} 
                  type="submit"
                >
                  {loading ? "AUTHORIZING..." : (isLogin ? "COMMENCE_SESSION" : "INITIALIZE_PROFILE")}
                  <span className="material-symbols-outlined text-2xl group-hover/btn:translate-x-3 transition-transform duration-500">login</span>
                </button>
              </div>
            </form>
          </div>
          
          <p className="mt-6 text-center font-label text-[0.55rem] text-on-surface-variant/20 tracking-[0.3em] uppercase font-black italic leading-loose">
            © 2026 TOX_TERMINAL_V4.1 // SYSTEM_GATEWAY: <span className="text-secondary opacity-100"><span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse inline-block align-middle mr-1"></span> OPTIMAL</span>
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="h-12 px-8 flex items-center justify-between border-t border-[#494847]/10 bg-black/40 backdrop-blur-md z-50">
        <div className="flex gap-10">
          <a className="font-label text-[0.6rem] text-on-surface-variant/40 hover:text-primary transition-colors uppercase tracking-[0.2em] font-black" href="#">Agreement_V1</a>
          <a className="font-label text-[0.6rem] text-on-surface-variant/40 hover:text-primary transition-colors uppercase tracking-[0.2em] font-black" href="#">Privacy_Mesh</a>
        </div>
        <div className="flex gap-8 opacity-20 hover:opacity-100 transition-opacity">
          <span className="material-symbols-outlined text-lg text-on-surface-variant cursor-pointer">shield</span>
          <span className="material-symbols-outlined text-lg text-on-surface-variant cursor-pointer">token</span>
        </div>
      </footer>
    </div>
  );
}
