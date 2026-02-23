import { Layout } from "@/components/Layout";
import { Heart, MessageCircle, Send, Shield, Plus, X, Eye, EyeOff, Search, ArrowLeft, Phone, Award, Star, Filter, AlertTriangle, CheckCircle, Loader2, User as UserIcon, ShieldCheck, Bell, ChevronDown, HelpCircle, FileText } from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";
import { LoginWall } from "@/components/LoginWall";
import { ForumLoginPopup } from "@/components/ForumLoginPopup";
import { apiRequest } from "@/lib/queryClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "@/lib/i18n";

interface ForumPostData {
  id: string;
  userId: string;
  title: string | null;
  content: string;
  category: string | null;
  isAnonymous: boolean;
  upvotes: number;
  replyCount: number;
  createdAt: string;
}

interface ForumReplyData {
  id: string;
  postId: string;
  userId: string;
  content: string;
  isAdvocate: boolean;
  isDeedWriter: boolean;
  createdAt: string;
}

interface SafetyScanResult {
  blocked: boolean;
  issues: string[];
  suggestedCategory: string;
  aiPowered?: boolean;
}

const CATEGORIES = [
  { key: "all", label: "All", emoji: "📋" },
  { key: "criminal", label: "Criminal", emoji: "⚖️" },
  { key: "civil", label: "Civil", emoji: "🏠" },
  { key: "family", label: "Family", emoji: "👨‍👩‍👧" },
  { key: "labour", label: "Labour", emoji: "👷" },
  { key: "consumer", label: "Consumer", emoji: "🛒" },
  { key: "constitutional", label: "Constitutional", emoji: "📜" },
  { key: "general", label: "General", emoji: "💬" },
];

function generateAnonTag(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i);
    hash |= 0;
  }
  return `User-${Math.abs(hash % 9000 + 1000)}`;
}

function getCategoryColor(category: string | null): string {
  const colors: Record<string, string> = {
    criminal: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
    civil: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400",
    family: "bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-400",
    labour: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400",
    consumer: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400",
    constitutional: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400",
    general: "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300",
  };
  return colors[category || "general"] || colors.general;
}

function ForumGavelLockIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <defs>
        <linearGradient id="fGavelGold" x1="0" y1="0" x2="64" y2="64">
          <stop offset="0%" stopColor="#F5D77A" />
          <stop offset="40%" stopColor="#C5A059" />
          <stop offset="100%" stopColor="#9E7B1B" />
        </linearGradient>
      </defs>
      <rect x="24" y="8" width="16" height="12" rx="3" fill="url(#fGavelGold)" stroke="#9E7B1B" strokeWidth="1.5"/>
      <rect x="28" y="20" width="8" height="18" rx="2" fill="url(#fGavelGold)" stroke="#9E7B1B" strokeWidth="1"/>
      <rect x="18" y="36" width="28" height="6" rx="3" fill="url(#fGavelGold)" stroke="#9E7B1B" strokeWidth="1.5"/>
      <path d="M20 28 Q16 30 14 34" stroke="#9E7B1B" strokeWidth="1.5" strokeLinecap="round" fill="none" strokeDasharray="2 2"/>
      <path d="M44 28 Q48 30 50 34" stroke="#9E7B1B" strokeWidth="1.5" strokeLinecap="round" fill="none" strokeDasharray="2 2"/>
      <circle cx="14" cy="35" r="2" fill="#9E7B1B" opacity="0.6"/>
      <circle cx="50" cy="35" r="2" fill="#9E7B1B" opacity="0.6"/>
    </svg>
  );
}

