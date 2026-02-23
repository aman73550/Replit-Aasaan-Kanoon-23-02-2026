import { Layout } from "@/components/Layout";
import {
  Send, Loader2, Zap, GraduationCap, Shield, Phone, MapPin,
  Lock, Unlock, Star, ArrowLeft, FileText, Scale, ChevronRight,
  Eye, BadgeCheck, AlertTriangle, Search, Upload, Mic, MicOff,
  StopCircle, Volume2, X, CheckCircle2, BookOpen, Camera
} from "lucide-react";
import { useState, useRef, useCallback, useEffect } from "react";
import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { stashPendingAction, retrievePendingAction, clearPendingAction, type PendingAction } from "@/lib/pendingAction";
import { LowBalanceModal } from "@/components/LowBalanceModal";
import AdvocateAvatar from "@/components/AdvocateAvatar";

type Phase = 'input' | 'classifying' | 'classified' | 'searching' | 'results' | 'unlocked';
type InputMode = 'text' | 'voice' | 'document';
type SortBy = 'activity' | 'seniority';

interface ClassifyResult {
  category: string;
  explanation: string;
}

interface DocumentAnalysis {
  summary: string;
  legalType: string;
  keyPoints: string[];
  category: string;
  explanation: string;
  issueText: string;
}

interface AdvocateCard {
  anonId: string;
  realId: string;
  ktsScore: number;
  ktsMonthlyScore: number;
  practiceLevel: string;
  practiceAreas: string;
  isOnline: boolean;
  verified: boolean;
}

interface UnlockedAdvocate {
  displayName: string;
  phone: string;
  city: string;
  barCouncilId: string;
  practiceAreas: string;
  ktsScore: number;
  profilePhotoUrl?: string | null;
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

export function ConnectAdvocateOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#121212]"
    >
      <ConnectAdvocateInner onClose={onClose} />
    </div>
  );
}

export default function ConnectAdvocate() {
  return (
    <Layout>
      <ConnectAdvocateInner />
    </Layout>
  );
}

