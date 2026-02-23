import { Shield, Home, MessageCircle, Users, User, Search, Bell, X, CheckCheck, Trash2, LayoutDashboard, Wallet, Award, ChevronRight, Scale, UserCheck, AlertTriangle, Camera, Mic, ArrowLeft, HelpCircle } from "lucide-react";
import { useLocation } from "wouter";
import { useState, useEffect, useCallback } from "react";
import { useAppStore } from "@/lib/store";
import { LoginWall } from "./LoginWall";
import { AiLimitPopup, AiLimitWarning } from "./AiLimitPopup";
import { useTranslation } from "@/lib/i18n";

interface LayoutProps {
  children: React.ReactNode;
  onHelpClick?: () => void;
}

export function Layout({ children, onHelpClick }: LayoutProps) {
  const [location, setLocation] = useLocation();
  const [showLoginWall, setShowLoginWall] = useState(false);
  const [wallReason, setWallReason] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (query.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const res = await fetch(`/api/advocates/search?q=${encodeURIComponent(query)}&pincode=${user?.pincode || ""}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (err) {
      console.error("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };
  const { mode, incrementAction, notifications, unreadCount, markAllNotificationsRead, clearNotifications, markNotificationRead, fetchNotifications, fetchUnreadCount, user, activeRole, showNotifications, setShowNotifications, aiLimitReached, setAiLimitReached, aiRemaining, aiLimit } = useAppStore();
  const { t } = useTranslation();

  const isAdvocate = activeRole === 'advocate' || user?.isAdvocate;
  const isHomePage = location === '/' || location === '/home';

  useEffect(() => {
    if (!user) return;
    fetchUnreadCount();
    const interval = setInterval(() => { if (document.visibilityState === 'visible') fetchUnreadCount(); }, 60000);
    return () => clearInterval(interval);
  }, [user?.id]);

  const handleOpenNotifications = useCallback(() => {
    fetchNotifications();
    setShowNotifications(true);
  }, [fetchNotifications, setShowNotifications]);

  const handleRestrictedAction = async (actionName: string) => {
    if (mode === 'guest') {
      if (['Chat', 'Safety'].includes(actionName)) {
        setWallReason(`Login to access ${actionName} features.`);
        setShowLoginWall(true);
        return;
      }
      const allowed = await incrementAction();
      if (!allowed) {
        setWallReason("You've used all your guest actions.");
        setShowLoginWall(true);
        return;
      }
    }
  };

  const navItems = isAdvocate ? [
    { icon: Shield, labelKey: "safety" as const, path: "/safety", restricted: false },
    { icon: LayoutDashboard, labelKey: "home" as const, path: "/home", restricted: false },
    { icon: MessageCircle, labelKey: "chat" as const, path: "/chat", restricted: false },
    { icon: Users, labelKey: "forum" as const, path: "/forum", restricted: false },
    { icon: User, labelKey: "accounts" as const, path: "/accounts", restricted: false },
  ] : [
    { icon: Shield, labelKey: "safety" as const, path: "/safety", restricted: false, isSafety: true },
    { icon: Home, labelKey: "home" as const, path: "/home", restricted: false },
    { icon: MessageCircle, labelKey: "chat" as const, path: "/chat", restricted: true },
    { icon: Users, labelKey: "forum" as const, path: "/forum", restricted: false },
    { icon: User, labelKey: "accounts" as const, path: "/accounts", restricted: false },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-[#0f1219] pb-24 relative overflow-hidden font-sans">
      {isAdvocate && (
        <div className="fixed top-0 left-0 right-0 z-50 h-[2px] bg-[#C5A059]" />
      )}
      <header className={`fixed top-0 left-0 right-0 z-40 px-4 pt-[max(env(safe-area-inset-top,0px),12px)] pb-3 backdrop-blur-md flex items-center justify-between gap-3 border-b border-gray-200 dark:border-gray-700 ${isAdvocate ? 'bg-white/95 dark:bg-[#0f1219]/95 mt-[2px]' : 'bg-white/95 dark:bg-[#0f1219]/95'}`}>
        {isHomePage ? (
          <>
            <div className="flex-1 relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                <Search size={16} className="text-current" />
              </div>
              <input
                data-testid="input-search"
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder={t('home', 'searchPlaceholder')}
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-[#1A2B47] focus:ring-2 focus:ring-[#1A2B47]/10 text-sm text-[#1A2B47] dark:text-gray-100 placeholder:text-gray-400"
              />
              {searchQuery.trim().length >= 2 && (
                <div className="absolute top-12 left-0 right-0 bg-white dark:bg-[#1e2433] rounded-2xl border border-gray-200 dark:border-gray-700 shadow-xl max-h-64 overflow-y-auto z-50 p-2">
                  {isSearching ? (
                    <div className="p-4 text-center text-xs text-gray-500">Searching...</div>
                  ) : searchResults.length > 0 ? (
                    searchResults.map((adv) => (
                      <button
                        key={adv.id}
                        onClick={() => {
                          setLocation(`/advocate/${adv.id}`);
                          setSearchQuery("");
                          setSearchResults([]);
                        }}
                        className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-colors text-left"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#C5A059]/10 dark:bg-orange-900/30 flex items-center justify-center text-[#C5A059] font-bold text-xs">
                          {adv.displayName?.[0] || "A"}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1A2B47] dark:text-gray-100">
                            {adv.isDirectNameMatch ? adv.displayName : `Advocate ${adv.id.slice(0, 4)}`}
                          </p>
                          <p className="text-[10px] text-gray-500">{adv.category || "Legal Expert"}</p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-gray-500">No advocates found</div>
                  )}
                </div>
              )}
            </div>

            <button
              data-testid="button-notifications"
              onClick={handleOpenNotifications}
              className="w-10 h-10 rounded-xl bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 flex items-center justify-center text-[#1A2B47] dark:text-[#C5A059] active:scale-95 transition-transform relative flex-shrink-0"
            >
              <Bell size={20} className="text-current" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-red-500 rounded-full border-2 border-white dark:border-[#0f1219] flex items-center justify-center text-[9px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </>
        ) : (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setLocation('/')}
                className="w-9 h-9 rounded-full bg-gray-100 dark:bg-[#1e2433] flex items-center justify-center active:scale-95 transition-transform"
              >
                <ArrowLeft size={18} className="text-[#1A2B47] dark:text-gray-300" />
              </button>
              <h1 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100">
                {location === '/accounts' ? 'Settings' : 
                 location.startsWith('/chat/') ? 'Chat' : 
                 location === '/forum' ? 'Anonymous Forum' :
                 location === '/safety' ? 'Safety' : 
                 location === '/wallet' ? 'My Wallet' : 
                 location === '/news' ? 'Legal News' : 'Aasaan Kanoon'}
              </h1>
            </div>
            <button onClick={onHelpClick} className="w-9 h-9 rounded-full bg-gray-100 dark:bg-[#1e2433] flex items-center justify-center active:scale-95 transition-transform">
              <HelpCircle size={18} className="text-[#1A2B47] dark:text-gray-400" />
            </button>
          </div>
        )}
      </header>
      {showNotifications && (
        <>
          <div
            className="fixed inset-0 bg-black/30 dark:bg-black/50 z-50 animate-fadeIn"
            onClick={() => setShowNotifications(false)}
          />
          <div
            className="fixed top-0 right-0 bottom-0 w-[85%] max-w-sm bg-white dark:bg-[#0f1219] z-50 border-l border-gray-200 dark:border-gray-700 flex flex-col animate-slideUp"
            style={{ animation: 'slideInRight 200ms ease-out both' }}
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="font-bold text-lg text-[#1A2B47] dark:text-gray-100">{t('notifications', 'title')}</h3>
              <button onClick={() => setShowNotifications(false)} className="w-8 h-8 rounded-full bg-white dark:bg-[#1e2433] border border-gray-200 dark:border-gray-700 flex items-center justify-center">
                <X size={16} className="text-current" />
              </button>
            </div>

            {notifications.length > 0 && (
              <div className="flex gap-2 px-4 py-2 border-b border-gray-100 dark:border-gray-800">
                <button
                  data-testid="button-mark-all-read"
                  onClick={markAllNotificationsRead}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-[11px] font-semibold text-blue-600 dark:text-blue-400 active:scale-95 transition-transform"
                >
                  <CheckCheck size={12} /> {t('notifications', 'markAllRead')}
                </button>
                <button
                  data-testid="button-clear-all"
                  onClick={clearNotifications}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-[11px] font-semibold text-red-600 dark:text-red-400 active:scale-95 transition-transform"
                >
                  <Trash2 size={12} /> {t('notifications', 'clearAll')}
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {notifications.length === 0 ? (
                <div className="text-center py-12">
                  <Bell size={32} className="text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                  <p className="text-sm text-gray-400">{t('notifications', 'noNotifications')}</p>
                </div>
              ) : (
                notifications.map((notif) => {
                  let meta: any = {};
                  try { meta = notif.metadata ? JSON.parse(notif.metadata) : {}; } catch {}
                  const getFallbackRoute = () => {
                    if (meta.chatRoomId) return `/chat/${meta.chatRoomId}`;
                    const fallbacks: Record<string, string> = {
                      credits_added: '/wallet', credits_deducted: '/wallet',
                      forum_reply: '/forum', lead_received: '/connect',
                      lead_sent: '/connect', lead_accepted: '/connect',
                      lead_won: '/chat', account_verified: '/accounts',
                      account_rejected: '/accounts', advocate_edit_request: '/accounts',
                    };
                    return notif.type ? (fallbacks[notif.type] || '') : '';
                  };
                  const navigateTo = meta.navigateTo || getFallbackRoute();

                  const getNotifIcon = () => {
                    switch (notif.type) {
                      case 'credits_added': return <Wallet size={16} className="text-green-500" />;
                      case 'credits_deducted': return <Wallet size={16} className="text-red-500" />;
                      case 'forum_reply': return <MessageCircle size={16} className="text-blue-500" />;
                      case 'lead_received': case 'lead_sent': case 'lead_accepted': return <Users size={16} className="text-purple-500" />;
                      case 'lead_won': return <Scale size={16} className="text-[#C5A059]" />;
                      case 'account_verified': return <UserCheck size={16} className="text-green-600" />;
                      case 'account_rejected': return <Shield size={16} className="text-red-500" />;
                      case 'advocate_edit_request': return <Award size={16} className="text-[#C5A059]" />;
                      default: return <Bell size={16} className="text-[#C5A059]" />;
                    }
                  };

                  const handleNotifClick = () => {
                    markNotificationRead(notif.id);
                    if (navigateTo) {
                      setShowNotifications(false);
                      setLocation(navigateTo);
                    }
                  };

                  return (
                    <div
                      key={notif.id}
                      onClick={handleNotifClick}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer active:scale-[0.98] animate-fadeIn ${
                        notif.read
                          ? "bg-gray-50 dark:bg-[#1e2433] border-gray-200 dark:border-gray-700"
                          : "bg-orange-50 dark:bg-orange-900/10 border-[#C5A059]/20 dark:border-orange-800/30"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          notif.read ? 'bg-gray-100 dark:bg-gray-800' : 'bg-[#C5A059]/10 dark:bg-orange-900/30'
                        }`}>
                          {getNotifIcon()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            {!notif.read && <div className="w-2 h-2 rounded-full bg-[#C5A059] flex-shrink-0" />}
                            <h4 className="font-bold text-sm text-[#1A2B47] dark:text-gray-100 truncate">{notif.title}</h4>
                          </div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">{notif.message}</p>
                          <div className="flex items-center justify-between mt-2">
                            <p className="text-[10px] text-gray-400">{new Date(notif.createdAt).toLocaleDateString('hi-IN')}</p>
                            {navigateTo && (
                              <span className="text-[10px] text-[#C5A059] dark:text-orange-400 font-semibold flex items-center gap-0.5">
                                Open <ChevronRight size={10} />
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
      <main className="pt-[calc(env(safe-area-inset-top,12px)+64px)] px-4">
        {children}
      </main>
      <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-[#0f1219]/95 backdrop-blur-lg border-t border-gray-200 dark:border-gray-700 pb-safe-area z-40">
        <div className="flex justify-around items-center px-2 py-3">
          {navItems.map((item) => {
            const isActive = location === item.path;
            const isSafety = (item as any).isSafety;
            
            return (
              <div key={item.labelKey} className="relative group">
                {isSafety && (
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4 hidden group-hover:flex flex-col gap-2 bg-[#1a1a1a] p-2 rounded-2xl border border-white/[0.06] min-w-[200px] z-50">
                    <button className="flex items-center gap-3 p-3 hover:bg-white/[0.04] rounded-xl transition-colors text-left w-full group/btn">
                      <div className="w-10 h-10 rounded-lg bg-red-500 flex items-center justify-center text-white transition-transform">
                        <AlertTriangle size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-red-600 dark:text-red-400">SOS Help</p>
                        <p className="text-[10px] text-gray-500">Emergency Alert</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-3 p-3 hover:bg-white/[0.04] rounded-xl transition-colors text-left w-full group/btn">
                      <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white transition-transform">
                        <Camera size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-blue-600 dark:text-blue-400">GPS Camera</p>
                        <p className="text-[10px] text-gray-500">Live Surveillance</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-3 p-3 hover:bg-white/[0.04] rounded-xl transition-colors text-left w-full group/btn">
                      <div className="w-10 h-10 rounded-lg bg-orange-500 flex items-center justify-center text-white transition-transform">
                        <Mic size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-orange-600 dark:text-orange-400">Voice Record</p>
                        <p className="text-[10px] text-gray-500">Cloud Evidence</p>
                      </div>
                    </button>
                    <div className="absolute top-full left-1/2 -translate-x-1/2 w-4 h-4 bg-[#1a1a1a] border-r border-b border-white/[0.06] rotate-45 -mt-2" />
                  </div>
                )}
                <button
                  data-testid={`nav-${item.labelKey}`}
                  onClick={() => {
                    if (item.restricted && mode === 'guest') {
                      handleRestrictedAction(item.labelKey.charAt(0).toUpperCase() + item.labelKey.slice(1));
                    } else {
                      setLocation(item.path);
                    }
                  }}
                  className="flex flex-col items-center justify-center min-w-[64px] h-12 transition-all duration-200 relative"
                >
                  <div className={`p-2.5 rounded-2xl transition-all duration-200 ease-out flex items-center justify-center ${
                    isActive 
                      ? (isAdvocate ? 'bg-[#C5A059] text-white scale-110' : 'bg-[#1A2B47] text-white scale-110') 
                      : 'bg-transparent text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5'
                  }`}>
                    <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} className="transition-all duration-200" />
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </nav>
      <LoginWall
        open={showLoginWall}
        onOpenChange={setShowLoginWall}
        triggerReason={wallReason}
      />
      <AiLimitPopup
        isOpen={aiLimitReached}
        onClose={() => setAiLimitReached(false)}
        isGuest={mode === 'guest'}
        remaining={aiRemaining >= 0 ? aiRemaining : undefined}
        limit={aiLimit >= 0 ? aiLimit : undefined}
      />
      <AiLimitWarning remaining={aiRemaining} limit={aiLimit} />
    </div>
  );
}
