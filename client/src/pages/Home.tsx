import { Layout } from "@/components/Layout";
import { DecorativePattern } from "@/components/DecorativePattern";
import { FileText, Upload, MessageSquare, Mic, Newspaper, ChevronDown, X, ArrowLeft, RotateCcw, Share2, ExternalLink, Loader2, Bot, Send, ChevronUp, Scale, Award, Wallet, TrendingUp, Star, Users, Shield, Download, Paperclip, Volume2, StopCircle, ToggleLeft, ToggleRight, UserCheck, Bell, Search, User, Zap, Play, Globe, PhoneCall, ChevronRight, Trophy, ArrowRight, AlertTriangle, Camera, MapPin, Landmark } from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { useAppStore } from "@/lib/store";
import { LoginWall } from "@/components/LoginWall";
import { ConnectAdvocateOverlay } from "@/pages/ConnectAdvocate";
import DistrictLeaderboard from "@/components/DistrictLeaderboard";
import { useLocation } from "wouter";
import { useAdvocateOnline } from "@/hooks/useAdvocateOnline";
import AdvocateDashboard from "@/components/AdvocateDashboard";

async function parseSSEStream(
  response: Response,
  onContent: (text: string) => void,
  onDone?: () => void,
  onError?: (err: string) => void,
) {
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data: ")) continue;
      try {
        const data = JSON.parse(trimmed.slice(6));
        if (data.content) onContent(data.content);
        if (data.done) onDone?.();
        if (data.error) onError?.(data.error);
      } catch {}
    }
  }
  if (buffer.trim().startsWith("data: ")) {
    try {
      const data = JSON.parse(buffer.trim().slice(6));
      if (data.content) onContent(data.content);
    } catch {}
  }
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function AIChatOverlay({ onClose, mode, onLoginWall }: { onClose: () => void; mode: string | null; onLoginWall: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [guestCount, setGuestCount] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, guestToken, setAiLimitReached, setAiUsage } = useAppStore();

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, thinking]);

  const sendMessage = async (text?: string) => {
    const msgText = text || input.trim();
    if (!msgText || streaming) return;
    if (mode === "guest" && guestCount >= 10) { onLoginWall(); return; }
    const userMsg: ChatMessage = { role: "user", content: msgText };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setStreaming(true);
    setThinking(true);
    if (mode === "guest") setGuestCount((c) => c + 1);
    try {
      const bodyData: Record<string, unknown> = { messages: newMessages, guestMessageCount: mode === "guest" ? guestCount : undefined };
      if (user?.id) bodyData.userId = user.id;
      if (guestToken) bodyData.guestToken = guestToken;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (user?.id) headers['X-User-Id'] = user.id;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers,
        body: JSON.stringify(bodyData),
        credentials: "include",
      });
      if (!response.ok) {
        if (response.status === 429) {
          const errData = await response.json().catch(() => ({}));
          const aiUsage = errData.aiUsage || {};
          setAiUsage(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
          setAiLimitReached(true);
          setStreaming(false); setThinking(false); return;
        }
        if (response.status === 403) { onLoginWall(); setStreaming(false); setThinking(false); return; }
        const err = await response.json().catch(() => ({ message: "Server error" }));
        throw new Error(err.message || "Request failed");
      }
      const usageHeader = response.headers.get('X-AI-Usage');
      if (usageHeader) {
        try {
          const usage = JSON.parse(usageHeader);
          if (typeof usage.remaining === 'number' && typeof usage.limit === 'number') {
            setAiUsage(usage.remaining, usage.limit);
          }
        } catch {}
      }
      setThinking(false);
      const assistantMsg: ChatMessage = { role: "assistant", content: "" };
      setMessages([...newMessages, assistantMsg]);
      let fullText = "";
      await parseSSEStream(response, (content) => {
        fullText += content;
        setMessages((prev) => { const u = [...prev]; u[u.length - 1] = { role: "assistant", content: fullText }; return u; });
      }, undefined, (errMsg) => {
        setMessages((prev) => { const u = [...prev]; u[u.length - 1] = { role: "assistant", content: "Error: " + errMsg }; return u; });
      });
      if (!fullText) {
        setMessages((prev) => { const u = [...prev]; u[u.length - 1] = { role: "assistant", content: "Maaf karein, AI se koi jawab nahi mila." }; return u; });
      }
    } catch (err: any) {
      setThinking(false);
      setMessages((prev) => [...prev, { role: "assistant", content: `Error: ${err?.message || "Unknown error"}` }]);
    }
    setStreaming(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      sendMessage(`Uploaded document: ${file.name}\n\nContent:\n${text.slice(0, 3000)}`);
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-[55] flex flex-col bg-white dark:bg-[#121212]"
    >
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[#C5A059]/20 bg-white dark:bg-[#0f1219]">
        <button data-testid="button-close-ai-chat" onClick={onClose} className="w-9 h-9 rounded-xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 flex items-center justify-center active:scale-95 transition-transform">
          <ArrowLeft size={18} className="text-[#1A2B47] dark:text-gray-100 text-current" />
        </button>
        <div className="w-9 h-9 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] flex items-center justify-center">
          <Bot size={18} className="text-white" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">AI Legal Advocate</h3>
          <p className="text-[10px] text-green-600 dark:text-green-400 font-medium">Online — 24/7 Available</p>
        </div>
        {mode === "guest" && (
          <span className="text-[10px] bg-[#C5A059]/10 text-[#C5A059] px-2 py-0.5 rounded-full font-medium">
            {10 - guestCount} msgs left
          </span>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && !thinking && (
          <div className="text-center py-10">
            <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#1A2B47] mx-auto flex items-center justify-center mb-3">
              <Bot size={28} className="text-[#1A2B47] dark:text-[#C5A059]" />
            </div>
            <h3 className="font-bold text-[#1A2B47] dark:text-gray-100 text-sm">Namaste! AI Advocate Yahan Hai</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-xs mx-auto">
              Apna legal sawal poochein ya document upload karein
            </p>
            <div className="flex flex-wrap gap-2 justify-center mt-4">
              {["FIR kaise darj karein?", "Bail ka process kya hai?", "Tenant rights kya hain?"].map((q) => (
                <button key={q} onClick={() => setInput(q)}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1A2B47] text-[11px] text-[#1A2B47] dark:text-gray-100 font-medium active:scale-95 transition-transform">
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div key={idx}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div data-testid={`ai-chat-message-${idx}`}
              className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-[#1A2B47] text-white rounded-br-md"
                  : "bg-white dark:bg-[#1A2B47] text-[#1A2B47] dark:text-gray-100 rounded-bl-md border border-[#C5A059]/10"
              }`}>
              {msg.content}
            </div>
          </div>
        ))}
        {thinking && (
          <div className="flex justify-start">
            <div className="max-w-[85%] px-4 py-4 rounded-2xl rounded-bl-md bg-white dark:bg-[#1A2B47] border border-[#C5A059]/10 relative overflow-hidden">
              <div className="flex items-center gap-3 relative z-10">
                <div className="w-8 h-8 rounded-full bg-[#C5A059]/20 flex items-center justify-center">
                  <Bot size={14} className="text-[#C5A059]" />
                </div>
                <div className="flex gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="w-2.5 h-2.5 rounded-full bg-[#C5A059]" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-3 border-t border-[#C5A059]/20 bg-white dark:bg-[#0f1219]">
        <div className="flex gap-2">
          <button data-testid="button-ai-chat-attach" onClick={() => fileInputRef.current?.click()}
            className="w-11 h-11 rounded-xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 flex items-center justify-center active:scale-95 transition-transform text-[#1A2B47] dark:text-gray-100">
            <Paperclip size={18} className="text-current" />
          </button>
          <input ref={fileInputRef} type="file" accept=".pdf,.txt,.doc,.docx,.jpg,.png" className="hidden" onChange={handleFileUpload} />
          <input data-testid="input-ai-chat" value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()} disabled={streaming}
            placeholder="Apna sawal yahan likhein..."
            className="flex-1 h-11 px-4 rounded-xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 focus:outline-none text-sm text-[#1A2B47] dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 disabled:opacity-50" />
          <button data-testid="button-ai-chat-send" onClick={() => sendMessage()} disabled={!input.trim() || streaming}
            className="w-11 h-11 rounded-xl bg-navy-900 dark:bg-[#C5A059] text-white flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50">
            {streaming ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} className="text-current" />}
          </button>
        </div>
      </div>
    </div>
  );
}

function AITalkOverlay({ onClose, mode, onLoginWall }: { onClose: () => void; mode: string | null; onLoginWall: () => void }) {
  const { user, guestToken, setAiLimitReached, setAiUsage } = useAppStore();
  interface VoiceMsg { role: "user" | "ai"; text: string; }
  const [messages, setMessages] = useState<VoiceMsg[]>([]);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [finalText, setFinalText] = useState("");
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [streamingResponse, setStreamingResponse] = useState("");
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const silenceTimerRef = useRef<any>(null);
  const finalTextRef = useRef("");
  const interimTextRef = useRef("");
  const messagesRef = useRef<VoiceMsg[]>([]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, streamingResponse, interimText]);

  useEffect(() => { finalTextRef.current = finalText; }, [finalText]);
  useEffect(() => { interimTextRef.current = interimText; }, [interimText]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  useEffect(() => { return () => { window.speechSynthesis?.cancel(); if (ttsAudioRef.current) { ttsAudioRef.current.pause(); ttsAudioRef.current = null; } if (recognitionRef.current) try { recognitionRef.current.stop(); } catch {} }; }, []);

  const sendToAI = useCallback(async (userText: string) => {
    if (!userText.trim()) return;
    const userMsg: VoiceMsg = { role: "user", text: userText.trim() };
    setMessages(prev => [...prev, userMsg]);
    setProcessing(true);
    setStreamingResponse("");
    const latestMsgs = [...messagesRef.current, userMsg];
    const allMsgs = latestMsgs.map(m => ({ role: m.role === "user" ? "user" : "model", content: m.text }));
    try {
      const bodyData: Record<string, unknown> = { messages: allMsgs };
      if (user?.id) bodyData.userId = user.id;
      if (guestToken) bodyData.guestToken = guestToken;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (user?.id) headers['X-User-Id'] = user.id;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers,
        body: JSON.stringify(bodyData),
        credentials: "include",
      });
      if (!response.ok) {
        if (response.status === 429) {
          const errData = await response.json().catch(() => ({}));
          const aiUsage = errData.aiUsage || {};
          setAiUsage(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
          setAiLimitReached(true);
          setProcessing(false); return;
        }
        if (response.status === 403) { onLoginWall(); setProcessing(false); return; }
        throw new Error("AI error");
      }
      const usageHeader = response.headers.get('X-AI-Usage');
      if (usageHeader) {
        try {
          const usage = JSON.parse(usageHeader);
          if (typeof usage.remaining === 'number' && typeof usage.limit === 'number') {
            setAiUsage(usage.remaining, usage.limit);
          }
        } catch {}
      }
      let fullText = "";
      await parseSSEStream(
        response,
        (content) => { fullText += content; setStreamingResponse(fullText); },
        undefined,
        (errMsg) => { if (!fullText) setMessages(prev => [...prev, { role: "ai", text: "AI se jawab nahi mil paya. Dobara try karein." }]); }
      );
      if (fullText) {
        setMessages(prev => [...prev, { role: "ai", text: fullText }]);
        setStreamingResponse("");
        speakResponse(fullText);
      } else {
        setMessages(prev => [...prev, { role: "ai", text: "AI se koi jawab nahi mila. Dobara bolein." }]);
        setStreamingResponse("");
      }
    } catch (err: any) {
      setMessages(prev => [...prev, { role: "ai", text: `Error: ${err?.message || "Unknown error"}` }]);
      setStreamingResponse("");
    }
    setProcessing(false);
  }, [onLoginWall]);

  const startListening = () => {
    if (mode === "guest") { onLoginWall(); return; }
    if (aiSpeaking) { stopSpeaking(); }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setErrorMsg("Voice input aapke browser mein supported nahi hai. Chrome use karein."); return; }
    setErrorMsg("");
    setInterimText("");
    setFinalText("");
    finalTextRef.current = "";
    const recognition = new SpeechRecognition();
    recognition.lang = "hi-IN";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.onresult = (event: any) => {
      let interim = "";
      let final = "";
      for (let i = 0; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += t + " ";
        else interim += t;
      }
      if (final) { setFinalText(final); finalTextRef.current = final; }
      setInterimText(interim);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        const textToSend = finalTextRef.current.trim() || interimTextRef.current.trim();
        if (textToSend) {
          try { recognition.stop(); } catch {}
          setListening(false);
          sendToAI(textToSend);
          setFinalText("");
          setInterimText("");
          finalTextRef.current = "";
          interimTextRef.current = "";
        }
      }, 2000);
    };
    recognition.onerror = (event: any) => {
      setListening(false);
      if (event.error === "not-allowed") setErrorMsg("Microphone access denied. Settings mein allow karein.");
      else if (event.error === "no-speech") setErrorMsg("Koi awaaz nahi sunai di. Dobara try karein.");
      else if (event.error !== "aborted") setErrorMsg(`Voice error: ${event.error}`);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const stopListening = () => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (recognitionRef.current) try { recognitionRef.current.stop(); } catch {}
    setListening(false);
    const currentText = finalTextRef.current.trim() || interimTextRef.current.trim();
    if (currentText) {
      sendToAI(currentText);
    } else {
      setErrorMsg("Koi text detect nahi hua. Dobara bolein.");
    }
    setFinalText("");
    setInterimText("");
    finalTextRef.current = "";
    interimTextRef.current = "";
  };

  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);

  const speakResponse = async (text: string) => {
    setAiSpeaking(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        ttsAudioRef.current = audio;
        audio.onended = () => { setAiSpeaking(false); URL.revokeObjectURL(url); ttsAudioRef.current = null; };
        audio.onerror = () => { setAiSpeaking(false); URL.revokeObjectURL(url); ttsAudioRef.current = null; };
        audio.play();
        return;
      }
    } catch {}
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/[*#_⚠️]/g, "").replace(/\n+/g, ". ").slice(0, 600);
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = "hi-IN";
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      utterance.onend = () => setAiSpeaking(false);
      utterance.onerror = () => setAiSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } else {
      setAiSpeaking(false);
    }
  };

  const stopSpeaking = () => {
    if (ttsAudioRef.current) { ttsAudioRef.current.pause(); ttsAudioRef.current = null; }
    window.speechSynthesis?.cancel();
    setAiSpeaking(false);
  };

  const SoundWave = ({ active, color }: { active: boolean; color: string }) => (
    <div className="flex items-center gap-[3px] h-8">
      {[0, 1, 2, 3, 4, 5, 6].map(i => (
        <div key={i}
          className="w-[3px] rounded-full transition-all duration-200"
          style={{
            backgroundColor: color,
            height: active ? `${14 + Math.random() * 12}px` : '6px',
            opacity: active ? 0.8 : 0.3,
          }}
        />
      ))}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[55] flex flex-col"
      style={{ background: '#1A2B47' }}
    >
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10 backdrop-blur-md bg-white/5">
        <button data-testid="button-close-ai-talk" onClick={() => { stopSpeaking(); if (recognitionRef.current) try { recognitionRef.current.stop(); } catch {} onClose(); }}
          className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center active:scale-95 transition-transform">
          <ArrowLeft size={18} className="text-white" />
        </button>
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-[#C5A059] flex items-center justify-center">
            <Scale size={20} className="text-[#1a1a2e]" />
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-500 border-2 border-[#1a1a2e]" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-bold text-white">AI Voice Advocate</h3>
          <div className="flex items-center gap-1.5">
            {(listening || aiSpeaking || processing) ? (
              <>
                <SoundWave active={listening || aiSpeaking} color={listening ? "#C5A059" : aiSpeaking ? "#60A5FA" : "#9CA3AF"} />
                <span className="text-[10px] font-medium ml-1" style={{ color: listening ? "#C5A059" : aiSpeaking ? "#60A5FA" : "#9CA3AF" }}>
                  {listening ? "Sun raha hoon..." : processing ? "Soch raha hai..." : "Bol raha hai..."}
                </span>
              </>
            ) : (
              <span className="text-[10px] text-green-400 font-medium">Online — 24/7</span>
            )}
          </div>
        </div>
        {aiSpeaking && (
          <button data-testid="button-stop-speech" onClick={stopSpeaking}
            className="px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 text-[10px] font-bold active:scale-95 transition-transform flex items-center gap-1">
            <StopCircle size={12} /> Mute
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && !listening && !processing && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div
              className="w-24 h-24 rounded-full bg-[#C5A059]/10 flex items-center justify-center mb-5 border border-[#C5A059]/20"
            >
              <Mic size={36} className="text-[#C5A059]" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Namaste! Bolkar Poochein</h3>
            <p className="text-sm text-gray-400 max-w-xs mb-6">
              Mic button dabayein aur Hindi mein apna sawal bolein. AI aapko jawab dega aur bolkar bhi sunayega.
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              {["FIR kaise darj karein?", "Bail ka process?", "Tenant rights?"].map(q => (
                <button key={q} onClick={() => sendToAI(q)}
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-[11px] text-gray-300 font-medium active:scale-95 transition-transform"
                  data-testid={`button-suggestion-${q.slice(0, 10)}`}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div key={idx}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} items-end gap-2`}>
            {msg.role === "ai" && (
              <div className="w-7 h-7 rounded-full bg-[#C5A059] flex items-center justify-center flex-shrink-0">
                <Scale size={12} className="text-[#1a1a2e]" />
              </div>
            )}
            <div className={`max-w-[80%] relative`}>
              <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-[#C5A059] text-[#1a1a2e] rounded-br-md"
                  : "bg-white/10 text-gray-100 rounded-bl-md border border-white/10 backdrop-blur-sm"
              }`} data-testid={`voice-msg-${idx}`}>
                {msg.text}
              </div>
            </div>
          </div>
        ))}

        {(processing || streamingResponse) && (
          <div className="flex justify-start items-end gap-2">
            <div className="w-7 h-7 rounded-full bg-[#C5A059] flex items-center justify-center flex-shrink-0">
              <Scale size={12} className="text-[#1a1a2e]" />
            </div>
            <div className="max-w-[80%] px-4 py-3 rounded-2xl rounded-bl-md bg-white/10 text-gray-100 border border-white/10 backdrop-blur-sm">
              {streamingResponse ? streamingResponse : <Loader2 size={16} className="animate-spin text-[#C5A059]" />}
            </div>
          </div>
        )}
        {interimText && (
          <div className="flex justify-end items-end gap-2">
            <div className="max-w-[80%] px-4 py-3 rounded-2xl rounded-br-md bg-[#C5A059]/20 text-white/70 italic text-xs border border-[#C5A059]/20">
              {interimText}...
            </div>
          </div>
        )}
      </div>

      <div className="px-6 py-8 flex flex-col items-center gap-4 bg-white/5 backdrop-blur-md border-t border-white/10">
        <p className="text-white/50 text-[10px] font-medium tracking-widest uppercase">
          {listening ? "AI sun raha hai..." : "Mic dabayein bolne ke liye"}
        </p>
        <div className="relative">
          <>
            {listening && (
              <div
                className="absolute inset-0 bg-[#C5A059] rounded-full z-0"
              />
            )}
          </>
          <button
            data-testid="button-ai-talk-mic"
            onMouseDown={startListening}
            onMouseUp={stopListening}
            onTouchStart={startListening}
            onTouchEnd={stopListening}
            className={`w-20 h-20 rounded-full flex items-center justify-center relative z-10 transition-all active:scale-90 ${
              listening 
                ? "bg-red-500" 
                : "bg-[#C5A059]"
            }`}
          >
            {listening ? <Mic size={32} className="text-white" /> : <Mic size={32} className="text-[#1a1a2e]" />}
          </button>
        </div>
        {errorMsg && (
          <div
            className="flex items-center gap-2 text-red-400 bg-red-500/10 px-4 py-2 rounded-xl border border-red-500/20">
            <AlertTriangle size={14} />
            <span className="text-xs font-medium">{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}

const Home = () => {
  const { user, mode, guestToken, language, setLanguage, logout, unreadCount, setShowNotifications, fetchNotifications, setAiLimitReached, setAiUsage } = useAppStore();
  const [, setLocation] = useLocation();
  const activeRole = useAppStore((state) => state.activeRole);
  const isAdvocateMode = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';
  const isAdvocateSide = isAdvocateMode && (activeRole === 'advocate');

  const [showScanner, setShowScanner] = useState(false);
  const [scannerInput, setScannerInput] = useState("");
  const [scannerResult, setScannerResult] = useState("");
  const [scannerLoading, setScannerLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [showAIChat, setShowAIChat] = useState(false);
  const [showAITalk, setShowAITalk] = useState(false);
  const [showConnectAdvocate, setShowConnectAdvocate] = useState(false);
  const [showLoginWall, setShowLoginWall] = useState(false);
  const [newsArticles, setNewsArticles] = useState<{ title: string; source: string; }[]>([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const onlineAdvocatesData = useAdvocateOnline(user?.id);
  const onlineAdvocates = (onlineAdvocatesData as any).isOnline ? [1] : [];

  const handleAction = () => {
    return true;
  };

  const handleScanDocument = async (text: string) => {
    if (!text.trim()) return;
    setScannerLoading(true);
    setScannerResult("");
    try {
      const bodyData: Record<string, unknown> = { text };
      if (user?.id) bodyData.userId = user.id;
      if (guestToken) bodyData.guestToken = guestToken;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (user?.id) headers['X-User-Id'] = user.id;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const response = await fetch("/api/ai/scan", {
        method: "POST",
        headers,
        body: JSON.stringify(bodyData),
        credentials: "include",
      });
      if (response.status === 429) {
        const errData = await response.json().catch(() => ({}));
        const aiUsage = errData.aiUsage || {};
        setAiUsage(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
        setAiLimitReached(true);
        setScannerLoading(false);
        return;
      }
      const data = await response.json();
      if (data.analysis) setScannerResult(data.analysis);
      else setScannerResult("AI analysis fail ho gaya. Kripya dobara koshish karein.");
    } catch (err) {
      setScannerResult("Server connection fail ho gaya.");
    }
    setScannerLoading(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Check if it's an image or PDF for special handling if needed, 
    // but for now we just extract text or provide the file for AI
    if (file.type.startsWith('image/')) {
       // Handle image - for now we just show a message or use OCR if available
       setScannerInput(`[Image Uploaded: ${file.name}] - Processing images requires OCR.`);
    } else if (file.type === 'application/pdf') {
       setScannerInput(`[PDF Uploaded: ${file.name}] - Processing PDFs requires text extraction.`);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        setScannerInput(text.slice(0, 5000));
      };
      reader.readAsText(file);
    }
  };

  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.lang = language === 'hindi' ? 'hi-IN' : 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setScannerInput(prev => prev + (prev ? " " : "") + transcript);
    };

    recognition.start();
  };

  useEffect(() => {
    const fetchNews = async () => {
      setNewsLoading(true);
      try {
        const res = await fetch("/api/legal-news");
        const data = await res.json();
        if (data && data.articles) setNewsArticles(data.articles.slice(0, 10));
      } catch (err) {}
      setNewsLoading(false);
    };
    fetchNews();
  }, []);

  const openNewsStories = () => {
    setLocation("/news");
  };

  const topAdvocatesData = [
    { id: 1, initials: "AM", color: "#1A2B47", activityScore: 980 },
    { id: 2, initials: "SK", color: "#C5A059", activityScore: 945 },
    { id: 3, initials: "RP", color: "#1A2B47", activityScore: 912 },
    { id: 4, initials: "JS", color: "#C5A059", activityScore: 885 },
    { id: 5, initials: "NK", color: "#1A2B47", activityScore: 850 },
    { id: 6, initials: "VS", color: "#C5A059", activityScore: 820 },
  ];

  const carouselItems = [
    { title: language === "hindi" ? "Insaaf ki Chaupal" : "Legal Forum", subtitle: language === "hindi" ? "Muft legal salah payein" : "Get free legal advice", color: "bg-[#1A2B47]", path: "/forum" },
    { title: language === "hindi" ? "Evidence Vault" : "Safety Vault", subtitle: language === "hindi" ? "Apne saboot surakshit rakhein" : "Store your evidence safely", color: "bg-[#C5A059]", path: "/safety" },
    { title: language === "hindi" ? "Sarkari Yojana" : "Govt Schemes", subtitle: language === "hindi" ? "Apne liye sahi yojnayein janein" : "Know schemes for you", color: "bg-[#1A2B47]", path: "/schemes" },
  ];

  return (
    <Layout>
      <DecorativePattern />
      <div className="flex flex-col gap-6 py-2 pb-24 overflow-hidden">
        {/* Language Modal */}
        <>
          {!language && (
            <div
              className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-6 backdrop-blur-sm"
            >
              <div
                className="w-full max-w-sm bg-white dark:bg-[#1A2B47] rounded-3xl p-8 border border-[#C5A059]/30"
              >
                <div className="flex justify-center mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-[#C5A059]/10 flex items-center justify-center border border-[#C5A059]/20">
                    <Globe size={32} className="text-[#C5A059]" />
                  </div>
                </div>
                <h2 className="text-xl font-bold text-[#1A2B47] dark:text-gray-100 text-center mb-2" style={{ fontFamily: 'Playfair Display, serif' }}>Choose Your Language</h2>
                <p className="text-gray-500 dark:text-gray-400 text-center mb-8 text-sm font-medium">Please select your preferred language</p>
                <div className="grid grid-cols-1 gap-3">
                  <button
                    data-testid="button-lang-hindi"
                    onClick={() => { setLanguage('hindi'); }}
                    className="w-full py-4 rounded-2xl bg-[#1A2B47] text-white font-bold flex items-center justify-between px-6 active:scale-[0.98] transition-all"
                  >
                    <span>Hindi / हिंदी</span>
                    <ChevronRight size={18} />
                  </button>
                  <button
                    data-testid="button-lang-english"
                    onClick={() => { setLanguage('english'); }}
                    className="w-full py-4 rounded-2xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-[#2A3F5F] text-[#1A2B47] dark:text-gray-100 font-bold flex items-center justify-between px-6 active:scale-[0.98] transition-all"
                  >
                    <span>English</span>
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </>

        {isAdvocateSide ? (
          <AdvocateDashboard />
        ) : (<>
        {/* 1. Profile/Header */}
        <div className="flex flex-col gap-4 pt-2">
          {/* User Profile + Wallet Row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div 
                onClick={() => setLocation("/profile")}
                className="w-12 h-12 rounded-2xl bg-[#C5A059]/10 border border-[#C5A059]/30 flex items-center justify-center cursor-pointer overflow-hidden active:scale-95 transition-transform"
              >
                <User size={24} className="text-[#C5A059]" />
              </div>
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-widest leading-none mb-1">Welcome back,</p>
                <h2 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100 leading-none truncate max-w-[150px]" style={{ fontFamily: 'Playfair Display, serif' }}>
                  {mode === "guest" ? (language === 'hindi' ? 'Mehmaan' : 'Guest User') : user?.displayName || user?.username || (language === 'hindi' ? 'Bharatvasi' : 'Citizen')}
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLocation("/wallet")}
                className="h-11 px-3 rounded-xl bg-white dark:bg-[#1A2B47] border border-gray-100 dark:border-[#2A3F5F] flex items-center gap-2 active:scale-90 transition-transform"
              >
                <div className="w-6 h-6 rounded-lg bg-[#C5A059]/15 flex items-center justify-center">
                  <Wallet size={14} className="text-[#C5A059]" />
                </div>
                <span className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">
                  {user?.lockedCredits || 0}
                </span>
              </button>
            </div>
          </div>

        </div>

        {/* Online Status Bar */}
        <>
          {onlineAdvocates && onlineAdvocates.length > 0 && (
            <div
              onClick={() => setLocation("/chat")}
              className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#1A2B47] border border-[#C5A059]/30 rounded-xl cursor-pointer active:scale-[0.98] transition-all"
            >
              <div className="flex items-center gap-2">
                <div className="relative">
                  <div className="w-8 h-8 rounded-lg bg-[#C5A059]/10 flex items-center justify-center">
                    <UserCheck size={16} className="text-[#C5A059]" />
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-white dark:border-[#1A2B47] animate-pulse" />
                </div>
                <p className="text-[11px] font-bold text-[#1A2B47] dark:text-gray-100">
                  <span className="text-[#C5A059]">{onlineAdvocates.length}</span> Expert Advocates Online
                </p>
              </div>
              <ChevronDown size={16} className="text-[#B08A3E] rotate-[-90deg] flex-shrink-0" />
            </div>
          )}
        </>

        {/* 2. Vakeel se Milein Card */}
        {!isAdvocateSide && (
          <div
            onClick={() => setShowConnectAdvocate(true)}
            className="w-full p-5 rounded-2xl cursor-pointer active:scale-[0.98] transition-all relative overflow-hidden border border-[#C5A059]/20"
            style={{ 
              background: '#1A2B47',
            }}
            data-testid="button-connect-advocate"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#C5A059]/5 rounded-full -mr-8 -mt-8 blur-xl" />
            <div className="flex items-center gap-4 relative z-10">
              <div className="w-14 h-14 rounded-xl flex items-center justify-center bg-[#C5A059]/15 border border-[#C5A059]/20 flex-shrink-0">
                <Scale size={28} className="text-[#C5A059]" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-xl font-bold text-white leading-tight" style={{ fontFamily: 'Playfair Display, serif' }}>Vakeel se Milein</h3>
                <p className="text-[12px] text-gray-300 mt-0.5 opacity-90 font-medium">AI se sahi vakeel dhundhein • 15 AK Credits</p>
              </div>
              <div
                className="w-11 h-11 rounded-full bg-[#C5A059]/20 flex items-center justify-center border border-[#C5A059]/30 flex-shrink-0"
              >
                <PhoneCall size={22} className="text-[#C5A059]" />
              </div>
            </div>
          </div>
        )}

        {/* 3. AI Tools Row - 3 compact horizontal cards */}
        <div className="grid grid-cols-3 gap-3">
          <button
            data-testid="button-ai-scanner"
            onClick={() => { handleAction(); setShowScanner(true); }}
            className="flex flex-col items-center p-3 rounded-2xl bg-white dark:bg-[#1A2B47] active:scale-[0.97] transition-all border border-gray-200 dark:border-[#2A3F5F] hover:border-[#C5A059]/30"
          >
            <div className="w-10 h-10 rounded-xl bg-[#C5A059] flex items-center justify-center mb-2">
              <FileText size={18} className="text-white" />
            </div>
            <span className="font-bold text-[11px] text-[#1A2B47] dark:text-gray-100 text-center leading-tight">AI Document Scanner</span>
            <span className="text-[9px] text-gray-400 mt-0.5 text-center">Scan & Analyze</span>
          </button>

          {!isAdvocateSide && (
            <button
              data-testid="button-chat-advocate"
              onClick={() => { handleAction(); setShowAIChat(true); }}
              className="flex flex-col items-center p-3 rounded-2xl bg-white dark:bg-[#1A2B47] active:scale-[0.97] transition-all border border-gray-200 dark:border-[#2A3F5F] hover:border-[#C5A059]/30"
            >
              <div className="w-10 h-10 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] flex items-center justify-center mb-2">
                <Bot size={18} className="text-white" />
              </div>
              <span className="font-bold text-[11px] text-[#1A2B47] dark:text-gray-100 text-center leading-tight">Chat with AI</span>
              <span className="text-[9px] text-gray-400 mt-0.5 text-center">24/7 Legal Help</span>
            </button>
          )}

          {!isAdvocateSide && (
            <button
              data-testid="button-voice-advocate"
              onClick={() => { handleAction(); setShowAITalk(true); }}
              className="flex flex-col items-center p-3 rounded-2xl bg-white dark:bg-[#1A2B47] active:scale-[0.97] transition-all border border-gray-200 dark:border-[#2A3F5F] hover:border-[#C5A059]/30"
            >
              <div className="w-10 h-10 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] flex items-center justify-center mb-2">
                <Mic size={18} className="text-white" />
              </div>
              <span className="font-bold text-[11px] text-[#1A2B47] dark:text-gray-100 text-center leading-tight">Talk with AI</span>
              <span className="text-[9px] text-gray-400 mt-0.5 text-center">Voice Mein Bolein</span>
            </button>
          )}
        </div>

        {/* Scanner section (hidden file input + expandable scanner) */}
        <input ref={fileInputRef} type="file" accept=".pdf,.txt,.doc,.docx,.jpg,.png" className="hidden" onChange={handleFileUpload} />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileUpload} />
        <>
          {showScanner && (
            <div
              className="p-4 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Apna Issue Describe Karein</h4>
                <button onClick={() => { setShowScanner(false); setScannerResult(""); }} className="text-gray-400"><X size={16} /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  data-testid="button-upload-document"
                  onClick={() => { fileInputRef.current?.click(); }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#121212] text-[#1A2B47] dark:text-gray-100 text-xs font-bold active:scale-95 transition-transform border border-gray-200 dark:border-white/10"
                >
                  <Upload size={14} /> Upload File (PDF/Img)
                </button>
                <button
                  onClick={() => { cameraInputRef.current?.click(); }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#121212] text-[#1A2B47] dark:text-gray-100 text-xs font-bold active:scale-95 transition-transform border border-gray-200 dark:border-white/10"
                >
                  <Camera size={14} /> Camera
                </button>
                <button
                  onClick={handleVoiceInput}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold active:scale-95 transition-transform border ${isListening ? 'bg-red-500 text-white border-red-600' : 'bg-white dark:bg-[#121212] text-[#1A2B47] dark:text-gray-100 border-gray-200 dark:border-white/10'}`}
                >
                  {isListening ? <Loader2 size={14} className="animate-spin" /> : <Mic size={14} />}
                  {isListening ? 'Listening...' : 'Speak to Type'}
                </button>
              </div>
              <textarea
                data-testid="input-scanner-text"
                value={scannerInput}
                onChange={(e) => setScannerInput(e.target.value)}
                placeholder="Apni problem yahan likhein ya document ka text paste karein..."
                className="w-full h-24 p-3 rounded-xl bg-white/50 dark:bg-[#121212] border-none text-sm text-[#1A2B47] dark:text-gray-100 placeholder:text-gray-400 focus:outline-none resize-none"
              />
              <button
                data-testid="button-scan-submit"
                onClick={() => handleScanDocument(scannerInput)}
                disabled={scannerLoading || !scannerInput.trim()}
                className="w-full py-3 rounded-xl bg-[#1A2B47] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
              >
                {scannerLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                {scannerLoading ? "Scan Ho Raha Hai..." : "AI Se Scan Karein"}
              </button>
              {scannerResult && (
                <div
                  className="p-3 rounded-xl bg-green-50 dark:bg-green-950/30 border border-green-100 dark:border-green-800/40">
                  <p className="text-[10px] font-bold text-green-700 dark:text-green-400 uppercase mb-1">AI Analysis</p>
                  <p className="text-sm text-[#1A2B47] dark:text-gray-200 leading-relaxed whitespace-pre-wrap">{scannerResult}</p>
                </div>
              )}
            </div>
          )}
        </>


        {/* 5. Top Advocates Section */}
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <div>
              <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100 uppercase tracking-wider" style={{ fontFamily: 'Playfair Display, serif' }}>
                {language === 'hindi' ? 'शीर्ष अधिवक्ता' : 'Top Advocates'}
              </h3>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">Anonymous Expert Vakeel</p>
            </div>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-4 -mx-1 px-1 scrollbar-hide">
            {topAdvocatesData.map((adv, i) => (
              <div
                key={adv.id}
                data-testid={`card-advocate-${adv.id}`}
                className="flex-shrink-0 flex flex-col items-center gap-2"
              >
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center border border-white/20 transition-transform active:scale-95"
                  style={{ backgroundColor: adv.color }}
                >
                  <span className="text-white font-bold text-base">{adv.initials}</span>
                </div>
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C5A059]/10 border border-[#C5A059]/20">
                  <Zap size={10} className="text-[#C5A059]" />
                  <span className="text-[10px] font-bold text-[#B08A3E]">{adv.activityScore}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 8. Quick Actions Grid */}
        <div>
          <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100 uppercase tracking-wider mb-3 px-1" style={{ fontFamily: 'Playfair Display, serif' }}>
            {language === 'hindi' ? 'त्वरित लिंक' : 'Quick Links'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { 
                icon: <Landmark size={24} />, 
                label: language === 'hindi' ? 'सरकारी सेवाएं' : 'Government Services', 
                subLabel: language === 'hindi' ? 'UP और नेशनल पोर्टल्स' : 'UP & National Portals',
                path: "/gov-services", 
                color: "text-[#C5A059]", 
                bg: "bg-[#C5A059]/10" 
              },
              { 
                icon: <Newspaper size={24} />, 
                label: language === 'hindi' ? 'कानूनी खबरें' : 'Legal News', 
                subLabel: language === 'hindi' ? 'ताज़ा अपडेट्स और कहानियाँ' : 'Daily updates & stories',
                path: "/news", 
                onClick: openNewsStories,
                color: "text-orange-500", 
                bg: "bg-orange-500/10" 
              },
            ].map((item, idx) => (
              <button
                key={idx}
                onClick={item.onClick || (() => setLocation(item.path))}
                className="w-full flex items-center gap-4 p-5 bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-gray-800 rounded-3xl transition-all group relative overflow-hidden hover:border-[#C5A059]/30"
              >
                <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ${item.bg} flex items-center justify-center group-hover:scale-110 transition-transform duration-200 flex-shrink-0`}>
                  <div className={item.color + " scale-90 sm:scale-100"}>{item.icon}</div>
                </div>
                <div className="flex-1 text-left min-w-0">
                  <h4 className="text-sm sm:text-base font-bold text-[#1A2B47] dark:text-gray-100 group-hover:text-[#C5A059] transition-colors truncate">{item.label}</h4>
                  <p className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5 truncate">{item.subLabel}</p>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gray-50 dark:bg-black/20 flex items-center justify-center group-hover:bg-[#C5A059] group-hover:text-white transition-all flex-shrink-0">
                  <ChevronRight size={18} className="transition-transform group-hover:translate-x-1" />
                </div>
              </button>
            ))}
          </div>
        </div>

      </>)}
      </div>

      <>
        {showAIChat && (
          <AIChatOverlay 
            onClose={() => setShowAIChat(false)} 
            mode={mode} 
            onLoginWall={() => { setShowAIChat(false); setShowLoginWall(true); }}
          />
        )}
        {showAITalk && (
          <AITalkOverlay 
            onClose={() => setShowAITalk(false)} 
            mode={mode} 
            onLoginWall={() => { setShowAITalk(false); setShowLoginWall(true); }}
          />
        )}
        {showConnectAdvocate && (
          <ConnectAdvocateOverlay 
            onClose={() => setShowConnectAdvocate(false)} 
          />
        )}
        {showLoginWall && (
          <LoginWall open={showLoginWall} onOpenChange={setShowLoginWall} />
        )}
      </>
    </Layout>
  );
};

export default Home;