export default function Forum() {
  const [showLoginWall, setShowLoginWall] = useState(false);
  const [showForumInfo, setShowForumInfo] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postCategory, setPostCategory] = useState("general");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [showSearch, setShowSearch] = useState(false);
  const [scanResult, setScanResult] = useState<SafetyScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  const [showContactUnlock, setShowContactUnlock] = useState<string | null>(null);
  const [showMyPosts, setShowMyPosts] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showForumLoginPopup, setShowForumLoginPopup] = useState(false);
  const [, setLocation] = useLocation();
  const { mode, user, isVerifiedAdvocate, setShowNotifications, notifications } = useAppStore();
  const unreadCount = notifications.filter((n) => !n.read).length;
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const isAdv = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';
  const isUnverifiedAdv = isAdv && !isVerifiedAdvocate();

  const { data: allPosts = [], isLoading } = useQuery<ForumPostData[]>({
    queryKey: ["/api/forum/posts", searchQuery, activeCategory],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchQuery) params.set("search", searchQuery);
      if (activeCategory !== "all") params.set("category", activeCategory);
      const res = await fetch(`/api/forum/posts?${params.toString()}`);
      return res.json();
    },
  });

  const posts = showMyPosts && user ? allPosts.filter(p => p.userId === user.id) : allPosts;
  const myPostCount = user ? allPosts.filter(p => p.userId === user.id).length : 0;

  const safetyScanMutation = useMutation({
    mutationFn: async (content: string) => {
      setScanning(true);
      const res = await apiRequest("POST", "/api/forum/safety-scan", { content });
      return res.json() as Promise<SafetyScanResult>;
    },
    onSuccess: (data) => {
      setScanResult(data);
      setScanning(false);
      if (!data.blocked) {
        setPostCategory(data.suggestedCategory);
      }
    },
    onError: () => setScanning(false),
  });

  const createPostMutation = useMutation({
    mutationFn: async (data: { content: string; isAnonymous: boolean; title?: string; category?: string }) => {
      const res = await apiRequest("POST", "/api/forum/posts", {
        userId: user?.id,
        ...data,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forum/posts"] });
      setPostContent("");
      setPostTitle("");
      setPostCategory("general");
      setScanResult(null);
      setShowComposer(false);
    },
  });

  const { data: userLikes = { postIds: [] } } = useQuery<{ postIds: string[] }>({
    queryKey: ["/api/forum/user-likes", user?.id],
    queryFn: async () => {
      if (!user?.id) return { postIds: [] };
      const res = await fetch(`/api/forum/user-likes?userId=${user.id}`);
      return res.json();
    },
    enabled: !!user?.id,
  });

  const [likedReplyIds, setLikedReplyIds] = useState<string[]>([]);

  useEffect(() => {
    if (expandedPost && user?.id) {
      fetch(`/api/forum/posts/${expandedPost}/user-reply-likes?userId=${user.id}`)
        .then(r => r.json())
        .then(d => setLikedReplyIds(d.replyIds || []))
        .catch(() => setLikedReplyIds([]));
    } else {
      setLikedReplyIds([]);
    }
  }, [expandedPost, user?.id]);

  const postLikeMutation = useMutation({
    mutationFn: async (postId: string) => {
      const res = await apiRequest("POST", `/api/forum/posts/${postId}/like`, { userId: user?.id });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forum/posts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forum/user-likes"] });
    },
  });

  const replyLikeMutation = useMutation({
    mutationFn: async (replyId: string) => {
      const res = await apiRequest("POST", `/api/forum/replies/${replyId}/like`, { userId: user?.id });
      return res.json() as Promise<{ liked: boolean; likeCount: number }>;
    },
    onSuccess: (data, replyId) => {
      if (data.liked) {
        setLikedReplyIds(prev => [...prev, replyId]);
      } else {
        setLikedReplyIds(prev => prev.filter(id => id !== replyId));
      }
      queryClient.invalidateQueries({ queryKey: [`/api/forum/posts/${expandedPost}/replies`] });
    },
  });

  const { data: replies = [] } = useQuery<ForumReplyData[]>({
    queryKey: [`/api/forum/posts/${expandedPost}/replies`],
    enabled: !!expandedPost,
  });

  const replyMutation = useMutation({
    mutationFn: async (data: { postId: string; content: string }) => {
      const res = await apiRequest("POST", `/api/forum/posts/${data.postId}/replies`, {
        userId: user?.id,
        content: data.content,
        isAdvocate: user?.isAdvocate ?? false,
        isDeedWriter: (user as any)?.isDeedWriter ?? false,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/forum/posts/${expandedPost}/replies`] });
      queryClient.invalidateQueries({ queryKey: ["/api/forum/posts"] });
      setReplyContent("");
    },
  });

  const handleScanAndPost = () => {
    if (mode === "guest") {
      setShowForumLoginPopup(true);
      return;
    }
    if (!postContent.trim()) return;

    if (!scanResult) {
      safetyScanMutation.mutate(postContent + " " + postTitle);
      return;
    }

    if (scanResult.blocked) return;

    createPostMutation.mutate({
      content: postContent,
      isAnonymous,
      title: postTitle || undefined,
      category: postCategory,
    });
  };

  const getGuestPostClicks = (): number => {
    try { return parseInt(sessionStorage.getItem('forum_post_clicks') || '0', 10); } catch { return 0; }
  };
  const incrementGuestPostClicks = () => {
    try { sessionStorage.setItem('forum_post_clicks', String(getGuestPostClicks() + 1)); } catch {}
  };

  const handlePostClick = (postId: string) => {
    if (mode === 'guest') {
      const clicks = getGuestPostClicks();
      incrementGuestPostClicks();
      if (clicks >= 1) {
        setShowForumLoginPopup(true);
        return;
      }
    }
    setExpandedPost(expandedPost === postId ? null : postId);
  };

  const handleLikePost = (postId: string) => {
    if (mode === "guest") {
      setShowForumLoginPopup(true);
      return;
    }
    postLikeMutation.mutate(postId);
  };

  const handleLikeReply = (replyId: string) => {
    if (mode === "guest") {
      setShowForumLoginPopup(true);
      return;
    }
    replyLikeMutation.mutate(replyId);
  };

  const handleReply = () => {
    if (mode === "guest") {
      setShowForumLoginPopup(true);
      return;
    }
    if (!replyContent.trim() || !expandedPost) return;
    replyMutation.mutate({ postId: expandedPost, content: replyContent });
  };

  const [unlockLoading, setUnlockLoading] = useState(false);
  const [unlockSuccess, setUnlockSuccess] = useState(false);
  const [unlockData, setUnlockData] = useState<{
    advocatePhone?: string;
    advocateName?: string;
    chatRoomId?: string;
    caseId?: string;
    dispatchMode?: string;
    broadcastedTo?: number;
    aiSummaryTopic?: string;
    aiSummaryDescription?: string;
  } | null>(null);

  const handleContactUnlock = (advocateUserId: string) => {
    if (mode === "guest") {
      setShowForumLoginPopup(true);
      return;
    }
    setShowContactUnlock(advocateUserId);
    setUnlockSuccess(false);
    setUnlockData(null);
  };

  const confirmUnlock = async () => {
    if (!showContactUnlock || !user) return;
    setUnlockLoading(true);
    try {
      const res = await apiRequest("POST", "/api/forum/unlock-contact", {
        userId: user.id,
        advocateUserId: showContactUnlock,
        forumPostId: expandedPost || undefined,
      });
      const data = await res.json();
      if (data.success) {
        setUnlockSuccess(true);
        setUnlockData({
          advocatePhone: data.advocatePhone,
          advocateName: data.advocateName,
          chatRoomId: data.chatRoomId,
          caseId: data.caseId,
          dispatchMode: data.dispatchMode,
          broadcastedTo: data.broadcastedTo,
          aiSummaryTopic: data.aiSummaryTopic,
          aiSummaryDescription: data.aiSummaryDescription,
        });
        const { refreshUser } = useAppStore.getState();
        refreshUser();
      }
    } catch (err: any) {
      console.error("Unlock failed:", err);
    }
    setUnlockLoading(false);
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t('common', 'justNow');
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  const debouncedSearch = useCallback(
    (() => {
      let timer: ReturnType<typeof setTimeout>;
      return (val: string) => {
        clearTimeout(timer);
        timer = setTimeout(() => setSearchQuery(val), 500);
      };
    })(),
    []
  );

  return (
    <Layout onHelpClick={() => setShowForumInfo(true)}>
      <div className="space-y-4 pb-6">
        {isUnverifiedAdv && (
          <div
            className="animate-slideUp mt-2 p-4 rounded-2xl bg-[#1a1a2e] border border-[#C5A059]/30 relative overflow-hidden"
            data-testid="banner-forum-locked"
          >
            <div className="absolute inset-0 opacity-[0.03]">
              <svg className="w-full h-full" viewBox="0 0 400 200" fill="none">
                {Array.from({length:12}).map((_,i)=>{const a=(i*30*Math.PI)/180;return <line key={i} x1={200+40*Math.cos(a)} y1={100+40*Math.sin(a)} x2={200+100*Math.cos(a)} y2={100+100*Math.sin(a)} stroke="#C5A059" strokeWidth="0.5"/>})}
              </svg>
            </div>
            <div className="flex items-center gap-3 relative z-10">
              <ForumGavelLockIcon size={36} />
              <div className="flex-1">
                <p className="text-sm font-bold text-white">Forum Read-Only Mode</p>
                <p className="text-xs text-gray-400 mt-0.5">Profile verify karein taaki aap post aur reply kar sakein. Abhi sirf padh sakte hain.</p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex-1 relative">
            <button
              data-testid="button-filter-category"
              onClick={() => setShowCategoryDropdown(!showCategoryDropdown)}
              className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 text-xs font-medium transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-2">
                <Filter size={12} className="text-[#C5A059]" />
                <span className="text-gray-400 text-[9px] uppercase tracking-wider font-bold">Filter</span>
                <span className="text-[#1A2B47] dark:text-gray-100 flex items-center gap-1">
                  <span className="text-sm leading-none">{CATEGORIES.find(c => c.key === activeCategory)?.emoji}</span>
                  <span className="text-[13px]">{CATEGORIES.find(c => c.key === activeCategory)?.label}</span>
                </span>
              </div>
              <ChevronDown size={12} className={`text-gray-400 transition-transform duration-200 ${showCategoryDropdown ? 'rotate-180' : ''}`} />
            </button>

            <>
              {showCategoryDropdown && (
                <>
                  <div
                    className="animate-slideUp fixed inset-0 z-40" 
                    onClick={() => setShowCategoryDropdown(false)} 
                  />
                  <div
                    className="animate-scaleIn absolute top-12 left-0 right-0 z-50 bg-white dark:bg-[#1e2433] rounded-2xl border border-gray-100 dark:border-white/10 overflow-hidden py-2"
                  >
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.key}
                        onClick={() => {
                          setActiveCategory(cat.key);
                          setShowCategoryDropdown(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors ${
                          activeCategory === cat.key 
                            ? "bg-orange-50 dark:bg-orange-900/20 text-[#C5A059] font-bold" 
                            : "text-[#1A2B47] dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-white/5"
                        }`}
                      >
                        <span className="text-lg leading-none">{cat.emoji}</span>
                        <span>{cat.label}</span>
                        {activeCategory === cat.key && <CheckCircle size={14} className="ml-auto text-[#C5A059]" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          </div>

          <div className="flex gap-2">
            <button
              data-testid="button-toggle-my-posts"
              onClick={() => setShowMyPosts(!showMyPosts)}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all border border-gray-200 dark:border-gray-700 ${
                showMyPosts 
                  ? "bg-[#1A2B47] dark:bg-[#C5A059] text-white" 
                  : "bg-white dark:bg-[#1e2433] text-gray-500 dark:text-gray-100"
              }`}
            >
              <UserIcon size={18} />
            </button>
            <button
              data-testid="button-toggle-composer"
              onClick={() => {
                if (isUnverifiedAdv) return;
                if (mode === "guest") {
                  setShowLoginWall(true);
                  return;
                }
                setShowComposer(!showComposer);
                setScanResult(null);
              }}
              disabled={isUnverifiedAdv}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all border border-gray-200 dark:border-gray-700 ${
                showComposer 
                  ? "bg-[#C5A059] text-white rotate-45" 
                  : "bg-white dark:bg-[#1e2433] text-[#1A2B47] dark:text-gray-100"
              }`}
            >
              <Plus size={20} />
            </button>
          </div>
        </div>

        <>
          {showComposer && (
            <div
              className="animate-slideUp overflow-hidden"
            >
              <div className="p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:border border-white/40 dark:border-white/5 space-y-3">
                <textarea
                  data-testid="input-post-content"
                  value={postContent}
                  onChange={(e) => { setPostContent(e.target.value); setScanResult(null); }}
                  placeholder={t('forum', 'contentPlaceholder')}
                  className="w-full h-28 p-3 rounded-xl bg-[#F5F5F5] dark:bg-[#0f1219] dark:border-none focus:outline-none resize-none text-sm text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400"
                />

                <>
                  {scanResult && (
                    <div className="animate-slideUp">
                      {scanResult.blocked ? (
                        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/30 space-y-1">
                          <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-medium text-xs">
                            <AlertTriangle size={14} />
                            <span>{t('forum', 'contentBlocked')}</span>
                          </div>
                          {scanResult.issues.map((issue, i) => (
                            <p key={i} className="text-xs text-red-600 dark:text-red-400 ml-6">{issue}</p>
                          ))}
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30">
                          <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-medium text-xs">
                            <CheckCircle size={14} />
                            <span>{scanResult.aiPowered ? "Gemini AI" : ""} {t('forum', 'scanPassed')}</span>
                            <span className="ml-auto flex items-center gap-1.5 text-[10px] bg-green-100 dark:bg-green-900/40 px-2 py-0.5 rounded-full text-green-700 dark:text-green-300 font-bold">
                              <span>Auto-category:</span>
                              <span className="flex items-center gap-1">
                                {CATEGORIES.find(c => c.key === postCategory)?.emoji}
                                {CATEGORIES.find(c => c.key === postCategory)?.label}
                              </span>
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>

                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => setIsAnonymous(!isAnonymous)}
                      className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400"
                    >
                      {isAnonymous ? <EyeOff size={14} /> : <Eye size={14} />}
                      {isAnonymous ? t('forum', 'postAnonymously') : t('forum', 'postPublicly')}
                    </button>
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#138808] dark:text-green-400 ml-1">
                      <ShieldCheck size={12} />
                      <span>Intention Locked</span>
                    </div>
                  </div>
                  <button
                    data-testid="button-submit-post"
                    onClick={handleScanAndPost}
                    disabled={createPostMutation.isPending || scanning || !postContent.trim() || scanResult?.blocked}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] text-white text-sm font-medium active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {scanning ? (
                      <><Loader2 size={14} className="animate-spin" /> {t('forum', 'scanning')}</>
                    ) : !scanResult ? (
                      <><Shield size={14} /> {t('forum', 'scanAndPost')}</>
                    ) : (
                      <><Send size={14} /> {t('forum', 'postNow')}</>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>

        {showMyPosts && user && !isLoading && (
          <div
            className="animate-slideUp p-4 rounded-2xl border border-[#B08A3E]/20"
            
            data-testid="panel-my-posts-stats"
          >
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-[#B08A3E]/15 flex items-center justify-center">
                <UserIcon size={16} style={{ color: '#B08A3E' }} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">Meri Posts</h3>
                <p className="text-[10px] text-gray-500">Aapke forum posts ka overview</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center p-2.5 rounded-xl bg-white/80 dark:bg-[#1e2433]" >
                <p className="text-lg font-bold text-[#B08A3E]">{myPostCount}</p>
                <p className="text-[10px] text-gray-500">Total Posts</p>
              </div>
              <div className="text-center p-2.5 rounded-xl bg-white/80 dark:bg-[#1e2433]" >
                <p className="text-lg font-bold text-[#1A2B47] dark:text-gray-100">
                  {posts.reduce((sum, p) => sum + (p.replyCount || 0), 0)}
                </p>
                <p className="text-[10px] text-gray-500">Replies</p>
              </div>
              <div className="text-center p-2.5 rounded-xl bg-white/80 dark:bg-[#1e2433]" >
                <p className="text-lg font-bold text-[#138808] dark:text-green-400">
                  {posts.reduce((sum, p) => sum + (p.upvotes || 0), 0)}
                </p>
                <p className="text-[10px] text-gray-500">Likes</p>
              </div>
            </div>
            {myPostCount === 0 && (
              <p className="text-xs text-gray-500 text-center mt-3">Aapne abhi tak koi post nahi kiya. Naya post banayein!</p>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] dark:animate-pulse h-32" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-16">
            <MessageCircle className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <h3 className="font-bold text-[#1A2B47] dark:text-gray-100">
              {showMyPosts ? "Aapki koi post nahi hai" : searchQuery || activeCategory !== "all" ? t('forum', 'noResults') : t('forum', 'noPosts')}
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {showMyPosts
                ? "Naya post likhein aur community se help lein!"
                : searchQuery || activeCategory !== "all"
                  ? t('forum', 'tryDifferent')
                  : t('forum', 'beFirst')}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {posts.map((post, idx) => (
              <div
                key={post.id}
                data-testid={`card-post-${post.id}`}
                className={`animate-slideUp p-4 rounded-2xl bg-[#F5F5F5] dark:bg-[#1e2433] border ${
                  user && post.userId === user.id
                    ? 'border-[#B08A3E]/30 border-l-[3px] border-l-[#B08A3E]'
                    : 'border-white/40 dark:border-white/5'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    user && post.userId === user.id 
                      ? 'bg-[#B08A3E]/15 ring-2 ring-[#B08A3E]/40' 
                      : 'bg-gray-200 dark:bg-gray-700'
                  }`}>
                    <span className={`text-[10px] font-bold ${
                      user && post.userId === user.id ? 'text-[#B08A3E]' : 'text-gray-500 dark:text-gray-400'
                    }`}>
                      {user && post.userId === user.id ? '✦' : post.isAnonymous ? "?" : "U"}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                      {post.isAnonymous ? generateAnonTag(post.userId) : `User-${post.userId.slice(0, 6)}`}
                    </span>
                    {user && post.userId === user.id && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#B08A3E]/10 text-[#B08A3E] border border-[#B08A3E]/20" data-testid={`badge-my-post-${post.id}`}>
                        <UserIcon size={8} />
                        You
                      </span>
                    )}
                  </div>
                  {post.category && post.category !== "general" && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${getCategoryColor(post.category)}`}>
                      {post.category.charAt(0).toUpperCase() + post.category.slice(1)}
                    </span>
                  )}
                  <span className="text-[10px] text-gray-400">{timeAgo(post.createdAt)}</span>
                </div>

                {post.title && (
                  <h3 className="text-sm font-bold text-[#1A2B47] dark:text-gray-100 mb-1">{post.title}</h3>
                )}

                <p className="dark:text-gray-300 mb-3 text-[13px] text-[#000000]">{post.content}</p>

                <div className="flex items-center gap-4">
                  <button
                    data-testid={`button-like-${post.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleLikePost(post.id);
                    }}
                    className={`flex items-center gap-1.5 text-xs transition-all duration-200 px-2.5 py-1.5 rounded-xl border ${
                      userLikes.postIds.includes(post.id)
                        ? "bg-[#1A2B47] border-[#1A2B47] text-[#C5A059]"
                        : "bg-transparent border-[#1A2B47] text-[#1A2B47] dark:text-gray-400"
                    }`}
                  >
                    <Heart
                      size={14}
                      fill={userLikes.postIds.includes(post.id) ? "#C5A059" : "none"}
                      className={userLikes.postIds.includes(post.id) ? "text-[#C5A059]" : "text-[#1A2B47] dark:text-gray-400"}
                    />
                    <span className="font-bold">{post.upvotes}</span>
                  </button>
                  <button
                    data-testid={`button-replies-${post.id}`}
                    onClick={() => handlePostClick(post.id)}
                    className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 hover:text-[#1A2B47] dark:hover:text-gray-200 transition-colors"
                  >
                    <MessageCircle size={14} />
                    <span className="font-medium">{post.replyCount || 0} {t('forum', 'replies')}</span>
                  </button>
                </div>

                <>
                  {expandedPost === post.id && (
                    <div
                      className="animate-slideUp mt-3 pt-3 border-t border-gray-200/60 dark:border-gray-700/60 space-y-3 overflow-hidden"
                    >
                      {replies.length === 0 && (
                        <p className="text-xs text-gray-400 text-center py-2">{t('forum', 'noReplies')}</p>
                      )}
                      {replies.map((reply) => (
                        <div key={reply.id} data-testid={`reply-${reply.id}`} className="flex gap-2">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                            reply.isAdvocate ? "bg-amber-100 dark:bg-amber-900/30" : reply.isDeedWriter ? "bg-blue-100 dark:bg-blue-900/30" : "bg-gray-100 dark:bg-gray-700"
                          }`}>
                            {reply.isAdvocate ? (
                              <Shield size={12} className="text-amber-700 dark:text-amber-400" />
                            ) : reply.isDeedWriter ? (
                              <FileText size={12} className="text-blue-700 dark:text-blue-400" />
                            ) : (
                              <span className="text-[9px] font-bold text-gray-400">U</span>
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-xs font-semibold ${reply.isAdvocate ? "text-amber-800 dark:text-amber-400" : reply.isDeedWriter ? "text-blue-800 dark:text-blue-400" : "text-gray-600 dark:text-gray-300"}`}>
                                {reply.isAdvocate
                                  ? `ADV-${reply.userId.slice(0, 4).toUpperCase()}`
                                  : reply.isDeedWriter
                                    ? `DW-${reply.userId.slice(0, 4).toUpperCase()}`
                                    : generateAnonTag(reply.userId)}
                              </span>
                              {reply.isAdvocate && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800/30">
                                  <Award size={9} className="text-amber-600 dark:text-amber-400" />
                                  ADV
                                </span>
                              )}
                              {reply.isDeedWriter && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800/30">
                                  <FileText size={9} className="text-blue-600 dark:text-blue-400" />
                                  DW
                                </span>
                              )}
                              <span className="text-[10px] text-gray-400">{timeAgo(reply.createdAt)}</span>
                            </div>
                            <p className="text-xs text-[#1A2B47] dark:text-gray-300 mt-1 leading-relaxed">{reply.content}</p>

                            <div className="flex items-center gap-3 mt-1.5">
                              <button
                                data-testid={`button-like-reply-${reply.id}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLikeReply(reply.id);
                                }}
                                className={`flex items-center gap-1 transition-all duration-200 px-2 py-1 rounded-lg border ${
                                  likedReplyIds.includes(reply.id)
                                    ? "bg-[#1A2B47] border-[#1A2B47] text-[#C5A059]"
                                    : "bg-white dark:bg-[#1e2433] border-gray-200 dark:border-gray-700 text-[#1A2B47] dark:text-gray-400"
                                }`}
                              >
                                <Heart
                                  size={11}
                                  fill={likedReplyIds.includes(reply.id) ? "#C5A059" : "none"}
                                  className={likedReplyIds.includes(reply.id) ? "text-[#C5A059]" : "text-[#1A2B47] dark:text-gray-400"}
                                />
                              </button>

                              {reply.isAdvocate && (
                                <button
                                  data-testid={`button-contact-advocate-${reply.id}`}
                                  onClick={() => handleContactUnlock(reply.userId)}
                                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#C5A059] text-white text-[11px] font-medium active:scale-95 transition-transform"
                                >
                                  <Phone size={11} />
                                  {t('forum', 'contactUnlock')}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}

                      {mode === "guest" ? (
                        <div className="p-3 rounded-xl bg-orange-50/60 dark:bg-orange-900/15 border border-[#C5A059]/20 dark:border-orange-800/30 text-center">
                          <p className="text-xs text-orange-700 dark:text-orange-400">{t('forum', 'loginToPost')}</p>
                          <button
                            onClick={() => setShowLoginWall(true)}
                            className="mt-1 text-xs font-bold text-[#C5A059] dark:text-orange-400 underline"
                          >
                            {t('common', 'login')}
                          </button>
                        </div>
                      ) : (
                        <>
                          {isUnverifiedAdv ? (
                            <div className="flex items-center gap-2 py-2 px-3 rounded-lg bg-[#1a1a2e]/80 border border-[#C5A059]/20">
                              <ForumGavelLockIcon size={20} />
                              <p className="text-[10px] text-gray-400">Reply karne ke liye pehle profile verify karein.</p>
                            </div>
                          ) : (
                            <div className="flex gap-2 pt-1">
                              <input
                                data-testid="input-reply"
                                value={replyContent}
                                onChange={(e) => setReplyContent(e.target.value)}
                                placeholder={t('forum', 'replyPlaceholder')}
                                className="flex-1 h-9 px-3 rounded-lg bg-[#F5F5F5] dark:bg-[#0f1219] dark:border-none focus:outline-none text-xs text-[#1A2B47] dark:text-gray-200 placeholder:text-gray-400"
                                onKeyDown={(e) => e.key === "Enter" && handleReply()}
                              />
                              <button
                                data-testid="button-submit-reply"
                                onClick={handleReply}
                                disabled={!replyContent.trim() || replyMutation.isPending}
                                className="h-9 w-9 rounded-lg bg-[#1A2B47] dark:bg-[#C5A059] text-white flex items-center justify-center active:scale-95 transition-transform disabled:opacity-50"
                              >
                                <Send size={12} />
                              </button>
                            </div>
                          )}

                          {user?.isAdvocate && !isUnverifiedAdv && (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <Star size={10} />
                              {t('common', 'advocateReply')}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </>
              </div>
            ))}
          </div>
        )}

        {mode === "guest" && (
          <div className="p-4 rounded-2xl bg-orange-50/50 dark:bg-orange-900/10 border border-orange-200/50 dark:border-orange-800/30 dark:">
            <div className="flex items-center gap-2 mb-1">
              <Eye size={14} className="text-[#C5A059] dark:text-orange-400" />
              <span className="text-xs font-semibold text-[#1A2B47] dark:text-gray-100">{t('common', 'readOnlyMode')}</span>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              {t('common', 'guestBrowsing')}
            </p>
          </div>
        )}
      </div>
      <>
        {showContactUnlock && (
          <div
            className="animate-slideUp fixed inset-0 z-50 bg-black/40 dark:bg-black/60 flex items-end justify-center"
            onClick={() => setShowContactUnlock(null)}
          >
            <div
              className="animate-slideUp w-full max-w-md bg-[#F5F5F5] dark:bg-[#0f1219] rounded-t-3xl p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-4" />
              <div className="text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-[#C5A059] mx-auto flex items-center justify-center">
                  <Phone size={28} className="text-white" />
                </div>
                <h3 className="text-lg font-sans font-bold text-[#1A2B47] dark:text-gray-100">{t('forum', 'contactUnlock')}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t('forum', 'unlockCost')}
                </p>
                <div className="p-3 rounded-xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500 dark:text-gray-400">{t('common', 'yourBalance')}</span>
                    <span className="font-bold text-[#1A2B47] dark:text-gray-100">{user?.lockedCredits ?? 0} AK ({t('common', 'locked')})</span>
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-gray-500 dark:text-gray-400">{t('common', 'cost')}</span>
                    <span className="font-bold text-[#C5A059]">- 15 AK Credits</span>
                  </div>
                </div>
                {unlockSuccess && unlockData ? (
                  <div className="space-y-3">
                    {unlockData.aiSummaryTopic && (
                      <div className="p-3 rounded-xl bg-[#1A2B47]/10 dark:bg-[#1A2B47] border border-[#1A2B47]/20 dark:border-[#2A3F5F] text-left">
                        <p className="text-[10px] font-bold text-[#C5A059] uppercase tracking-wider mb-1">AI Summary</p>
                        <p className="text-sm font-bold text-[#1A2B47] dark:text-white">{unlockData.aiSummaryTopic}</p>
                        {unlockData.aiSummaryDescription && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">{unlockData.aiSummaryDescription}</p>
                        )}
                        {unlockData.caseId && (
                          <p className="text-[10px] text-[#C5A059] font-bold mt-2">Case: {unlockData.caseId}</p>
                        )}
                      </div>
                    )}

                    {unlockData.advocatePhone && (
                      <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30">
                        <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-medium text-sm">
                          <Phone size={16} />
                          <span>{unlockData.advocateName || "Advocate"}</span>
                        </div>
                        <a href={`tel:${unlockData.advocatePhone}`} className="text-lg font-bold text-green-700 dark:text-green-400 mt-1 block">
                          {unlockData.advocatePhone}
                        </a>
                      </div>
                    )}

                    <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30">
                      <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-medium text-sm">
                        <CheckCircle size={16} />
                        <span>
                          {unlockData.dispatchMode === "direct"
                            ? "Advocate se chat shuru ho gayi!"
                            : `${unlockData.broadcastedTo || 0} online advocates ko request bheji gayi`}
                        </span>
                      </div>
                      {unlockData.dispatchMode === "broadcast" && (
                        <p className="text-xs text-green-600 dark:text-green-400 mt-1">Original advocate offline tha. Online advocates mein se koi accept karega.</p>
                      )}
                    </div>

                    {unlockData.dispatchMode === "direct" && unlockData.chatRoomId ? (
                      <button
                        onClick={() => {
                          setShowContactUnlock(null);
                          setLocation(`/chat/${unlockData.chatRoomId}`);
                        }}
                        className="w-full py-3 rounded-xl bg-[#C5A059] text-[#121212] text-sm font-bold active:scale-95 transition-transform flex items-center justify-center gap-2"
                      >
                        <MessageCircle size={16} />
                        Chat Shuru Karein
                      </button>
                    ) : (
                      <button
                        onClick={() => setShowContactUnlock(null)}
                        className="w-full py-3 rounded-xl bg-[#1A2B47] dark:bg-[#C5A059] text-white dark:text-[#121212] text-sm font-bold active:scale-95 transition-transform"
                      >
                        {t('common', 'done')}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowContactUnlock(null)}
                      className="flex-1 py-3 rounded-xl bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium active:scale-95 transition-transform"
                    >
                      {t('safety', 'cancel')}
                    </button>
                    <button
                      data-testid="button-confirm-unlock"
                      onClick={confirmUnlock}
                      disabled={unlockLoading || (user?.lockedCredits ?? 0) < 15}
                      className="flex-1 py-3 rounded-xl bg-[#C5A059] text-white text-sm font-bold active:scale-95 transition-transform disabled:opacity-50"
                    >
                      {unlockLoading ? "Processing..." : t('forum', 'confirmUnlock')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </>
      {showForumInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6" onClick={() => setShowForumInfo(false)}>
          <div className="absolute inset-0 bg-black/60" />
          <div
            className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#C5A059]/30 p-6 animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowForumInfo(false)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
            >
              <X size={18} />
            </button>
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#C5A059]/10 flex items-center justify-center">
                <Shield size={28} className="text-[#C5A059]" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Anonymous Forum</h3>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                Anonymous Forum ek aisa <span className="font-semibold text-[#C5A059]">"Secret Discussion Board"</span> hai, jahan log apni pehchan (identity) chhupakar bina kisi darr ya sharam ke apne kanooni (legal) sawal puch sakte hain.
              </p>
              <button
                onClick={() => setShowForumInfo(false)}
                className="w-full mt-2 py-2.5 rounded-xl bg-[#C5A059] text-white text-sm font-bold active:scale-95 transition-transform"
              >
                Samajh Gaya!
              </button>
            </div>
          </div>
        </div>
      )}
      <LoginWall open={showLoginWall} onOpenChange={setShowLoginWall} triggerReason={t('forum', 'loginToPost')} />
      <ForumLoginPopup open={showForumLoginPopup} onClose={() => setShowForumLoginPopup(false)} />
    </Layout>
  );
}
