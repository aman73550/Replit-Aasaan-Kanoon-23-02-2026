import { X, CheckCircle, Scale } from "lucide-react";
import { useLocation } from "wouter";

interface ForumLoginPopupProps {
  open: boolean;
  onClose: () => void;
}

const AVATAR_COLORS = [
  { bg: '#1A2B47', text: '#C5A059', initials: 'AK' },
  { bg: '#C5A059', text: '#FFFFFF', initials: 'RV' },
  { bg: '#2D4A6F', text: '#FFFFFF', initials: 'SP' },
  { bg: '#8B6D2E', text: '#FFFFFF', initials: 'MJ' },
];

const VALUE_PROPS = [
  'Ask free questions',
  'Get verified insights',
  'Network with top advocates',
];

export function ForumLoginPopup({ open, onClose }: ForumLoginPopupProps) {
  const [, setLocation] = useLocation();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 animate-fadeIn"
          style={{ background: 'rgba(26, 43, 71, 0.6)' }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <div
            className="w-full max-w-[380px] rounded-2xl overflow-hidden animate-scaleIn"
            style={{ background: '#FFFFFF', border: '1px solid #E5E7EB' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative px-6 pt-6 pb-0">
              <button
                onClick={onClose}
                className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
                style={{ background: '#F3F4F6', color: '#6B7280' }}
              >
                <X size={16} />
              </button>

              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4" style={{ background: '#1A2B47' }}>
                  <Scale size={24} style={{ color: '#C5A059' }} />
                </div>

                <h2 className="text-xl font-bold mb-1" style={{ color: '#1A2B47', fontFamily: 'Poppins, sans-serif' }}>
                  Connect with the Community
                </h2>

                <div className="flex items-center justify-center mt-3 mb-1">
                  <div className="flex -space-x-2.5">
                    {AVATAR_COLORS.map((avatar, i) => (
                      <div
                        key={i}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold ring-2 ring-white"
                        style={{ background: avatar.bg, color: avatar.text, zIndex: AVATAR_COLORS.length - i }}
                      >
                        {avatar.initials}
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-sm mt-2" style={{ color: '#6B7280' }}>
                  Join <span className="font-bold" style={{ color: '#C5A059' }}>1,000+</span> legal experts on Aasaan Kanoon
                </p>
              </div>
            </div>

            <div className="px-6 py-4">
              <div className="rounded-xl p-3" style={{ background: '#F8F9FA', border: '1px solid #E8ECF1' }}>
                <div className="space-y-2.5">
                  {VALUE_PROPS.map((prop, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#C5A059' }}>
                        <CheckCircle size={12} style={{ color: '#FFFFFF' }} />
                      </div>
                      <span className="text-sm font-medium" style={{ color: '#1A2B47' }}>{prop}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 pb-6 space-y-2.5">
              <button
                onClick={() => { onClose(); window.location.href = '/api/login'; }}
                className="w-full h-12 rounded-xl flex items-center justify-center gap-2.5 text-sm font-semibold transition-colors"
                style={{ background: '#FFFFFF', border: '1px solid #D1D5DB', color: '#374151' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Continue with Google
              </button>

              <button
                onClick={() => { onClose(); setLocation('/login'); }}
                className="w-full h-12 rounded-xl flex items-center justify-center text-sm font-bold transition-opacity hover:opacity-90"
                style={{ background: '#C5A059', color: '#FFFFFF' }}
              >
                Sign Up Free
              </button>

              <button
                onClick={onClose}
                className="w-full py-2 text-xs text-center transition-colors"
                style={{ color: '#9CA3AF' }}
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
