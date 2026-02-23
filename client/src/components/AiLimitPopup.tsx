import { X } from "lucide-react";
import { useLocation } from "wouter";

interface AiLimitPopupProps {
  isOpen: boolean;
  onClose: () => void;
  isGuest: boolean;
  remaining?: number;
  limit?: number;
}

export function AiLimitPopup({ isOpen, onClose, isGuest, remaining, limit }: AiLimitPopupProps) {
  const [, setLocation] = useLocation();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-6 relative animate-scaleIn"
        style={{
          backgroundColor: '#1A2B47',
          border: '1px solid rgba(197,160,89,0.3)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center"
          style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}
        >
          <X size={16} className="text-white" />
        </button>

        <div className="text-center">
          <div
            className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-4"
            style={{ backgroundColor: 'rgba(197,160,89,0.15)' }}
          >
            <span className="text-2xl">⚖️</span>
          </div>

          <h3 className="text-lg font-bold text-white mb-2">
            {isGuest ? "Free Limit Khatam!" : "Daily Limit Khatam!"}
          </h3>

          <p className="text-sm text-white/70 mb-4 leading-relaxed">
            {isGuest
              ? "Aapki free limit khatam ho gayi! Login karein aur continue karein."
              : "Aaj ki daily limit khatam! Kal phir try karein ya upgrade karein."}
          </p>

          {typeof remaining === 'number' && typeof limit === 'number' && (
            <div
              className="inline-block px-3 py-1.5 rounded-lg text-xs font-bold mb-4"
              style={{ backgroundColor: 'rgba(197,160,89,0.15)', color: '#C5A059' }}
            >
              {remaining}/{limit} uses remaining
            </div>
          )}

          <button
            onClick={() => {
              onClose();
              if (isGuest) {
                setLocation('/login');
              }
            }}
            className="w-full py-3 rounded-xl text-sm font-bold text-white active:scale-95 transition-transform"
            style={{ backgroundColor: '#C5A059' }}
          >
            {isGuest ? "Login Karein" : "OK"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AiLimitWarning({ remaining, limit }: { remaining: number; limit: number }) {
  if (remaining > 5 || remaining < 0) return null;
  return (
    <div className="fixed top-4 right-4 z-50 px-4 py-2 rounded-xl text-xs font-bold"
         style={{ backgroundColor: 'rgba(197, 160, 89, 0.9)', color: '#121212' }}>
      {remaining} AI uses left today
    </div>
  );
}
