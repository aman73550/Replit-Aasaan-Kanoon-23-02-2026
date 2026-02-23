import { Layout } from "@/components/Layout";
import {
  ArrowLeft, Send, MessageSquare, Scale, Phone, User, Loader2,
  Search, MoreVertical, Clock, ChevronRight, Shield, Sparkles,
  Info, PhoneCall, Video, Smile, Home, MessageCircle, Users, Timer, AlertTriangle, Star
} from "lucide-react";
import { useState, useEffect, useRef, useCallback } from "react";
import { useAppStore } from "@/lib/store";
import { useLocation, useRoute } from "wouter";
import { CallVerificationModal } from "@/components/CallVerificationModal";

interface ChatRoom {
  id: string;
  caseId: string;
  customerId: string;
  advocateId: string;
  customerName: string;
  advocateName: string;
  customerPhone?: string;
  advocatePhone?: string;
  status: string;
  createdAt: string;
  callVerified?: string;
  callVerifiedAt?: string;
}

interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  messageType: string;
  createdAt: string;
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function getAvatarColor(name: string) {
  const colors = ['#1B4F72', '#7D3C98', '#196F3D', '#B9770E', '#922B21', '#2E4053'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'अभी';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(dateStr).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });
}

export default function Chat() {
  const { user } = useAppStore();
  const [, navigate] = useLocation();
  const [, params] = useRoute("/chat/:roomId");
  const roomId = params?.roomId;

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showRoomMenu, setShowRoomMenu] = useState(false);
  const [showCallVerification, setShowCallVerification] = useState(false);
  const [callTimerMinutes, setCallTimerMinutes] = useState<number | null>(null);
  const [callTimerSeconds, setCallTimerSeconds] = useState(0);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackRatings, setFeedbackRatings] = useState<Record<string, number>>({
    communication: 0, knowledge: 0, responsiveness: 0, professionalism: 0, outcome: 0
  });
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const feedbackShownForRef = useRef<Set<string | number>>(new Set());
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [showStatusConfirm, setShowStatusConfirm] = useState<{ key: string; label: string; color: string; emoji: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!user) return;
    fetch(`/api/chat/rooms/${user.id}`)
      .then(r => r.json())
      .then(data => { setRooms(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    if (roomId && rooms.length > 0) {
      const room = rooms.find(r => r.id === roomId);
      if (room) {
        setSelectedRoom(room);
        loadMessages(roomId);
      }
    }
  }, [roomId, rooms]);

  useEffect(() => {
    if (!selectedRoom || !user) return;
    const terminalStatuses = ['completed', 'mutual_settlement', 'mutual_closure'];
    const isCustomer = user.id === selectedRoom.customerId;
    const isTerminal = terminalStatuses.includes(selectedRoom.status || '');
    if (isCustomer && isTerminal && !feedbackShownForRef.current.has(selectedRoom.id)) {
      feedbackShownForRef.current.add(selectedRoom.id);
      setTimeout(() => setShowFeedback(true), 800);
    }
  }, [selectedRoom, user]);

  useEffect(() => {
    if (!selectedRoom) return;
    const poll = () => { if (document.visibilityState === 'visible') loadMessages(selectedRoom.id); };
    pollRef.current = setInterval(poll, 30000);
    const onVisChange = () => {
      if (document.visibilityState === 'visible') poll();
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [selectedRoom]);

  useEffect(() => {
    if (!selectedRoom || (selectedRoom.callVerified && selectedRoom.callVerified !== "pending")) {
      setCallTimerMinutes(null);
      return;
    }
    const created = new Date(selectedRoom.createdAt).getTime();
    const total15Min = 15 * 60 * 1000;
    const tick = () => {
      const remaining = Math.max(0, total15Min - (Date.now() - created));
      setCallTimerMinutes(Math.floor(remaining / 60000));
      setCallTimerSeconds(Math.floor((remaining % 60000) / 1000));
      if (remaining <= 0 && !user?.isAdvocate && user?.id === selectedRoom.customerId) {
        setShowCallVerification(true);
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [selectedRoom, user]);

  useEffect(() => {
    const handleCallVerifyPrompt = (event: CustomEvent<{ chatRoomId: string }>) => {
      if (selectedRoom && selectedRoom.id === event.detail.chatRoomId && user?.id === selectedRoom.customerId) {
        setShowCallVerification(true);
      }
    };
    window.addEventListener('call_verification_prompt', handleCallVerifyPrompt as EventListener);
    return () => window.removeEventListener('call_verification_prompt', handleCallVerifyPrompt as EventListener);
  }, [selectedRoom, user]);

  const handleCallVerification = useCallback(async (verified: boolean) => {
    if (!selectedRoom) return;
    try {
      await fetch('/api/chat/verify-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatRoomId: selectedRoom.id,
          verified,
        }),
      });
      setShowCallVerification(false);
      setSelectedRoom({ ...selectedRoom, callVerified: verified ? "verified" : "no" });
    } catch {}
  }, [selectedRoom]);

  const submitFeedback = async () => {
    if (!selectedRoom || feedbackSubmitting) return;
    setFeedbackSubmitting(true);
    try {
      await fetch('/api/kts/case-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          advocateId: selectedRoom.advocateId,
          caseId: selectedRoom.caseId,
          ratings: feedbackRatings,
        }),
      });
      setShowFeedback(false);
      setFeedbackRatings({ communication: 0, knowledge: 0, responsiveness: 0, professionalism: 0, outcome: 0 });
    } catch {}
    setFeedbackSubmitting(false);
  };

  const updateRoomStatus = async (newStatus: string, label: string) => {
    if (!selectedRoom || !user || statusUpdating) return;
    setStatusUpdating(true);
    try {
      const res = await fetch(`/api/chat/room/${selectedRoom.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, userId: user.id }),
      });
      if (res.ok) {
        setSelectedRoom({ ...selectedRoom, status: newStatus });
        setRooms(prev => prev.map(r => r.id === selectedRoom.id ? { ...r, status: newStatus } : r));
        await fetch('/api/chat/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomId: selectedRoom.id,
            senderId: 'system',
            content: `📌 Case status updated to "${label}" by ${user.isAdvocate ? 'Advocate' : 'Customer'}`,
            messageType: 'system',
          }),
        });
        await loadMessages(selectedRoom.id);
      }
    } catch {}
    setStatusUpdating(false);
    setShowStatusConfirm(null);
  };

  const loadMessages = async (rId: string) => {
    try {
      const res = await fetch(`/api/chat/messages/${rId}`);
      const data = await res.json();
      setMessages(data);
    } catch {}
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedRoom || !user || sending) return;
    setSending(true);
    try {
      await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: selectedRoom.id,
          senderId: user.id,
          content: newMessage.trim(),
        }),
      });
      setNewMessage('');
      await loadMessages(selectedRoom.id);
      inputRef.current?.focus();
    } catch {}
    setSending(false);
  };

  const openRoom = (room: ChatRoom) => {
    setSelectedRoom(room);
    loadMessages(room.id);
    navigate(`/chat/${room.id}`);
  };

  if (!user) {
    return (
      <Layout>
        <div className="min-h-screen flex flex-col items-center justify-center px-6 bg-gray-50 dark:bg-[#0d0d0d]">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 bg-gray-100 dark:bg-white/[0.04]">
            <MessageSquare size={28} className="text-[#C5A059]" />
          </div>
          <h2 className="text-lg font-semibold text-[#1A2B47] dark:text-white">Login Required</h2>
          <p className="text-sm text-center mt-2 text-gray-500 dark:text-gray-400">Chat access ke liye pehle login karein</p>
          <button
            onClick={() => navigate('/login')}
            className="mt-5 px-8 py-3 rounded-xl font-semibold text-sm transition-all active:scale-95 bg-[#C5A059] text-[#121212]"
            data-testid="button-login-chat"
          >
            Login Karein
          </button>
        </div>
      </Layout>
    );
  }

  const otherName = (room: ChatRoom) =>
    user.isAdvocate ? room.customerName : room.advocateName;

  const filteredRooms = rooms.filter(r =>
    otherName(r).toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.caseId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && selectedRoom && selectedRoom.advocateId === user?.id) {
        // Advocate returned from dialer, wait 2 seconds then show verification reminder or similar if needed
        // For now, we just refresh to see if dialerOpenedAt is updated (though we update it optimistically)
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [selectedRoom, user]);

  if (selectedRoom) {
    const partnerName = otherName(selectedRoom);
    const avatarBg = getAvatarColor(partnerName);
    const initials = getInitials(partnerName);

    return (
      <div className="fixed inset-0 flex flex-col z-50 bg-gray-50 dark:bg-[#0d0d0d]">
        <div className="shrink-0 px-3 py-3 flex items-center gap-3 safe-area-top bg-white dark:bg-[#121212] border-b border-gray-200 dark:border-white/[0.06]">
          <button
            onClick={() => { setSelectedRoom(null); navigate('/chat'); }}
            className="w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform bg-gray-100 dark:bg-white/[0.06]"
            data-testid="button-back-chat"
          >
            <ArrowLeft size={18} className="text-gray-600 dark:text-gray-300" />
          </button>

          <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
               style={{ background: avatarBg }}>
            {initials}
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-[#1A2B47] dark:text-white truncate">{partnerName}</h2>
            <p className="text-[10px] truncate text-gray-500 dark:text-gray-400 mt-0.5">{selectedRoom.caseId}</p>
          </div>

          <div className="flex items-center gap-1.5">
            {callTimerMinutes !== null && (!selectedRoom.callVerified || selectedRoom.callVerified === "pending") && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-100 dark:bg-white/[0.06]">
                <Timer size={12} className={callTimerMinutes < 3 ? 'text-red-400' : 'text-[#C5A059]'} />
                <span className={`text-[11px] font-bold font-mono ${callTimerMinutes < 3 ? 'text-red-400' : 'text-[#C5A059]'}`}>
                  {String(callTimerMinutes).padStart(2, '0')}:{String(callTimerSeconds).padStart(2, '0')}
                </span>
              </div>
            )}
            {selectedRoom.callVerified === "verified" && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10">
                <Phone size={10} className="text-emerald-400" />
                <span className="text-[10px] font-bold text-emerald-400">Verified</span>
              </div>
            )}
            {selectedRoom.callVerified === "no" && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500/10">
                <AlertTriangle size={10} className="text-red-400" />
                <span className="text-[10px] font-bold text-red-400">No Call</span>
              </div>
            )}
            <a 
              href={`tel:${selectedRoom.advocateId === user?.id ? selectedRoom.customerPhone : selectedRoom.advocatePhone}`}
              onClick={() => {
                if (selectedRoom.advocateId === user?.id) {
                  fetch('/api/chat/log-dialer', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ chatRoomId: selectedRoom.id })
                  });
                }
              }}
              className="w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform bg-[#C5A059]"
              data-testid="button-chat-call-sim"
            >
              <Phone size={15} className="text-[#121212]" />
            </a>
            <button
              onClick={() => setShowRoomMenu(!showRoomMenu)}
              className="w-9 h-9 rounded-full flex items-center justify-center active:scale-90 transition-transform bg-gray-100 dark:bg-white/[0.06]"
              data-testid="button-chat-menu"
            >
              <MoreVertical size={16} className="text-gray-500 dark:text-gray-400" />
            </button>
          </div>
        </div>

        <div className="shrink-0 px-3 py-2 border-b border-gray-200 dark:border-white/[0.06] bg-white dark:bg-[#121212] overflow-x-auto">
          <div className="flex gap-1.5 min-w-max">
            {[
              { key: "case_running", label: "Case Running", color: "#3b82f6", emoji: "⚡" },
              { key: "completed", label: "Completed", color: "#22c55e", emoji: "✅" },
              { key: "mutual_settlement", label: "Settlement", color: "#22c55e", emoji: "🤝" },
              { key: "mutual_closure", label: "Closure", color: "#C5A059", emoji: "📋" },
              { key: "documentation_pending", label: "Docs Pending", color: "#f59e0b", emoji: "📄" },
              { key: "under_legal_review", label: "Legal Review", color: "#a78bfa", emoji: "🔍" },
              { key: "fees_dispute", label: "Fees Dispute", color: "#f87171", emoji: "💰" },
              { key: "inactive", label: "Inactive", color: "#6b7280", emoji: "⏸️" },
            ].map(s => {
              const currentStatus = selectedRoom.status === "active" ? "case_running" : (selectedRoom.status || "case_running");
              const isActive = currentStatus === s.key;
              return (
                <button
                  key={s.key}
                  disabled={statusUpdating || isActive}
                  onClick={() => {
                    if (!isActive) setShowStatusConfirm(s);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap transition-all active:scale-95 ${
                    isActive
                      ? "text-white"
                      : "text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/[0.04] hover:bg-gray-200 dark:hover:bg-white/[0.08]"
                  }`}
                  style={isActive ? { background: s.color } : {}}
                >
                  <span className="mr-1">{s.emoji}</span>{s.label}
                </button>
              );
            })}
          </div>
        </div>

        <>
          {showStatusConfirm && (
            <div
              className="animate-slideUp fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-4"
              onClick={() => setShowStatusConfirm(null)}
            >
              <div
                className="animate-scaleIn bg-white dark:bg-[#1a1a1a] rounded-2xl w-full max-w-sm p-5 border border-gray-200 dark:border-white/[0.06]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-center mb-5">
                  <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: `${showStatusConfirm.color}15` }}>
                    <span className="text-2xl">{showStatusConfirm.emoji}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#1A2B47] dark:text-white">Status Change</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">
                    Kya aap case ka status <span className="font-semibold" style={{ color: showStatusConfirm.color }}>"{showStatusConfirm.label}"</span> mein badalna chahte hain?
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <button
                    onClick={() => setShowStatusConfirm(null)}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/[0.04] active:scale-95 transition-transform"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => updateRoomStatus(showStatusConfirm.key, showStatusConfirm.label)}
                    disabled={statusUpdating}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white active:scale-95 transition-transform disabled:opacity-50"
                    style={{ background: showStatusConfirm.color }}
                  >
                    {statusUpdating ? 'Updating...' : 'Confirm'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>

        <>
          {showRoomMenu && (
            <>
              <div
                className="animate-slideUp fixed inset-0 z-30"
                onClick={() => setShowRoomMenu(false)}
              />
              <div
                className="animate-scaleIn absolute right-3 top-16 z-40 rounded-2xl overflow-hidden bg-white dark:bg-[#1a1a1a] border border-gray-200 dark:border-white/[0.06] w-52"
              >
                {[
                  { icon: Info, label: 'Case Details' },
                  { icon: Phone, label: 'Phone Number' },
                  { icon: Shield, label: 'Report Issue' },
                ].map((item, i) => (
                  <button key={i}
                    onClick={() => setShowRoomMenu(false)}
                    className="flex items-center gap-3 w-full px-4 py-3 text-sm text-left active:bg-gray-100 dark:active:bg-white/[0.04] transition-colors border-b border-gray-100 dark:border-white/[0.04] last:border-0 text-gray-700 dark:text-gray-300"
                  >
                    <item.icon size={16} className="text-[#C5A059]" />
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </>

        <div className="flex-1 overflow-y-auto px-4 py-4 bg-gray-50 dark:bg-[#0d0d0d]">
          <div className="mx-auto text-center mb-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-white/[0.03] text-gray-500 dark:text-gray-600">
              <Shield size={10} className="text-gray-400 dark:text-gray-600" />
              End-to-end secured by Aasaan Kanoon
            </div>
          </div>

          {messages.length === 0 && (
            <div
              className="animate-slideUp text-center py-12"
            >
              <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-gray-100 dark:bg-white/[0.04]">
                <Sparkles size={24} className="text-[#C5A059]" />
              </div>
              <p className="text-sm font-semibold text-[#1A2B47] dark:text-gray-200">Baat shuru karein!</p>
              <p className="text-xs mt-1.5 max-w-[240px] mx-auto text-gray-500 dark:text-gray-600">
                Apna sawal ya case ki details yahan share karein
              </p>
            </div>
          )}

          {messages.map((msg, idx) => {
            const isMe = msg.senderId === user.id;
            const isSystem = msg.senderId === "system" || msg.messageType === "system";
            const showDateHeader = idx === 0 || new Date(messages[idx - 1].createdAt).toDateString() !== new Date(msg.createdAt).toDateString();
            const isAiContext = isSystem && msg.content.startsWith("📋");
            const isWarning = isSystem && msg.content.startsWith("⚠️");

            return (
              <div key={msg.id}>
                {showDateHeader && (
                  <div className="text-center my-5">
                    <span className="inline-block px-3 py-1 rounded-full text-[10px] font-medium tracking-wide bg-gray-100 dark:bg-white/[0.04] text-gray-500">
                      {new Date(msg.createdAt).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                )}
                {isAiContext ? (
                  <div
                    className="animate-slideUp mb-4 mx-auto max-w-[95%]"
                  >
                    <div className="p-4 rounded-2xl bg-gray-50 dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.06]">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-[#C5A059]/10">
                          <Sparkles size={14} className="text-[#C5A059]" />
                        </div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C5A059]">AI Case Summary</span>
                      </div>
                      {msg.content.split('\n').map((line, li) => {
                        const boldMatch = line.match(/^\*\*(.*?)\*\*/);
                        if (line.startsWith("📋")) {
                          const topicText = line.replace("📋", "").replace(/\*\*/g, "").trim();
                          return <p key={li} className="text-sm font-semibold text-[#1A2B47] dark:text-gray-200 mb-1">{topicText}</p>;
                        }
                        if (line.startsWith("🔖") || line.startsWith("📂") || line.startsWith("🔓")) {
                          return <p key={li} className="text-[11px] font-medium mt-1 text-[#C5A059]">{line}</p>;
                        }
                        if (line.trim() === "") return null;
                        return <p key={li} className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed">{line}</p>;
                      })}
                    </div>
                  </div>
                ) : isWarning ? (
                  <div
                    className="animate-slideUp flex justify-center mb-4"
                  >
                    <div className="max-w-[90%] px-4 py-2.5 rounded-full bg-red-500/[0.08] text-center">
                      <p className="text-xs text-red-400 font-medium">{msg.content}</p>
                    </div>
                  </div>
                ) : isSystem ? (
                  <div
                    className="animate-slideUp flex justify-center mb-4"
                  >
                    <div className="max-w-[85%] px-4 py-2 rounded-full bg-gray-100 dark:bg-white/[0.04] text-center">
                      <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{msg.content}</p>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`animate-slideUp flex mb-3 ${isMe ? 'justify-end' : 'justify-start'}`}
                    data-testid={`message-${msg.id}`}
                  >
                    <div
                      className={`max-w-[80%] px-4 py-2.5 text-[14px] leading-relaxed ${
                        isMe 
                          ? 'bg-[#C5A059] text-[#121212] rounded-2xl rounded-br-md' 
                          : 'bg-white dark:bg-[#1a1a1a] text-gray-800 dark:text-gray-200 rounded-2xl rounded-bl-md border border-gray-200 dark:border-transparent'
                      }`}
                    >
                      {msg.content}
                      <div className={`flex items-center gap-1 mt-1 ${isMe ? 'justify-end' : ''}`}>
                        <Clock size={9} className={isMe ? 'text-[#121212]/40' : 'text-gray-400 dark:text-gray-600'} />
                        <p className={`text-[9px] font-medium ${isMe ? 'text-[#121212]/50' : 'text-gray-400 dark:text-gray-600'}`}>
                          {new Date(msg.createdAt).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        <div className="shrink-0 px-3 py-2.5 safe-area-bottom bg-white dark:bg-[#121212] border-t border-gray-200 dark:border-white/[0.06]">
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 px-4 rounded-full bg-gray-100 dark:bg-white/[0.04]">
              <button className="shrink-0 text-gray-400 dark:text-gray-600 active:scale-90 transition-transform">
                <Smile size={20} />
              </button>
              <input
                ref={inputRef}
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                placeholder="Message likhein..."
                className="flex-1 py-3 text-sm bg-transparent outline-none text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 dark:placeholder:text-gray-600"
                data-testid="input-chat-message"
              />
            </div>
            <button
              onClick={sendMessage}
              disabled={!newMessage.trim() || sending}
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition-all ${
                newMessage.trim() ? 'bg-[#C5A059]' : 'bg-gray-100 dark:bg-white/[0.04]'
              }`}
              data-testid="button-send-message"
            >
              {sending
                ? <Loader2 size={18} className="animate-spin text-gray-400" />
                : <Send size={18} className={newMessage.trim() ? 'text-[#121212]' : 'text-gray-400 dark:text-gray-600'} style={{ transform: 'translateX(1px)' }} />
              }
            </button>
          </div>
        </div>

        <CallVerificationModal
          open={showCallVerification}
          advocateId={selectedRoom.advocateId}
          chatRoomId={selectedRoom.id}
          onResponse={handleCallVerification}
        />

        {/* === FEEDBACK MODAL === */}
        <>
          {showFeedback && (
            <div
              className="animate-slideUp fixed inset-0 z-[200] bg-black/50 flex items-center justify-center p-4"
            >
              <div
                className="animate-scaleIn bg-white dark:bg-[#1a1a1a] rounded-2xl w-full max-w-sm p-5 border border-gray-200 dark:border-white/[0.06]"
              >
                <div className="text-center mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-[#C5A059]/10 flex items-center justify-center mx-auto mb-3">
                    <Star size={24} className="text-[#C5A059]" />
                  </div>
                  <h3 className="text-base font-semibold text-[#1A2B47] dark:text-white">Rate Your Advocate</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">Apna feedback dein - {selectedRoom.caseId}</p>
                </div>

                <div className="space-y-3.5">
                  {[
                    { key: 'communication', label: 'Communication' },
                    { key: 'knowledge', label: 'Legal Knowledge' },
                    { key: 'responsiveness', label: 'Responsiveness' },
                    { key: 'professionalism', label: 'Professionalism' },
                    { key: 'outcome', label: 'Outcome Satisfaction' },
                  ].map(cat => (
                    <div key={cat.key} className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{cat.label}</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            key={star}
                            onClick={() => setFeedbackRatings(prev => ({ ...prev, [cat.key]: star }))}
                            className="active:scale-90 transition-transform"
                          >
                            <Star
                              size={18}
                              className={star <= (feedbackRatings[cat.key] || 0) ? 'text-[#C5A059] fill-[#C5A059]' : 'text-gray-300 dark:text-white/[0.08]'}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2.5 mt-5">
                  <button
                    onClick={() => setShowFeedback(false)}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/[0.04] active:scale-95 transition-transform"
                  >
                    Skip
                  </button>
                  <button
                    onClick={submitFeedback}
                    disabled={feedbackSubmitting}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-[#121212] bg-[#C5A059] active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {feedbackSubmitting ? 'Submitting...' : 'Submit'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col z-50 bg-gray-50 dark:bg-[#0d0d0d]">
      <div className="shrink-0 bg-white dark:bg-[#121212] border-b border-gray-200 dark:border-white/[0.06]">
        <div className="px-5 pt-5 pb-4 flex items-center justify-between safe-area-top">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/home')}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-100 dark:bg-white/[0.06] active:scale-90 transition-transform"
              data-testid="button-back-rooms"
            >
              <ArrowLeft size={20} className="text-gray-600 dark:text-gray-300" />
            </button>
            <div>
              <h1 className="text-lg font-semibold text-[#1A2B47] dark:text-white tracking-tight leading-none">Baat-cheet</h1>
              <p className="text-[10px] font-medium text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-widest">
                {rooms.length > 0 ? `${rooms.length} Active Case${rooms.length > 1 ? 's' : ''}` : 'Your Conversations'}
              </p>
            </div>
          </div>
          <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-100 dark:bg-white/[0.06]">
            <MessageSquare size={20} className="text-[#C5A059]" />
          </div>
        </div>

        <div className="px-5 pb-4">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-600" />
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Case ya Vakeel dhoondhein..."
              className="w-full h-11 pl-11 pr-4 rounded-full text-sm outline-none bg-gray-100 dark:bg-white/[0.04] text-[#1A2B47] dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-600 transition-all focus:bg-gray-200 dark:focus:bg-white/[0.06]"
              data-testid="input-search-chat"
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-20">
        {loading && (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4 bg-[#C5A059]/10">
              <Loader2 size={24} className="animate-spin text-[#C5A059]" />
            </div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Loading conversations...</p>
          </div>
        )}

        {!loading && rooms.length === 0 && (
          <div
            className="animate-slideUp flex flex-col items-center justify-center px-8 pt-16"
          >
            <div className="relative mb-6">
              <div className="w-24 h-24 rounded-3xl flex items-center justify-center bg-gray-100 dark:bg-white/[0.04]">
                <MessageSquare size={40} className="text-[#C5A059]" />
              </div>
              <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center bg-[#C5A059]">
                <Sparkles size={12} className="text-[#121212]" />
              </div>
            </div>

            <h3 className="text-lg font-semibold text-[#1A2B47] dark:text-white mb-1.5">
              Koi chat nahi hai
            </h3>
            <p className="text-sm text-center leading-relaxed max-w-[280px] mb-8 text-gray-500 dark:text-gray-400">
              Vakeel se connect hone ke baad aapki sabhi baatcheet yahan dikhegi
            </p>

            <button
              onClick={() => navigate('/connect')}
              className="w-full max-w-[280px] py-3.5 rounded-2xl font-semibold text-sm transition-all active:scale-[0.97] bg-[#C5A059] text-[#121212]"
              data-testid="button-find-advocate"
            >
              <div className="flex items-center justify-center gap-2">
                <Scale size={18} />
                Vakeel se Connect Karein
              </div>
            </button>

            <div className="flex items-center gap-4 mt-8 w-full max-w-[280px]">
              <div className="flex-1 h-px bg-gray-200 dark:bg-white/[0.06]" />
              <span className="text-[10px] font-medium text-gray-400 dark:text-gray-600">ya</span>
              <div className="flex-1 h-px bg-gray-200 dark:bg-white/[0.06]" />
            </div>

            <button
              onClick={() => navigate('/forum')}
              className="mt-4 w-full max-w-[280px] py-3.5 rounded-2xl font-semibold text-sm transition-all active:scale-[0.97] bg-gray-100 dark:bg-white/[0.04] text-gray-700 dark:text-gray-300"
              data-testid="button-go-forum"
            >
              <div className="flex items-center justify-center gap-2">
                <Users size={16} className="text-[#C5A059]" />
                Forum pe sawal poochhein
              </div>
            </button>
          </div>
        )}

        {!loading && filteredRooms.length > 0 && (
          <div className="px-4 py-3 space-y-1.5">
            {filteredRooms.map((room, idx) => {
              const name = otherName(room);
              const avatarBg = getAvatarColor(name);
              const initials = getInitials(name);
              return (
                <div
                  key={room.id}
                  onClick={() => openRoom(room)}
                  className="animate-scaleIn flex items-center gap-3.5 p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-gray-200 dark:border-white/[0.04] cursor-pointer active:scale-[0.98] transition-all hover:bg-gray-50 dark:hover:bg-white/[0.05]"
                  data-testid={`room-${room.id}`}
                >
                  <div className="relative shrink-0">
                    <div className="rounded-full flex items-center justify-center text-white text-sm font-bold"
                         style={{ background: avatarBg, width: 48, height: 48 }}>
                      {initials}
                    </div>
                    <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-gray-50 dark:border-[#0d0d0d]" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14px] font-semibold truncate text-[#1A2B47] dark:text-gray-200">{name}</h3>
                      <span className="text-[10px] shrink-0 font-medium text-gray-500 dark:text-gray-400">
                        {timeAgo(room.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1.5 gap-2">
                      <div className="flex items-center gap-1.5">
                        <Scale size={11} className="text-gray-400 dark:text-gray-600" />
                        <p className="text-[11px] truncate text-gray-500 dark:text-gray-400">
                          {room.caseId}
                        </p>
                      </div>
                      <div className="px-2 py-0.5 rounded-full text-[9px] font-semibold shrink-0" style={{
                        background: {
                          active: 'rgba(34,197,94,0.1)', case_running: 'rgba(59,130,246,0.1)', completed: 'rgba(34,197,94,0.1)', mutual_settlement: 'rgba(34,197,94,0.1)',
                          mutual_closure: 'rgba(197,160,89,0.1)', documentation_pending: 'rgba(245,158,11,0.1)', under_legal_review: 'rgba(167,139,250,0.1)',
                          fees_dispute: 'rgba(248,113,113,0.1)', inactive: 'rgba(107,114,128,0.1)',
                        }[room.status] || 'rgba(34,197,94,0.1)',
                        color: {
                          active: '#4ade80', case_running: '#60a5fa', completed: '#4ade80', mutual_settlement: '#4ade80',
                          mutual_closure: '#C5A059', documentation_pending: '#fbbf24', under_legal_review: '#a78bfa',
                          fees_dispute: '#f87171', inactive: '#9ca3af',
                        }[room.status] || '#4ade80',
                      }}>
                        {{ active: 'Active', case_running: 'Running', completed: 'Completed', mutual_settlement: 'Settlement', mutual_closure: 'Closure', documentation_pending: 'Docs Pending', under_legal_review: 'Legal Review', fees_dispute: 'Fee Dispute', inactive: 'Inactive' }[room.status] || room.status}
                      </div>
                    </div>
                  </div>

                  <ChevronRight size={16} className="text-gray-400 dark:text-gray-600 shrink-0" />
                </div>
              );
            })}
          </div>
        )}

        {!loading && rooms.length > 0 && filteredRooms.length === 0 && searchQuery && (
          <div className="text-center py-16">
            <Search size={32} className="mx-auto mb-3 text-gray-300 dark:text-gray-700" />
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">"{searchQuery}" se koi chat nahi mili</p>
          </div>
        )}
      </div>

      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-lg border-t border-gray-200 dark:border-white/[0.06] pb-safe-area z-40">
        <div className="flex justify-around items-center px-2 py-3">
          {[
            { icon: Shield, label: 'Safety', path: '/safety' },
            { icon: Home, label: 'Home', path: '/home' },
            { icon: MessageCircle, label: 'Chat', path: '/chat', active: true },
            { icon: Users, label: 'Forum', path: '/forum' },
            { icon: User, label: 'Account', path: '/accounts' },
          ].map((item) => {
            const isActive = item.active;
            return (
              <button
                key={item.label}
                onClick={() => navigate(item.path)}
                className="flex flex-col items-center justify-center min-w-[64px] h-12 transition-all duration-200 relative"
                data-testid={`nav-chat-${item.label.toLowerCase()}`}
              >
                <div className={`p-2.5 rounded-2xl transition-all duration-200 ease-out flex items-center justify-center ${
                  isActive 
                    ? 'bg-[#C5A059] text-[#121212] scale-110' 
                    : 'bg-transparent text-gray-400 dark:text-gray-600 hover:bg-gray-100 dark:hover:bg-white/[0.04]'
                }`}>
                  <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} className="transition-all duration-200" />
                </div>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
