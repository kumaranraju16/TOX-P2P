import { useSelector, useDispatch } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { auth } from "../../services/firebase";
import { clearUser } from "../../app/authSlice";

export default function Sidebar() {
  const { userData } = useSelector((state) => state.auth);
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleSignOut = () => {
    auth.signOut();
  };

  const handleLogout = () => {
    auth.signOut();
  };

  const menuItems = [
    { name: "Dashboard", path: "/dashboard", icon: "grid_view" },
    { name: "Upload", path: "/upload", icon: "cloud_upload" },
    { name: "Download Manager", path: "/download", icon: "download_for_offline" },
    { name: "File Explore", path: "/explore", icon: "folder_open" },
    { name: "Profile", path: "/profile", icon: "account_circle" },
  ];

  return (
    <aside className="hidden md:flex flex-col h-screen w-64 fixed left-0 top-0 border-r border-[#494847]/15 bg-black py-8 z-[60]">
      <div className="px-6 mb-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary-container" style={{ fontVariationSettings: "'FILL' 1" }}>terminal</span>
          </div>
          <div className="flex flex-col">
            <h1 className="text-[#00FF9C] font-bold font-headline text-lg tracking-tight leading-tight">TERMINAL_V1</h1>
            <div className="flex items-center gap-1.5">
               <div className="w-1.5 h-1.5 rounded-full bg-secondary pulse-dot shadow-[0_0_8px_#6bff8f]"></div>
               <p className="font-['Space_Grotesk'] text-[0.6875rem] uppercase tracking-[10%] text-[#00FF9C]/60">SYSTEM ACTIVE</p>
            </div>
          </div>
        </div>
      </div>

      <nav id="tour-sidebar-nav" className="flex-1 space-y-1">
        {menuItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.name}
              to={item.path}
              className={`flex items-center gap-4 px-6 py-4 font-label text-[0.6875rem] uppercase tracking-[10%] transition-all duration-300 ${
                isActive
                  ? "bg-[#00FF9C]/10 text-[#00FF9C] border-r-2 border-[#00FF9C]"
                  : "text-[#adaaaa] hover:bg-[#1a1919] hover:text-[#00FF9C]"
              }`}
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: isActive ? "'FILL' 1" : "" }}>{item.icon}</span>
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-4 mb-8">
        <Link 
          id="tour-sidebar-action"
          to="/upload"
          className="w-full bg-[#00FF9C] text-[#00643a] font-bold py-4 rounded-xl text-[0.6875rem] uppercase tracking-[10%] cyber-pulse active:scale-95 transition-all text-center block"
        >
          INITIALIZE TRANSFER
        </Link>
      </div>

      <div className="mt-auto border-t border-[#494847]/15 pt-4">
        <Link 
          to="/support"
          className="text-[#adaaaa] flex items-center gap-4 px-6 py-4 font-['Space_Grotesk'] text-[0.6875rem] uppercase tracking-[10%] hover:text-[#00FF9C] transition-colors"
        >
          <span className="material-symbols-outlined">help_outline</span>
          <span>Support</span>
        </Link>
        <button 
          onClick={handleSignOut}
          className="w-full text-[#adaaaa] flex items-center gap-4 px-6 py-4 font-['Space_Grotesk'] text-[0.6875rem] uppercase tracking-[10%] hover:text-[#ff716c] transition-colors"
        >
          <span className="material-symbols-outlined">logout</span>
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
