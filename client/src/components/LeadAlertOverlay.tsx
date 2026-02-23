import { useState, useRef, useEffect, useCallback } from "react";
import { Phone, Scale, Zap, AlertTriangle, Clock, ChevronRight, X } from "lucide-react";

interface LeadAlertData {
  leadRequestId: string;
  caseId: string;
  category: string;
  customerQuery: string;
  summary: string;
  isManual: boolean;
  timestamp: number;
}

interface LeadAlertOverlayProps {
  lead: LeadAlertData;
  onAccept: (leadRequestId: string) => void;
  onDismiss: () => void;
  accepting: boolean;
}

const CATEGORY_ICONS: Record<string, string> = {
  'Criminal': '⚖️',
  'Civil': '🏠',
  'Family': '👨‍👩‍👧',
  'Labour': '🏭',
  'Consumer': '🛒',
  'Revenue': '📋',
  'Constitutional': '🏛️',
};

export function LeadAlertOverlay({ lead, onAccept, onDismiss, accepting }: LeadAlertOverlayProps) {
  const [swiped, setSwiped] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const sliderRef = useRef<HTMLDivElement>(null);
  const [sliderX, setSliderX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartX = useRef(0);
  const sliderWidth = useRef(0);

  useEffect(() => {
    if (sliderRef.current) {
      sliderWidth.current = sliderRef.current.offsetWidth - 64;
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - lead.timestamp) / 1000);
      const remaining = Math.max(0, 60 - elapsed);
      setTimeLeft(remaining);
      if (remaining <= 0) {
        onDismiss();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lead.timestamp, onDismiss]);

  const maxDrag = sliderWidth.current || 200;
  const progress = Math.min(sliderX / maxDrag, 1);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX - sliderX;
    setIsDragging(true);
  }, [sliderX]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    const newX = Math.max(0, Math.min(e.touches[0].clientX - touchStartX.current, maxDrag));
    setSliderX(newX);
  }, [isDragging, maxDrag]);

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);
    if (sliderX > maxDrag * 0.7) {
      setSwiped(true);
      onAccept(lead.leadRequestId);
    } else {
      setSliderX(0);
    }
  }, [sliderX, maxDrag, onAccept, lead.leadRequestId]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    touchStartX.current = e.clientX - sliderX;
    setIsDragging(true);
    const handleMouseMove = (ev: MouseEvent) => {
      const newX = Math.max(0, Math.min(ev.clientX - touchStartX.current, maxDrag));
      setSliderX(newX);
    };
    const handleMouseUp = () => {
      setIsDragging(false);
      setSliderX(prev => {
        if (prev > maxDrag * 0.7) {
          setSwiped(true);
          onAccept(lead.leadRequestId);
          return prev;
        }
        return 0;
      });
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [sliderX, maxDrag, onAccept, lead.leadRequestId]);

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col animate-fadeIn"
      style={{ background: '#1A2B47' }}
    >
      <div className="flex-1 flex flex-col items-center justify-center px-6 relative">
        <button
          onClick={onDismiss}
          className="absolute top-6 right-6 w-10 h-10 rounded-full flex items-center justify-center"
          style={{ background: 'rgba(255,255,255,0.1)' }}
          data-testid="button-dismiss-lead"
        >
          <X size={20} className="text-white/60" />
        </button>

        <div
          className="w-24 h-24 rounded-full flex items-center justify-center mb-6 animate-scaleIn"
          style={{ background: '#C5A059' }}
        >
          <Phone size={40} className="text-white" />
        </div>

        <div
          className="text-center mb-6 animate-slideUp"
        >
          <h1 className="text-2xl font-bold text-white mb-1" style={{ fontFamily: 'sans-serif' }}>
            New Lead Alert!
          </h1>
          <p className="text-sm" style={{ color: 'rgba(212,175,55,0.8)' }}>
            Swipe to accept • 30 AK Credits
          </p>
        </div>

        <div
          className="w-full max-w-sm rounded-2xl p-5 mb-6 animate-slideUp"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }}
        >
          <div className="flex items-center gap-3 mb-3">
            <span className="text-2xl">{CATEGORY_ICONS[lead.category] || '⚖️'}</span>
            <div>
              <h3 className="text-white font-bold text-sm">{lead.category} Case</h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: '#C5A05920', color: '#C5A059' }}>
                {lead.caseId}
              </span>
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <Clock size={12} style={{ color: timeLeft <= 10 ? '#FF4444' : '#C5A059' }} />
              <span className="text-sm font-bold" style={{ color: timeLeft <= 10 ? '#FF4444' : '#C5A059' }}>
                {timeLeft}s
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl mb-3" style={{ background: 'rgba(255,255,255,0.06)' }}>
            <p className="text-white/90 text-sm leading-relaxed">{lead.summary}</p>
          </div>

          {lead.customerQuery && lead.customerQuery !== lead.summary && (
            <p className="text-xs leading-relaxed" style={{ color: 'rgba(255,255,255,0.5)' }}>
              "{lead.customerQuery}"
            </p>
          )}
        </div>

        <div
          className="flex items-center gap-2 mb-6 animate-fadeIn"
        >
          <AlertTriangle size={14} style={{ color: '#FF8C00' }} />
          <p className="text-xs" style={{ color: '#FF8C00' }}>
            Ignore karne par -5 KTS penalty lagegi
          </p>
        </div>

        {!swiped && !accepting && (
          <div
            ref={sliderRef}
            className="w-full max-w-sm h-16 rounded-full relative overflow-hidden animate-slideUp"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(212,175,55,0.3)' }}
          >
            <div
              className="absolute inset-0 rounded-full"
              style={{ background: 'rgba(212,175,55,0.08)', opacity: progress * 0.3 }}
            />

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <p
                className="text-sm font-bold"
                style={{ color: 'rgba(212,175,55,0.5)' }}
              >
                Swipe to Accept <ChevronRight size={14} className="inline" />
              </p>
            </div>

            <div
              className="absolute left-1 top-1 w-14 h-14 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing z-10 select-none"
              style={{ transform: `translateX(${sliderX}px)` }}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              data-testid="slider-accept-lead"
            >
              <div className="w-full h-full rounded-full flex items-center justify-center"
                   style={{ background: '#C5A059' }}>
                <ChevronRight size={24} className="text-white" />
              </div>
            </div>

            <div
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ transform: `scale(${progress})` }}
            >
              <Scale size={20} style={{ color: '#C5A059' }} />
            </div>
          </div>
        )}

        {(swiped || accepting) && (
          <div
            className="text-center animate-scaleIn"
          >
            <div
              className="w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center"
              style={{ background: '#13880830' }}
            >
              <Zap size={28} style={{ color: '#138808' }} />
            </div>
            <p className="text-white font-bold text-sm">Accepting lead...</p>
            <p className="text-xs mt-1" style={{ color: '#C5A05980' }}>30 AK Credits charge honge</p>
          </div>
        )}
      </div>
    </div>
  );
}
