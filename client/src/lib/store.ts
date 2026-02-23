import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiRequest } from './queryClient';

type UserMode = 'guest' | 'user' | null;
type AppLanguage = 'hindi' | 'hinglish' | 'english';
type AppTheme = 'light' | 'dark';

interface UserData {
  id: string;
  username: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  role: string;
  lockedCredits: number;
  withdrawableBalance: number;
  referralCode: string | null;
  isAdvocate: boolean;
  barCouncilId: string | null;
  ktsScore: number;
  advocateId: string | null;
  firstName: string | null;
  fatherName: string | null;
  pincode: string | null;
  village: string | null;
  profileState: string | null;
  profileDistrict: string | null;
  profileTehsil: string | null;
  practiceDistrict: string | null;
  practiceState: string | null;
  profileCompleted: boolean;
  isOnline?: boolean;
  profilePhotoUrl?: string | null;
  isDeedWriter?: boolean;
  deedWriterLicenseNumber?: string | null;
  deedWriterVerified?: boolean;
}

interface Notification {
  id: string;
  type?: string;
  title: string;
  message: string;
  read: boolean;
  metadata?: string;
  createdAt: string;
}

interface AppState {
  mode: UserMode;
  guestToken: string | null;
  actionsCount: number;
  maxGuestActions: number;
  user: UserData | null;
  hasSeenOnboarding: boolean;
  activeRole: string | null;
  language: AppLanguage;
  theme: AppTheme;
  notifications: Notification[];
  unreadCount: number;
  showNotifications: boolean;
  aiLimitReached: boolean;
  aiRemaining: number;
  aiLimit: number;
  isVerifiedAdvocate: () => boolean;

  setMode: (mode: UserMode) => void;
  initGuestSession: () => Promise<void>;
  incrementAction: () => Promise<boolean>;
  resetActions: () => void;
  completeOnboarding: () => void;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  loginWithOtp: (userData: any) => void;
  setActiveRole: (role: string) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: AppTheme) => void;
  setShowNotifications: (show: boolean) => void;
  setAiLimitReached: (reached: boolean) => void;
  setAiUsage: (remaining: number, limit: number) => void;
  fetchNotifications: () => Promise<void>;
  fetchUnreadCount: () => Promise<void>;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  markNotificationRead: (id: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      mode: null,
      guestToken: null,
      actionsCount: 0,
      maxGuestActions: 10,
      user: null,
      hasSeenOnboarding: false,
      activeRole: null,
      language: 'hinglish',
      theme: 'light',
      notifications: [],
      unreadCount: 0,
      showNotifications: false,
      aiLimitReached: false,
      aiRemaining: -1,
      aiLimit: -1,

      isVerifiedAdvocate: () => {
        const { user, activeRole } = get();
        if (!user) return false;
        const isAdv = user.isAdvocate || activeRole === 'advocate' || user.role === 'advocate' || user.role === 'both';
        if (!isAdv) return false;
        return !!(user.barCouncilId && user.barCouncilId.trim() !== '' && user.advocateId && user.advocateId.trim() !== '');
      },

      setMode: (mode) => set({ mode }),

      initGuestSession: async () => {
        try {
          const res = await apiRequest('POST', '/api/guest/session');
          const data = await res.json();
          set({ guestToken: data.token, actionsCount: 0, maxGuestActions: data.maxActions });
        } catch {
          set({ guestToken: null });
        }
      },

      incrementAction: async () => {
        const { guestToken, mode, actionsCount, maxGuestActions } = get();
        if (mode === 'user') return true;
        if (!guestToken) return false;
        try {
          const res = await apiRequest('POST', `/api/guest/action/${guestToken}`);
          const data = await res.json();
          set({ actionsCount: data.count });
          return data.allowed;
        } catch {
          if (actionsCount >= maxGuestActions) return false;
          set({ actionsCount: actionsCount + 1 });
          return true;
        }
      },

      resetActions: () => set({ actionsCount: 0 }),

      completeOnboarding: () => set({ hasSeenOnboarding: true, mode: 'guest' }),

      login: async (username: string, password: string) => {
        const res = await apiRequest('POST', '/api/auth/login', { username, password });
        const userData = await res.json();
        set({ mode: 'user', user: userData, actionsCount: 0, activeRole: userData.role });
      },

      register: async (username: string, password: string) => {
        const res = await apiRequest('POST', '/api/auth/register', { username, password });
        const userData = await res.json();
        set({ mode: 'user', user: userData, actionsCount: 0, activeRole: userData.role });
      },

      loginWithOtp: (userData: any) => {
        set({ mode: 'user', user: userData, actionsCount: 0, activeRole: userData.role });
      },

      setActiveRole: (role: string) => set({ activeRole: role }),

      logout: () => {
        set({ mode: null, user: null, guestToken: null, actionsCount: 0, hasSeenOnboarding: false, activeRole: null });
      },

      refreshUser: async () => {
        const { user } = get();
        if (!user) return;
        try {
          const res = await fetch(`/api/user/${user.id}`);
          if (res.ok) {
            const data = await res.json();
            set({ user: data });
          }
        } catch {}
      },

      setLanguage: (language) => set({ language }),
      setTheme: (theme) => {
        if (theme === 'dark') {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
        set({ theme });
      },

      setShowNotifications: (showNotifications) => set({ showNotifications }),

      setAiLimitReached: (aiLimitReached) => set({ aiLimitReached }),
      setAiUsage: (aiRemaining, aiLimit) => set({ aiRemaining, aiLimit }),

      fetchNotifications: async () => {
        const { user } = get();
        if (!user) return;
        try {
          const res = await fetch(`/api/notifications/${user.id}`);
          if (res.ok) {
            const data = await res.json();
            set({ notifications: data });
          }
        } catch {}
      },

      fetchUnreadCount: async () => {
        const { user } = get();
        if (!user) return;
        try {
          const res = await fetch(`/api/notifications/${user.id}/unread-count`);
          if (res.ok) {
            const data = await res.json();
            set({ unreadCount: data.count });
          }
        } catch {}
      },

      markAllNotificationsRead: async () => {
        const { user, notifications } = get();
        if (!user) return;
        set({ notifications: notifications.map((n) => ({ ...n, read: true })), unreadCount: 0 });
        try {
          await fetch('/api/notifications/mark-all-read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id }) });
        } catch {}
      },

      clearNotifications: async () => {
        const { user } = get();
        if (!user) return;
        set({ notifications: [], unreadCount: 0 });
        try {
          await fetch('/api/notifications/clear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id }) });
        } catch {}
      },

      markNotificationRead: async (id) => {
        const { user, notifications, unreadCount } = get();
        if (!user) return;
        set({
          notifications: notifications.map((n) => n.id === id ? { ...n, read: true } : n),
          unreadCount: Math.max(0, unreadCount - 1),
        });
        try {
          await fetch(`/api/notifications/${id}/read`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id }) });
        } catch {}
      },
    }),
    {
      name: 'aasaan-kanoon-storage',
    }
  )
);

export type { AppLanguage, AppTheme, Notification };
