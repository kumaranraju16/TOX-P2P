import { useState, useRef, useEffect } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { listenToNotifications, markAllAsRead } from "../../services/notificationService";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { useToxGovernance } from "../../hooks/useToxGovernance";

export default function TopBar({ title }) {
  const { user } = useSelector((state) => state.auth);
  const { govState, loading, refreshGov } = useToxGovernance();
  const notifs = useSelector((state) => state.data.notifications);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);

  const unreadCount = notifs.filter(n => !n.read).length;
  const usedBytes = govState?.bytesUsed || 0;
  const isStudent = govState?.plan === "student";
  const limitBytes = isStudent ? 5 * 1024 * 1024 * 1024 : 2 * 1024 * 1024 * 1024;
  const usedGB = (usedBytes / (1024 * 1024 * 1024)).toFixed(2);
  const limitGB = isStudent ? "5.00" : "2.00";

  const handleRead = async () => {
    if (unreadCount > 0 && user) {
      const ids = notifs.filter(n => !n.read).map(n => n.id);
      await markAllAsRead(user.uid, ids);
    }
    setShowNotifications(!showNotifications);
  };

  return (
    <header className="fixed top-0 left-0 lg:left-64 right-0 h-20 bg-black border-b border-white/5 flex items-center justify-between px-8 z-50 backdrop-blur-md">
      <div className="flex items-center gap-4">
        <span className="text-2xl font-bold tracking-tighter text-[#00FF9C] uppercase font-['Space_Grotesk'] transition-all">TOX</span>
        <div className="h-4 w-[1px] bg-outline-variant/30"></div>
        <span className="font-['Space_Grotesk'] text-[0.6875rem] uppercase tracking-widest text-on-surface-variant/60 font-bold">SYSTEM HUB</span>
        
        {/* USAGE_MONITOR_MINI */}
        <div className="ml-8 hidden xl:flex items-center gap-6">
          <div className="flex flex-col gap-1.5 w-44">
            <div className="flex justify-between items-center px-1">
               <span className="text-[0.55rem] font-black text-on-surface-variant/40 tracking-[0.2em] uppercase">Mesh_Buffer</span>
               <span className={`text-[0.55rem] font-bold tracking-widest ${usedBytes >= limitBytes ? 'text-error' : 'text-primary'}`}>
                 {usedGB}/{limitGB} GB
               </span>
            </div>
            <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden border border-white/5 bg-black/40 p-[1px]">
               <div 
                 className={`h-full transition-all duration-1000 ${
                   usedBytes >= limitBytes ? 'bg-error shadow-[0_0_8px_#ff7165]' : 'bg-primary shadow-[0_0_8px_rgba(0,255,156,0.3)]'
                 }`} 
                 style={{ width: `${Math.min(100, (usedBytes / limitBytes) * 100)}%` }}
               ></div>
            </div>
          </div>
          
          {/* 🔄 MANUAL_UPLINK_REFRESH */}
          <button 
            onClick={() => typeof refreshGov === 'function' && refreshGov()}
            disabled={loading}
            className={`w-9 h-9 flex items-center justify-center rounded-xl bg-white/5 border border-white/5 hover:border-primary/20 hover:bg-primary/5 transition-all group ${loading ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
            title="Refresh Mesh Status"
          >
            <span className={`material-symbols-outlined text-[18px] text-[#adaaaa] group-hover:text-primary transition-colors ${loading ? 'animate-spin' : ''}`}>
              sync
            </span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="hidden lg:flex items-center gap-4 text-[0.6875rem] font-['Space_Grotesk'] font-bold">
          <Link 
            to="/upgrade"
            className="text-[#00FF9C] hover:shadow-[0_0_8px_rgba(0,255,156,0.04)] transition-all uppercase tracking-widest"
          >
            UPGRADE
          </Link>
          <div className="h-4 w-[1px] bg-outline-variant/30"></div>
          <Link 
            to="/explore"
            className="text-[#adaaaa] hover:text-[#00FF9C] transition-colors uppercase tracking-widest"
          >
            EXPLORE
          </Link>
        </div>

        <div className="flex items-center gap-3 relative" ref={notificationRef}>
          <button 
            id="tour-notification-bell"
            onClick={handleRead}
            className={`w-10 h-10 flex items-center justify-center transition-all relative ${showNotifications ? "text-[#00FF9C]" : "text-[#adaaaa] hover:text-[#00FF9C]"}`}
          >
            <span className="material-symbols-outlined text-[20px]">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-1.5 h-1.5 bg-tertiary rounded-full border border-black shadow-[0_0_8px_#ff7165]"></span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute top-12 right-0 w-[380px] bg-black/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-[0_40px_100px_rgba(0,0,0,0.8)] overflow-hidden z-[100] animate-in slide-in-top">
              <div className="p-6 flex justify-between items-center bg-white/2 border-b border-white/5">
                <div className="flex items-center gap-3">
                  <h3 className="font-headline font-bold text-sm tracking-tight text-on-surface">System Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="bg-primary/20 text-primary text-[0.6rem] px-2 py-0.5 rounded-full font-black tracking-widest uppercase">{unreadCount} NEW</span>
                  )}
                </div>
              </div>

              <div className="max-h-[460px] overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {notifs.length > 0 ? notifs.map((notif) => (
                  <div key={notif.id} className={`p-5 rounded-2xl border transition-all group ${notif.read ? 'bg-white/[0.01] border-white/2 opacity-60' : 'bg-white/5 border-white/10'}`}>
                    <div className="flex justify-between items-start mb-3">
                       <h4 className={`font-headline text-[0.6875rem] font-black tracking-widest uppercase underline underline-offset-4 decoration-2 ${notif.type === "BREACH" ? "text-error decoration-error" : notif.type === "COMPLETE" ? "text-primary decoration-primary" : "text-on-surface decoration-on-surface-variant/20"}`}>
                        {notif.title}
                       </h4>
                       <span className="text-[0.625rem] font-bold text-on-surface-variant/40 tracking-widest uppercase">{notif.timeStr}</span>
                    </div>
                    <p className="text-[0.75rem] text-on-surface-variant/80 font-light leading-relaxed">
                      {notif.desc}
                    </p>
                  </div>
                )) : (
                  <div className="py-20 opacity-20 text-center uppercase tracking-widest font-black italic">AWAITING_UPLINK...</div>
                )}
              </div>

              <div className="p-4 bg-white/2 border-t border-white/5">
                <button className="w-full py-4 bg-white/5 rounded-xl text-[0.6875rem] font-black tracking-[0.3em] text-on-surface hover:text-[#00FF9C] transition-all flex items-center justify-center gap-3 group/logs uppercase">
                  View All Logs <span className="material-symbols-outlined text-sm group-hover/logs:translate-x-1 transition-transform">arrow_forward</span>
                </button>
              </div>
            </div>
          )}

          <Link 
            to="/support"
            className="w-10 h-10 flex items-center justify-center text-[#adaaaa] hover:text-[#00FF9C] transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">settings</span>
          </Link>
          <Link 
            to="/profile"
            className="relative group cursor-pointer ml-1"
          >
             <div className="w-8 h-8 rounded-full border border-primary/20 p-[2px] overflow-hidden group-hover:border-primary/60 transition-all">
                <img 
                  alt="User profile avatar" 
                  className="w-full h-full object-cover rounded-full" 
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuB-yfWc1LHcOlviqiTTQg1773eylUFKVAUKXMN2CIyTU4kCeDcC0PT9raxh3fTx3cqc8SVZXY8Z4f8pGiSYoCp5FbwYp9Vrwc_4PGelr4o4qKA4J8iKoKul4EfL2cckI4cAWyY-1IM6DsmhbqrUxQ3jtlw0HhuRZAujf4miyix86wIFHLuVlIalhvt4QYcSzA-PKBk9mJjSKSLYK_Gbg-vCQYGFS_4Wse9F5LAolgm3lbb3fEF32qyJcdRFgpw0ZWxBQk4I6Q-Dsqo"
                />
             </div>
             <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-secondary rounded-full border-2 border-[#131313] pulse-dot"></div>
          </Link>
        </div>
      </div>
    </header>
  );
}
