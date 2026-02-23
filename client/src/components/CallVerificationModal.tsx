import { Phone, PhoneOff, AlertTriangle } from "lucide-react";

interface CallVerificationModalProps {
  open: boolean;
  advocateId: string;
  chatRoomId: string;
  onResponse: (verified: boolean) => void;
}

export function CallVerificationModal({ open, advocateId, chatRoomId, onResponse }: CallVerificationModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center px-6 animate-fadeIn"
      style={{ background: 'rgba(0,0,0,0.6)' }}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-6 text-center border border-white/[0.06] animate-scaleIn"
        style={{ background: '#1a1a1a' }}
      >
        <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center"
             style={{ background: '#B08A3E15' }}>
          <Phone size={28} style={{ color: '#B08A3E' }} />
        </div>

        <h3 className="text-lg font-bold mb-2" style={{ color: '#1A2B47', fontFamily: 'sans-serif' }}>
          Call Verification
        </h3>

        <p className="text-sm mb-6" style={{ color: '#666' }}>
          Kya Advocate ka call aaya?
        </p>

        <div className="flex gap-3">
          <button
            onClick={() => onResponse(false)}
            className="flex-1 py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.97]"
            style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FECACA' }}
            data-testid="button-call-no"
          >
            <PhoneOff size={16} />
            Nahi Aaya
          </button>
          <button
            onClick={() => onResponse(true)}
            className="flex-1 py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.97]"
            style={{ background: '#138808', color: '#FFF' }}
            data-testid="button-call-yes"
          >
            <Phone size={16} />
            Haan, Aaya
          </button>
        </div>

        <div className="flex items-center gap-2 justify-center mt-4">
          <AlertTriangle size={12} style={{ color: '#B08A3E' }} />
          <p className="text-[10px]" style={{ color: '#999' }}>
            "No" par Advocate ko -10 KTS penalty milegi
          </p>
        </div>
      </div>
    </div>
  );
}