function ConnectAdvocateInner({ onClose }: { onClose?: () => void } = {}) {
  const { user, mode, guestToken, setAiLimitReached, setAiUsage } = useAppStore();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [phase, setPhase] = useState<Phase>('input');
  const [problemText, setProblemText] = useState('');
  const [classifyResult, setClassifyResult] = useState<ClassifyResult | null>(null);
  const [advocates, setAdvocates] = useState<AdvocateCard[]>([]);
  const [sortBy, setSortBy] = useState<SortBy>('activity');
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [showLowBalance, setShowLowBalance] = useState(false);
  const [unlockedData, setUnlockedData] = useState<{ advocate: UnlockedAdvocate; anonId: string } | null>(null);
  const [error, setError] = useState('');

  const [isRecording, setIsRecording] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [voiceInterim, setVoiceInterim] = useState('');
  const recognitionRef = useRef<any>(null);

  const [docUploading, setDocUploading] = useState(false);
  const [docAnalysis, setDocAnalysis] = useState<DocumentAnalysis | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<{ caseId: string; broadcastedTo: number } | null>(null);

  const [showUploadOptions, setShowUploadOptions] = useState(false);

  const compressImage = async (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          const maxDim = 1600;
          if (width > height && width > maxDim) {
            height *= maxDim / width;
            width = maxDim;
          } else if (height > maxDim) {
            width *= maxDim / height;
            height = maxDim;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => {
            resolve(blob || file);
          }, 'image/jpeg', 0.85);
        };
      };
    });
  };

  const handleCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocUploading(true);
    try {
      const compressedBlob = await compressImage(file);
      const compressedFile = new File([compressedBlob], 'camera_capture.jpg', { type: 'image/jpeg' });
      await handleFileUpload({ target: { files: [compressedFile] } } as any);
    } catch (err) {
      console.error("Camera capture error:", err);
      setDocUploading(false);
    }
  };

  const ensureAuthenticated = useCallback((action: PendingAction) => {
    if (mode === 'user' && user) return true;
    stashPendingAction(action);
    navigate('/login');
    return false;
  }, [mode, user, navigate]);

  useEffect(() => {
    if (mode !== 'user' || !user) return;
    const pending = retrievePendingAction();
    if (!pending) return;
    clearPendingAction();

    const totalCredits = (user.lockedCredits || 0) + (user.withdrawableBalance || 0);

    if (pending.type === 'broadcast' && pending.problemText && pending.category) {
      if (totalCredits < 15) {
        toast({ title: "Credits Needed", description: "Broadcast ke liye 15 AK Credits chahiye. Aapke paas enough credits nahi hain.", variant: "destructive" });
        return;
      }
      setProblemText(pending.problemText);
      setClassifyResult({ category: pending.category, explanation: '' });
      setPhase('classified');
      setTimeout(() => {
        handlePendingBroadcast(pending.problemText!, pending.category!);
      }, 500);
    } else if (pending.type === 'unlock' && pending.advocateId && pending.problemText && pending.category) {
      if (totalCredits < 20) {
        toast({ title: "Credits Needed", description: "Advocate unlock ke liye 20 AK Credits chahiye. Aapke paas enough credits nahi hain.", variant: "destructive" });
        return;
      }
      setProblemText(pending.problemText);
      setClassifyResult({ category: pending.category, explanation: '' });
      setPhase('results');
      setTimeout(() => {
        handlePendingUnlock(pending.advocateId!, pending.category!, pending.problemText!);
      }, 500);
    }
  }, [mode, user]);

  const handlePendingBroadcast = async (text: string, category: string) => {
    if (!user) return;
    setBroadcasting(true);
    try {
      const res = await fetch('/api/leads/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          category,
          customerQuery: text.slice(0, 500),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setBroadcastResult(data);
      toast({
        title: "Request Sent!",
        description: `${data.broadcastedTo} वकीलों को भेजा गया। Case: ${data.caseId}`,
      });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setBroadcasting(false);
  };

  const handlePendingUnlock = async (advocateId: string, category: string, customerQuery: string) => {
    if (!user) return;
    setUnlockingId(advocateId);
    try {
      const res = await fetch('/api/advocates/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          advocateId,
          category,
          customerQuery,
        }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Unlock failed');
      }
      const data = await res.json();
      setUnlockedData(data);
      setPhase('unlocked');
      toast({ title: "Unlocked!", description: "Advocate ki details unlock ho gayi!" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setUnlockingId(null);
  };

  const goBack = () => {
    if (onClose) onClose();
    else navigate('/home');
  };

  if (mode !== 'user' || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6" style={{ background: '#FFFFFF' }}>
        <Scale size={48} style={{ color: '#B08A3E' }} />
        <h2 className="mt-4 text-lg font-bold" style={{ color: '#1A2B47', fontFamily: 'sans-serif' }}>Login Required</h2>
        <p className="text-sm text-center mt-2" style={{ color: '#666' }}>Vakeel se connect hone ke liye pehle login karein</p>
        <button onClick={() => {
          stashPendingAction({
            type: 'connect',
            returnTo: '/connect',
            createdAt: Date.now(),
          });
          navigate('/login');
        }} className="mt-4 px-6 py-2.5 rounded-xl font-bold text-sm" style={{ background: '#B08A3E', color: '#FFF' }} data-testid="button-login-redirect">
          Login Karein
        </button>
        {onClose && (
          <button onClick={onClose} className="mt-3 text-sm font-medium" style={{ color: '#666' }}>
            Wapas Jayein
          </button>
        )}
      </div>
    );
  }

  const startVoiceRecording = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({ title: "Not Supported", description: "Aapke browser mein voice recognition support nahi hai. Chrome ya Edge use karein.", variant: "destructive" });
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'hi-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = 0; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript + ' ';
        } else {
          interim += transcript;
        }
      }
      if (final) setVoiceText(prev => prev + final);
      setVoiceInterim(interim);
    };

    recognition.onerror = (event: any) => {
      console.error("Voice error:", event.error);
      if (event.error !== 'no-speech') {
        toast({ title: "Voice Error", description: `Microphone error: ${event.error}`, variant: "destructive" });
      }
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
      setVoiceInterim('');
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
    setVoiceText('');
    setVoiceInterim('');
  }, [toast]);

  const stopVoiceRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsRecording(false);
    setVoiceInterim('');
  }, []);

  const useVoiceAsInput = () => {
    if (voiceText.trim()) {
      setProblemText(voiceText.trim());
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({ title: "File too large", description: "Maximum 10MB file size allowed", variant: "destructive" });
      return;
    }

    setDocUploading(true);
    setUploadedFileName(file.name);
    setDocAnalysis(null);
    setError('');

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const bodyData: Record<string, unknown> = {
        fileData: base64,
        fileType: file.type || file.name.split('.').pop(),
        fileName: file.name,
        language: 'hindi',
      };
      if (user?.id) bodyData.userId = user.id;
      if (guestToken) bodyData.guestToken = guestToken;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user?.id) headers['X-User-Id'] = user.id;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const res = await fetch('/api/ai/explain-document', {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyData),
        credentials: 'include',
      });

      if (res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        const aiUsage = errData.aiUsage || {};
        setAiUsage(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
        setAiLimitReached(true);
        return;
      }
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Document analysis failed');
      }

      const data: DocumentAnalysis = await res.json();
      setDocAnalysis(data);
    } catch (err: any) {
      setError(err.message || 'Document analysis failed');
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setDocUploading(false);
    }
  };

  const useDocumentAsInput = () => {
    if (docAnalysis) {
      setProblemText(docAnalysis.issueText || docAnalysis.summary);
      setClassifyResult({
        category: docAnalysis.category,
        explanation: docAnalysis.explanation,
      });
      setPhase('classified');
    }
  };

  const handleClassify = async () => {
    if (!problemText.trim()) return;
    setError('');
    setPhase('classifying');

    try {
      const bodyData: Record<string, unknown> = { text: problemText };
      if (user?.id) bodyData.userId = user.id;
      if (guestToken) bodyData.guestToken = guestToken;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user?.id) headers['X-User-Id'] = user.id;
      if (guestToken) headers['X-Guest-Token'] = guestToken;
      const res = await fetch('/api/ai/classify-issue', {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyData),
        credentials: 'include',
      });
      if (res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        const aiUsage = errData.aiUsage || {};
        setAiUsage(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
        setAiLimitReached(true);
        setPhase('input');
        return;
      }
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setClassifyResult(data);
      setPhase('classified');
    } catch (err: any) {
      setError(err.message || 'AI classification failed');
      setPhase('input');
    }
  };

  const handleRequestToCall = async () => {
    if (!classifyResult) return;
    setPhase('searching');

    await new Promise(r => setTimeout(r, 3000));

    try {
      const res = await fetch('/api/advocates/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: classifyResult.category,
          userId: user.id,
          sortBy,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setAdvocates(data);
      setPhase('results');
    } catch (err: any) {
      setError(err.message || 'Failed to find advocates');
      setPhase('classified');
    }
  };

  const handleBroadcast = async () => {
    if (!classifyResult || !user || broadcasting) return;
    setBroadcasting(true);
    setError('');

    try {
      const res = await fetch('/api/leads/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          category: classifyResult.category,
          customerQuery: problemText.slice(0, 500),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      setBroadcastResult(data);
      toast({
        title: "Request Sent!",
        description: `${data.broadcastedTo} वकीलों को भेजा गया। Case: ${data.caseId}`,
      });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setBroadcasting(false);
  };

  const handleSort = async (newSort: SortBy) => {
    setSortBy(newSort);
    if (phase !== 'results' || !classifyResult) return;

    try {
      const res = await fetch('/api/advocates/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: classifyResult.category,
          userId: user.id,
          sortBy: newSort,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setAdvocates(data);
    } catch {}
  };

  const handleUnlock = async (advocate: AdvocateCard) => {
    setUnlockingId(advocate.realId);
    try {
      const res = await fetch('/api/advocates/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          advocateId: advocate.realId,
          category: classifyResult?.category || 'general',
          customerQuery: problemText,
        }),
      });
      if (!res.ok) {
        const errData = await res.json();
        setShowLowBalance(true);
        setUnlockingId(null);
        return;
      }
      const data = await res.json();
      setUnlockedData({ advocate: data, anonId: advocate.anonId });
      setPhase('unlocked');
      toast({ title: "Contact Unlocked!", description: `15 AK Credits deducted. Advocate details revealed.` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setUnlockingId(null);
  };

  const handleReset = () => {
    setPhase('input');
    setProblemText('');
    setClassifyResult(null);
    setAdvocates([]);
    setUnlockedData(null);
    setError('');
    setDocAnalysis(null);
    setUploadedFileName('');
    setVoiceText('');
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-white dark:bg-[#121212]">
        <div className="sticky top-0 z-20 px-4 py-4 flex items-center gap-3" style={{ background: '#1A2B47' }}>
          <button onClick={goBack} data-testid="button-back" className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 active:scale-95 transition-all">
            <ArrowLeft size={22} style={{ color: '#C5A059' }} />
          </button>
          <div>
            <h1 className="text-lg font-bold" style={{ fontFamily: 'sans-serif', color: '#FFFFFF' }}>
              Vakeel se Milein
            </h1>
            <p className="text-[11px]" style={{ color: '#C5A05999' }}>AI se sahi vakeel dhundhein • हिन्दी में समझें</p>
          </div>
          {onClose && (
            <button onClick={onClose} className="ml-auto w-10 h-10 rounded-full flex items-center justify-center bg-white/10">
              <X size={20} className="text-white/70" />
            </button>
          )}
        </div>

        <div className="px-4 py-6 space-y-6 max-w-2xl mx-auto w-full">
          <>
            {phase === 'input' && (
              <div key="input" className="space-y-6">
                
                {/* Unified Input Section */}
                <div className="bg-white dark:bg-[#1A2B47] rounded-3xl p-6 border border-[#E0D5C0] dark:border-[#2A3F5F] relative overflow-hidden">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#B08A3E15]">
                      <FileText size={20} style={{ color: '#B08A3E' }} />
                    </div>
                    <div>
                      <h2 className="font-bold text-base text-[#1A2B47] dark:text-gray-100" style={{ fontFamily: 'sans-serif' }}>
                        अपनी समस्या साझा करें
                      </h2>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400">लिखें, बोलें या दस्तावेज़ अपलोड करें</p>
                    </div>
                  </div>

                  <div className="relative group">
                    <textarea
                      ref={textareaRef}
                      value={problemText}
                      onChange={e => setProblemText(e.target.value)}
                      placeholder="अपनी कानूनी समस्या यहाँ विस्तार से लिखें..."
                      className="w-full p-4 rounded-2xl text-base resize-none focus:outline-none focus:ring-2 transition-all min-h-[180px]"
                      style={{ background: '#FFFFFF', color: '#1A2B47', border: '1px solid #E0D5C0' }}
                      data-testid="input-problem-text"
                    />
                    
                    {/* Floating Tool Bar */}
                    <div className="absolute bottom-3 right-3 flex items-center gap-2">
                      <button
                        onClick={isRecording ? stopVoiceRecording : startVoiceRecording}
                        className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-red-500' : 'bg-[#1A2B47]'}`}
                        data-testid="button-voice-action"
                      >
                        {isRecording ? <StopCircle size={22} className="text-white" /> : <Mic size={22} className="text-white" />}
                      </button>
                      
                      <div className="relative">
                        <button
                          onClick={() => setShowUploadOptions(!showUploadOptions)}
                          className="w-12 h-12 rounded-full flex items-center justify-center bg-[#B08A3E] text-white"
                          data-testid="button-upload-trigger"
                        >
                          <Upload size={22} />
                        </button>

                        <>
                          {showUploadOptions && (
                            <div
                              className="absolute bottom-full right-0 mb-3 bg-white dark:bg-[#1A2B47] rounded-2xl border border-gray-100 dark:border-[#2A3F5F] p-2 w-48 z-30"
                            >
                              <button
                                onClick={() => {
                                  const camInput = document.getElementById('camera-input');
                                  camInput?.click();
                                  setShowUploadOptions(false);
                                }}
                                className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 text-left transition-colors"
                              >
                                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                                  <Camera size={18} />
                                </div>
                                <span className="text-xs font-bold text-[#1A2B47] dark:text-gray-100">Direct Camera</span>
                              </button>
                              <button
                                onClick={() => {
                                  fileInputRef.current?.click();
                                  setShowUploadOptions(false);
                                }}
                                className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 text-left transition-colors"
                              >
                                <div className="w-8 h-8 rounded-lg bg-orange-50 dark:bg-[#C5A059]/20 flex items-center justify-center text-[#C5A059]">
                                  <FileText size={18} />
                                </div>
                                <span className="text-xs font-bold text-[#1A2B47] dark:text-gray-100">PDF / Image</span>
                              </button>
                            </div>
                          )}
                        </>
                      </div>
                    </div>
                  </div>

                  {isRecording && (
                    <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-100 flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                      <p className="text-xs font-bold text-red-600">{voiceInterim || 'सुन रहा है... बोलते रहें'}</p>
                    </div>
                  )}

                  {voiceText && !isRecording && (
                    <div className="mt-4 p-4 rounded-xl bg-white dark:bg-[#121212] border border-[#E0D5C0] dark:border-[#2A3F5F] relative group">
                      <p className="text-xs font-bold text-[#B08A3E] mb-1 flex items-center gap-1">
                        <Volume2 size={12} /> Voice Transcript:
                      </p>
                      <p className="text-sm text-[#1A2B47] dark:text-gray-100 italic">"{voiceText}"</p>
                      <button 
                        onClick={useVoiceAsInput}
                        className="mt-3 w-full py-2.5 rounded-xl bg-[#B08A3E] text-white text-xs font-bold active:scale-95 transition-all"
                      >
                        उपयोग करें
                      </button>
                    </div>
                  )}

                  <input
                    id="camera-input"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={handleCameraCapture}
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.txt"
                    className="hidden"
                    onChange={handleFileUpload}
                  />

                  {error && (
                    <div className="flex items-center gap-2 mt-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-medium border border-red-100">
                      <AlertTriangle size={14} /> {error}
                    </div>
                  )}

                  <button
                    onClick={handleClassify}
                    disabled={!problemText.trim() || docUploading}
                    className="w-full mt-6 py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-3 transition-all active:scale-[0.98] disabled:opacity-50"
                    style={{
                      background: '#1A2B47',
                      color: '#FFFFFF',
                    }}
                    data-testid="button-analyze"
                  >
                    {docUploading ? <Loader2 size={20} className="animate-spin" /> : <Scale size={20} className="text-[#C5A059]" />}
                    AI से विश्लेषण (Analyze) करें
                  </button>
                </div>

                {docAnalysis && (
                  <div className="bg-white dark:bg-[#1A2B47] rounded-3xl p-6 border-2 border-[#13880820] dark:border-[#2A3F5F]">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl bg-[#13880810] flex items-center justify-center">
                        <CheckCircle2 size={22} className="text-[#138808]" />
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">दस्तावेज़ विश्लेषण</h3>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400">{uploadedFileName}</p>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div className="p-4 rounded-2xl bg-white dark:bg-[#121212] border border-[#E0D5C0] dark:border-[#2A3F5F]">
                        <p className="text-xs font-bold text-[#1A2B47] dark:text-gray-100 mb-1">📋 सारांश</p>
                        <p className="text-xs text-[#1A2B47] dark:text-gray-300 leading-relaxed">{docAnalysis.summary}</p>
                      </div>
                      <button
                        onClick={useDocumentAsInput}
                        className="w-full py-3.5 rounded-2xl bg-[#B08A3E] text-white font-bold text-sm active:scale-95 transition-all"
                      >
                        वकील ढूंढने के लिए इस्तेमाल करें
                      </button>
                    </div>
                  </div>
                )}

              </div>
            )}

            {phase === 'classifying' && (
              <div key="classifying"
                className="flex flex-col items-center py-16">
                <div>
                  <Scale size={48} style={{ color: '#B08A3E' }} />
                </div>
                <p className="mt-4 font-bold text-sm" style={{ color: '#1A2B47', fontFamily: 'sans-serif' }}>
                  AI आपकी समस्या समझ रहा है...
                </p>
                <p className="text-xs mt-1" style={{ color: '#666' }}>Analyzing your legal issue</p>
              </div>
            )}

            {phase === 'classified' && classifyResult && (
              <div key="classified" className="space-y-6">
                <div className="bg-white dark:bg-[#1A2B47] rounded-3xl p-6 border border-[#E0D5C0] dark:border-[#2A3F5F] relative overflow-hidden">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-[#B08A3E10] text-3xl border border-[#B08A3E20]">
                      {CATEGORY_ICONS[classifyResult.category] || '⚖️'}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg leading-tight text-[#1A2B47] dark:text-gray-100" style={{ fontFamily: 'sans-serif' }}>
                        {classifyResult.category} Matter
                      </h3>
                      <p className="text-[10px] uppercase tracking-wider font-bold text-[#B08A3E]">AI Classification Analysis</p>
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-[#121212] border border-[#E0D5C0] dark:border-[#2A3F5F] relative">
                    <div className="absolute -top-3 left-4 px-3 py-1 bg-white dark:bg-[#121212] border border-[#E0D5C0] dark:border-[#2A3F5F] rounded-full text-[9px] font-bold text-gray-500 dark:text-gray-400 uppercase">
                      Analysis Summary
                    </div>
                    <p className="text-sm text-[#1A2B47] dark:text-gray-100 leading-relaxed font-medium italic">
                      "{classifyResult.explanation}"
                    </p>
                  </div>

                  <div className="mt-6 p-4 rounded-2xl bg-[#13880808] border border-[#13880815] flex items-start gap-3">
                    <CheckCircle2 size={18} className="text-[#138808] shrink-0 mt-0.5" />
                    <p className="text-[11px] text-gray-600 dark:text-gray-400 leading-relaxed">
                      Based on your input, we've identified this as a <span className="font-bold text-[#1A2B47] dark:text-gray-100">{classifyResult.category}</span> issue. You can now broadcast to available experts or select one manually.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {broadcastResult ? (
                    <div className="p-6 rounded-3xl bg-white dark:bg-[#1A2B47] border-2 border-[#13880830] dark:border-[#2A3F5F] text-center space-y-3">
                      <div className="w-16 h-16 rounded-full bg-[#13880810] flex items-center justify-center mx-auto mb-2">
                        <CheckCircle2 size={32} className="text-[#138808]" />
                      </div>
                      <h4 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100">Case Broadcasted!</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400 max-w-[200px] mx-auto leading-relaxed">
                        Sent to <span className="font-bold text-[#138808]">{broadcastResult.broadcastedTo} verified experts</span>. They will contact you shortly.
                      </p>
                      <div className="inline-block px-4 py-1.5 rounded-full bg-white dark:bg-[#121212] border border-[#E0D5C0] dark:border-[#2A3F5F] text-[10px] font-mono text-[#B08A3E]">
                        ID: {broadcastResult.caseId}
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={handleBroadcast}
                        disabled={broadcasting}
                        className="w-full py-4.5 rounded-2xl font-bold text-base flex items-center justify-center gap-3 transition-all active:scale-[0.98] disabled:opacity-50"
                        style={{ background: '#C5A059', color: '#FFFFFF' }}
                        data-testid="button-broadcast"
                      >
                        {broadcasting ? <Loader2 size={22} className="animate-spin" /> : <Zap size={22} />}
                        {broadcasting ? 'Broadcasting...' : 'तुरंत वकील बुलाएं (15 AK)'}
                      </button>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={handleRequestToCall}
                          className="py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] border border-[#E0D5C0] dark:border-[#2A3F5F] bg-white dark:bg-[#1A2B47] text-[#1A2B47] dark:text-gray-100"
                          data-testid="button-request-call"
                        >
                          <Search size={18} className="text-[#B08A3E]" /> Expert चुनें
                        </button>
                        <button
                          onClick={() => navigate('/forum')}
                          className="py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] border border-[#E0D5C0] dark:border-[#2A3F5F] bg-white dark:bg-[#1A2B47] text-[#1A2B47] dark:text-gray-100"
                          data-testid="button-select-manually"
                        >
                          <Scale size={18} className="text-[#B08A3E]" /> Forum पूछें
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <button onClick={handleReset} className="w-full py-2 text-xs font-bold text-gray-400 hover:text-[#1A2B47] dark:hover:text-gray-100 transition-colors" data-testid="button-reset">
                  ← Start New Analysis
                </button>
              </div>
            )}

            {phase === 'searching' && (
              <div key="searching"
                className="flex flex-col items-center justify-center py-20 text-center">
                <div className="relative w-32 h-32 mb-8">
                  <div
                    className="absolute inset-0 rounded-3xl bg-[#B08A3E10]"
                  />
                  <div
                    className="absolute inset-4 rounded-full border-4 border-dashed border-[#B08A3E30]"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Scale size={48} className="text-[#B08A3E] drop-" />
                  </div>
                </div>
                <h3 
                  className="text-xl font-bold text-[#1A2B47] dark:text-gray-100 mb-2" 
                  style={{ fontFamily: 'sans-serif' }}
                >
                  Finding Best Experts
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium tracking-wide">MATCHING {classifyResult?.category.toUpperCase()} SPECIALISTS NEAR YOU</p>
                
                <div className="mt-10 space-y-3 w-full max-w-[240px]">
                  {[0, 1, 2].map(i => (
                    <div
                      key={i}
                      className="h-1.5 rounded-full bg-white dark:bg-[#121212] overflow-hidden border border-[#E0D5C0] dark:border-[#2A3F5F]"
                    >
                      <div 
                        className="h-full bg-[#1A2B47]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {phase === 'results' && (
              <div key="results"
                className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-[#1A2B47] dark:text-gray-100" style={{ fontFamily: 'sans-serif' }}>
                      {advocates.length} Experts Found
                    </h3>
                    <p className="text-[10px] font-bold text-[#B08A3E] tracking-widest uppercase">{classifyResult?.category} SPECIALISTS</p>
                  </div>
                  <button onClick={handleReset} className="w-10 h-10 rounded-full bg-white dark:bg-[#1A2B47] flex items-center justify-center text-[#1A2B47] dark:text-gray-100 active:scale-90 transition-all">
                    <X size={20} />
                  </button>
                </div>

                <div className="flex p-1 bg-white dark:bg-[#121212] rounded-2xl border border-[#E0D5C0] dark:border-[#2A3F5F]">
                  <button
                    onClick={() => handleSort('activity')}
                    className="flex-1 py-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-2 transition-all"
                    style={sortBy === 'activity' ? { background: '#1A2B47', color: '#FFF' } : { color: '#666' }}
                  >
                    <Zap size={14} /> ACTIVITY SCORE
                  </button>
                  <button
                    onClick={() => handleSort('seniority')}
                    className="flex-1 py-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-2 transition-all"
                    style={sortBy === 'seniority' ? { background: '#1A2B47', color: '#FFF' } : { color: '#666' }}
                  >
                    <GraduationCap size={14} /> SENIORITY
                  </button>
                </div>

                <div className="space-y-4">
                  {advocates.map((adv, i) => (
                    <div
                      key={adv.anonId}
                      className="bg-white dark:bg-[#1A2B47] rounded-3xl p-5 border border-[#E0D5C0] dark:border-[#2A3F5F] relative overflow-hidden group"
                    >
                      {i === 0 && (
                        <div className="absolute top-0 right-0 px-4 py-1.5 rounded-bl-2xl text-[9px] font-black uppercase tracking-tighter" style={{ background: '#B08A3E', color: '#FFF' }}>
                          Top Recommendation
                        </div>
                      )}

                      <div className="flex items-start gap-4 mb-5">
                        <AdvocateAvatar
                          advocateId={adv.realId}
                          profilePhotoUrl={adv.profilePhotoUrl}
                          isUnlocked={false}
                          isVerified={adv.verified}
                          size={56}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-base text-[#1A2B47] dark:text-gray-100">{adv.anonId}</span>
                            {adv.verified && <BadgeCheck size={16} className="text-[#138808]" />}
                            {adv.isOnline && (
                              <span className="flex items-center gap-1 text-[9px] px-2 py-0.5 rounded-full bg-green-50 text-green-600 font-bold border border-green-100">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> ONLINE
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-bold text-gray-400 mt-0.5">{adv.practiceLevel.toUpperCase()} LEVEL • {adv.practiceAreas.split(',')[0]}</p>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1 font-black text-lg text-[#1A2B47] dark:text-gray-100">
                            <Zap size={16} className="text-[#B08A3E]" /> {adv.ktsScore}
                          </div>
                          <p className="text-[9px] font-bold text-gray-400">TRUST SCORE</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => handleUnlock(adv)}
                          disabled={unlockingId === adv.realId}
                          className="py-3.5 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98] bg-[#1A2B47] text-white disabled:opacity-50"
                        >
                          {unlockingId === adv.realId ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
                          Unlock (20 AK)
                        </button>
                        <button
                          onClick={() => navigate(`/forum?advocate=${adv.anonId}`)}
                          className="py-3.5 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98] bg-white dark:bg-[#121212] text-[#1A2B47] dark:text-gray-100 border border-[#E0D5C0] dark:border-[#2A3F5F]"
                        >
                          <Mic size={16} className="text-[#B08A3E]" /> Forum Ask
                        </button>
                      </div>
                    </div>
                  ))}
                  
                  {advocates.length === 0 && (
                    <div className="text-center py-12 bg-white dark:bg-[#1A2B47] rounded-3xl border border-[#E0D5C0] dark:border-[#2A3F5F]">
                      <div className="w-16 h-16 rounded-full bg-gray-50 dark:bg-[#121212] flex items-center justify-center mx-auto mb-4 border border-gray-100 dark:border-[#2A3F5F]">
                        <Search size={32} className="text-gray-300 dark:text-gray-500" />
                      </div>
                      <h4 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100 mb-1">No Experts Found</h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400 max-w-[200px] mx-auto">Try a different category or start a forum discussion.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {phase === 'unlocked' && unlockedData && (
              <div key="unlocked" className="py-4">
                <div className="bg-white dark:bg-[#1A2B47] rounded-[40px] p-8 text-center border border-[#E0D5C0] dark:border-[#2A3F5F] relative overflow-hidden">
                  <div className="absolute top-0 inset-x-0 h-24 bg-[#B08A3E]/5" />
                  
                  <div className="mx-auto mb-6 relative z-10">
                    <AdvocateAvatar
                      advocateId={unlockedData.advocate.displayName}
                      profilePhotoUrl={unlockedData.advocate.profilePhotoUrl}
                      isUnlocked={true}
                      size={96}
                      className="mx-auto border-2 border-[#13880820]"
                    />
                  </div>
                  
                  <div className="relative z-10 space-y-2 mb-8">
                    <h2 className="text-2xl font-black text-[#1A2B47] dark:text-gray-100" style={{ fontFamily: 'sans-serif' }}>
                      {unlockedData.advocate.displayName}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400 font-bold uppercase tracking-widest">{unlockedData.anonId} • {unlockedData.advocate.city}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-8">
                    <div className="p-4 rounded-3xl bg-white dark:bg-[#121212] text-left border border-[#E0D5C0] dark:border-[#2A3F5F]">
                      <p className="text-[9px] font-black text-[#B08A3E] uppercase mb-1">Score</p>
                      <p className="text-base font-black text-[#1A2B47] dark:text-gray-100">{unlockedData.advocate.ktsScore}</p>
                    </div>
                    <div className="p-4 rounded-3xl bg-white dark:bg-[#121212] text-left border border-[#E0D5C0] dark:border-[#2A3F5F]">
                      <p className="text-[9px] font-black text-[#B08A3E] uppercase mb-1">Practice</p>
                      <p className="text-base font-black text-[#1A2B47] dark:text-gray-100 truncate">{unlockedData.advocate.practiceAreas.split(',')[0]}</p>
                    </div>
                  </div>

                  <div className="space-y-4 relative z-10">
                    <a
                      href={`tel:${unlockedData.advocate.phone}`}
                      className="w-full py-5 rounded-[24px] bg-[#138808] text-white font-black text-xl flex items-center justify-center gap-4 active:scale-[0.98] transition-all"
                    >
                      <Phone size={28} /> CALL NOW
                    </a>

                    <div className="p-5 rounded-[24px] bg-blue-50 border border-blue-100 flex items-start gap-4 text-left">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                        <Shield size={20} className="text-blue-600" />
                      </div>
                      <div>
                        <p className="text-[10px] text-blue-400 font-bold uppercase mb-0.5">Verification Details</p>
                        <p className="text-xs text-blue-900 leading-relaxed font-bold">
                          Bar Council ID: {unlockedData.advocate.barCouncilId}
                        </p>
                        <p className="text-[9px] text-blue-600 mt-1">AK Verified Advocate • Always ask for receipts</p>
                      </div>
                    </div>
                  </div>

                  <button onClick={handleReset} className="mt-8 px-6 py-2 rounded-full text-[10px] font-black text-gray-400 hover:text-[#1A2B47] tracking-widest uppercase transition-all">
                    Close & Finish
                  </button>
                </div>
              </div>
            )}
          </>
        </div>
      </div>
      <LowBalanceModal
        open={showLowBalance}
        onClose={() => setShowLowBalance(false)}
        requiredAmount={15}
        context="advocate contact unlock"
      />
    </>
  );
}
