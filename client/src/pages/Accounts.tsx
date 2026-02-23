import { Layout } from "@/components/Layout";
import { Wallet, LogOut, History, User, Share2, ChevronRight, Shield, Edit, Copy, Check, Globe, Moon, Sun, ArrowLeft, X, Banknote, Languages, Scale, Award, UserCheck, Lock, Bell, Landmark, HelpCircle, FileText } from "lucide-react";
import { useAppStore, type AppLanguage, type AppTheme } from "@/lib/store";
import { useLocation } from "wouter";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useTranslation } from "@/lib/i18n";

interface TransactionData {
  id: string;
  type: string;
  amount: number;
  description: string;
  createdAt: string;
}

const langLabels: Record<AppLanguage, string> = {
  hindi: "हिन्दी",
  hinglish: "hindi",
  english: "Eng",
};

export default function Accounts() {
    const { mode, user, logout, refreshUser, language, setLanguage, theme, setTheme, isVerifiedAdvocate, setShowNotifications, fetchNotifications, unreadCount, activeRole } = useAppStore();
  const [, setLocation] = useLocation();
  const [showTransactions, setShowTransactions] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [editName, setEditName] = useState(user?.displayName || "");
  const [editCity, setEditCity] = useState(user?.city || "");
  const [editEmail, setEditEmail] = useState(user?.email || "");
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [universalCode, setUniversalCode] = useState("");
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeMessage, setCodeMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showLowBalancePrompt, setShowLowBalancePrompt] = useState(false);
  const [showEditRequestModal, setShowEditRequestModal] = useState(false);
  const [editRequestText, setEditRequestText] = useState('');
  const [editRequestLoading, setEditRequestLoading] = useState(false);
  const [editRequestSuccess, setEditRequestSuccess] = useState(false);
  
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const isAdvocate = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';
  const isUnverifiedAdv = isAdvocate && !isVerifiedAdvocate();
  const isDeedWriter = (user as any)?.isDeedWriter || user?.role === 'deed_writer';
  const isDeedWriterSide = isDeedWriter && activeRole === 'deed_writer';

  useEffect(() => {
    if (mode === 'user') {
      refreshUser();
    }
  }, [mode]);

  useEffect(() => {
    setEditName(user?.displayName || "");
    setEditCity(user?.city || "");
    setEditEmail(user?.email || "");
  }, [user]);

  const { data: transactions = [] } = useQuery<TransactionData[]>({
    queryKey: [`/api/transactions/${user?.id}`],
    enabled: !!user?.id,
  });

  const handleLogout = () => {
    logout();
    setLocation('/');
  };

  const handleCopyReferral = () => {
    if (user?.referralCode) {
      navigator.clipboard.writeText(user.referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveProfile = async () => {
    if (!user?.id || !editName.trim()) return;
    setSaveLoading(true);
    try {
      await apiRequest('PATCH', `/api/user/${user.id}/profile`, {
        displayName: editName.trim(),
        city: editCity.trim(),
        email: editEmail.trim() || null,
      });
      await refreshUser();
      setSaveSuccess(true);
      setTimeout(() => { setSaveSuccess(false); setShowEditProfile(false); }, 1500);
    } catch {
      alert("Profile update failed. Please try again.");
    }
    setSaveLoading(false);
  };

  const displayName = mode === 'user' && user ? (user.displayName || user.username) : t('accounts', 'guestUser');
  const email = mode === 'user' && user?.email ? user.email : 'guest@aasaankanoon.in';
  const phone = mode === 'user' && user?.phone ? user.phone : '';
  const city = mode === 'user' && user?.city ? user.city : '';
  const lockedCredits = user?.lockedCredits ?? 0;
  const withdrawable = user?.withdrawableBalance ?? 0;
  const canWithdraw = withdrawable >= 500;
  const totalBalance = lockedCredits + withdrawable;
  const isLowBalance = mode === 'user' && totalBalance > 0 && totalBalance < 20;

  useEffect(() => {
    if (isLowBalance) {
      const timer = setTimeout(() => setShowLowBalancePrompt(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [isLowBalance]);

  const handleRedeemCode = async () => {
    if (!universalCode.trim() || !user?.id) return;
    setCodeLoading(true);
    setCodeMessage(null);
    try {
      const res = await apiRequest('POST', '/api/referral/apply', {
        referralCode: universalCode.trim(),
        refereeId: user.id,
      });
      const data = await res.json();
      setCodeMessage({ type: 'success', text: data.message || '40 AK Credits mil gaye!' });
      setUniversalCode("");
      await refreshUser();
      fetchNotifications?.();
      queryClient.invalidateQueries({ queryKey: [`/api/transactions/${user?.id}`] });
    } catch (e: any) {
      const errData = await e?.json?.().catch(() => ({}));
      setCodeMessage({ type: 'error', text: errData?.message || 'Code invalid hai. Dobara try karein.' });
    }
    setCodeLoading(false);
  };

  const menuItems = [];
  const advAuditStatus = (user as any)?.barCouncilAuditStatus || 'none';
  const isAdvVerified = advAuditStatus === 'verified';
  const isAdvocateMode = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';
  const isAdvocateSide = isAdvocateMode && (activeRole === 'advocate');

  const profileEditUnlockedUntil = (user as any)?.profileEditUnlockedUntil;
  const isProfileEditUnlocked = profileEditUnlockedUntil && new Date(profileEditUnlockedUntil) > new Date();

  const isAdvPending = advAuditStatus === 'pending';

  const handleEditClick = () => {
    if (isAdvPending) {
      alert('Aapka verification review mein hai. Approval ya rejection ke baad profile edit kar sakte hain.');
      return;
    }
    if (isAdvVerified && !isProfileEditUnlocked) {
      setShowEditRequestModal(true);
    } else {
      setShowEditProfile(true);
    }
  };

  const handleSubmitEditRequest = async () => {
    if (!user?.id || !editRequestText.trim()) return;
    setEditRequestLoading(true);
    try {
      await apiRequest('POST', '/api/advocate-edit-request', {
        advocateId: user.id,
        requestText: editRequestText.trim(),
      });
      setEditRequestSuccess(true);
      queryClient.invalidateQueries({ queryKey: [`advocate-edit-requests-${user.id}`] });
      await refreshUser();
      setTimeout(() => {
        setEditRequestSuccess(false);
        setShowEditRequestModal(false);
        setEditRequestText('');
      }, 2000);
    } catch {
      alert('Request submit nahi ho payi. Dobara try karein.');
    }
    setEditRequestLoading(false);
  };

  if (isAdvocate && mode === 'user' && !isAdvVerified) {
    menuItems.push({
      icon: Shield,
      label: t('accounts', 'advocateVerification'),
      desc: advAuditStatus === 'pending' ? 'Verification under review' : advAuditStatus === 'rejected' ? 'Re-submit your verification' : t('accounts', 'advocateVerificationDesc'),
      onClick: () => setLocation('/advocate-register'),
    });
  }

  menuItems.push({
    icon: History,
    label: t('accounts', 'transactionHistory'),
    desc: t('accounts', 'transactionDesc'),
    onClick: () => setShowTransactions(!showTransactions),
  });

  const langDisplayMap: Record<AppLanguage, string> = {
    hindi: "हिन्दी (Hindi)",
    hinglish: "Hinglish",
    english: "English (India)",
  };

  const practiceAreasRaw = (user as any)?.practiceAreas;
  let advocateSubtitle = 'Legal Practitioner';
  if (practiceAreasRaw) {
    try {
      const areas = typeof practiceAreasRaw === 'string' ? JSON.parse(practiceAreasRaw) : practiceAreasRaw;
      if (Array.isArray(areas) && areas.length > 0) {
        advocateSubtitle = areas[0];
      }
    } catch { /* keep default */ }
  }

  if (isDeedWriterSide && mode === 'user') {
    const dwName = user?.displayName || user?.username || 'Deed Writer';
    const dwLocation = user?.city || '';
    const dwLicense = (user as any)?.deedWriterLicenseNumber || '';
    const dwVerified = (user as any)?.deedWriterVerified || false;
    const dwKts = user?.ktsScore || 0;
    const dwMasterId = user?.advocateId || '';
    return (
      <Layout>
        <div className="pb-8">
          <div className="p-5 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#1A2B47] dark:bg-[#C5A059]/20 border-2 border-[#C5A059]/50 flex items-center justify-center flex-shrink-0">
                {user?.profilePhotoUrl ? (
                  <img src={user.profilePhotoUrl} alt="Profile" className="w-full h-full rounded-full object-cover" />
                ) : (
                  <FileText className="text-[#C5A059] w-7 h-7" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100 truncate">{dwName}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Deed Writer / Dastavez Lekhak</p>
                {dwVerified ? (
                  <div className="flex items-center gap-1.5">
                    <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center">
                      <Check size={10} className="text-white" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-green-600 dark:text-green-400">Verified</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <div className="w-4 h-4 rounded-full bg-yellow-500 flex items-center justify-center">
                      <Shield size={10} className="text-white" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-600 dark:text-yellow-400">Verification Pending</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-6">
            <div className="p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">KTS Score</p>
              <p className="text-xl font-bold text-[#C5A059]">{dwKts}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">Credits</p>
              <p className="text-xl font-bold text-[#1A2B47] dark:text-gray-100">{lockedCredits}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">Earned</p>
              <p className="text-xl font-bold text-emerald-500">{withdrawable}</p>
            </div>
          </div>

          {dwMasterId && (
            <div className="p-4 rounded-2xl bg-[#1A2B47]/5 dark:bg-[#1A2B47]/30 border border-[#C5A059]/20 mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Master ID</p>
                  <p className="text-sm font-bold text-[#C5A059] mt-0.5">{dwMasterId}</p>
                </div>
                {dwLicense && (
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">License No.</p>
                    <p className="text-sm font-bold text-[#1A2B47] dark:text-gray-200 mt-0.5">{dwLicense}</p>
                  </div>
                )}
              </div>
              {dwLocation && (
                <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-2 flex items-center gap-1">
                  <Globe size={10} /> {dwLocation}
                </p>
              )}
            </div>
          )}

          <div className="space-y-3 mb-6">
            <button
              onClick={() => setLocation('/wallet')}
              className="w-full p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 flex items-center gap-3 active:scale-[0.98] transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-[#C5A059]/10 flex items-center justify-center">
                <Wallet size={18} className="text-[#C5A059]" />
              </div>
              <div className="flex-1 text-left">
                <p className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">My Wallet</p>
                <p className="text-[10px] text-gray-500 dark:text-gray-400">Credits & transactions</p>
              </div>
              <ChevronRight size={16} className="text-gray-400" />
            </button>
            <button
              onClick={() => setLocation('/leaderboard')}
              className="w-full p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 flex items-center gap-3 active:scale-[0.98] transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-[#C5A059]/10 flex items-center justify-center">
                <Award size={18} className="text-[#C5A059]" />
              </div>
              <div className="flex-1 text-left">
                <p className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Leaderboard</p>
                <p className="text-[10px] text-gray-500 dark:text-gray-400">District rankings</p>
              </div>
              <ChevronRight size={16} className="text-gray-400" />
            </button>
            {!dwVerified && (
              <button
                onClick={() => setLocation('/deed-writer-register')}
                className="w-full p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 flex items-center gap-3 active:scale-[0.98] transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-yellow-500/10 flex items-center justify-center">
                  <Shield size={18} className="text-yellow-500" />
                </div>
                <div className="flex-1 text-left">
                  <p className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Complete Verification</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400">Submit license details</p>
                </div>
                <ChevronRight size={16} className="text-gray-400" />
              </button>
            )}
          </div>

          <button
            onClick={() => { logout(); setLocation('/'); }}
            className="w-full py-3 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800/30 text-red-600 dark:text-red-400 font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>
      </Layout>
    );
  }

  if (isAdvocateSide && mode === 'user') {
    return (
      <Layout>
        <div className="pb-8">
          <div
            className="p-5 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 mb-6"
          >
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#1A2B47] dark:bg-[#C5A059]/20 border-2 border-[#C5A059]/50 flex items-center justify-center flex-shrink-0">
                <Scale className="text-[#C5A059] w-7 h-7" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <h3 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100 truncate">
                    Adv. {(user?.displayName || user?.username || '').split(' ').slice(0, 2).join(' ')}
                  </h3>
                  <button
                    onClick={handleEditClick}
                    className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0"
                  >
                    <Edit size={13} className="text-blue-600 dark:text-blue-400" />
                  </button>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{advocateSubtitle}</p>
                {isAdvVerified ? (
                  <div className="flex items-center gap-1.5">
                    <div className="w-4 h-4 rounded-full bg-green-500 flex items-center justify-center">
                      <Check size={10} className="text-white" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-green-600 dark:text-green-400">Verified Professional</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <div className="w-4 h-4 rounded-full bg-yellow-500 flex items-center justify-center">
                      <Shield size={10} className="text-white" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-yellow-600 dark:text-yellow-400">
                      {advAuditStatus === 'pending' ? 'Verification Pending' : 'Not Verified'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <>
            {showEditRequestModal && (
              <div
                className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-5 backdrop-blur-sm"
                onClick={() => { if (!editRequestLoading) setShowEditRequestModal(false); }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-2xl bg-[#121212] border border-[#C5A059]/40 overflow-hidden"
                >
                  <div className="p-5 border-b border-[#C5A059]/20">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-xl bg-[#C5A059]/10 border border-[#C5A059]/20 flex items-center justify-center">
                        <Shield size={20} className="text-[#C5A059]" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">Profile Edit Request</h3>
                        <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Verified Advocate</p>
                      </div>
                    </div>
                  </div>
                  <div className="p-5 space-y-4">
                    <p className="text-sm text-gray-300 leading-relaxed">
                      You are a <span className="font-bold text-[#C5A059]">Verified Advocate</span>. To maintain trust, please describe what you wish to update.
                    </p>
                    <textarea
                      value={editRequestText}
                      onChange={(e) => setEditRequestText(e.target.value)}
                      placeholder="Describe what changes you need..."
                      rows={4}
                      className="w-full px-4 py-3 rounded-xl bg-[#1A2B47] border border-[#C5A059]/20 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-[#C5A059]/50 resize-none"
                    />
                    <div className="flex gap-3">
                      <button
                        onClick={() => { setShowEditRequestModal(false); setEditRequestText(''); }}
                        disabled={editRequestLoading}
                        className="flex-1 py-3 rounded-xl border border-gray-600 text-gray-300 text-sm font-bold active:scale-95 transition-transform"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSubmitEditRequest}
                        disabled={editRequestLoading || !editRequestText.trim()}
                        className="flex-1 py-3 rounded-xl bg-[#C5A059] text-[#121212] text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50"
                      >
                        {editRequestSuccess ? <><Check size={16} /> Submitted!</> : editRequestLoading ? 'Submitting...' : 'Submit Request'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>

          <>
            {showEditProfile && (
              <div
                className="p-5 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 space-y-4 overflow-hidden mb-6">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-[#1A2B47] dark:text-gray-100">{t('accounts', 'editProfile')}</h4>
                  <button onClick={() => setShowEditProfile(false)}><X size={16} className="text-gray-400" /></button>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">{t('accounts', 'name')}</label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder={t('accounts', 'namePlaceholder')}
                    className="w-full h-11 px-4 rounded-xl bg-white dark:bg-[#151a26] border border-gray-200 dark:border-gray-700 text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">Email</label>
                  <input
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="e.g. name@example.com"
                    disabled={!!user?.email}
                    className={`w-full h-11 px-4 rounded-xl bg-white dark:bg-[#151a26] border border-gray-200 dark:border-gray-700 text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none ${!!user?.email ? 'opacity-60 cursor-not-allowed' : ''}`}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">{t('accounts', 'city')}</label>
                  <input
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    placeholder="e.g. Lucknow"
                    className="w-full h-11 px-4 rounded-xl bg-white dark:bg-[#151a26] border border-gray-200 dark:border-gray-700 text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
                <button
                  onClick={handleSaveProfile}
                  disabled={saveLoading || !editName.trim()}
                  className="w-full py-3 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
                >
                  {saveSuccess ? <><Check size={16} /> {t('accounts', 'saved')}</> : saveLoading ? t('accounts', 'saving') : t('accounts', 'saveChanges')}
                </button>
              </div>
            )}
          </>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div
              className="p-5 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 flex flex-col h-[180px] relative overflow-hidden"
            >
              {isUnverifiedAdv && (
                <div className="absolute inset-0 opacity-[0.04] pointer-events-none">
                  <svg className="w-full h-full" viewBox="0 0 200 200" fill="none">
                    <circle cx="100" cy="100" r="80" stroke="#C5A059" strokeWidth="0.5"/>
                    <circle cx="100" cy="100" r="50" stroke="#C5A059" strokeWidth="0.5"/>
                    {Array.from({length:8}).map((_,i)=>{const a=(i*45*Math.PI)/180;return <line key={i} x1={100+30*Math.cos(a)} y1={100+30*Math.sin(a)} x2={100+80*Math.cos(a)} y2={100+80*Math.sin(a)} stroke="#C5A059" strokeWidth="0.3"/>})}
                  </svg>
                </div>
              )}
              <div className="flex justify-between items-start relative z-10 mb-auto">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">{t('accounts', 'withdrawable')}</span>
                {isUnverifiedAdv ? (
                  <Lock size={18} className="text-[#C5A059]" />
                ) : (
                  <Wallet className="w-5 h-5 text-emerald-500" />
                )}
              </div>
              <div className="relative z-10 my-3">
                {isUnverifiedAdv ? (
                  <>
                    <span className="text-2xl font-bold text-gray-600">&#128274;</span>
                    <p className="text-[10px] text-[#C5A059] mt-1 font-semibold leading-tight line-clamp-2">Verification ke baad hi earnings withdraw kar sakte hain.</p>
                  </>
                ) : (
                  <>
                    <div className="flex items-end gap-1.5">
                      <span className="text-2xl font-bold text-[#1A2B47] dark:text-gray-100">{withdrawable}</span>
                      <span className="text-sm font-bold text-[#C5A059] mb-0.5">AK</span>
                      {canWithdraw && <span className="w-2.5 h-2.5 rounded-full bg-green-500 mb-1.5 animate-pulse" />}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">{t('accounts', 'referralEarnings')}</p>
                    <p className="text-[8px] text-gray-500 mt-0.5">500 AK = ₹100</p>
                  </>
                )}
              </div>
              {!isUnverifiedAdv && (
                <button
                  onClick={() => canWithdraw ? setShowTransferModal(true) : null}
                  disabled={!canWithdraw}
                  className={`w-full py-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all mt-auto ${
                    canWithdraw
                      ? "bg-emerald-500 text-white active:scale-95"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-400 cursor-not-allowed"
                  }`}
                >
                  <Banknote size={14} />
                  {canWithdraw ? `UPI Withdraw ₹${Math.floor(withdrawable / 5)}` : t('accounts', 'minAk')}
                </button>
              )}
            </div>

            <div
              className="p-5 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 flex flex-col h-[180px] relative overflow-hidden"
            >
              <div className="flex justify-between items-start relative z-10 mb-auto">
                <span className="text-gray-500 dark:text-gray-400 text-[10px] font-bold uppercase tracking-wider">{t('accounts', 'akCredits')}</span>
                <div className="w-6 h-6 rounded-lg bg-[#C5A059]/10 flex items-center justify-center text-[10px] font-bold text-[#C5A059]">A</div>
              </div>
              <div className="relative z-10 my-3">
                <span className="text-2xl font-bold text-[#1A2B47] dark:text-gray-100">{lockedCredits}</span>
                <p className="text-[10px] text-[#C5A059] mt-1 font-semibold">{t('accounts', 'lockedBonus')}</p>
                <p className="text-[9px] text-gray-400 mt-0.5">{t('accounts', 'signupBonus')}</p>
              </div>
              <button
                onClick={() => setLocation('/wallet')}
                className="w-full py-2.5 rounded-xl bg-[#1A2B47] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-90 transition-all mt-auto"
              >
                <Wallet size={14} />
                My Wallet
              </button>
            </div>
          </div>

          <>
            {showTransferModal && (
              <div
                className="p-5 rounded-2xl bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-800/30 space-y-4 overflow-hidden mb-6">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-green-800 dark:text-green-400">UPI Withdrawal</h4>
                  <button onClick={() => setShowTransferModal(false)}><X size={16} className="text-gray-400" /></button>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-[#1a2233] border border-green-200 dark:border-green-800/40">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs text-gray-500">Withdrawable Balance</span>
                    <span className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">{withdrawable} AK</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-gray-500">You will receive</span>
                    <span className="text-lg font-bold text-green-600">₹{Math.floor(withdrawable / 5)}</span>
                  </div>
                  <p className="text-[9px] text-gray-400 mt-1 text-right">500 AK = ₹100</p>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Amount will be sent to your UPI ID within 24-48 hours after approval.</p>
                <button className="w-full py-3 rounded-xl bg-green-600 text-white font-semibold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2">
                  <Banknote size={16} />
                  Withdraw via UPI
                </button>
              </div>
            )}
          </>

          {(() => {
            const auditStatus = advAuditStatus;
            const statusConfig: Record<string, { label: string; labelHi: string; bg: string; text: string; dot: string }> = {
              none: { label: 'Not Verified', labelHi: 'सत्यापित नहीं', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', dot: 'bg-red-500' },
              pending: { label: 'Pending Review', labelHi: 'समीक्षा जारी', bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-700 dark:text-yellow-400', dot: 'bg-yellow-500' },
              verified: { label: 'Approved', labelHi: 'स्वीकृत', bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-400', dot: 'bg-green-500' },
              rejected: { label: 'Rejected', labelHi: 'अस्वीकृत', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', dot: 'bg-red-500' },
            };
            const cfg = statusConfig[auditStatus] || statusConfig.none;
            let rejectionReason = '';
            try {
              const extracted = typeof (user as any).barCouncilExtractedData === 'string' ? JSON.parse((user as any).barCouncilExtractedData) : (user as any).barCouncilExtractedData;
              rejectionReason = extracted?.rejectionReason || '';
            } catch { rejectionReason = ''; }
            const anonId = user?.advocateId || `AK-ADV-${(user?.id || '').slice(-6).toUpperCase()}`;

            return (
              <div
                className="p-4 rounded-2xl bg-[#1A2B47] border border-[#C5A059]/20 text-[#fff7ed] mb-6"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Award size={18} className="text-[#C5A059]" />
                    <h4 className="font-bold text-sm text-white">Account Verification</h4>
                  </div>
                  <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 ${cfg.bg} ${cfg.text}`}>
                    <span className={`w-2 h-2 rounded-full ${cfg.dot} animate-pulse`} />
                    {cfg.label}
                  </div>
                </div>
                <div className={`p-3 rounded-xl mb-3 ${
                  auditStatus === 'verified' ? 'bg-green-50/80 dark:bg-green-900/20 border border-green-200/50 dark:border-green-800/30' :
                  auditStatus === 'pending' ? 'bg-yellow-50/80 dark:bg-yellow-900/20 border border-yellow-200/50 dark:border-yellow-800/30' :
                  auditStatus === 'rejected' ? 'bg-red-50/80 dark:bg-red-900/20 border border-red-200/50 dark:border-red-800/30' :
                  'bg-white/5 border border-white/10'
                }`}>
                  <p className={`text-xs font-semibold mb-0.5 ${
                    auditStatus === 'verified' ? 'text-green-700 dark:text-green-400' :
                    auditStatus === 'pending' ? 'text-yellow-700 dark:text-yellow-400' :
                    auditStatus === 'rejected' ? 'text-red-700 dark:text-red-400' :
                    'text-gray-400'
                  }`}>
                    {auditStatus === 'verified' && 'Aapka account successfully verified hai!'}
                    {auditStatus === 'pending' && 'Aapka verification admin review mein hai. Jaldi update milega.'}
                    {auditStatus === 'rejected' && 'Aapka verification reject ho gaya hai.'}
                    {auditStatus === 'none' && 'Account abhi verify nahi hua hai. Verify karein aur credits payein.'}
                  </p>
                  <p className={`text-[10px] ${
                    auditStatus === 'verified' ? 'text-green-600 dark:text-green-500' :
                    auditStatus === 'pending' ? 'text-yellow-600 dark:text-yellow-500' :
                    auditStatus === 'rejected' ? 'text-red-600 dark:text-red-500' :
                    'text-gray-500'
                  }`}>
                    {cfg.labelHi}
                  </p>
                  {auditStatus === 'rejected' && rejectionReason && (
                    <div className="mt-2 p-2 rounded-lg bg-red-100/50 dark:bg-red-900/30 border border-red-200/30 dark:border-red-700/30">
                      <p className="text-[10px] font-bold text-red-600 dark:text-red-400 mb-0.5">Rejection Reason:</p>
                      <p className="text-[11px] text-red-700 dark:text-red-300">{rejectionReason}</p>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Bar Council ID</span>
                    <span className="text-xs font-mono font-bold text-[#C5A059]">{user?.barCouncilId || 'Not Set'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Master ID</span>
                    <span className="text-xs font-mono font-bold text-[#C5A059]">{user?.advocateId || '—'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Anonymous Name</span>
                    <span className="text-xs font-mono font-bold text-[#C5A059]">{anonId}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">KTS Score</span>
                    <span className="text-xs font-bold text-[#C5A059]">{(user as any)?.ktsScore || 0} pts</span>
                  </div>
                </div>
                {(auditStatus === 'none' || auditStatus === 'rejected') && (
                  <button
                    onClick={() => setLocation('/advocate-register')}
                    className="mt-3 w-full py-3 rounded-xl bg-[#C5A059] text-[#1a1a2e] font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2"
                  >
                    <Shield size={16} />
                    {auditStatus === 'rejected' ? 'Dobara Verify Karein' : 'Verify Your Account'}
                  </button>
                )}
              </div>
            );
          })()}

          <div
            className="p-5 rounded-2xl bg-orange-50 dark:bg-orange-900/15 border border-[#C5A059]/20 mb-6"
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="font-bold text-[#1A2B47] dark:text-gray-100">{t('accounts', 'referAndEarn')}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t('accounts', 'referralDesc')} <span className="font-bold text-[#C5A059]">{t('accounts', 'referralCredits')}</span></p>
              </div>
              <Share2 className="w-5 h-5 text-[#C5A059]" />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-10 px-4 rounded-lg bg-white dark:bg-[#151a26] flex items-center text-sm font-mono text-[#1A2B47] dark:text-gray-200 tracking-wider">
                {user?.referralCode || "LOGIN"}
              </div>
              <button
                onClick={handleCopyReferral}
                className="h-10 w-10 rounded-lg bg-[#C5A059] text-white flex items-center justify-center active:scale-95 transition-transform"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
          </div>

          <div
            className="p-5 rounded-2xl bg-[#1A2B47] border border-[#C5A059]/30 overflow-hidden relative mb-6"
          >
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 flex items-center justify-center">
                  <Award size={20} className="text-[#C5A059]" />
                </div>
                <div>
                  <h4 className="font-bold text-white text-base">Code Redeem Karein</h4>
                  <p className="text-[11px] text-gray-300">Referral ya Universal Code se credits paayein</p>
                </div>
              </div>

              <div className="mb-4 p-3 rounded-xl bg-white/10 border border-white/10">
                <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Universal Code</p>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-[#C5A059] font-mono tracking-[0.2em]">KANOON40</span>
                  <span className="text-[10px] text-green-400 bg-green-500/15 px-2 py-0.5 rounded-full border border-green-500/20 font-medium">40 AK Free!</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={universalCode}
                  onChange={(e) => setUniversalCode(e.target.value.toUpperCase())}
                  placeholder="Referral / Universal Code dalein..."
                  className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-white/15 border border-white/20 text-sm text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#C5A059]/60 focus:border-[#C5A059]/40"
                />
                <button
                  onClick={handleRedeemCode}
                  disabled={codeLoading || !universalCode.trim()}
                  className="h-11 px-6 rounded-xl bg-[#C5A059] text-[#1A2B47] text-xs font-extrabold whitespace-nowrap disabled:opacity-50 active:scale-95 transition-transform flex-shrink-0"
                >
                  {codeLoading ? '...' : 'Redeem'}
                </button>
              </div>
              <p className="text-[9px] text-gray-400 mt-2 text-center">Ek user sirf ek baar code use kar sakta hai (Referral ya Universal)</p>

              <>
                {codeMessage && (
                  <div
                    className={`mt-3 p-2.5 rounded-xl text-xs font-medium text-center ${codeMessage.type === 'success' ? 'bg-green-500/20 text-green-300 border border-green-500/30' : 'bg-red-500/20 text-red-300 border border-red-500/30'}`}
                  >
                    {codeMessage.text}
                  </div>
                )}
              </>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3 px-1">Trust & Verification</h3>
            <div className="rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 overflow-hidden">
              <button
                onClick={() => {
                  if (!isAdvVerified) setLocation('/advocate-register');
                }}
                className="w-full flex items-center justify-between p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-green-50 dark:bg-green-900/20 flex items-center justify-center">
                    <Shield size={20} className="text-green-600 dark:text-green-400" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">Advocate Verification</h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Bar Council ID: {user?.barCouncilId || 'Not Set'}
                    </p>
                  </div>
                </div>
                {isAdvVerified ? (
                  <span className="px-3 py-1 rounded-lg bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 text-[11px] font-bold border border-green-200 dark:border-green-800/30">VERIFIED</span>
                ) : advAuditStatus === 'pending' ? (
                  <span className="px-3 py-1 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400 text-[11px] font-bold border border-yellow-200 dark:border-yellow-800/30">PENDING</span>
                ) : (
                  <ChevronRight size={18} className="text-gray-400" />
                )}
              </button>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3 px-1">App Preferences</h3>
            <div className="rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 overflow-hidden divide-y divide-gray-200 dark:divide-gray-800">
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
                      <Languages size={20} className="text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">Bhaasha (Language)</h4>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">{langDisplayMap[language]}</p>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  {(["hindi", "hinglish", "english"] as const).map((lang) => {
                    const isActive = language === lang;
                    return (
                      <button
                        key={lang}
                        onClick={() => setLanguage(lang)}
                        className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                          isActive
                            ? 'bg-[#1A2B47] dark:bg-[#C5A059] text-white border-[#1A2B47] dark:border-[#C5A059]'
                            : 'bg-white dark:bg-[#2a3040] text-[#1A2B47] dark:text-gray-300 border-gray-200 dark:border-white/10'
                        }`}
                      >
                        {langLabels[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center">
                      {theme === 'dark' ? <Moon size={20} className="text-purple-600 dark:text-purple-400" /> : <Sun size={20} className="text-yellow-600" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">App Theme</h4>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Currently in {theme === 'dark' ? 'Dark' : 'Light'} Mode
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    className={`w-14 h-8 rounded-full relative transition-colors duration-200 ${
                      theme === 'dark' ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  >
                    <div
                      className="w-6 h-6 rounded-full bg-white absolute top-1"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3 px-1">Activity & Billing</h3>
            <div className="rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 overflow-hidden divide-y divide-gray-200 dark:divide-gray-800">
              <button
                onClick={() => setShowTransactions(!showTransactions)}
                className="w-full flex items-center justify-between p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center">
                    <FileText size={20} className="text-[#C5A059]" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">Transaction History</h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Manage invoices & payments</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-gray-400" />
              </button>

              <button
                onClick={() => {}}
                className="w-full flex items-center justify-between p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center">
                    <Shield size={20} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div className="text-left">
                    <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">Legal & Privacy</h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">Terms of service, Privacy policy</p>
                  </div>
                </div>
                <ChevronRight size={18} className="text-gray-400" />
              </button>
            </div>
          </div>

          <>
            {showTransactions && user?.id && (
              <div
                className="space-y-3 overflow-hidden mb-6"
              >
                <h3 className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest px-1">Recent Transactions</h3>
                {transactions.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 text-center">
                    <p className="text-sm text-gray-500 dark:text-gray-400">{t('accounts', 'noTransactions')}</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {transactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800">
                        <div>
                          <p className="text-sm font-medium text-[#1A2B47] dark:text-gray-100">{tx.description}</p>
                          <p className="text-xs text-gray-400">{new Date(tx.createdAt).toLocaleDateString('hi-IN')}</p>
                        </div>
                        <span className={`text-sm font-bold ${tx.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {tx.amount > 0 ? '+' : ''}{tx.amount} AK
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border border-gray-200 dark:border-gray-800 text-red-500 active:scale-[0.98] transition-transform"
          >
            <LogOut size={18} />
            <span className="font-bold text-sm">Logout</span>
          </button>

          <p className="text-center text-[10px] text-gray-400 dark:text-gray-600 mt-6 font-medium uppercase tracking-wider">
            Aasaan Kanoon V2.4.1 (Stable)
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-5 pb-6">
        <div className="flex items-center justify-between mt-2">
          <h2 className="text-2xl font-sans font-bold text-[#1A2B47] dark:text-gray-100">{t('accounts', 'title')}</h2>
        </div>

        <div className={`flex items-center gap-4 p-4 rounded-3xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:${isAdvocate ? 'border border-[#C5A059]/30' : 'border border-white/20 dark:border-white/5'}`}>
          <div className={`w-16 h-16 rounded-full flex items-center justify-center border-2 ${isAdvocate ? 'bg-[#2a2a2a] border-[#C5A059]/50' : 'bg-[#C5A059]/10 dark:bg-orange-900/30 border-white dark:border-gray-700'}`}>
            {isAdvocate ? <Scale className="text-[#C5A059] w-8 h-8" /> : <User className="text-[#C5A059] w-8 h-8" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h3 className="text-xl font-bold text-[#1A2B47] dark:text-gray-100 truncate" data-testid="text-display-name">
                {displayName.split(' ')[0]}
              </h3>
              <div className="flex items-center gap-2">
                {mode === 'user' && isAdvocate && (() => {
                  const statusBadge: Record<string, { label: string; bg: string; text: string }> = {
                    verified: { label: 'Verified', bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-400' },
                    pending: { label: 'Pending', bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-700 dark:text-yellow-400' },
                    rejected: { label: 'Rejected', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400' },
                    none: { label: 'Unverified', bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-600 dark:text-gray-400' },
                  };
                  const badge = statusBadge[advAuditStatus] || statusBadge.none;
                  return (
                    <span data-testid="badge-verification-status" className={`px-2 py-0.5 rounded-full text-[9px] font-bold flex items-center whitespace-nowrap ${badge.bg} ${badge.text}`}>
                      {advAuditStatus === 'verified' && <Check size={9} className="mr-0.5" />}
                      {badge.label}
                    </span>
                  );
                })()}

                {mode === 'user' && user && (user as any).profileCompleted && (
                  <button
                    data-testid="button-view-profile-circle"
                    onClick={() => setLocation('/complete-profile')}
                    className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 border border-green-200/50 dark:border-green-800/30 flex items-center justify-center text-green-600 dark:text-green-400 active:scale-90 transition-transform"
                    title="Meri Profile Dekhein"
                  >
                    <Edit size={18} />
                  </button>
                )}
              </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 truncate" data-testid="text-email">{phone || email}</p>
            {phone && email !== 'guest@aasaankanoon.in' && <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{email}</p>}
            {!phone && email !== 'guest@aasaankanoon.in' && <p className="text-[10px] text-[#C5A059] font-medium mt-0.5">Phone number add karein →</p>}
            {city && <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{city}</p>}
            {mode === 'guest' && (
              <button
                onClick={() => setLocation('/login')}
                className="text-xs text-[#C5A059] font-medium mt-1"
                data-testid="link-login-prompt"
              >
                {t('accounts', 'loginPrompt')}
              </button>
            )}
          </div>
          {/* Edit button removed per user request */}
        </div>

        <>
          {showEditProfile && (
            <div
              className="p-5 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:border border-white/40 dark:border-white/5 space-y-4 overflow-hidden">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-[#1A2B47] dark:text-gray-100">{t('accounts', 'editProfile')}</h4>
                <button onClick={() => setShowEditProfile(false)}><X size={16} className="text-gray-400" /></button>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">{t('accounts', 'name')}</label>
                <input
                  data-testid="input-edit-name"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder={t('accounts', 'namePlaceholder')}
                  className="w-full h-11 px-4 rounded-xl bg-white dark:bg-[#151a26] border-none text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">Email (Optional)</label>
                <input
                  data-testid="input-edit-email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="e.g. name@example.com"
                  disabled={!!user?.email}
                  className={`w-full h-11 px-4 rounded-xl bg-white dark:bg-[#151a26] border-none text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none ${!!user?.email ? 'opacity-60 cursor-not-allowed' : ''}`}
                />
                {!!user?.email && <p className="text-[10px] text-gray-400 mt-1">Email cannot be changed once set.</p>}
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-1 block">{t('accounts', 'city')}</label>
                <input
                  data-testid="input-edit-city"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  placeholder="e.g. Siddharth Nagar"
                  className="w-full h-11 px-4 rounded-xl bg-white dark:bg-[#151a26] border-none text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none"
                />
              </div>
              <button
                data-testid="button-save-profile"
                onClick={handleSaveProfile}
                disabled={saveLoading || !editName.trim()}
                className="w-full py-3 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
              >
                {saveSuccess ? <><Check size={16} /> {t('accounts', 'saved')}</> : saveLoading ? t('accounts', 'saving') : t('accounts', 'saveChanges')}
              </button>
            </div>
          )}
        </>

        {mode === 'user' && user && !user.phone && (
          <div
            className="p-4 rounded-2xl bg-orange-500/10 dark:bg-orange-900/15 border border-orange-500/25 dark:"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[#C5A059]/15 flex items-center justify-center">
                <Shield size={20} className="text-[#C5A059]" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">Phone Number Add Karein</h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">OTP se verify karke apna number link karein</p>
              </div>
            </div>
            <button
              data-testid="button-add-phone"
              onClick={() => setLocation('/complete-profile')}
              className="w-full py-3 rounded-xl bg-[#C5A059] text-white font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2"
            >
              <Shield size={16} />
              Add Phone Number →
            </button>
          </div>
        )}

        {mode === 'user' && user && !(user as any).profileCompleted && !isAdvVerified && (
          <div
            className="p-4 rounded-2xl bg-[#B08A3E]/10 dark:bg-[#B08A3E]/15 border border-[#B08A3E]/25 dark:"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-[#B08A3E]/15 flex items-center justify-center">
                <UserCheck size={20} className="text-[#B08A3E]" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">Profile Complete Karein</h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">Professional help ke liye profile poori karein</p>
              </div>
            </div>
            <button
              data-testid="button-complete-profile"
              onClick={() => setLocation('/complete-profile')}
              className="w-full py-3 rounded-xl bg-[#B08A3E] text-white font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2"
            >
              <UserCheck size={16} />
              Complete Profile →
            </button>
          </div>
        )}


        <div className="grid grid-cols-2 gap-4">
          <div
            className="p-5 rounded-2xl bg-white dark:bg-[#1e2433] border border-gray-100 dark:border-gray-800 flex flex-col h-[180px] relative overflow-hidden"
          >
            {isUnverifiedAdv && (
              <div className="absolute inset-0 opacity-[0.04] pointer-events-none">
                <svg className="w-full h-full" viewBox="0 0 200 200" fill="none">
                  <circle cx="100" cy="100" r="80" stroke="#C5A059" strokeWidth="0.5"/>
                  <circle cx="100" cy="100" r="50" stroke="#C5A059" strokeWidth="0.5"/>
                  {Array.from({length:8}).map((_,i)=>{const a=(i*45*Math.PI)/180;return <line key={i} x1={100+30*Math.cos(a)} y1={100+30*Math.sin(a)} x2={100+80*Math.cos(a)} y2={100+80*Math.sin(a)} stroke="#C5A059" strokeWidth="0.3"/>})}
                </svg>
              </div>
            )}
            <div className="flex justify-between items-start relative z-10 mb-auto">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">{t('accounts', 'withdrawable')}</span>
              {isUnverifiedAdv ? (
                <Lock size={18} className="text-[#C5A059]" />
              ) : (
                <Wallet className="w-5 h-5 text-emerald-500" />
              )}
            </div>
            <div className="relative z-10 my-3">
              {isUnverifiedAdv ? (
                <>
                  <span className="text-2xl font-bold text-gray-600">🔒</span>
                  <p className="text-[10px] text-[#C5A059] mt-1 font-semibold leading-tight line-clamp-2">Verification ke baad hi earnings withdraw kar sakte hain.</p>
                </>
              ) : (
                <>
                  <div className="flex items-end gap-1.5">
                    <span className="text-2xl font-bold text-[#1A2B47] dark:text-gray-100" data-testid="text-withdrawable">{withdrawable}</span>
                    <span className="text-sm font-bold text-[#C5A059] mb-0.5">AK</span>
                    {canWithdraw && <span className="w-2.5 h-2.5 rounded-full bg-green-500 mb-1.5 animate-pulse" />}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1">{t('accounts', 'referralEarnings')}</p>
                  <p className="text-[8px] text-gray-500 mt-0.5">500 AK = ₹100</p>
                </>
              )}
            </div>
            {!isUnverifiedAdv && (
              <button
                data-testid="button-transfer-bank"
                onClick={() => canWithdraw ? setShowTransferModal(true) : null}
                disabled={!canWithdraw}
                className={`w-full py-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all mt-auto ${
                  canWithdraw
                    ? "bg-emerald-500 text-white active:scale-95"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-400 cursor-not-allowed"
                }`}
              >
                <Banknote size={14} />
                {canWithdraw ? `UPI Withdraw ₹${Math.floor(withdrawable / 5)}` : t('accounts', 'minAk')}
              </button>
            )}
          </div>

          <div
            className="p-5 rounded-2xl bg-white dark:bg-[#1e2433] border border-gray-100 dark:border-gray-800 flex flex-col h-[180px] relative overflow-hidden"
          >
            <div className="flex justify-between items-start relative z-10 mb-auto">
              <span className="text-gray-500 dark:text-gray-400 text-[10px] font-bold uppercase tracking-wider">{t('accounts', 'akCredits')}</span>
              <div className="w-6 h-6 rounded-lg bg-[#C5A059]/10 flex items-center justify-center text-[10px] font-bold text-[#C5A059]">A</div>
            </div>
            <div className="relative z-10 my-3">
              <span className="text-2xl font-bold text-[#1A2B47] dark:text-gray-100" data-testid="text-credits">{lockedCredits}</span>
              <p className="text-[10px] text-[#C5A059] mt-1 font-semibold">
                {mode === 'user' ? t('accounts', 'lockedBonus') : t('accounts', 'loginKarein')}
              </p>
              <p className="text-[9px] text-gray-400 mt-0.5">{t('accounts', 'signupBonus')}</p>
            </div>
            {mode === 'user' && (
              <button
                data-testid="button-open-wallet"
                onClick={() => setLocation('/wallet')}
                className="w-full py-2.5 rounded-xl bg-[#1A2B47] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 active:scale-90 transition-all mt-auto"
              >
                <Wallet size={14} />
                My Wallet
              </button>
            )}
          </div>
        </div>

        {mode === 'user' && isAdvocate && user && (() => {
          const auditStatus = (user as any).barCouncilAuditStatus || 'none';
          const statusConfig: Record<string, { label: string; labelHi: string; bg: string; text: string; dot: string }> = {
            none: { label: 'Not Verified', labelHi: 'सत्यापित नहीं', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', dot: 'bg-red-500' },
            pending: { label: 'Pending Review', labelHi: 'समीक्षा जारी', bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-700 dark:text-yellow-400', dot: 'bg-yellow-500' },
            verified: { label: 'Approved', labelHi: 'स्वीकृत', bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-400', dot: 'bg-green-500' },
            rejected: { label: 'Rejected', labelHi: 'अस्वीकृत', bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-400', dot: 'bg-red-500' },
          };
          const cfg = statusConfig[auditStatus] || statusConfig.none;
          let rejectionReason = '';
          try {
            const extracted = typeof (user as any).barCouncilExtractedData === 'string' ? JSON.parse((user as any).barCouncilExtractedData) : (user as any).barCouncilExtractedData;
            rejectionReason = extracted?.rejectionReason || '';
          } catch { rejectionReason = ''; }

          return (
            <div
              className="p-4 rounded-2xl bg-[#1A2B47] border border-[#C5A059]/20 text-[#fff7ed]"
              data-testid="card-advocate-status"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Award size={18} className="text-[#C5A059]" />
                  <h4 className={`font-bold text-sm ${auditStatus === 'verified' ? 'text-[#1A2B47] dark:text-gray-100' : 'text-white'}`}>Account Verification</h4>
                </div>
                <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 ${cfg.bg} ${cfg.text}`}>
                  <span className={`w-2 h-2 rounded-full ${cfg.dot} animate-pulse`} />
                  {cfg.label}
                </div>
              </div>
              <div className={`p-3 rounded-xl mb-3 ${
                auditStatus === 'verified' ? 'bg-green-50/80 dark:bg-green-900/20 border border-green-200/50 dark:border-green-800/30' :
                auditStatus === 'pending' ? 'bg-yellow-50/80 dark:bg-yellow-900/20 border border-yellow-200/50 dark:border-yellow-800/30' :
                auditStatus === 'rejected' ? 'bg-red-50/80 dark:bg-red-900/20 border border-red-200/50 dark:border-red-800/30' :
                'bg-white/5 border border-white/10'
              }`}>
                <p className={`text-xs font-semibold mb-0.5 ${
                  auditStatus === 'verified' ? 'text-green-700 dark:text-green-400' :
                  auditStatus === 'pending' ? 'text-yellow-700 dark:text-yellow-400' :
                  auditStatus === 'rejected' ? 'text-red-700 dark:text-red-400' :
                  'text-gray-400'
                }`}>
                  {auditStatus === 'verified' && 'Aapka account successfully verified hai!'}
                  {auditStatus === 'pending' && 'Aapka verification admin review mein hai. Jaldi update milega.'}
                  {auditStatus === 'rejected' && 'Aapka verification reject ho gaya hai.'}
                  {auditStatus === 'none' && 'Account abhi verify nahi hua hai. Verify karein aur credits payein.'}
                </p>
                <p className={`text-[10px] ${
                  auditStatus === 'verified' ? 'text-green-600 dark:text-green-500' :
                  auditStatus === 'pending' ? 'text-yellow-600 dark:text-yellow-500' :
                  auditStatus === 'rejected' ? 'text-red-600 dark:text-red-500' :
                  'text-gray-500'
                }`}>
                  {cfg.labelHi}
                </p>
                {auditStatus === 'rejected' && rejectionReason && (
                  <div className="mt-2 p-2 rounded-lg bg-red-100/50 dark:bg-red-900/30 border border-red-200/30 dark:border-red-700/30">
                    <p className="text-[10px] font-bold text-red-600 dark:text-red-400 mb-0.5">Rejection Reason:</p>
                    <p className="text-[11px] text-red-700 dark:text-red-300">{rejectionReason}</p>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${auditStatus === 'verified' ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}`}>Bar Council ID</span>
                  <span className="text-xs font-mono font-bold text-[#C5A059]">{user.barCouncilId || 'Not Set'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${auditStatus === 'verified' ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}`}>Master ID</span>
                  <span className="text-xs font-mono font-bold text-[#C5A059]">{user.advocateId || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${auditStatus === 'verified' ? 'text-gray-500 dark:text-gray-400' : 'text-gray-500'}`}>KTS Score</span>
                  <span className="text-xs font-bold text-[#C5A059]">{user.ktsScore || 0} pts</span>
                </div>
              </div>
              {(auditStatus === 'none' || auditStatus === 'rejected') && (
                <button
                  data-testid="button-verify-account"
                  onClick={() => setLocation('/advocate-register')}
                  className="mt-3 w-full py-3 rounded-xl bg-[#C5A059] text-[#1a1a2e] font-bold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2"
                >
                  <Shield size={16} />
                  {auditStatus === 'rejected' ? 'Dobara Verify Karein' : 'Verify Your Account'}
                </button>
              )}
            </div>
          );
        })()}

        <>
          {showTransferModal && (
            <div
              className="p-5 rounded-2xl bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-800/30 space-y-4 overflow-hidden">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-green-800 dark:text-green-400">UPI Withdrawal</h4>
                <button onClick={() => setShowTransferModal(false)}><X size={16} className="text-gray-400" /></button>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-[#1a2233] border border-green-200 dark:border-green-800/40">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs text-gray-500">Withdrawable Balance</span>
                  <span className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">{withdrawable} AK</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500">You will receive</span>
                  <span className="text-lg font-bold text-green-600">₹{Math.floor(withdrawable / 5)}</span>
                </div>
                <p className="text-[9px] text-gray-400 mt-1 text-right">500 AK = ₹100</p>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Amount will be sent to your UPI ID within 24-48 hours after approval.</p>
              <button className="w-full py-3 rounded-xl bg-green-600 text-white font-semibold text-sm active:scale-95 transition-transform flex items-center justify-center gap-2">
                <Banknote size={16} />
                Withdraw via UPI
              </button>
            </div>
          )}
        </>

        {mode === 'user' && (
          <div
            className="p-5 rounded-2xl bg-orange-50 dark:bg-orange-900/15 dark:border border-[#C5A059]/20/60 dark:border-orange-800/20"
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="font-bold text-[#1A2B47] dark:text-gray-100">{t('accounts', 'referAndEarn')}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{t('accounts', 'referralDesc')} <span className="font-bold text-[#C5A059]">{t('accounts', 'referralCredits')}</span></p>
              </div>
              <Share2 className="w-5 h-5 text-[#C5A059]" />
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-10 px-4 rounded-lg bg-white dark:bg-[#151a26] flex items-center text-sm font-mono text-[#1A2B47] dark:text-gray-200 tracking-wider" data-testid="text-referral-code">
                {user?.referralCode || "LOGIN"}
              </div>
              <button
                data-testid="button-copy-referral"
                onClick={handleCopyReferral}
                className="h-10 w-10 rounded-lg bg-[#C5A059] text-white flex items-center justify-center active:scale-95 transition-transform"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
          </div>
        )}

        {mode === 'user' && (
          <div
            className="p-5 rounded-2xl bg-[#1A2B47] border border-[#C5A059]/30 overflow-hidden relative"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-[#C5A059]/10 rounded-full blur-2xl -translate-y-8 translate-x-8" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl translate-y-6 -translate-x-6" />

            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 flex items-center justify-center">
                  <Award size={20} className="text-[#C5A059]" />
                </div>
                <div>
                  <h4 className="font-bold text-white text-base">Code Redeem Karein</h4>
                  <p className="text-[11px] text-gray-300">Referral ya Universal Code se credits paayein</p>
                </div>
              </div>

              <div className="mb-4 p-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10">
                <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mb-1">Universal Code</p>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-[#C5A059] font-mono tracking-[0.2em]">KANOON40</span>
                  <span className="text-[10px] text-green-400 bg-green-500/15 px-2 py-0.5 rounded-full border border-green-500/20 font-medium">40 AK Free!</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  data-testid="input-universal-code"
                  type="text"
                  value={universalCode}
                  onChange={(e) => setUniversalCode(e.target.value.toUpperCase())}
                  placeholder="Referral / Universal Code dalein..."
                  className="flex-1 min-w-0 h-11 px-4 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 text-sm text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#C5A059]/60 focus:border-[#C5A059]/40"
                />
                <button
                  data-testid="button-redeem-code"
                  onClick={handleRedeemCode}
                  disabled={codeLoading || !universalCode.trim()}
                  className="h-11 px-6 rounded-xl bg-[#C5A059] text-[#1A2B47] text-xs font-extrabold whitespace-nowrap disabled:opacity-50 active:scale-95 transition-transform flex-shrink-0"
                >
                  {codeLoading ? '...' : 'Redeem'}
                </button>
              </div>
              <p className="text-[9px] text-gray-400 mt-2 text-center">Ek user sirf ek baar code use kar sakta hai (Referral ya Universal)</p>

              <>
                {codeMessage && (
                  <div
                    className={`mt-3 p-2.5 rounded-xl text-xs font-medium text-center ${codeMessage.type === 'success' ? 'bg-green-500/20 text-green-300 border border-green-500/30' : 'bg-red-500/20 text-red-300 border border-red-500/30'}`}
                  >
                    {codeMessage.text}
                  </div>
                )}
              </>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t('accounts', 'settings')}</h3>

          <div className="p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:border border-white/40 dark:border-white/5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center">
                <Languages className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">{t('accounts', 'language')}</h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">{t('accounts', 'languageDesc')}</p>
              </div>
            </div>
            <div className="flex gap-2">
              {(["hindi", "hinglish", "english"] as const).map((lang) => {
                const isActive = language === lang;
                return (
                  <button
                    key={lang}
                    data-testid={`button-lang-${lang}`}
                    onClick={() => setLanguage(lang)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                      isActive
                        ? 'bg-[#1A2B47] dark:bg-[#C5A059] text-white border-[#1A2B47] dark:border-[#C5A059]'
                        : 'bg-white dark:bg-[#2a3040] text-[#1A2B47] dark:text-gray-300 border-[#E0D5C0] dark:border-white/10'
                    }`}
                  >
                    {langLabels[lang]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:border border-white/40 dark:border-white/5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center">
                  {theme === 'dark' ? <Moon className="w-5 h-5 text-purple-600 dark:text-purple-400" /> : <Sun className="w-5 h-5 text-yellow-600" />}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">{t('accounts', 'themeLabel')}</h4>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">{theme === 'dark' ? t('accounts', 'darkModeActive') : t('accounts', 'lightModeActive')}</p>
                </div>
              </div>
              <button
                data-testid="button-theme-toggle"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className={`w-14 h-8 rounded-full relative transition-colors duration-200 ${
                  theme === 'dark' ? 'bg-purple-600' : 'bg-gray-300'
                }`}
              >
                <div
                  className="w-6 h-6 rounded-full bg-white absolute top-1"
                />
              </button>
            </div>
          </div>

          {menuItems.map((item) => (
            <button
              key={item.label}
              data-testid={`button-${item.label.toLowerCase().replace(/\s/g, '-')}`}
              onClick={item.onClick}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:active:active:scale-[0.99] transition-all border border-white/40 dark:border-white/5"
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-[#2a3040] flex items-center justify-center">
                  <item.icon className="w-5 h-5 text-[#1A2B47] dark:text-gray-300" />
                </div>
                <div className="text-left">
                  <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100">{item.label}</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{item.desc}</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400" />
            </button>
          ))}
        </div>

        <>
          {showTransactions && user?.id && (
            <div
              className="space-y-3 overflow-hidden mt-4"
            >
              <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t('accounts', 'recentTransactions')}</h3>
              {transactions.length === 0 ? (
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-[#1e2433] text-center">
                  <p className="text-sm text-gray-500 dark:text-gray-400">{t('accounts', 'noTransactions')}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:">
                      <div>
                        <p className="text-sm font-medium text-[#1A2B47] dark:text-gray-100">{tx.description}</p>
                        <p className="text-xs text-gray-400">{new Date(tx.createdAt).toLocaleDateString('hi-IN')}</p>
                      </div>
                      <span className={`text-sm font-bold ${tx.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {tx.amount > 0 ? '+' : ''}{tx.amount} AK
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>

        <button
          data-testid="button-logout"
          onClick={handleLogout}
          className="w-full flex items-center gap-4 p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:active:active:scale-[0.99] transition-all border border-white/40 dark:border-white/5 mt-4 text-red-600"
        >
          <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
            <LogOut className="w-5 h-5" />
          </div>
          <span className="font-bold text-sm">{t('accounts', 'logout')}</span>
        </button>
      </div>
      <>
        {showLowBalancePrompt && (
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-6"
            onClick={() => setShowLowBalancePrompt(false)}
          >
            <div
              className="bg-white dark:bg-[#1e2433] rounded-3xl p-6 w-full max-w-sm border border-orange-200 dark:border-orange-500/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-orange-100 dark:bg-orange-900/20 flex items-center justify-center">
                  <Wallet className="w-8 h-8 text-[#C5A059]" />
                </div>
                <h3 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100">Balance Kam Ho Raha Hai!</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Aapke paas sirf <span className="font-bold text-[#C5A059]">{totalBalance} AK</span> bache hain. Neeche diye options se topup karein!
                </p>
              </div>

              <div className="mt-4 space-y-2">
                <button
                  data-testid="button-low-bal-wallet"
                  onClick={() => { setShowLowBalancePrompt(false); setLocation('/wallet'); }}
                  className="w-full py-2.5 rounded-xl bg-[#C5A059] text-[#1A2B47] text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <Wallet size={16} />
                  Wallet Recharge Karein
                </button>

                <button
                  data-testid="button-low-bal-referral"
                  onClick={() => { setShowLowBalancePrompt(false); handleCopyReferral(); }}
                  className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <Share2 size={16} />
                  Refer karke 40 AK Paayein
                </button>

                <div className="mt-3 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-200 dark:border-indigo-500/15">
                  <p className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400 mb-1.5 uppercase tracking-wider">Referral / Universal Code dalein</p>
                  <div className="flex items-center gap-2">
                    <input
                      data-testid="input-low-bal-code"
                      type="text"
                      value={universalCode}
                      onChange={(e) => setUniversalCode(e.target.value.toUpperCase())}
                      placeholder="Code dalein..."
                      className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-white dark:bg-[#2a3040] border border-indigo-200 dark:border-indigo-500/20 text-xs text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    />
                    <button
                      data-testid="button-low-bal-redeem"
                      onClick={() => { handleRedeemCode(); }}
                      disabled={codeLoading || !universalCode.trim()}
                      className="h-9 px-4 rounded-lg bg-indigo-600 text-white text-[10px] font-bold disabled:opacity-50 active:scale-95 transition-transform flex-shrink-0"
                    >
                      {codeLoading ? '...' : 'Redeem'}
                    </button>
                  </div>
                  {codeMessage && (
                    <p className={`text-[10px] mt-1.5 font-medium ${codeMessage.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
                      {codeMessage.text}
                    </p>
                  )}
                </div>
              </div>

              <button
                data-testid="button-close-low-bal"
                onClick={() => setShowLowBalancePrompt(false)}
                className="mt-3 w-full py-2 text-xs text-gray-400 dark:text-gray-500 font-medium"
              >
                Baad mein karenge
              </button>
            </div>
          </div>
        )}
      </>
    </Layout>
  );
}
