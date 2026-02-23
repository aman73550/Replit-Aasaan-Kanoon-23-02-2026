import React, { useState, useEffect, useRef } from 'react';
import {
  Bell, User, FileText, TrendingUp, Trophy, AlertTriangle, Shield,
  ChevronRight, Loader2, Send, X, Upload, Camera, Bot, Zap,
  Award, Target, Clock, CheckCircle, XCircle, ArrowLeft, Paperclip,
  Wifi, WifiOff, Edit, Timer, Landmark, Newspaper
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import DistrictLeaderboard from '@/components/DistrictLeaderboard';
import { useAdvocateOnline } from '@/hooks/useAdvocateOnline';

interface LeadStats {
  total: number;
  won: number;
  missed: number;
  open: number;
  lifetime: number;
}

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
}

const AdvocateDashboard: React.FC = () => {
  const { user, language, refreshUser, guestToken, setAiLimitReached, setAiUsage } = useAppStore();
  const [, setLocation] = useLocation();
  const [leadStats, setLeadStats] = useState<LeadStats>({ total: 0, won: 0, missed: 0, open: 0, lifetime: 0 });
  const [statsLoading, setStatsLoading] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [scannerInput, setScannerInput] = useState('');
  const [scannerResult, setScannerResult] = useState('');
  const [scannerLoading, setScannerLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const advocateName = user?.displayName || user?.username || 'Advocate';
  const firstName = advocateName.split(' ')[0];
  const anonId = user?.advocateId || `adv-${(user?.id || '').slice(-3)}`;
  const isProfileIncomplete = !user?.barCouncilId || !user?.practiceDistrict;
  const ktsScore = user?.ktsScore || 0;
  const { isOnline, showWarning, toggleOnline, stayActive } = useAdvocateOnline(user?.id, user?.isOnline || false);

  const isAdvVerified = (user as any)?.barCouncilAuditStatus === 'verified';
  const profileEditUnlockedUntil = (user as any)?.profileEditUnlockedUntil;
  const isProfileEditUnlocked = profileEditUnlockedUntil && new Date(profileEditUnlockedUntil) > new Date();

  const { data: editRequests = [] } = useQuery<any[]>({
    queryKey: [`advocate-edit-requests-${user?.id}`],
    queryFn: async () => {
      if (!user?.id) return [];
      const res = await fetch(`/api/advocate-edit-requests/${user.id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user?.id && isAdvVerified,
    refetchInterval: 30000,
  });

  const latestEditRequest = editRequests.length > 0 ? editRequests[0] : null;

  useEffect(() => {
    if (latestEditRequest?.status === 'accepted') {
      refreshUser();
    }
  }, [latestEditRequest?.status]);

  useEffect(() => {
    const fetchStats = async () => {
      if (!user?.id) return;
      try {
        const res = await fetch(`/api/leads/stats/${user.id}`);
        if (res.ok) {
          const data = await res.json();
          setLeadStats(data);
        }
      } catch {}
      setStatsLoading(false);
    };
    fetchStats();
  }, [user?.id]);

  const handleFileScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      setScannerInput(`Document: ${file.name}\n\n${text.slice(0, 3000)}`);
    };
    reader.readAsText(file);
  };

  const handleScan = async () => {
    if (!scannerInput.trim() || scannerLoading) return;
    setScannerLoading(true);
    setScannerResult('');
    try {
      const bodyData: Record<string, unknown> = {
        messages: [{ role: 'user', content: `As a legal expert, analyze this document and provide a brief summary with key legal points:\n\n${scannerInput}` }]
      };
      if (user?.id) bodyData.userId = user.id;
      if (guestToken) bodyData.guestToken = guestToken;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user?.id) headers['X-User-Id'] = user.id;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyData),
        credentials: 'include',
      });
      if (response.status === 429) {
        const errData = await response.json().catch(() => ({}));
        const aiUsage = errData.aiUsage || {};
        setAiUsage(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
        setAiLimitReached(true);
        setScannerLoading(false);
        return;
      }
      if (response.ok) {
        let fullText = '';
        await parseSSEStream(response, (content) => {
          fullText += content;
          setScannerResult(fullText);
        });
      }
    } catch {}
    setScannerLoading(false);
  };

  const statsGrid = [
    { label: language === 'hindi' ? 'कुल लीड्स' : 'Total Leads', value: leadStats.total, icon: <Target size={18} />, color: 'text-blue-500', bg: 'bg-blue-500/10' },
    { label: language === 'hindi' ? 'जीती लीड्स' : 'Won Leads', value: leadStats.won, icon: <CheckCircle size={18} />, color: 'text-green-500', bg: 'bg-green-500/10' },
    { label: language === 'hindi' ? 'लाइफटाइम लीड्स' : 'Lifetime Leads', value: leadStats.lifetime, icon: <TrendingUp size={18} />, color: 'text-purple-500', bg: 'bg-purple-500/10' },
    { label: language === 'hindi' ? 'ओपन लीड्स' : 'Open Leads', value: leadStats.open, icon: <Clock size={18} />, color: 'text-[#C5A059]', bg: 'bg-[#C5A059]/10' },
  ];

  return (
    <>
      <div className="space-y-5">
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              onClick={() => setLocation("/profile")}
              className="w-12 h-12 rounded-2xl bg-[#C5A059]/10 border border-[#C5A059]/30 flex items-center justify-center cursor-pointer overflow-hidden active:scale-95 transition-transform flex-shrink-0"
            >
              <User size={24} className="text-[#C5A059]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-widest leading-none mb-1">
                {language === 'hindi' ? 'नमस्ते,' : 'Hello,'}
              </p>
              <h2 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100 leading-none truncate" style={{ fontFamily: 'Playfair Display, serif' }}>
                Adv. {firstName}
              </h2>
            </div>
          </div>
          <button
            onClick={() => setLocation('/notifications')}
            className="w-11 h-11 rounded-xl bg-gray-100 dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] flex items-center justify-center relative active:scale-90 transition-transform flex-shrink-0"
          >
            <Bell size={20} className="text-[#C5A059]" />
            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-[#121212]" />
          </button>
        </div>

        <div
          className="p-4 rounded-2xl border flex items-center justify-between animate-fadeIn"
          style={{
            background: isOnline ? 'rgba(34,197,94,0.06)' : 'rgba(239,68,68,0.06)',
            borderColor: isOnline ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isOnline ? 'bg-green-500/15' : 'bg-red-500/15'}`}>
              {isOnline ? <Wifi size={20} className="text-green-500" /> : <WifiOff size={20} className="text-red-500" />}
            </div>
            <div>
              <p className="text-sm font-bold text-[#1A2B47] dark:text-white">
                {isOnline
                  ? (language === 'hindi' ? 'आप ऑनलाइन हैं' : 'You are Online')
                  : (language === 'hindi' ? 'आप ऑफलाइन हैं' : 'You are Offline')}
              </p>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
                {isOnline
                  ? (language === 'hindi' ? 'नई लीड्स मिल रही हैं' : 'Receiving new leads')
                  : (language === 'hindi' ? 'लीड्स नहीं मिलेंगी' : 'Not receiving leads')}
              </p>
            </div>
          </div>
          <button
            onClick={() => toggleOnline(!isOnline)}
            className={`relative w-14 h-8 rounded-full transition-all duration-200 flex-shrink-0 ${isOnline ? 'bg-green-600' : 'bg-gray-400'}`}
          >
            <div
              className="absolute top-1 w-6 h-6 rounded-full bg-white transition-all duration-200"
              style={{ left: isOnline ? '30px' : '4px' }}
            />
          </button>
        </div>

        {showWarning && (
          <div
            className="p-4 rounded-2xl bg-yellow-500/10 border border-yellow-500/30 flex items-center gap-3 animate-fadeIn"
          >
            <AlertTriangle size={20} className="text-yellow-500 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-yellow-600 dark:text-yellow-400">
                {language === 'hindi' ? 'निष्क्रियता चेतावनी' : 'Inactivity Warning'}
              </p>
              <p className="text-[10px] text-yellow-600/70 dark:text-yellow-400/70 font-medium">
                {language === 'hindi' ? '1 मिनट में ऑफलाइन हो जाएंगे' : 'Going offline in 1 minute'}
              </p>
            </div>
            <button
              onClick={stayActive}
              className="px-4 py-2 rounded-xl bg-yellow-500 text-white text-xs font-bold active:scale-95 transition-transform flex-shrink-0"
            >
              {language === 'hindi' ? 'ऑनलाइन रहें' : 'Stay Online'}
            </button>
          </div>
        )}

        {isAdvVerified && latestEditRequest && (
          <div
            className={`p-4 rounded-2xl border flex items-center gap-3 animate-fadeIn ${
              latestEditRequest.status === 'pending'
                ? 'bg-yellow-500/[0.08] border-yellow-500/25'
                : latestEditRequest.status === 'accepted'
                ? 'bg-[#C5A059]/[0.08] border-[#C5A059]/25'
                : 'bg-red-500/[0.08] border-red-500/25'
            }`}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              latestEditRequest.status === 'pending'
                ? 'bg-yellow-500/15'
                : latestEditRequest.status === 'accepted'
                ? 'bg-[#C5A059]/15'
                : 'bg-red-500/15'
            }`}>
              {latestEditRequest.status === 'pending' ? (
                <Timer size={20} className="text-yellow-500" />
              ) : latestEditRequest.status === 'accepted' ? (
                <CheckCircle size={20} className="text-[#C5A059]" />
              ) : (
                <XCircle size={20} className="text-red-500" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-bold ${
                latestEditRequest.status === 'pending'
                  ? 'text-yellow-600 dark:text-yellow-400'
                  : latestEditRequest.status === 'accepted'
                  ? 'text-[#C5A059]'
                  : 'text-red-600 dark:text-red-400'
              }`}>
                {latestEditRequest.status === 'pending'
                  ? (language === 'hindi' ? 'Edit Request: समीक्षा जारी' : 'Edit Request: Under Review')
                  : latestEditRequest.status === 'accepted'
                  ? (language === 'hindi' ? 'Request Approved! 24 घंटे तक Edit करें' : 'Request Approved! Edit for 24 hours')
                  : (language === 'hindi' ? 'Edit Request अस्वीकृत' : 'Edit Request Rejected')}
              </p>
              <p className={`text-[10px] font-medium mt-0.5 ${
                latestEditRequest.status === 'pending'
                  ? 'text-yellow-600/60 dark:text-yellow-400/60'
                  : latestEditRequest.status === 'accepted'
                  ? 'text-[#C5A059]/60'
                  : 'text-red-600/60 dark:text-red-400/60'
              }`}>
                {latestEditRequest.status === 'accepted' && isProfileEditUnlocked
                  ? (language === 'hindi' ? 'Settings → Edit Profile पर जाएं' : 'Go to Settings → Edit Profile')
                  : latestEditRequest.status === 'rejected' && latestEditRequest.adminReason
                  ? `Reason: ${latestEditRequest.adminReason}`
                  : (language === 'hindi' ? 'Admin जल्द जवाब देंगे' : 'Admin will respond soon')}
              </p>
            </div>
            {latestEditRequest.status === 'accepted' && isProfileEditUnlocked && (
              <button
                onClick={() => setLocation('/accounts')}
                className="px-3 py-2 rounded-xl bg-[#C5A059] text-[#121212] text-xs font-bold active:scale-95 transition-transform flex-shrink-0"
              >
                {language === 'hindi' ? 'Edit करें' : 'Edit Now'}
              </button>
            )}
          </div>
        )}

        {isProfileIncomplete && (
          <button
            onClick={() => setLocation('/profile')}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 active:scale-[0.98] transition-transform animate-fadeIn"
          >
            <AlertTriangle size={18} className="text-red-500 flex-shrink-0" />
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm font-bold text-red-500">
                {language === 'hindi' ? 'प्रोफ़ाइल अधूरी है' : 'Incomplete Profile'}
              </p>
              <p className="text-[10px] text-red-500/70 font-medium">
                {language === 'hindi' ? 'लीड्स पाने के लिए प्रोफ़ाइल पूरी करें' : 'Complete your profile to receive leads'}
              </p>
            </div>
            <ChevronRight size={16} className="text-red-500 flex-shrink-0" />
          </button>
        )}

        <div>
          <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3 px-1">
            {language === 'hindi' ? 'इस महीने के आंकड़े' : 'This Month Stats'}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {statsGrid.map((stat, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-100 dark:border-[#2A3F5F] flex flex-col gap-2 animate-fadeIn"
              >
                <div className="flex items-center justify-between">
                  <div className={`w-9 h-9 rounded-xl ${stat.bg} flex items-center justify-center`}>
                    <div className={stat.color}>{stat.icon}</div>
                  </div>
                  <span className="text-2xl font-bold text-[#1A2B47] dark:text-white">
                    {statsLoading ? <Loader2 size={18} className="animate-spin text-gray-400" /> : stat.value}
                  </span>
                </div>
                <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-100 dark:border-[#2A3F5F]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#C5A059]/10 flex items-center justify-center">
                <Trophy size={18} className="text-[#C5A059]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1A2B47] dark:text-white">KTS Hub</h3>
                <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">Kanoon Trust Score</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-lg bg-[#C5A059]/10 border border-[#C5A059]/20">
                <span className="text-sm font-bold text-[#C5A059]">{ktsScore} pts</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 mb-4">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5">
              <Zap size={14} className="text-[#C5A059]" />
              <span className="text-xs text-gray-600 dark:text-gray-300 font-medium">
                {language === 'hindi' ? 'रोज़ लॉगिन करें +5 KTS' : 'Daily login +5 KTS points'}
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5">
              <Zap size={14} className="text-green-500" />
              <span className="text-xs text-gray-600 dark:text-gray-300 font-medium">
                {language === 'hindi' ? 'लीड जीतें +20 KTS' : 'Win a lead +20 KTS points'}
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-white/5">
              <Zap size={14} className="text-blue-500" />
              <span className="text-xs text-gray-600 dark:text-gray-300 font-medium">
                {language === 'hindi' ? 'अच्छी रेटिंग +10 KTS' : 'Good rating +10 KTS points'}
              </span>
            </div>
          </div>

          <button
            onClick={() => setShowLeaderboard(true)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#C5A059]/10 border border-[#C5A059]/20 active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center gap-2">
              <Award size={16} className="text-[#C5A059]" />
              <span className="text-sm font-bold text-[#C5A059]">
                {language === 'hindi' ? 'ज़िला लीडरबोर्ड' : 'District Leaderboard'}
              </span>
            </div>
            <ChevronRight size={16} className="text-[#C5A059]" />
          </button>
        </div>

        <div>
          <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3 px-1">
            {language === 'hindi' ? 'टूल्स' : 'Tools'}
          </h3>
          <button
            onClick={() => setShowScanner(!showScanner)}
            className="w-full flex items-center gap-4 p-4 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-100 dark:border-[#2A3F5F] active:scale-[0.98] transition-all"
          >
            <div className="w-11 h-11 rounded-xl bg-[#C5A059] flex items-center justify-center flex-shrink-0">
              <FileText size={20} className="text-white" />
            </div>
            <div className="flex-1 text-left min-w-0">
              <h4 className="text-sm font-bold text-[#1A2B47] dark:text-white">AI Document Scan</h4>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
                {language === 'hindi' ? 'दस्तावेज़ अपलोड करें और सारांश पाएं' : 'Upload docs & get AI summary'}
              </p>
            </div>
            <ChevronRight size={18} className="text-gray-400 flex-shrink-0" />
          </button>
        </div>

        {showScanner && (
          <div
            className="p-4 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-100 dark:border-[#2A3F5F] space-y-3 animate-fadeIn"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#1A2B47] dark:text-white">
                {language === 'hindi' ? 'दस्तावेज़ स्कैन करें' : 'Scan Document'}
              </h4>
              <button onClick={() => { setShowScanner(false); setScannerResult(''); setScannerInput(''); }} className="text-gray-400">
                <X size={16} />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-100 dark:bg-white/5 text-[#1A2B47] dark:text-white text-xs font-bold active:scale-95 transition-transform border border-gray-200 dark:border-white/10"
              >
                <Upload size={14} /> Upload
              </button>
              <button
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gray-100 dark:bg-white/5 text-[#1A2B47] dark:text-white text-xs font-bold active:scale-95 transition-transform border border-gray-200 dark:border-white/10"
              >
                <Camera size={14} /> Camera
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept=".pdf,.txt,.doc,.docx,.jpg,.png" className="hidden" onChange={handleFileScan} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileScan} />
            <textarea
              value={scannerInput}
              onChange={(e) => setScannerInput(e.target.value)}
              placeholder={language === 'hindi' ? 'या यहाँ text paste करें...' : 'Or paste text here...'}
              className="w-full h-24 px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#121212] border border-gray-200 dark:border-white/10 text-sm text-[#1A2B47] dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none resize-none"
            />
            <button
              onClick={handleScan}
              disabled={!scannerInput.trim() || scannerLoading}
              className="w-full py-3 rounded-xl bg-[#C5A059] text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              {scannerLoading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {scannerLoading ? 'Scanning...' : 'AI Se Scan Karein'}
            </button>
            {scannerResult && (
              <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800/40 animate-fadeIn">
                <p className="text-[10px] font-bold text-green-600 dark:text-green-400 uppercase mb-1">AI Analysis</p>
                <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed whitespace-pre-wrap">{scannerResult}</p>
              </div>
            )}
          </div>
        )}

        <div>
          <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3 px-1">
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
                color: "text-orange-500",
                bg: "bg-orange-500/10"
              },
            ].map((item, idx) => (
              <button
                key={idx}
                onClick={() => setLocation(item.path)}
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

        <div className="p-4 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-100 dark:border-[#2A3F5F]">
          <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-3">
            {language === 'hindi' ? 'प्रोफ़ाइल' : 'Profile'}
          </h3>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-2xl bg-[#C5A059]/10 border border-[#C5A059]/30 flex items-center justify-center flex-shrink-0">
                <User size={24} className="text-[#C5A059]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#1A2B47] dark:text-white truncate">{advocateName}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/5 px-2 py-0.5 rounded-md">
                    ID: {anonId}
                  </span>
                  {user?.barCouncilId ? (
                    <span className="text-[10px] font-bold text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-400/10 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <Shield size={10} /> Verified
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-400/10 px-2 py-0.5 rounded-md flex items-center gap-1">
                      <AlertTriangle size={10} /> Pending
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={() => setLocation('/profile')}
              className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center active:scale-95 transition-transform flex-shrink-0"
            >
              <ChevronRight size={16} className="text-gray-400" />
            </button>
          </div>
        </div>
      </div>

      {showLeaderboard && (
        <DistrictLeaderboard
          onClose={() => setShowLeaderboard(false)}
          userDistrict={user?.practiceDistrict || undefined}
          userState={user?.practiceState || undefined}
          currentUserId={user?.id}
        />
      )}
    </>
  );
};

export default AdvocateDashboard;
