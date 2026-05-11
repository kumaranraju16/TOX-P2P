import { useState, useEffect, useRef } from "react";

export default function SystemTour() {
  const [activeStep, setActiveStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0, arrowSide: "bottom" });
  const tourRef = useRef(null);

  const tourSteps = [
    {
      id: "welcome",
      title: "SYSTEM_INITIALIZATION",
      desc: "Welcome to TOX. You are entering a hybrid cloud/mesh environment designed for unlimited storage and high-speed distribution.",
      targetId: null,
    },
    {
      id: "status",
      title: "ACCESS_GOVERNANCE",
      desc: "This is your system status. Your account currently operates under 48h upload and 20h distribution rules.",
      targetId: "tour-status-hub",
    },
    {
      id: "transfer",
      title: "LIVE_MESH_OVERVIEW",
      desc: "Monitor all active P2P handshakes and packet transfers in real-time right here.",
      targetId: "tour-live-mesh",
    },
    {
      id: "upload",
      title: "DATA_INGESTION",
      desc: "Initialize a new upload session here. Remember: Storage is unlimited, but a 48h cooldown applies for new sessions.",
      targetId: "tour-upload-card",
    },
    {
      id: "sidebar",
      title: "NAVIGATION_ARRAY",
      desc: "Explore the global file index, manage downloads, or visit the support help desk from this sector.",
      targetId: "tour-sidebar-nav",
    },
    {
      id: "initialize",
      title: "MANUAL_OVERRIDE",
      desc: "Use this toggle to instantly initialize a new transfer protocol from anywhere in the terminal.",
      targetId: "tour-sidebar-action",
    },
    {
      id: "alerts",
      title: "ALERT_MONITOR",
      desc: "Access your encrypted notification feed here to track security breaches or transfer completions.",
      targetId: "tour-notification-bell",
    }
  ];

  const updatePosition = (targetId) => {
    if (!targetId) {
      setTooltipPos({ top: "50%", left: "50%", transform: "translate(-50%, -50%)", arrowSide: "none" });
      return;
    }

    const element = document.getElementById(targetId);
    if (element) {
      const rect = element.getBoundingClientRect();
      const isSidebar = targetId.includes("sidebar");
      const isTopBar = targetId.includes("notification");
      
      let top = rect.bottom + 20;
      let left = rect.left + rect.width / 2;
      let side = "top";

      if (isTopBar) {
         top = rect.bottom + 20;
         left = rect.left - 300;
         side = "top-right";
      } else if (isSidebar) {
         top = rect.top + 20;
         left = rect.right + 20;
         side = "left";
      }

      setTooltipPos({ top, left, transform: "none", arrowSide: side });
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.classList.add("tour-highlight");
    }
  };

  useEffect(() => {
    const hasSeenTour = localStorage.getItem("tox_tour_completed");
    if (!hasSeenTour) {
      setTimeout(() => {
        setIsVisible(true);
        updatePosition(tourSteps[0].targetId);
      }, 2000);
    }
  }, []);

  useEffect(() => {
    if (isVisible) {
      // Clear previous highlights
      document.querySelectorAll(".tour-highlight").forEach(el => el.classList.remove("tour-highlight"));
      updatePosition(tourSteps[activeStep].targetId);
    }
  }, [activeStep, isVisible]);

  const handleNext = () => {
    if (activeStep < tourSteps.length - 1) {
      setActiveStep(activeStep + 1);
    } else {
      handleSkip();
    }
  };

  const handleSkip = () => {
    setIsVisible(false);
    localStorage.setItem("tox_tour_completed", "true");
    document.querySelectorAll(".tour-highlight").forEach(el => el.classList.remove("tour-highlight"));
  };

  if (!isVisible) return null;

  const currentStep = tourSteps[activeStep];
  
  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-[2px] transition-all duration-700 pointer-events-none">
      <div 
        ref={tourRef}
        style={{ top: tooltipPos.top, left: tooltipPos.left, transform: tooltipPos.transform }}
        className="absolute w-[360px] bg-surface-container-high border border-primary/20 rounded-2xl p-8 shadow-[0_40px_100px_rgba(0,0,0,0.9)] z-[101] pointer-events-auto animate-in zoom-in-95 duration-500"
      >
        <div className="relative z-10">
          <div className="flex justify-between items-center mb-6">
            <span className="font-label text-primary text-[0.6rem] font-black tracking-[0.3em] uppercase opacity-60">Node Sector {activeStep + 1}/07</span>
            <button onClick={handleSkip} className="text-on-surface-variant/40 hover:text-error transition-colors uppercase text-[0.6rem] tracking-widest font-black">Skip Initial</button>
          </div>

          <h3 className="font-headline text-2xl font-bold text-on-surface mb-3 uppercase tracking-tighter decoration-primary/20 underline underline-offset-4 decoration-2">
            {currentStep.title}
          </h3>
          <p className="text-on-surface-variant text-[0.8rem] font-light font-body leading-relaxed mb-10 opacity-80">
            {currentStep.desc}
          </p>

          <div className="flex gap-4 items-center">
            <button 
              onClick={handleNext}
              className="flex-1 py-3.5 bg-primary text-on-primary font-headline font-black text-[0.65rem] tracking-[0.3em] uppercase rounded-xl shadow-[0_15px_30px_rgba(0,252,154,0.15)] hover:scale-[1.02] active:scale-95 transition-all text-center"
            >
              {activeStep === tourSteps.length - 1 ? "Initialize Portal" : "Next Protocol"}
            </button>
            <div className="flex gap-1">
              {tourSteps.map((_, i) => (
                <div key={i} className={`h-1 w-2 rounded-full transition-all duration-500 ${i <= activeStep ? "bg-primary" : "bg-white/5"}`}></div>
              ))}
            </div>
          </div>
        </div>

        {/* Cinematic Arrow */}
        {tooltipPos.arrowSide === "top" && <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-surface-container-high border-t border-l border-primary/20 rotate-45"></div>}
        {tooltipPos.arrowSide === "left" && <div className="absolute top-1/2 -left-2 -translate-y-1/2 w-4 h-4 bg-surface-container-high border-b border-l border-primary/20 rotate-45"></div>}
      </div>

      <style>{`
        .tour-highlight {
           position: relative;
           z-index: 102 !important;
           outline: 2px solid #00fc9a !important;
           outline-offset: 4px;
           box-shadow: 0 0 40px rgba(0, 252, 154, 0.2) !important;
           pointer-events: auto !important;
        }
      `}</style>
    </div>
  );
}
