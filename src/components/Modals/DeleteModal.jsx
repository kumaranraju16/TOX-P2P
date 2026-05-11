import { useState, useEffect } from "react";

export default function DeleteModal({ isOpen, onClose, onConfirm, itemName }) {
  const [confirmText, setConfirmText] = useState("");
  const isConfirmed = confirmText.toUpperCase() === "DELETE";

  useEffect(() => {
    if (!isOpen) setConfirmText("");
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm cursor-pointer"
        onClick={onClose}
      ></div>

      {/* Modal Container */}
      <div className="glass-panel w-full max-w-lg rounded-2xl border border-outline-variant/20 shadow-[0_40px_100px_rgba(0,0,0,0.8)] overflow-hidden relative z-10 scale-in duration-300">
        
        {/* Header Accent */}
        <div className="h-1 w-full bg-gradient-to-r from-transparent via-error to-transparent opacity-50"></div>
        
        <div className="p-8">
          {/* Warning Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-error/10 flex items-center justify-center border border-error/20">
                <span className="material-symbols-outlined text-error" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
              </div>
              <div>
                <h2 className="font-headline text-xl font-bold tracking-tight text-on-surface uppercase">Confirm System Purge</h2>
                <p className="font-label text-[0.6875rem] uppercase tracking-widest text-error font-extrabold">Critical Authorization Required</p>
              </div>
            </div>
            <button 
              onClick={onClose}
              className="text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          {/* Message */}
          <div className="mb-10">
            <p className="body-md text-on-surface-variant leading-relaxed">
              You are about to permanently delete <span className="text-on-surface font-bold italic">"{itemName || "UNDEFINED_NODE"}"</span> and all nested sub-directories. This action is <span className="text-error underline underline-offset-8 font-bold decoration-2">irreversible</span> and will be logged in the master security ledger.
            </p>
          </div>

          {/* Instruction & Input */}
          <div className="space-y-4 mb-10">
            <div className="flex justify-between items-center">
              <label className="font-label text-[0.6875rem] uppercase tracking-widest text-on-surface/60">
                Instruction: <span className="text-on-surface font-bold">Type DELETE to confirm</span>
              </label>
              <span className="material-symbols-outlined text-[10px] text-primary animate-pulse">terminal</span>
            </div>
            <div className="relative">
              <input 
                autoFocus
                className="w-full bg-surface-container-lowest/50 border-b border-outline-variant/30 px-0 py-4 font-headline text-xl tracking-[0.3em] uppercase text-on-surface placeholder:text-on-surface-variant/20 placeholder:tracking-normal neon-focus transition-all text-center focus:border-error/40"
                placeholder="TYPE_AUTHORIZATION..."
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-4">
            <button 
              onClick={onClose}
              className="flex-1 bg-surface-container border border-outline-variant/20 py-4 rounded-xl font-label text-[0.6875rem] uppercase tracking-widest text-on-surface-variant hover:bg-surface-container-high transition-all font-bold"
            >
              Cancel Operation
            </button>
            <button 
              disabled={!isConfirmed}
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className={`flex-1 ${isConfirmed ? "bg-gradient-to-r from-error to-error-dim shadow-[0_0_20px_rgba(255,113,108,0.2)] hover:shadow-[0_0_30px_rgba(255,113,108,0.4)]" : "bg-surface-variant opacity-30 cursor-not-allowed"} py-4 rounded-xl font-label text-[0.6875rem] uppercase tracking-widest text-white font-black transition-all active:scale-95 duration-200`}
            >
              Confirm & Purge
            </button>
          </div>
        </div>

        {/* Footer Meta */}
        <div className="px-8 py-4 bg-surface-container-low/50 flex items-center justify-between border-t border-outline-variant/10">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-xs text-on-surface-variant">fingerprint</span>
            <span className="font-label text-[0.6rem] text-on-surface-variant/50 uppercase tracking-widest font-bold">Session Hash: 0x82f...a12</span>
          </div>
          <div className="font-label text-[0.6rem] text-on-surface-variant/50 uppercase tracking-widest font-bold">TOX SECURE AGENT V4.1</div>
        </div>
      </div>

      {/* Decorative Elements */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-error/5 rounded-full blur-[120px] pointer-events-none"></div>
    </div>
  );
}
