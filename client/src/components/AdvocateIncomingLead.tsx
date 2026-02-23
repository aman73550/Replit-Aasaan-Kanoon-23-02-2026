import { useState, useRef, useCallback, useEffect } from "react";
import { Scale, Phone, X, CheckCircle2, AlertTriangle, Clock, WifiOff } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";

interface LeadAlert {
  leadRequestId: string;
  caseId: string;
  category: string;
  customerQuery: string;
  summary: string;
  isManual: boolean;
  timestamp: number;
}

const CATEGORY_ICONS: Record<string, string> = {
  'Criminal': '⚖️', 'Civil': '🏠', 'Family': '👨‍👩‍👧',
  'Labour': '🏭', 'Consumer': '🛒', 'Revenue': '📋', 'Constitutional': '🏛️',
};

export default function AdvocateIncomingLead() {
  const { user } = useAppStore();
  const { toast } = useToast();
  const [alert, setAlert] = useState<LeadAlert | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(300);
  const [result, setResult] = useState<{ caseId: string; chatRoomId: string; customerName: string; customerPhone: string } | null>(null);
  const [sliderX, setSliderX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartX = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const receivedAtRef = useRef<number>(0);
  const alertRef = useRef<LeadAlert | null>(null);
  const acceptedRef = useRef(false);

  const MAX_DRAG = 240;

  useEffect(() => {
    if (!alert) return;
    receivedAtRef.current = Date.now();
    setTimeLeft(300);
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - receivedAtRef.current) / 1000);
      const remaining = Math.max(0, 300 - elapsed);
      setTimeLeft(remaining);
      if (remaining <= 0 && !accepted) {
        setAlert(null);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [alert, accepted]);

  useEffect(() => {
    alertRef.current = alert;
  }, [alert]);

  useEffect(() => {
    acceptedRef.current = accepted;
  }, [accepted]);

  useEffect(() => {
    if (!user?.isAdvocate) return;

    const handleLeadAlert = (event: CustomEvent<LeadAlert>) => {
      setAlert(event.detail);
      setAccepted(false);
      setResult(null);
      setTimeLeft(300);
      setSliderX(0);
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880;
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 1.5);
      } catch {}
    };

    const handleCancelLead = (event: CustomEvent<{ leadRequestId: string; reason: string }>) => {
      const currentAlert = alertRef.current;
      const currentAccepted = acceptedRef.current;
      if (currentAlert && currentAlert.leadRequestId === event.detail.leadRequestId) {
        if (!currentAccepted) {
          toast({
            title: event.detail.reason === "taken" ? "Lead Taken" : "Lead Expired",
            description: event.detail.reason === "taken"
              ? "Kisi aur advocate ne pehle accept kar liya"
              : "Lead ka samay khatam ho gaya",
            variant: "destructive",
          });
          setAlert(null);
        }
      }
    };

    const handleKtsPenalty = (event: CustomEvent<{ points: number; reason: string }>) => {
      toast({
        title: `KTS -${event.detail.points}`,
        description: event.detail.reason,
        variant: "destructive",
      });
    };

    const handleAutoOffline = (event: CustomEvent<{ reason: string }>) => {
      toast({
        title: "Auto-Offline",
        description: event.detail.reason,
        variant: "destructive",
      });
    };

    window.addEventListener('lead_alert', handleLeadAlert as EventListener);
    window.addEventListener('cancel_lead', handleCancelLead as EventListener);
    window.addEventListener('kts_penalty', handleKtsPenalty as EventListener);
    window.addEventListener('auto_offline', handleAutoOffline as EventListener);

    return () => {
      window.removeEventListener('lead_alert', handleLeadAlert as EventListener);
      window.removeEventListener('cancel_lead', handleCancelLead as EventListener);
      window.removeEventListener('kts_penalty', handleKtsPenalty as EventListener);
      window.removeEventListener('auto_offline', handleAutoOffline as EventListener);
    };
  }, [user, toast]);

  const handleAccept = useCallback(async () => {
    if (!alert || !user || accepting) return;
    setAccepting(true);

    try {
      const res = await fetch('/api/leads/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadRequestId: alert.leadRequestId,
          advocateId: user.id,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Failed", description: data.message, variant: "destructive" });
        setAlert(null);
        setAccepting(false);
        return;
      }

      setAccepted(true);
      setResult(data);
      toast({ title: "Lead Won!", description: `Case ${data.caseId} accepted. 30 AK Credits deducted.` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setAccepting(false);
  }, [alert, user, accepting, toast]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX - sliderX;
    setIsDragging(true);
  }, [sliderX]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    const newX = Math.max(0, Math.min(e.touches[0].clientX - touchStartX.current, MAX_DRAG));
    setSliderX(newX);
  }, [isDragging]);

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);
    if (sliderX > MAX_DRAG * 0.7) {
      handleAccept();
    } else {
      setSliderX(0);
    }
  }, [sliderX, handleAccept]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    touchStartX.current = e.clientX - sliderX;
    setIsDragging(true);
    const handleMouseMove = (ev: MouseEvent) => {
      const newX = Math.max(0, Math.min(ev.clientX - touchStartX.current, MAX_DRAG));
      setSliderX(newX);
    };
    const handleMouseUp = () => {
      setIsDragging(false);
      setSliderX(prev => {
        if (prev > MAX_DRAG * 0.7) {
          handleAccept();
          return prev;
        }
        return 0;
      });
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  }, [sliderX, handleAccept]);

  const dismiss = () => {
    setAlert(null);
    setAccepted(false);
    setResult(null);
    setSliderX(0);
  };

  const progress = Math.min(sliderX / MAX_DRAG, 1);
  const sliderBgColor = `rgba(${Math.round(184 - 165 * progress)},${Math.round(134 - 2 * progress + 4 * progress)},${Math.round(11 - 3 * progress + progress * 0)},${0.15 + 0.15 * progress})`;

  if (!alert) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center animate-fadeIn"
      style={{ background: 'rgba(0,15,30,0.95)', backdropFilter: 'blur(20px)' }}
      data-testid="overlay-incoming-lead"
    >
      {!accepted && (
        <button
          onClick={dismiss}
          className="absolute top-5 right-5 z-20 w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-90 animate-fadeIn"
          style={{
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.15)',
            backdropFilter: 'blur(8px)',
          }}
          data-testid="button-dismiss-lead"
        >
          <X size={18} className="text-white/70" />
        </button>
      )}

      {!accepted ? (
        <div className="flex flex-col items-center px-6 w-full max-w-sm relative z-10 animate-scaleIn">
          <div
            className="w-24 h-24 rounded-full flex items-center justify-center mb-6"
            style={{ background: '#C5A059' }}
          >
            <Phone size={40} className="text-white" />
          </div>

          <div className="flex items-center gap-2 mb-4">
            <Clock size={14} style={{ color: timeLeft <= 30 ? '#FF4444' : '#C5A059' }} />
            <span className="text-lg font-bold" style={{ color: timeLeft <= 30 ? '#FF4444' : '#C5A059', fontFamily: 'monospace' }}>
              {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
            </span>
          </div>

          <h2 className="text-xl font-bold text-white text-center mb-1" style={{ fontFamily: 'sans-serif' }}>
            Incoming Lead Request
          </h2>
          <p className="text-sm text-gray-400 mb-1">Sabse pehle accept karne wala jeetega!</p>
          <p className="text-xs text-gray-500 mb-6">Swipe to accept • 30 AK Credits</p>

          <div className="w-full p-4 rounded-2xl mb-4" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(212,175,55,0.2)' }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">{CATEGORY_ICONS[alert.category] || '⚖️'}</span>
              <span className="text-sm font-bold" style={{ color: '#C5A059' }}>{alert.category} Matter</span>
            </div>
            {alert.summary && (
              <p className="text-sm text-white/90 leading-relaxed mb-2 font-medium">{alert.summary}</p>
            )}
            {alert.customerQuery && alert.customerQuery !== alert.summary && (
              <p className="text-xs text-gray-400 leading-relaxed italic">"{alert.customerQuery}"</p>
            )}
            <div className="flex items-center gap-2 mt-3">
              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: '#C5A05920', color: '#C5A059' }}>
                {alert.caseId}
              </span>
              {alert.isManual && (
                <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: '#13880820', color: '#138808' }}>
                  Direct Request
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={12} style={{ color: '#FF8C00' }} />
            <p className="text-[11px]" style={{ color: '#FF8C00' }}>Ignore par -5 KTS penalty lagegi</p>
          </div>

          <div className="w-full h-16 rounded-full relative overflow-hidden" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(212,175,55,0.3)' }}>
            <div className="absolute inset-0 rounded-full" style={{ background: sliderBgColor }} />
            <div
              className="absolute left-1 top-1 bottom-1 w-14 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
              style={{
                transform: `translateX(${sliderX}px)`,
                background: accepting ? '#138808' : '#C5A059',
                transition: isDragging ? 'none' : 'transform 200ms ease-out',
              }}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              data-testid="slider-accept"
            >
              {accepting ? (
                <Scale size={20} className="text-white animate-spin" />
              ) : (
                <Phone size={20} className="text-white" />
              )}
            </div>
            <p
              className="absolute inset-0 flex items-center justify-center text-sm font-bold pointer-events-none"
              style={{ color: 'rgba(212,175,55,0.6)' }}
            >
              Swipe to Accept →
            </p>
          </div>

        </div>
      ) : (
        <div className="flex flex-col items-center px-6 w-full max-w-sm relative z-10 animate-scaleIn">
          <div
            className="w-24 h-24 rounded-full flex items-center justify-center mb-6 animate-scaleIn"
            style={{ background: '#13880820' }}
          >
            <CheckCircle2 size={48} style={{ color: '#138808' }} />
          </div>

          <h2 className="text-xl font-bold text-white text-center mb-1" style={{ fontFamily: 'sans-serif' }}>
            Lead Accepted!
          </h2>
          <p className="text-sm text-gray-400 mb-6">30 AK Credits deducted</p>

          {result && (
            <div className="w-full space-y-3">
              <div className="p-4 rounded-2xl" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(19,136,8,0.3)' }}>
                <p className="text-[10px] text-gray-500">Case ID</p>
                <p className="text-sm font-bold" style={{ color: '#C5A059' }}>{result.caseId}</p>
              </div>
              <div className="p-4 rounded-2xl" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(212,175,55,0.2)' }}>
                <p className="text-[10px] text-gray-500">Client</p>
                <p className="text-sm font-bold text-white">{result.customerName}</p>
                <div className="flex flex-col gap-2 mt-2">
                  {result.customerPhone && (
                    <a 
                      href={`tel:${result.customerPhone}`} 
                      onClick={() => {
                        fetch('/api/chat/log-dialer', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ chatRoomId: result.chatRoomId })
                        });
                      }}
                      className="w-full py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]" 
                      style={{ background: '#C5A059', color: '#1A2B47' }}
                    >
                      <Phone size={14} /> Call via SIM
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          <button
            onClick={dismiss}
            className="mt-6 w-full py-3 rounded-xl font-bold text-sm"
            style={{ background: '#1A2B47', color: '#FFF' }}
            data-testid="button-close-accepted"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
