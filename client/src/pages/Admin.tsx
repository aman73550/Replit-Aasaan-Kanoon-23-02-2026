import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAppStore } from '@/lib/store';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from 'recharts';
import {
  Shield, Users, Wallet, BarChart3, MessageSquare, Award, Settings,
  ChevronRight, ChevronLeft, Search, Check, X, Ban, Star, TrendingUp, Eye, Trash2,
  Edit, AlertTriangle, Crown, Scale, Download, Filter, RefreshCw,
  BadgeCheck, Gavel, Activity, FileText, Clock, Menu, MapPin, Zap, Trophy, Share2
} from 'lucide-react';
import ReferralAnalyticsSection from './admin/ReferralAnalyticsSection';
import VerificationHubSection from './admin/VerificationHubSection';
import ForumManagerSection from './admin/ForumManagerSection';

type Section = 'dashboard' | 'advocates' | 'users' | 'finance' | 'analytics' | 'district-leaderboard' | 'moderation' | 'forum-manager' | 'kts' | 'settings' | 'edit-requests' | 'referral-analytics' | 'verification-hub';

const NAV_ITEMS: { key: Section; label: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <Activity size={18} /> },
  { key: 'verification-hub', label: 'Verification Hub', icon: <Shield size={18} /> },
  { key: 'advocates', label: 'Advocates', icon: <Scale size={18} /> },
  { key: 'users', label: 'Users', icon: <Users size={18} /> },
  { key: 'finance', label: 'Finance', icon: <Wallet size={18} /> },
  { key: 'analytics', label: 'Analytics', icon: <BarChart3 size={18} /> },
  { key: 'district-leaderboard', label: 'District Leaderboard', icon: <Trophy size={18} /> },
  { key: 'moderation', label: 'Moderation', icon: <MessageSquare size={18} /> },
  { key: 'forum-manager', label: 'Forum Manager', icon: <FileText size={18} /> },
  { key: 'kts', label: 'KTS & Badges', icon: <Award size={18} /> },
  { key: 'referral-analytics', label: 'Referral Analytics', icon: <Share2 size={18} /> },
  { key: 'edit-requests', label: 'Edit Requests', icon: <Edit size={18} /> },
  { key: 'settings', label: 'Settings', icon: <Settings size={18} /> },
];

function AshokaStambhWatermark() {
  return (
    <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] opacity-[0.03] pointer-events-none" viewBox="0 0 200 200" fill="none">
      <circle cx="100" cy="60" r="25" stroke="#C5A059" strokeWidth="1.5" />
      <rect x="90" y="85" width="20" height="60" rx="3" stroke="#C5A059" strokeWidth="1.5" />
      <rect x="70" y="145" width="60" height="8" rx="2" stroke="#C5A059" strokeWidth="1.5" />
      <line x1="100" y1="35" x2="100" y2="25" stroke="#C5A059" strokeWidth="1.5" />
      <circle cx="100" cy="22" r="3" stroke="#C5A059" strokeWidth="1" />
      {[0, 1, 2, 3].map(i => {
        const a = (i * 90 * Math.PI) / 180 - Math.PI / 2;
        return <line key={i} x1={100 + 18 * Math.cos(a)} y1={60 + 18 * Math.sin(a)} x2={100 + 25 * Math.cos(a)} y2={60 + 25 * Math.sin(a)} stroke="#C5A059" strokeWidth="1" />;
      })}
      <text x="100" y="170" textAnchor="middle" fill="#C5A059" fontSize="6" fontFamily="serif">सत्यमेव जयते</text>
    </svg>
  );
}

export default function Admin() {
  const { user } = useAppStore();
  const userId = user?.id || '';
  const queryClient = useQueryClient();
  const [section, setSection] = useState<Section>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 768 : true);
  const [isMd, setIsMd] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 768 : true);

  useEffect(() => {
    const checkMd = () => window.innerWidth >= 768;
    setIsMd(checkMd());
    setSidebarOpen(checkMd());
    const onResize = () => {
      const md = checkMd();
      setIsMd(md);
      if (!md) setSidebarOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const adminFetch = async (url: string, options?: RequestInit) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'x-admin-id': userId || '',
        ...options?.headers,
      },
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  };

  const { data: accessCheck, isLoading: checkingAccess } = useQuery({
    queryKey: ['admin-check', userId],
    queryFn: () => adminFetch('/api/admin/check'),
    enabled: !!userId,
  });

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#f0f2f5' }}>
        <div className="text-center">
          <Shield size={64} className="mx-auto mb-4" style={{ color: '#C5A059' }} />
          <h1 className="text-2xl font-bold mb-2" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Access Denied</h1>
          <p className="text-gray-600">Please login to access the Admin Panel.</p>
        </div>
      </div>
    );
  }

  if (checkingAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#f0f2f5' }}>
        <RefreshCw size={32} className="animate-spin" style={{ color: '#C5A059' }} />
      </div>
    );
  }

  if (!accessCheck?.isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#f0f2f5' }}>
        <div className="text-center max-w-md">
          <AshokaStambhWatermark />
          <Shield size={64} className="mx-auto mb-4" style={{ color: '#C5A059' }} />
          <h1 className="text-2xl font-bold mb-2" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }} data-testid="text-access-denied">Access Denied</h1>
          <p className="text-gray-600 mb-6">You do not have Super Admin privileges.</p>
          <SeedAdminButton userId={userId} adminFetch={adminFetch} queryClient={queryClient} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex overflow-x-hidden" style={{ background: '#f0f2f5', fontFamily: 'system-ui, sans-serif' }}>
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed z-50 h-screen transition-all duration-200 flex flex-col shrink-0 ${sidebarOpen ? 'w-64' : 'w-0 md:w-16'} overflow-hidden`}
        style={{ background: '#1B2A4A' }}
        data-testid="sidebar-nav"
      >
        <div className="p-4 flex items-center gap-3 border-b border-[#C5A059]/20 min-h-[56px]">
          <Gavel size={24} className="shrink-0" style={{ color: '#C5A059' }} />
          {sidebarOpen && (
            <h2 className="text-white font-bold text-lg whitespace-nowrap" style={{ fontFamily: 'Playfair Display, serif' }}>
              Admin Chamber
            </h2>
          )}
        </div>
        <nav className="flex-1 py-2 overflow-y-auto">
          {NAV_ITEMS.map(item => (
            <button
              key={item.key}
              data-testid={`nav-${item.key}`}
              onClick={() => { setSection(item.key); if (window.innerWidth < 768) setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-all duration-200 ${
                section === item.key
                  ? 'text-[#C5A059] bg-white/10 border-r-2 border-[#C5A059]'
                  : 'text-white hover:text-white hover:bg-white/10'
              }`}
              title={!sidebarOpen ? item.label : undefined}
            >
              <span className="shrink-0">{item.icon}</span>
              {sidebarOpen && <span className="text-sm font-medium truncate">{item.label}</span>}
              {sidebarOpen && section === item.key && <ChevronRight size={14} className="ml-auto shrink-0" />}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-[#C5A059]/20">
          {sidebarOpen && (
            <div className="text-xs text-gray-400 text-center truncate">
              <Crown size={12} className="inline mr-1" style={{ color: '#C5A059' }} />
              {user.displayName || user.username}
            </div>
          )}
        </div>
      </aside>

      <main
        className="flex-1 min-h-screen overflow-y-auto overflow-x-hidden relative transition-all duration-200"
        style={{ marginLeft: sidebarOpen ? '256px' : (isMd ? '64px' : '0px') }}
      >
        <AshokaStambhWatermark />
        <div className="sticky top-0 z-30 px-4 py-3 flex items-center gap-3 border-b border-gray-200" style={{ background: '#ffffffee', backdropFilter: 'blur(12px)' }}>
          <button
            data-testid="button-toggle-sidebar"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors shrink-0"
          >
            <Menu size={20} style={{ color: '#1B2A4A' }} />
          </button>
          <h1 className="text-lg font-bold truncate" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
            {NAV_ITEMS.find(n => n.key === section)?.label}
          </h1>
        </div>
        <div className="p-4 md:p-6 relative z-10 max-w-full">
          {section === 'dashboard' && <DashboardSection adminFetch={adminFetch} />}
          {section === 'verification-hub' && <VerificationHubSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'advocates' && <AdvocatesSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'users' && <UsersSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'finance' && <FinanceSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'analytics' && <AnalyticsSection adminFetch={adminFetch} />}
          {section === 'district-leaderboard' && <DistrictLeaderboardSection adminFetch={adminFetch} />}
          {section === 'moderation' && <ModerationSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'forum-manager' && <ForumManagerSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'kts' && <KTSBadgesSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'referral-analytics' && <ReferralAnalyticsSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'edit-requests' && <EditRequestsSection adminFetch={adminFetch} queryClient={queryClient} />}
          {section === 'settings' && <SettingsSection adminFetch={adminFetch} queryClient={queryClient} userId={userId} />}
        </div>
      </main>
    </div>
  );
}

function SeedAdminButton({ userId, adminFetch, queryClient }: { userId: string; adminFetch: any; queryClient: any }) {
  const mutation = useMutation({
    mutationFn: () => adminFetch('/api/admin/seed', { method: 'POST', body: JSON.stringify({ userId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-check'] }),
  });

  return (
    <button
      data-testid="button-seed-admin"
      onClick={() => mutation.mutate()}
      disabled={mutation.isPending}
      className="px-6 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50"
      style={{ background: '#C5A059', color: '#0a1628' }}
    >
      {mutation.isPending ? 'Seeding...' : 'Seed Admin Access'}
    </button>
  );
}

const cardStyle: React.CSSProperties = {
  background: '#ffffff',
  border: '1px solid #e8ecf1',
  borderRadius: '12px',
  color: '#1a202c',
};

const goldHeaderStyle: React.CSSProperties = {
  background: '#f8fafc',
  borderBottom: '2px solid #C5A059',
  color: '#1a202c',
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse' as const,
};

function PaginationBar({ page, totalPages, total, onPrev, onNext }: { page: number; totalPages: number; total: number; onPrev: () => void; onNext: () => void }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
      <span className="text-xs text-gray-500">Page {page} of {totalPages} (Total: {total})</span>
      <div className="flex gap-2">
        <button
          onClick={onPrev}
          disabled={page <= 1}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#C5A059] transition-colors"
          style={{ color: '#1B2A4A' }}
        >
          <ChevronLeft size={14} /> Previous
        </button>
        <button
          onClick={onNext}
          disabled={page >= totalPages}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#C5A059] transition-colors"
          style={{ color: '#1B2A4A' }}
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color = '#C5A059' }: { label: string; value: string | number; icon: React.ReactNode; color?: string }) {
  return (
    <div
      className="p-5 h-full flex flex-col justify-between rounded-xl border"
      style={{
        background: '#ffffff',
        borderColor: '#e8ecf1',
      }}
      data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider leading-tight">{label}</span>
        <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${color}12` }}>
          <span style={{ color }}>{icon}</span>
        </div>
      </div>
      <p className="text-3xl font-black tracking-tight" style={{ color: '#1B2A4A' }}>{typeof value === 'number' ? value.toLocaleString() : value}</p>
    </div>
  );
}

function DashboardSection({ adminFetch }: { adminFetch: any }) {
  const queryClient = useQueryClient();
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => adminFetch('/api/admin/analytics'),
  });

  const { data: latestRegs = [] } = useQuery({
    queryKey: ['admin-latest-registrations'],
    queryFn: () => adminFetch('/api/admin/latest-registrations?limit=20'),
  });

  const blacklistMutation = useMutation({
    mutationFn: ({ userId, blacklisted }: { userId: string; blacklisted: boolean }) =>
      adminFetch(`/api/admin/users/${userId}/blacklist`, { method: 'POST', body: JSON.stringify({ blacklisted }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-latest-registrations'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) =>
      adminFetch(`/api/admin/users/${userId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-latest-registrations'] }),
  });

  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  if (isLoading) return <LoadingSpinner />;

  const stats = analytics || {};

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 md:gap-4">
        <StatCard label="Total Users" value={stats.totalUsers || 0} icon={<Users size={20} />} />
        <StatCard label="Total Advocates" value={stats.totalAdvocates || 0} icon={<Scale size={20} />} color="#FF9933" />
        <StatCard label="Guest Sessions" value={stats.guestSessions || 0} icon={<Eye size={20} />} color="#138808" />
        <StatCard label="Total Transactions" value={stats.totalTransactions || 0} icon={<FileText size={20} />} color="#FF9933" />
        <StatCard label="Credits in Circulation" value={stats.creditsInCirculation || 0} icon={<Wallet size={20} />} />
      </div>

      <div style={cardStyle} className="p-4 overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
            <Clock size={16} className="inline mr-2 text-[#C5A059]" />
            Latest Registrations
          </h3>
          <span className="text-xs text-gray-500">{latestRegs.length} users</span>
        </div>
        <div className="overflow-x-auto -mx-4 px-4">
          <table style={{ ...tableStyle, minWidth: '700px' }}>
            <thead>
              <tr style={goldHeaderStyle}>
                {['Name', 'Phone', 'Role', 'City', 'Profile', 'Joined', 'Actions'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {latestRegs.map((u: any, i: number) => (
                <tr key={u.id} className={`${i % 2 === 0 ? 'bg-gray-50' : ''} ${u.isBlacklisted ? 'opacity-50' : ''}`} data-testid={`row-reg-user-${i}`}>
                  <td className="px-3 py-2 text-sm text-gray-700">
                    {u.displayName || u.firstName || '—'}
                    {u.isSuperAdmin && <Crown size={12} className="inline ml-1 text-[#C5A059]" />}
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-500 font-mono">{u.phone || '—'}</td>
                  <td className="px-3 py-2 text-sm">
                    <span className="px-2 py-0.5 rounded text-xs" style={{ background: u.isAdvocate ? '#FF993320' : '#13880820', color: u.isAdvocate ? '#FF9933' : '#138808' }}>
                      {u.isAdvocate ? 'Advocate' : u.role}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.city || u.profileDistrict || '—'}</td>
                  <td className="px-3 py-2 text-sm">
                    {u.profileCompleted ? (
                      <span className="px-2 py-0.5 rounded text-xs bg-green-500/20 text-green-600">Complete</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-xs bg-gray-500/20 text-gray-500">Incomplete</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      {!u.isSuperAdmin && (
                        <>
                          <button
                            data-testid={`button-blacklist-${u.id}`}
                            onClick={() => blacklistMutation.mutate({ userId: u.id, blacklisted: !u.isBlacklisted })}
                            className={`px-2 py-1 rounded text-[10px] font-bold transition-colors ${
                              u.isBlacklisted
                                ? 'bg-yellow-500/20 text-yellow-600 hover:bg-yellow-500/30'
                                : 'bg-red-500/10 text-red-500 hover:bg-red-500/20'
                            }`}
                            title={u.isBlacklisted ? 'Unblock User' : 'Blacklist User'}
                          >
                            {u.isBlacklisted ? 'Unblock' : <Ban size={12} />}
                          </button>
                          {deleteConfirm === u.id ? (
                            <div className="flex gap-1">
                              <button
                                data-testid={`button-confirm-delete-${u.id}`}
                                onClick={() => { deleteMutation.mutate(u.id); setDeleteConfirm(null); }}
                                className="px-2 py-1 rounded text-[10px] font-bold bg-red-500/30 text-red-600 hover:bg-red-500/40"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => setDeleteConfirm(null)}
                                className="px-2 py-1 rounded text-[10px] font-bold bg-gray-500/20 text-gray-500"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              data-testid={`button-delete-${u.id}`}
                              onClick={() => setDeleteConfirm(u.id)}
                              className="px-2 py-1 rounded text-[10px] font-bold bg-red-500/10 text-red-500 hover:bg-red-500/20"
                              title="Delete User"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AdvocatesSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [filter, setFilter] = useState<'all' | 'unverified' | 'verified'>('all');
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [searchQuery, filter]);

  const { data: advocatesResp, isLoading } = useQuery({
    queryKey: ['admin-advocates', page, searchQuery],
    queryFn: () => adminFetch(`/api/admin/advocates?page=${page}&limit=30&search=${encodeURIComponent(searchQuery)}`),
  });

  const { data: usersAdvResp } = useQuery({
    queryKey: ['admin-users-advocates', page, searchQuery],
    queryFn: () => adminFetch(`/api/admin/users?page=${page}&limit=30&search=${encodeURIComponent(searchQuery)}&role=advocate`),
  });

  const approveMutation = useMutation({
    mutationFn: (userId: string) => adminFetch(`/api/admin/advocates/${userId}/approve`, { method: 'POST' }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-advocates'] }); queryClient.invalidateQueries({ queryKey: ['admin-users-advocates'] }); },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) => adminFetch(`/api/admin/advocates/${userId}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),
    onSuccess: () => { setRejectId(null); setRejectReason(''); queryClient.invalidateQueries({ queryKey: ['admin-advocates'] }); },
  });

  const banMutation = useMutation({
    mutationFn: (userId: string) => adminFetch(`/api/admin/users/${userId}/blacklist`, { method: 'POST', body: JSON.stringify({ blacklisted: true }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users-advocates'] }),
  });

  const advocateData = advocatesResp || {};
  const usersAdvData = usersAdvResp || {};
  const displayList = filter === 'unverified' ? (advocateData.advocates || []) : filter === 'verified' ? (usersAdvData.users || []).filter((u: any) => u.barCouncilId) : (usersAdvData.users || []).length > 0 ? (usersAdvData.users || []) : (advocateData.advocates || []);
  const activePagination = filter === 'unverified' ? advocateData : usersAdvData;
  const pgTotal = activePagination?.total || 0;
  const pgTotalPages = activePagination?.totalPages || 1;

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <div className="relative mb-2">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          data-testid="input-search-advocates"
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { setSearchQuery(searchInput); setPage(1); } }}
          placeholder="Search by Name / ID / Email... (press Enter)"
          className="w-full pl-10 pr-4 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059]"
          style={{ color: '#1B2A4A' }}
        />
      </div>
      <div className="flex gap-2 flex-wrap">
        {(['all', 'unverified', 'verified'] as const).map(f => (
          <button
            key={f}
            data-testid={`filter-advocate-${f}`}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === f ? 'text-[#0a1628]' : 'text-gray-600 hover:text-[#1B2A4A] bg-gray-100'}`}
            style={filter === f ? { background: '#C5A059' } : {}}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div style={cardStyle} className="overflow-hidden">
        <div className="overflow-x-auto">
        <table style={{ ...tableStyle, minWidth: '800px' }}>
          <thead>
            <tr style={goldHeaderStyle}>
              {['Photo', 'Name', 'City', 'Phone', 'BCI Photo', 'Bar Council ID', 'KTS', 'Status', 'Actions'].map(h => (
                <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayList.map((u: any, i: number) => (
              <tr key={u.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-advocate-${i}`}>
                <td className="px-3 py-2">
                  {u.profilePhotoUrl ? (
                    <img src={u.profilePhotoUrl} alt="" className="w-9 h-9 rounded-full object-cover border border-[#1A2B47]/10" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center">
                      <span className="text-[10px] font-bold text-gray-400">N/A</span>
                    </div>
                  )}
                </td>
                <td className="px-3 py-2 text-sm text-gray-700">{u.displayName || '—'}</td>
                <td className="px-3 py-2 text-sm text-gray-500">{u.city || '—'}</td>
                <td className="px-3 py-2 text-sm text-gray-500">{u.phone || '—'}</td>
                <td className="px-3 py-2">
                  {u.hasBciPhoto ? (
                    <button className="px-2 py-1 text-xs bg-[#C5A059]/20 text-[#C5A059] rounded hover:bg-[#C5A059]/40 transition-colors" onClick={async () => { try { const d = await adminFetch(`/api/admin/advocates/${u.id}/bci-photo`); if (d.bciPhotoUrl) window.open(d.bciPhotoUrl, '_blank'); } catch {} }} data-testid={`btn-view-bci-${u.id}`}>View Photo</button>
                  ) : (
                    <span className="text-gray-600 text-[10px]">No photo</span>
                  )}
                </td>
                <td className="px-3 py-2 text-sm text-gray-500">{u.barCouncilId || <span className="text-yellow-600 text-xs">Not submitted</span>}</td>
                <td className="px-3 py-2 text-sm text-[#C5A059] font-bold">{u.ktsScore || 0}</td>
                <td className="px-3 py-2">
                  {u.barCouncilId ? (
                    <span className="flex items-center gap-1 text-green-600 text-xs"><BadgeCheck size={14} /> Yes</span>
                  ) : (
                    <span className="text-yellow-600 text-xs">Pending</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    {!u.barCouncilId && (
                      <>
                        <button data-testid={`button-approve-advocate-${u.id}`} onClick={() => approveMutation.mutate(u.id)} className="p-1.5 rounded bg-green-600/20 text-green-600 hover:bg-green-600/40 transition-colors" title="Approve"><Check size={14} /></button>
                        <button data-testid={`button-reject-advocate-${u.id}`} onClick={() => setRejectId(u.id)} className="p-1.5 rounded bg-red-600/20 text-red-500 hover:bg-red-600/40 transition-colors" title="Reject"><X size={14} /></button>
                      </>
                    )}
                    <button data-testid={`button-ban-advocate-${u.id}`} onClick={() => banMutation.mutate(u.id)} className="p-1.5 rounded bg-red-900/20 text-red-500 hover:bg-red-900/40 transition-colors" title="Ban"><Ban size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <PaginationBar page={page} totalPages={pgTotalPages} total={pgTotal} onPrev={() => setPage(p => p - 1)} onNext={() => setPage(p => p + 1)} />
      </div>

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md">
            <h3 className="font-bold mb-3" style={{ color: '#1B2A4A' }}>Reject Reason</h3>
            <input
              data-testid="input-reject-reason"
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Enter reason for rejection..."
              className="w-full p-3 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] mb-3"
              style={{ color: '#1B2A4A' }}
            />
            <div className="flex gap-2 justify-end">
              <button data-testid="button-cancel-reject" onClick={() => { setRejectId(null); setRejectReason(''); }} className="px-4 py-2 rounded-lg text-gray-500 hover:text-gray-700 transition-colors text-sm">Cancel</button>
              <button data-testid="button-confirm-reject" onClick={() => rejectMutation.mutate({ userId: rejectId, reason: rejectReason })} className="px-4 py-2 rounded-lg text-sm font-bold" style={{ background: '#C5A059', color: '#0a1628' }}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      <AuditQueueCard adminFetch={adminFetch} queryClient={queryClient} />
      <LeadFreezeCard adminFetch={adminFetch} queryClient={queryClient} advocates={displayList} />
    </div>
  );
}

function AuditQueueCard({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [auditRejectId, setAuditRejectId] = useState<string | null>(null);
  const [auditRejectReason, setAuditRejectReason] = useState('');

  const { data: auditQueue = [], isLoading } = useQuery({
    queryKey: ['admin-audit-queue'],
    queryFn: () => adminFetch('/api/admin/audit-queue'),
  });

  const approveMutation = useMutation({
    mutationFn: (userId: string) => adminFetch('/api/admin/audit-approve', { method: 'POST', body: JSON.stringify({ userId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-audit-queue'] }),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) => adminFetch('/api/admin/audit-reject', { method: 'POST', body: JSON.stringify({ userId, reason }) }),
    onSuccess: () => { setAuditRejectId(null); setAuditRejectReason(''); queryClient.invalidateQueries({ queryKey: ['admin-audit-queue'] }); },
  });

  return (
    <div style={cardStyle} className="p-4 overflow-hidden">
      <h3 className="font-bold mb-3" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Bar Council Audit Queue</h3>
      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="overflow-x-auto -mx-4 px-4">
          <table style={{ ...tableStyle, minWidth: '700px' }}>
            <thead>
              <tr style={goldHeaderStyle}>
                {['Name', 'Phone', 'City', 'BCI Certificate', 'Extracted Data', 'Actions'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {auditQueue.map((u: any, i: number) => (
                <tr key={u.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-audit-${i}`}>
                  <td className="px-3 py-2 text-sm text-gray-700">{u.displayName || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.phone || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.city || '—'}</td>
                  <td className="px-3 py-2">
                    {u.hasBciPhoto ? (
                      <button className="px-2 py-1 text-xs bg-[#C5A059]/20 text-[#C5A059] rounded hover:bg-[#C5A059]/40 transition-colors" onClick={async () => { try { const d = await adminFetch(`/api/admin/advocates/${u.id}/bci-photo`); if (d.bciPhotoUrl) window.open(d.bciPhotoUrl, '_blank'); } catch {} }} data-testid={`btn-view-audit-bci-${u.id}`}>View Photo</button>
                    ) : (
                      <span className="text-gray-600 text-[10px]">No photo uploaded</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-500 max-w-[200px]">
                    <pre className="whitespace-pre-wrap break-all bg-gray-100 p-1 rounded text-[10px]">{JSON.stringify(u.extractedData || {}, null, 2)}</pre>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <button data-testid={`button-audit-approve-${u.id}`} onClick={() => approveMutation.mutate(u.id)} className="p-1.5 rounded bg-green-600/20 text-green-600 hover:bg-green-600/40 transition-colors" title="Approve"><Check size={14} /></button>
                      <button data-testid={`button-audit-reject-${u.id}`} onClick={() => setAuditRejectId(u.id)} className="p-1.5 rounded bg-red-600/20 text-red-500 hover:bg-red-600/40 transition-colors" title="Reject"><X size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {auditQueue.length === 0 && (
                <tr><td colSpan={6} className="text-center py-6 text-gray-500 text-sm">No pending audits</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {auditRejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md">
            <h3 className="font-bold mb-3" style={{ color: '#1B2A4A' }}>Audit Rejection Reason</h3>
            <input
              data-testid="input-audit-reject-reason"
              value={auditRejectReason}
              onChange={e => setAuditRejectReason(e.target.value)}
              placeholder="Enter reason for audit rejection..."
              className="w-full p-3 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] mb-3"
              style={{ color: '#1B2A4A' }}
            />
            <div className="flex gap-2 justify-end">
              <button data-testid="button-cancel-audit-reject" onClick={() => { setAuditRejectId(null); setAuditRejectReason(''); }} className="px-4 py-2 rounded-lg text-gray-500 hover:text-gray-700 transition-colors text-sm">Cancel</button>
              <button data-testid="button-confirm-audit-reject" onClick={() => rejectMutation.mutate({ userId: auditRejectId, reason: auditRejectReason })} className="px-4 py-2 rounded-lg text-sm font-bold" style={{ background: '#C5A059', color: '#0a1628' }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LeadFreezeCard({ adminFetch, queryClient, advocates }: { adminFetch: any; queryClient: any; advocates: any[] }) {
  const [freezeUserId, setFreezeUserId] = useState('');
  const [freezeDays, setFreezeDays] = useState('');

  const { data: frozenList = [], isLoading } = useQuery({
    queryKey: ['admin-lead-frozen'],
    queryFn: () => adminFetch('/api/admin/lead-frozen'),
  });

  const freezeMutation = useMutation({
    mutationFn: ({ userId, days }: { userId: string; days: number }) => adminFetch('/api/admin/lead-freeze', { method: 'POST', body: JSON.stringify({ userId, days }) }),
    onSuccess: () => { setFreezeUserId(''); setFreezeDays(''); queryClient.invalidateQueries({ queryKey: ['admin-lead-frozen'] }); },
  });

  return (
    <div style={cardStyle} className="p-4 overflow-hidden">
      <h3 className="font-bold mb-3" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Lead Freeze Manager</h3>

      <div className="flex flex-wrap gap-3 mb-4 p-3 rounded-lg bg-gray-50 border border-gray-200">
        <select
          data-testid="select-freeze-advocate"
          value={freezeUserId}
          onChange={e => setFreezeUserId(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none"
          style={{ color: '#1B2A4A' }}
        >
          <option value="">Select Advocate...</option>
          {advocates.map((a: any) => (
            <option key={a.id} value={a.id}>{a.displayName || a.username} ({a.phone || 'No phone'})</option>
          ))}
        </select>
        <input
          data-testid="input-freeze-days"
          type="number"
          min="1"
          value={freezeDays}
          onChange={e => setFreezeDays(e.target.value)}
          placeholder="Days"
          className="w-24 px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none"
          style={{ color: '#1B2A4A' }}
        />
        <button
          data-testid={`button-freeze-${freezeUserId || 'none'}`}
          onClick={() => { if (freezeUserId && freezeDays) freezeMutation.mutate({ userId: freezeUserId, days: Number(freezeDays) }); }}
          disabled={!freezeUserId || !freezeDays || freezeMutation.isPending}
          className="px-4 py-2 rounded-lg text-sm font-bold transition-all disabled:opacity-50"
          style={{ background: '#C5A059', color: '#0a1628' }}
        >
          Freeze
        </button>
      </div>

      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="overflow-x-auto -mx-4 px-4">
          <table style={{ ...tableStyle, minWidth: '500px' }}>
            <thead>
              <tr style={goldHeaderStyle}>
                {['Name', 'Phone', 'Frozen Until', 'Action'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {frozenList.map((u: any, i: number) => (
                <tr key={u.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-frozen-${i}`}>
                  <td className="px-3 py-2 text-sm text-gray-700">{u.displayName || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.phone || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.frozenUntil ? new Date(u.frozenUntil).toLocaleDateString() : '—'}</td>
                  <td className="px-3 py-2">
                    <button
                      data-testid={`button-unfreeze-${u.id}`}
                      onClick={() => freezeMutation.mutate({ userId: u.id, days: 0 })}
                      className="px-3 py-1 rounded text-xs font-medium bg-green-600/20 text-green-600 hover:bg-green-600/40 transition-colors"
                    >
                      Unfreeze
                    </button>
                  </td>
                </tr>
              ))}
              {frozenList.length === 0 && (
                <tr><td colSpan={4} className="text-center py-6 text-gray-500 text-sm">No frozen advocates</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function UsersSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [cityFilter, setCityFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [sort, setSort] = useState('newest');

  useEffect(() => { setPage(1); }, [searchQuery, cityFilter, roleFilter, sort]);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', page, searchQuery, cityFilter, roleFilter, sort],
    queryFn: () => adminFetch(`/api/admin/users?page=${page}&limit=30&search=${encodeURIComponent(searchQuery)}&city=${encodeURIComponent(cityFilter)}&role=${encodeURIComponent(roleFilter)}&sort=${sort}`),
  });

  const { users = [], total = 0, totalPages = 1 } = data || {};

  const blacklistMutation = useMutation({
    mutationFn: ({ userId, blacklisted }: { userId: string; blacklisted: boolean }) =>
      adminFetch(`/api/admin/users/${userId}/blacklist`, { method: 'POST', body: JSON.stringify({ blacklisted }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  if (isLoading) return <LoadingSpinner />;

  const getStatus = (u: any) => {
    if (u.isBlacklisted) return { text: 'Blacklisted', color: '#ef4444' };
    return { text: 'Active', color: '#22c55e' };
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            data-testid="input-search-users"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { setSearchQuery(searchInput); setPage(1); } }}
            placeholder="Search by Name / ID / Email... (press Enter)"
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059]"
            style={{ color: '#1B2A4A' }}
          />
        </div>
        <input
          data-testid="input-filter-city"
          value={cityFilter}
          onChange={e => setCityFilter(e.target.value)}
          placeholder="City"
          className="px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none w-32"
          style={{ color: '#1B2A4A' }}
        />
        <select
          data-testid="select-filter-role"
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none"
          style={{ color: '#1B2A4A' }}
        >
          <option value="">All Roles</option>
          <option value="customer">Customer</option>
          <option value="advocate">Advocate</option>
          <option value="both">Both</option>
        </select>
        <select
          data-testid="select-sort-users"
          value={sort}
          onChange={e => setSort(e.target.value)}
          className="px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none"
          style={{ color: '#1B2A4A' }}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="name_asc">Name A-Z</option>
          <option value="name_desc">Name Z-A</option>
        </select>
      </div>

      <div style={cardStyle} className="overflow-hidden">
        <div className="overflow-x-auto">
        <table style={{ ...tableStyle, minWidth: '800px' }}>
          <thead>
            <tr style={goldHeaderStyle}>
              {['Name', 'Username', 'Phone', 'City', 'Role', 'Credits', 'Status', 'Joined', 'Action'].map(h => (
                <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((u: any, i: number) => {
              const status = getStatus(u);
              return (
                <tr key={u.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-user-${i}`}>
                  <td className="px-3 py-2 text-sm text-gray-700">{u.displayName || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.username}</td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.phone || '—'}</td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.city || '—'}</td>
                  <td className="px-3 py-2 text-sm">
                    <span className="px-2 py-0.5 rounded text-xs" style={{ background: u.role === 'advocate' ? '#FF993320' : '#13880820', color: u.role === 'advocate' ? '#FF9933' : '#138808' }}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-sm text-[#C5A059] font-bold">{u.lockedCredits || 0}</td>
                  <td className="px-3 py-2">
                    <span className="text-xs px-2 py-0.5 rounded" style={{ background: `${status.color}20`, color: status.color }}>{status.text}</span>
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-500">{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}</td>
                  <td className="px-3 py-2">
                    <button
                      data-testid={`button-blacklist-${u.id}`}
                      onClick={() => blacklistMutation.mutate({ userId: u.id, blacklisted: !u.isBlacklisted })}
                      className={`px-3 py-1 rounded text-xs font-medium transition-all ${u.isBlacklisted ? 'bg-green-600/20 text-green-600' : 'bg-red-600/20 text-red-500'}`}
                    >
                      {u.isBlacklisted ? 'Unblock' : 'Blacklist'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
        <PaginationBar page={page} totalPages={totalPages} total={total} onPrev={() => setPage(p => p - 1)} onNext={() => setPage(p => p + 1)} />
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    success: 'bg-green-600/20 text-green-600 border border-green-600/30',
    failed: 'bg-red-600/20 text-red-500 border border-red-600/30',
    pending: 'bg-yellow-500/20 text-yellow-600 border border-yellow-500/30',
    refunded: 'bg-orange-500/20 text-orange-500 border border-orange-500/30',
  };
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide ${styles[status] || 'bg-gray-200 text-gray-500'}`}>
      {status}
    </span>
  );
}

function FinanceSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [txPage, setTxPage] = useState(1);
  const [txSearchInput, setTxSearchInput] = useState('');
  const [txSearchQuery, setTxSearchQuery] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState('');
  const [wdPage, setWdPage] = useState(1);
  const [wdSearchInput, setWdSearchInput] = useState('');
  const [wdSearchQuery, setWdSearchQuery] = useState('');
  const [editTxId, setEditTxId] = useState<string | null>(null);
  const [editTxStatus, setEditTxStatus] = useState('');
  const [editTxNotes, setEditTxNotes] = useState('');
  const [editTxCurrent, setEditTxCurrent] = useState<any>(null);

  useEffect(() => { setTxPage(1); }, [txSearchQuery, txStatusFilter]);
  useEffect(() => { setWdPage(1); }, [wdSearchQuery]);

  const { data: transactionsData } = useQuery({
    queryKey: ['admin-transactions', txPage, txSearchQuery, txStatusFilter],
    queryFn: () => adminFetch(`/api/admin/transactions?page=${txPage}&limit=30&search=${encodeURIComponent(txSearchQuery)}&status=${txStatusFilter}`),
  });

  const { data: withdrawalsData } = useQuery({
    queryKey: ['admin-withdrawals', wdPage, wdSearchQuery],
    queryFn: () => adminFetch(`/api/admin/withdrawals?page=${wdPage}&limit=30&search=${encodeURIComponent(wdSearchQuery)}`),
  });

  const { transactions: txList = [], total: txTotal = 0, totalPages: txTotalPages = 1 } = transactionsData || {};
  const { withdrawals: wdList = [], total: wdTotal = 0, totalPages: wdTotalPages = 1 } = withdrawalsData || {};

  const { data: configs = [] } = useQuery({
    queryKey: ['admin-config'],
    queryFn: () => adminFetch('/api/admin/config'),
  });

  const processWithdrawal = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason?: string }) =>
      adminFetch(`/api/admin/withdrawals/${id}/process`, { method: 'POST', body: JSON.stringify({ status, reason }) }),
    onSuccess: () => { setRejectId(null); setRejectReason(''); queryClient.invalidateQueries({ queryKey: ['admin-withdrawals'] }); },
  });

  const updateTxStatus = useMutation({
    mutationFn: ({ id, status, adminNotes }: { id: string; status: string; adminNotes?: string }) =>
      adminFetch(`/api/admin/transactions/${id}/update-status`, { method: 'POST', body: JSON.stringify({ status, adminNotes }) }),
    onSuccess: () => {
      setEditTxId(null); setEditTxStatus(''); setEditTxNotes(''); setEditTxCurrent(null);
      queryClient.invalidateQueries({ queryKey: ['admin-transactions'] });
    },
  });

  const rewardConfigs = configs.filter((c: any) => ['new_user_reward', 'referral_bonus', 'login_streak_bonus'].includes(c.key));

  const updateConfig = useMutation({
    mutationFn: ({ key, value, label, category }: any) =>
      adminFetch('/api/admin/config', { method: 'POST', body: JSON.stringify({ key, value, label, category }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-config'] }),
  });

  const openEditStatus = (tx: any) => {
    setEditTxId(tx.id);
    setEditTxCurrent(tx);
    setEditTxStatus('');
    setEditTxNotes('');
  };

  return (
    <div className="space-y-6">
      <div style={cardStyle} className="p-4 overflow-hidden">
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          <h3 className="font-bold" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Transaction Manager</h3>
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={txSearchInput}
              onChange={e => setTxSearchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { setTxSearchQuery(txSearchInput); setTxPage(1); } }}
              placeholder="Search TXN ID / Name / Mobile... (Enter)"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs outline-none focus:border-[#C5A059]"
              style={{ color: '#1B2A4A' }}
            />
          </div>
          <select
            value={txStatusFilter}
            onChange={e => { setTxStatusFilter(e.target.value); setTxPage(1); }}
            className="px-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs outline-none focus:border-[#C5A059]"
            style={{ color: '#1B2A4A' }}
          >
            <option value="">All Status</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        <div className="overflow-x-auto max-h-[500px] overflow-y-auto -mx-4 px-4">
          <table style={{ ...tableStyle, minWidth: '900px' }}>
            <thead className="sticky top-0">
              <tr style={goldHeaderStyle}>
                {['TXN ID', 'Date', 'User', 'Type', 'Amount', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {txList.map((t: any, i: number) => (
                <tr key={t.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-transaction-${i}`}>
                  <td className="px-3 py-2 text-[10px] text-gray-600 font-mono">{t.txnId || '—'}</td>
                  <td className="px-3 py-2 text-xs text-gray-500">{t.createdAt ? new Date(t.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                  <td className="px-3 py-2">
                    <div>
                      <p className="text-xs font-semibold" style={{ color: '#1B2A4A' }}>{t.user?.displayName || t.user?.username || '—'}</p>
                      <p className="text-[10px] text-gray-400">{t.user?.phone || (t.userId || '').slice(0, 8)}</p>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className={`text-xs px-2 py-0.5 rounded ${['bonus', 'earning', 'purchase', 'referral_bonus', 'referral_reward', 'universal_referral'].includes(t.type) ? 'bg-green-600/10 text-green-600' : 'bg-red-600/10 text-red-500'}`}>{t.type}</span>
                  </td>
                  <td className="px-3 py-2 text-sm font-bold" style={{ color: t.amount > 0 ? '#22c55e' : '#ef4444' }}>{t.amount > 0 ? '+' : ''}{t.amount} AK</td>
                  <td className="px-3 py-2"><StatusBadge status={t.status || 'success'} /></td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => openEditStatus(t)}
                      className="px-2 py-1 rounded text-[10px] font-bold border border-[#C5A059] text-[#C5A059] hover:bg-[#C5A059]/10 transition-colors"
                    >
                      Edit Status
                    </button>
                  </td>
                </tr>
              ))}
              {txList.length === 0 && (
                <tr><td colSpan={7} className="text-center py-6 text-gray-500 text-sm">No transactions found</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={txPage} totalPages={txTotalPages} total={txTotal} onPrev={() => setTxPage(p => p - 1)} onNext={() => setTxPage(p => p + 1)} />
      </div>

      <div style={cardStyle} className="p-4 overflow-hidden">
        <div className="flex items-center gap-3 mb-3">
          <h3 className="font-bold" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Withdrawal Requests</h3>
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={wdSearchInput}
              onChange={e => setWdSearchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { setWdSearchQuery(wdSearchInput); setWdPage(1); } }}
              placeholder="Search by Name / ID / Email... (press Enter)"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs outline-none focus:border-[#C5A059]"
              style={{ color: '#1B2A4A' }}
            />
          </div>
        </div>
        <div className="overflow-x-auto -mx-4 px-4">
          <table style={{ ...tableStyle, minWidth: '600px' }}>
            <thead>
              <tr style={goldHeaderStyle}>
                {['User ID', 'Amount', 'Status', 'Date', 'Actions'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {wdList.map((w: any, i: number) => (
                <tr key={w.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-withdrawal-${i}`}>
                  <td className="px-3 py-2 text-xs text-gray-500 font-mono">{(w.userId || '').slice(0, 8)}...</td>
                  <td className="px-3 py-2 text-sm text-[#C5A059] font-bold">{w.amount} AK</td>
                  <td className="px-3 py-2">
                    <span className={`text-xs px-2 py-0.5 rounded ${w.status === 'approved' ? 'bg-green-600/20 text-green-600' : w.status === 'rejected' ? 'bg-red-600/20 text-red-500' : 'bg-yellow-600/20 text-yellow-600'}`}>{w.status}</span>
                  </td>
                  <td className="px-3 py-2 text-xs text-gray-500">{w.createdAt ? new Date(w.createdAt).toLocaleDateString() : '—'}</td>
                  <td className="px-3 py-2">
                    {w.status === 'pending' && (
                      <div className="flex gap-1">
                        <button data-testid={`button-approve-withdrawal-${w.id}`} onClick={() => processWithdrawal.mutate({ id: w.id, status: 'approved' })} className="p-1.5 rounded bg-green-600/20 text-green-600 hover:bg-green-600/40"><Check size={14} /></button>
                        <button data-testid={`button-reject-withdrawal-${w.id}`} onClick={() => setRejectId(w.id)} className="p-1.5 rounded bg-red-600/20 text-red-500 hover:bg-red-600/40"><X size={14} /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {wdList.length === 0 && (
                <tr><td colSpan={5} className="text-center py-6 text-gray-500 text-sm">No withdrawal requests</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={wdPage} totalPages={wdTotalPages} total={wdTotal} onPrev={() => setWdPage(p => p - 1)} onNext={() => setWdPage(p => p + 1)} />
      </div>

      <div style={cardStyle} className="p-4">
        <h3 className="font-bold mb-3" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Reward Logic Settings</h3>
        <div className="grid md:grid-cols-3 gap-4">
          {rewardConfigs.map((cfg: any) => (
            <RewardConfigCard key={cfg.key} config={cfg} onSave={(value: string) => updateConfig.mutate({ key: cfg.key, value, label: cfg.label, category: cfg.category })} />
          ))}
          {rewardConfigs.length === 0 && <p className="text-gray-500 text-sm col-span-3">No reward configs found. Seed admin first.</p>}
        </div>
      </div>

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md">
            <h3 className="font-bold mb-3" style={{ color: '#1B2A4A' }}>Rejection Reason</h3>
            <input
              data-testid="input-withdrawal-reject-reason"
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Enter reason..."
              className="w-full p-3 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] mb-3"
              style={{ color: '#1B2A4A' }}
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setRejectId(null); setRejectReason(''); }} className="px-4 py-2 rounded-lg text-gray-500 hover:text-gray-700 text-sm">Cancel</button>
              <button data-testid="button-confirm-withdrawal-reject" onClick={() => processWithdrawal.mutate({ id: rejectId, status: 'rejected', reason: rejectReason })} className="px-4 py-2 rounded-lg text-sm font-bold" style={{ background: '#C5A059', color: '#0a1628' }}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      {editTxId && editTxCurrent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg" style={{ color: '#1B2A4A' }}>Update Transaction Status</h3>
              <button onClick={() => { setEditTxId(null); setEditTxCurrent(null); }} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>

            <div className="space-y-3 mb-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                <span className="text-xs text-gray-500">TXN ID</span>
                <span className="text-xs font-mono font-bold" style={{ color: '#1B2A4A' }}>{editTxCurrent.txnId || '—'}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                <span className="text-xs text-gray-500">User</span>
                <span className="text-xs font-bold" style={{ color: '#1B2A4A' }}>{editTxCurrent.user?.displayName || editTxCurrent.user?.username || '—'}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                <span className="text-xs text-gray-500">Amount</span>
                <span className="text-sm font-bold" style={{ color: editTxCurrent.amount > 0 ? '#22c55e' : '#ef4444' }}>{editTxCurrent.amount > 0 ? '+' : ''}{editTxCurrent.amount} AK</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200">
                <span className="text-xs text-gray-500">Current Status</span>
                <StatusBadge status={editTxCurrent.status || 'success'} />
              </div>
              {editTxCurrent.description && (
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                  <span className="text-xs text-gray-500 block mb-1">Description</span>
                  <span className="text-xs" style={{ color: '#1B2A4A' }}>{editTxCurrent.description}</span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: '#1B2A4A' }}>New Status</label>
                <select
                  value={editTxStatus}
                  onChange={e => setEditTxStatus(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059]"
                  style={{ color: '#1B2A4A' }}
                >
                  <option value="">Select new status...</option>
                  {['success', 'failed', 'pending', 'refunded'].filter(s => s !== (editTxCurrent.status || 'success')).map(s => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </div>

              {editTxStatus && (editTxCurrent.status || 'success') === 'failed' && editTxStatus === 'success' && (
                <div className="p-3 rounded-xl bg-green-50 border border-green-200">
                  <p className="text-xs text-green-700 font-semibold">Credits will be added: +{Math.abs(editTxCurrent.amount)} AK to user's wallet</p>
                </div>
              )}
              {editTxStatus && (editTxCurrent.status || 'success') === 'success' && editTxStatus === 'refunded' && (
                <div className="p-3 rounded-xl bg-orange-50 border border-orange-200">
                  <p className="text-xs text-orange-700 font-semibold">Credits will be deducted: -{Math.abs(editTxCurrent.amount)} AK from user's wallet</p>
                </div>
              )}
              {editTxStatus && (editTxCurrent.status || 'success') === 'pending' && editTxStatus === 'success' && (
                <div className="p-3 rounded-xl bg-green-50 border border-green-200">
                  <p className="text-xs text-green-700 font-semibold">Credits will be added: +{Math.abs(editTxCurrent.amount)} AK to user's wallet</p>
                </div>
              )}

              <div>
                <label className="text-xs font-bold mb-1 block" style={{ color: '#1B2A4A' }}>Admin Notes (optional)</label>
                <textarea
                  value={editTxNotes}
                  onChange={e => setEditTxNotes(e.target.value)}
                  placeholder="Reason for status change..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] resize-none"
                  style={{ color: '#1B2A4A' }}
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button onClick={() => { setEditTxId(null); setEditTxCurrent(null); }} className="px-4 py-2 rounded-lg text-gray-500 hover:text-gray-700 text-sm">Cancel</button>
                <button
                  disabled={!editTxStatus || updateTxStatus.isPending}
                  onClick={() => updateTxStatus.mutate({ id: editTxId!, status: editTxStatus, adminNotes: editTxNotes })}
                  className="px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-50"
                  style={{ background: '#C5A059', color: '#0a1628' }}
                >
                  {updateTxStatus.isPending ? 'Updating...' : 'Confirm Change'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RewardConfigCard({ config, onSave }: { config: any; onSave: (value: string) => void }) {
  const [value, setValue] = useState(config.value);
  return (
    <div className="p-4 rounded-xl border border-gray-200 bg-gray-50">
      <p className="text-xs text-gray-600 mb-1">{config.label || config.key}</p>
      <div className="flex gap-2 mt-2">
        <input
          data-testid={`input-config-${config.key}`}
          value={value}
          onChange={e => setValue(e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none"
          style={{ color: '#1B2A4A' }}
        />
        <button
          data-testid={`button-save-config-${config.key}`}
          onClick={() => onSave(value)}
          className="px-3 py-2 rounded-lg text-xs font-bold"
          style={{ background: '#C5A059', color: '#0a1628' }}
        >
          Save
        </button>
      </div>
    </div>
  );
}

function AnalyticsSection({ adminFetch }: { adminFetch: any }) {
  const { data: analytics } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => adminFetch('/api/admin/analytics'),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['admin-users-all-analytics'],
    queryFn: () => adminFetch('/api/admin/users'),
  });

  const districtData = React.useMemo(() => {
    const cityMap: Record<string, number> = {};
    allUsers.forEach((u: any) => {
      const city = u.city || 'Unknown';
      cityMap[city] = (cityMap[city] || 0) + 1;
    });
    return Object.entries(cityMap).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 15);
  }, [allUsers]);

  const topAdvocates = React.useMemo(() =>
    [...allUsers].filter((u: any) => u.isAdvocate).sort((a: any, b: any) => (b.ktsScore || 0) - (a.ktsScore || 0)).slice(0, 10),
    [allUsers]
  );

  const topCustomers = React.useMemo(() =>
    [...allUsers].sort((a: any, b: any) => (b.lockedCredits || 0) - (a.lockedCredits || 0)).slice(0, 10),
    [allUsers]
  );

  return (
    <div className="space-y-6">
      <div style={cardStyle} className="p-4">
        <h3 className="font-bold mb-4" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>District-wise User Distribution</h3>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={districtData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 11 }} angle={-30} textAnchor="end" height={60} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, color: '#1B2A4A' }} />
              <Bar dataKey="count" fill="#FF9933" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div style={cardStyle} className="p-4">
          <h3 className="font-bold mb-3 flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
            <Star size={18} style={{ color: '#FF9933' }} /> Top 10 Advocates (KTS)
          </h3>
          <div className="space-y-2">
            {topAdvocates.map((u: any, i: number) => (
              <div key={u.id} className="flex items-center gap-3 p-2 rounded-lg bg-gray-50" data-testid={`leaderboard-advocate-${i}`}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i >= 3 ? 'bg-gray-200 text-gray-600' : ''}`} style={i < 3 ? { background: '#C5A059', color: '#0a1628' } : {}}>
                  {i + 1}
                </span>
                <span className="flex-1 text-sm text-gray-800">{u.displayName || u.username}</span>
                <span className="text-sm font-bold" style={{ color: '#FF9933' }}>{u.ktsScore || 0}</span>
              </div>
            ))}
            {topAdvocates.length === 0 && <p className="text-gray-500 text-sm">No advocates found</p>}
          </div>
        </div>

        <div style={cardStyle} className="p-4">
          <h3 className="font-bold mb-3 flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
            <TrendingUp size={18} style={{ color: '#138808' }} /> Top 10 Customers (Credits)
          </h3>
          <div className="space-y-2">
            {topCustomers.map((u: any, i: number) => (
              <div key={u.id} className="flex items-center gap-3 p-2 rounded-lg bg-gray-50" data-testid={`leaderboard-customer-${i}`}>
                <span className={i >= 3 ? 'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold bg-gray-200 text-gray-600' : 'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold'} style={i < 3 ? { background: '#138808', color: '#fff' } : {}}>
                  {i + 1}
                </span>
                <span className="flex-1 text-sm text-gray-800">{u.displayName || u.username}</span>
                <span className="text-sm font-bold" style={{ color: '#138808' }}>{u.lockedCredits || 0} AK</span>
              </div>
            ))}
            {topCustomers.length === 0 && <p className="text-gray-500 text-sm">No customers found</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function DistrictLeaderboardSection({ adminFetch }: { adminFetch: any }) {
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const { data: districts = [], isLoading } = useQuery({
    queryKey: ['admin-district-leaderboard'],
    queryFn: () => adminFetch('/api/admin/district-leaderboard'),
  });

  const filteredDistricts = districts
    .filter((d: any) =>
      d.district.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.state || '').toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a: any, b: any) => b.totalScore - a.totalScore);

  const selectedData = districts.find((d: any) => d.district === selectedDistrict);

  const chartData = districts.slice(0, 12).map((d: any) => ({
    name: d.district.length > 12 ? d.district.slice(0, 12) + '..' : d.district,
    fullName: d.district,
    total: d.totalScore,
    avg: d.avgScore,
    count: d.advocates.length,
  }));

  const getRankBadge = (index: number) => {
    if (index === 0) return { bg: '#C5A059', text: '#0a1628', icon: '🥇' };
    if (index === 1) return { bg: '#C0C0C0', text: '#1a202c', icon: '🥈' };
    if (index === 2) return { bg: '#CD7F32', text: '#fff', icon: '🥉' };
    return { bg: '#e2e8f0', text: '#4a5568', icon: '' };
  };

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <div style={cardStyle} className="p-5">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: '#C5A05920' }}>
            <Trophy size={20} style={{ color: '#C5A059' }} />
          </div>
          <div>
            <h3 className="font-bold text-lg" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
              District Activity Leaderboard
            </h3>
            <p className="text-xs text-gray-500">Advocate performance ranked by Activity Score (KTS) across districts</p>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <div style={cardStyle} className="p-4 text-center" data-testid="stat-total-districts">
          <MapPin size={24} className="mx-auto mb-2" style={{ color: '#FF9933' }} />
          <div className="text-2xl font-bold" style={{ color: '#1B2A4A' }}>{districts.length}</div>
          <div className="text-xs text-gray-500">Active Districts</div>
        </div>
        <div style={cardStyle} className="p-4 text-center" data-testid="stat-total-advocates">
          <Scale size={24} className="mx-auto mb-2" style={{ color: '#138808' }} />
          <div className="text-2xl font-bold" style={{ color: '#1B2A4A' }}>{districts.reduce((s: number, d: any) => s + d.advocates.length, 0)}</div>
          <div className="text-xs text-gray-500">Total Advocates</div>
        </div>
        <div style={cardStyle} className="p-4 text-center" data-testid="stat-avg-score">
          <Zap size={24} className="mx-auto mb-2" style={{ color: '#C5A059' }} />
          <div className="text-2xl font-bold" style={{ color: '#1B2A4A' }}>
            {districts.length > 0 ? Math.round(districts.reduce((s: number, d: any) => s + d.totalScore, 0) / districts.reduce((s: number, d: any) => s + d.advocates.length, 0)) : 0}
          </div>
          <div className="text-xs text-gray-500">Avg Activity Score</div>
        </div>
      </div>

      <div style={cardStyle} className="p-4">
        <h3 className="font-bold mb-4 flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
          <BarChart3 size={18} style={{ color: '#FF9933' }} /> District-wise Total Activity Score
        </h3>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 10 }} angle={-35} textAnchor="end" height={60} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#ffffff', border: '1px solid #C5A059', borderRadius: 8, color: '#1B2A4A' }}
                formatter={(value: any, name: string) => [value, name === 'total' ? 'Total Score' : 'Avg Score']}
                labelFormatter={(label: string, payload: any) => payload?.[0]?.payload?.fullName || label}
              />
              <Bar dataKey="total" fill="#C5A059" radius={[4, 4, 0, 0]} name="Total Score" />
              <Bar dataKey="avg" fill="#FF9933" radius={[4, 4, 0, 0]} name="Avg Score" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div style={cardStyle} className="p-4">
            <h3 className="font-bold mb-3 flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
              <MapPin size={16} style={{ color: '#FF9933' }} /> Districts Ranked
            </h3>
            <div className="relative mb-3">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search district or state..."
                className="w-full pl-8 pr-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2"
                style={{ borderColor: '#e2e8f0' }}
                data-testid="input-district-search"
              />
            </div>
            <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
              {filteredDistricts.map((d: any, i: number) => {
                const rank = getRankBadge(i);
                const isSelected = selectedDistrict === d.district;
                return (
                  <button
                    key={d.district}
                    onClick={() => setSelectedDistrict(isSelected ? null : d.district)}
                    className={`w-full flex items-center gap-2.5 p-2.5 rounded-lg text-left transition-all ${isSelected ? 'ring-2' : 'hover:bg-gray-50'}`}
                    style={isSelected ? { background: '#C5A05910', borderColor: '#C5A059', outline: '2px solid #C5A059', outlineOffset: '-2px' } : {}}
                    data-testid={`district-row-${d.district}`}
                  >
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                      style={{ background: rank.bg, color: rank.text }}
                    >
                      {rank.icon || (i + 1)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: '#1B2A4A' }}>{d.district}</div>
                      <div className="text-[10px] text-gray-400">{d.state || 'India'} • {d.advocates.length} advocate{d.advocates.length !== 1 ? 's' : ''}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold flex items-center gap-1" style={{ color: '#C5A059' }}>
                        <Zap size={12} /> {d.totalScore}
                      </div>
                      <div className="text-[10px] text-gray-400">avg {d.avgScore}</div>
                    </div>
                  </button>
                );
              })}
              {filteredDistricts.length === 0 && <p className="text-gray-400 text-sm text-center py-4">No districts found</p>}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          {selectedData ? (
            <div style={cardStyle} className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-lg flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
                    <MapPin size={18} style={{ color: '#FF9933' }} /> {selectedData.district}
                  </h3>
                  <p className="text-xs text-gray-400">{selectedData.state} • {selectedData.advocates.length} advocate{selectedData.advocates.length !== 1 ? 's' : ''} • Total Score: {selectedData.totalScore}</p>
                </div>
                <button onClick={() => setSelectedDistrict(null)} className="text-gray-400 hover:text-gray-600">
                  <X size={18} />
                </button>
              </div>
              <div className="space-y-2">
                {selectedData.advocates.map((adv: any, i: number) => {
                  const rank = getRankBadge(i);
                  return (
                    <div
                      key={adv.id}
                      className="flex items-center gap-3 p-3 rounded-xl transition-all"
                      style={{ background: i < 3 ? `${rank.bg}10` : '#f8fafc', border: i === 0 ? `1px solid ${rank.bg}40` : '1px solid transparent' }}
                      data-testid={`advocate-rank-${i}`}
                    >
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                        style={{ background: rank.bg, color: rank.text }}
                      >
                        {rank.icon || (i + 1)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold" style={{ color: '#1B2A4A' }}>{adv.displayName}</span>
                          {adv.verified && <BadgeCheck size={14} style={{ color: '#138808' }} />}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          {adv.anonId} {adv.practiceAreas ? `• ${adv.practiceAreas}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="flex items-center gap-1 text-sm font-bold" style={{ color: '#C5A059' }}>
                          <Zap size={14} /> {adv.ktsScore}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          Monthly: {adv.ktsMonthlyScore}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 p-3 rounded-lg" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <h4 className="text-xs font-bold mb-2" style={{ color: '#1B2A4A' }}>Activity Score Formula</h4>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600">
                  <div className="flex items-center gap-1"><Check size={10} style={{ color: '#138808' }} /> Daily Login: +5</div>
                  <div className="flex items-center gap-1"><Star size={10} style={{ color: '#C5A059' }} /> Star Rating: x2</div>
                  <div className="flex items-center gap-1"><BadgeCheck size={10} style={{ color: '#138808' }} /> Verification: +30</div>
                  <div className="flex items-center gap-1"><MessageSquare size={10} style={{ color: '#FF9933' }} /> Forum Answer: +3</div>
                  <div className="flex items-center gap-1"><X size={10} style={{ color: '#e53e3e' }} /> Late Response: -10</div>
                  <div className="flex items-center gap-1"><X size={10} style={{ color: '#e53e3e' }} /> Wrong Category: -25</div>
                  <div className="flex items-center gap-1"><X size={10} style={{ color: '#e53e3e' }} /> Fake Rating: -50</div>
                  <div className="flex items-center gap-1"><RefreshCw size={10} style={{ color: '#6b7280' }} /> Monthly Reset: 1st</div>
                </div>
              </div>
            </div>
          ) : (
            <div style={cardStyle} className="p-8 flex flex-col items-center justify-center h-full min-h-[300px]">
              <Trophy size={48} className="mb-3" style={{ color: '#C5A05930' }} />
              <h3 className="font-bold mb-1" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Select a District</h3>
              <p className="text-sm text-gray-400 text-center">Click on any district from the left panel to view advocate rankings and activity score breakdown</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ModerationSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [noteId, setNoteId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [searchQuery]);

  const { data: reportsData, isLoading } = useQuery({
    queryKey: ['admin-reports', page, searchQuery],
    queryFn: () => adminFetch(`/api/admin/reports?page=${page}&limit=30&search=${encodeURIComponent(searchQuery)}`),
  });

  const { reports: reportList = [], total = 0, totalPages = 1 } = reportsData || {};

  const processReport = useMutation({
    mutationFn: ({ id, status, isFake, moderatorNote }: any) =>
      adminFetch(`/api/admin/reports/${id}/process`, { method: 'POST', body: JSON.stringify({ status, isFake, moderatorNote }) }),
    onSuccess: () => { setNoteId(null); setNoteText(''); queryClient.invalidateQueries({ queryKey: ['admin-reports'] }); },
  });

  const deletePost = useMutation({
    mutationFn: (postId: string) => adminFetch(`/api/admin/posts/${postId}`, { method: 'DELETE' }),
    onSuccess: () => { setDeleteConfirm(null); queryClient.invalidateQueries({ queryKey: ['admin-reports'] }); },
  });

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { setSearchQuery(searchInput); setPage(1); } }}
          placeholder="Search by Name / ID / Email... (press Enter)"
          className="w-full pl-10 pr-4 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059]"
          style={{ color: '#1B2A4A' }}
        />
      </div>
      <div style={cardStyle} className="overflow-hidden">
        <div className="overflow-x-auto">
        <table style={{ ...tableStyle, minWidth: '750px' }}>
          <thead>
            <tr style={goldHeaderStyle}>
              {['Post ID', 'Reporter', 'Reason', 'Status', 'Fake?', 'Note', 'Actions'].map(h => (
                <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {reportList.map((r: any, i: number) => (
              <tr key={r.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-report-${i}`}>
                <td className="px-3 py-2 text-xs text-gray-500 font-mono">{(r.postId || '').slice(0, 8)}...</td>
                <td className="px-3 py-2 text-xs text-gray-500 font-mono">{(r.reporterId || '').slice(0, 8)}...</td>
                <td className="px-3 py-2 text-sm text-gray-700">{r.reason}</td>
                <td className="px-3 py-2">
                  <span className={`text-xs px-2 py-0.5 rounded ${r.status === 'resolved' ? 'bg-green-600/20 text-green-600' : 'bg-yellow-600/20 text-yellow-600'}`}>{r.status}</span>
                </td>
                <td className="px-3 py-2">
                  {r.isFake ? <span className="text-xs text-red-500">Yes</span> : <span className="text-xs text-gray-500">No</span>}
                </td>
                <td className="px-3 py-2 text-xs text-gray-500 max-w-[150px] truncate">{r.moderatorNote || '—'}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-1">
                    <button data-testid={`button-resolve-report-${r.id}`} onClick={() => processReport.mutate({ id: r.id, status: 'resolved' })} className="p-1.5 rounded bg-green-600/20 text-green-600 hover:bg-green-600/40" title="Resolve"><Check size={14} /></button>
                    <button data-testid={`button-fake-report-${r.id}`} onClick={() => processReport.mutate({ id: r.id, status: 'resolved', isFake: true })} className="p-1.5 rounded bg-yellow-600/20 text-yellow-600 hover:bg-yellow-600/40" title="Mark Fake"><AlertTriangle size={14} /></button>
                    <button data-testid={`button-note-report-${r.id}`} onClick={() => setNoteId(r.id)} className="p-1.5 rounded bg-blue-600/20 text-blue-600 hover:bg-blue-600/40" title="Add Note"><Edit size={14} /></button>
                    {r.postId && <button data-testid={`button-delete-post-${r.postId}`} onClick={() => setDeleteConfirm(r.postId)} className="p-1.5 rounded bg-red-600/20 text-red-500 hover:bg-red-600/40" title="Delete Post"><Trash2 size={14} /></button>}
                  </div>
                </td>
              </tr>
            ))}
            {reportList.length === 0 && (
              <tr><td colSpan={7} className="text-center py-6 text-gray-500 text-sm">No reports found</td></tr>
            )}
          </tbody>
        </table>
        </div>
        <PaginationBar page={page} totalPages={totalPages} total={total} onPrev={() => setPage(p => p - 1)} onNext={() => setPage(p => p + 1)} />
      </div>

      {noteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md">
            <h3 className="font-bold mb-3" style={{ color: '#1B2A4A' }}>Moderator Note</h3>
            <textarea
              data-testid="input-moderator-note"
              value={noteText}
              onChange={e => setNoteText(e.target.value)}
              placeholder="Enter moderator note..."
              className="w-full p-3 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] mb-3 h-24 resize-none"
              style={{ color: '#1B2A4A' }}
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setNoteId(null); setNoteText(''); }} className="px-4 py-2 rounded-lg text-gray-500 hover:text-gray-700 text-sm">Cancel</button>
              <button data-testid="button-save-note" onClick={() => processReport.mutate({ id: noteId, status: 'resolved', moderatorNote: noteText })} className="px-4 py-2 rounded-lg text-sm font-bold" style={{ background: '#C5A059', color: '#0a1628' }}>Save Note</button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md text-center">
            <AlertTriangle size={40} className="mx-auto mb-3 text-red-500" />
            <h3 className="font-bold mb-2" style={{ color: '#1B2A4A' }}>Delete Post?</h3>
            <p className="text-gray-500 text-sm mb-4">This action cannot be undone.</p>
            <div className="flex gap-2 justify-center">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 rounded-lg text-gray-500 hover:text-gray-700 text-sm">Cancel</button>
              <button data-testid="button-confirm-delete-post" onClick={() => deletePost.mutate(deleteConfirm)} className="px-4 py-2 rounded-lg text-sm font-bold bg-red-600 text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KTSBadgesSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [ktsValue, setKtsValue] = useState('');
  const [bdPage, setBdPage] = useState(1);
  const [bdSearchInput, setBdSearchInput] = useState('');
  const [bdSearchQuery, setBdSearchQuery] = useState('');

  useEffect(() => { setBdPage(1); }, [bdSearchQuery]);

  const { data: allUsers = [] } = useQuery({
    queryKey: ['admin-users-kts'],
    queryFn: () => adminFetch('/api/admin/users?role=advocate'),
  });

  const { data: badgesData } = useQuery({
    queryKey: ['admin-badges', bdPage, bdSearchQuery],
    queryFn: () => adminFetch(`/api/admin/badges?page=${bdPage}&limit=30&search=${encodeURIComponent(bdSearchQuery)}`),
  });

  const { badges: badgeList = [], total: bdTotal = 0, totalPages: bdTotalPages = 1 } = badgesData || {};

  const setKts = useMutation({
    mutationFn: ({ userId, score }: { userId: string; score: number }) =>
      adminFetch(`/api/admin/kts/${userId}`, { method: 'POST', body: JSON.stringify({ score }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['admin-users-kts'] }); setSelectedUser(null); setKtsValue(''); },
  });

  const processBadge = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminFetch(`/api/admin/badges/${id}/process`, { method: 'POST', body: JSON.stringify({ status }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-badges'] }),
  });

  const filteredUsers = allUsers.filter((u: any) =>
    !searchTerm || (u.displayName || '').toLowerCase().includes(searchTerm.toLowerCase()) || (u.advocateId || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div style={cardStyle} className="p-4">
        <h3 className="font-bold mb-3" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>KTS Score Management</h3>
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            data-testid="input-search-advocate-kts"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search advocate by name or ID..."
            className="w-full pl-10 pr-4 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059]"
            style={{ color: '#1B2A4A' }}
          />
        </div>
        <div className="space-y-2 max-h-[300px] overflow-y-auto">
          {filteredUsers.map((u: any, i: number) => (
            <div key={u.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200" data-testid={`kts-advocate-${i}`}>
              <div className="flex-1">
                <p className="text-sm text-gray-700 font-medium">{u.displayName || u.username}</p>
                <p className="text-xs text-gray-500">{u.advocateId || '—'} | KTS: <span className="text-[#C5A059] font-bold">{u.ktsScore || 0}</span></p>
              </div>
              <button
                data-testid={`button-edit-kts-${u.id}`}
                onClick={() => { setSelectedUser(u); setKtsValue(String(u.ktsScore || 0)); }}
                className="p-2 rounded bg-[#C5A059]/10 text-[#C5A059] hover:bg-[#C5A059]/20 transition-colors"
              >
                <Edit size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md">
            <h3 className="font-bold mb-1" style={{ color: '#1B2A4A' }}>Edit KTS Score</h3>
            <p className="text-gray-500 text-sm mb-3">{selectedUser.displayName || selectedUser.username}</p>
            <input
              data-testid="input-kts-score"
              type="number"
              value={ktsValue}
              onChange={e => setKtsValue(e.target.value)}
              className="w-full p-3 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] mb-3"
              style={{ color: '#1B2A4A' }}
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setSelectedUser(null); setKtsValue(''); }} className="px-4 py-2 rounded-lg text-gray-500 hover:text-gray-700 text-sm">Cancel</button>
              <button data-testid="button-save-kts" onClick={() => setKts.mutate({ userId: selectedUser.id, score: Number(ktsValue) })} className="px-4 py-2 rounded-lg text-sm font-bold" style={{ background: '#C5A059', color: '#0a1628' }}>Save</button>
            </div>
          </div>
        </div>
      )}

      <div style={cardStyle} className="p-4 overflow-hidden">
        <div className="flex items-center gap-3 mb-3">
          <h3 className="font-bold" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Badge Requests</h3>
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={bdSearchInput}
              onChange={e => setBdSearchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { setBdSearchQuery(bdSearchInput); setBdPage(1); } }}
              placeholder="Search by Name / ID / Email... (press Enter)"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-white border border-gray-300 text-xs outline-none focus:border-[#C5A059]"
              style={{ color: '#1B2A4A' }}
            />
          </div>
        </div>
        <div className="overflow-x-auto -mx-4 px-4">
          <table style={{ ...tableStyle, minWidth: '600px' }}>
            <thead>
              <tr style={goldHeaderStyle}>
                {['User ID', 'Badge Type', 'Evidence', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {badgeList.map((b: any, i: number) => (
                <tr key={b.id} className={i % 2 === 0 ? 'bg-gray-50' : ''} data-testid={`row-badge-${i}`}>
                  <td className="px-3 py-2 text-xs text-gray-500 font-mono">{(b.userId || '').slice(0, 8)}...</td>
                  <td className="px-3 py-2 text-sm text-gray-700 flex items-center gap-1">
                    {b.badgeType === 'official' && <BadgeCheck size={14} style={{ color: '#C5A059' }} />}
                    {b.badgeType}
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-500 max-w-[200px] truncate">{b.evidence || '—'}</td>
                  <td className="px-3 py-2">
                    <span className={`text-xs px-2 py-0.5 rounded ${b.status === 'approved' ? 'bg-green-600/20 text-green-600' : b.status === 'rejected' ? 'bg-red-600/20 text-red-500' : 'bg-yellow-600/20 text-yellow-600'}`}>{b.status}</span>
                  </td>
                  <td className="px-3 py-2">
                    {b.status === 'pending' && (
                      <div className="flex gap-1">
                        <button data-testid={`button-approve-badge-${b.id}`} onClick={() => processBadge.mutate({ id: b.id, status: 'approved' })} className="p-1.5 rounded bg-green-600/20 text-green-600 hover:bg-green-600/40"><Check size={14} /></button>
                        <button data-testid={`button-reject-badge-${b.id}`} onClick={() => processBadge.mutate({ id: b.id, status: 'rejected' })} className="p-1.5 rounded bg-red-600/20 text-red-500 hover:bg-red-600/40"><X size={14} /></button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {badgeList.length === 0 && (
                <tr><td colSpan={5} className="text-center py-6 text-gray-500 text-sm">No badge requests</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar page={bdPage} totalPages={bdTotalPages} total={bdTotal} onPrev={() => setBdPage(p => p - 1)} onNext={() => setBdPage(p => p + 1)} />
      </div>
    </div>
  );
}

function EditRequestsSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [showReasonDialog, setShowReasonDialog] = useState<{ id: string; action: 'accepted' | 'rejected' } | null>(null);
  const [adminReason, setAdminReason] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => { setPage(1); }, [searchQuery, statusFilter]);

  const { data: requestsData, isLoading } = useQuery({
    queryKey: ['admin-edit-requests', page, searchQuery, statusFilter],
    queryFn: () => adminFetch(`/api/admin/advocate-edit-requests?page=${page}&limit=30&search=${encodeURIComponent(searchQuery)}&status=${statusFilter}`),
  });

  const { requests: requestList = [], total = 0, totalPages = 1 } = requestsData || {};

  const processRequest = async (id: string, status: 'accepted' | 'rejected', reason?: string) => {
    setProcessingId(id);
    try {
      await adminFetch(`/api/admin/advocate-edit-requests/${id}/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminReason: reason || '' }),
      });
      queryClient.invalidateQueries({ queryKey: ['admin-edit-requests'] });
      setShowReasonDialog(null);
      setAdminReason('');
    } catch (e) {
      alert('Error processing request');
    }
    setProcessingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h2 style={{ fontSize: 18, fontWeight: 700, color: '#1A2B47' }}>Advocate Profile Edit Requests</h2>
        <div className="flex gap-2 flex-wrap">
          {['pending', 'accepted', 'rejected'].map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              style={{
                padding: '6px 14px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                border: '1px solid #EDE6D3',
                background: statusFilter === s ? (s === 'pending' ? '#FEF3C7' : s === 'accepted' ? '#D1FAE5' : '#FEE2E2') : '#fff',
                color: statusFilter === s ? (s === 'pending' ? '#92400E' : s === 'accepted' ? '#065F46' : '#991B1B') : '#666',
                cursor: 'pointer',
                textTransform: 'capitalize' as const,
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          value={searchInput}
          onChange={e => setSearchInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { setSearchQuery(searchInput); setPage(1); } }}
          placeholder="Search by Name / ID / Email... (press Enter)"
          className="w-full pl-10 pr-4 py-2 rounded-lg bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059]"
          style={{ color: '#1B2A4A' }}
        />
      </div>

      {isLoading ? (
        <p style={{ color: '#888', fontSize: 14 }}>Loading...</p>
      ) : requestList.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#888' }}>
          <Edit size={36} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
          <p style={{ fontSize: 14 }}>No {statusFilter} edit requests</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {requestList.map((req: any) => (
            <div key={req.id} style={cardStyle} className="p-4 rounded-xl">
              <div className="flex items-center gap-3 mb-3">
                <div style={{
                  width: 36, height: 36, borderRadius: '50%',
                  background: '#EDE6D3', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 14, fontWeight: 700, color: '#B8860B',
                }}>
                  {req.advocate?.displayName?.[0] || req.advocate?.firstName?.[0] || 'A'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate" style={{ color: '#1A2B47' }}>
                    {req.advocate?.displayName || req.advocate?.firstName || 'Unknown'}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {req.advocate?.phone || req.advocate?.email || ''} • Adv ID: {req.advocate?.advocateId || 'N/A'}
                  </p>
                </div>
                <span className="text-[10px] font-bold uppercase px-2 py-1 rounded-md shrink-0" style={{
                  background: req.status === 'pending' ? '#FEF3C7' : req.status === 'accepted' ? '#D1FAE5' : '#FEE2E2',
                  color: req.status === 'pending' ? '#92400E' : req.status === 'accepted' ? '#065F46' : '#991B1B',
                }}>
                  {req.status}
                </span>
              </div>

              <div className="p-3 rounded-lg mb-3 text-sm leading-relaxed" style={{ background: '#F9F6F0', color: '#1A2B47' }}>
                {req.requestText}
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <span className="text-xs text-gray-400">
                  {new Date(req.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>

                {req.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      data-testid={`button-accept-request-${req.id}`}
                      onClick={() => setShowReasonDialog({ id: req.id, action: 'accepted' })}
                      disabled={processingId === req.id}
                      style={{
                        padding: '6px 16px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                        background: '#065F46', color: '#fff', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 4,
                      }}
                    >
                      <Check size={14} /> Accept
                    </button>
                    <button
                      data-testid={`button-reject-request-${req.id}`}
                      onClick={() => setShowReasonDialog({ id: req.id, action: 'rejected' })}
                      disabled={processingId === req.id}
                      style={{
                        padding: '6px 16px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                        background: '#991B1B', color: '#fff', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: 4,
                      }}
                    >
                      <X size={14} /> Reject
                    </button>
                  </div>
                )}

                {req.status !== 'pending' && req.adminReason && (
                  <p className="text-xs text-gray-500 italic">
                    Admin note: {req.adminReason}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar page={page} totalPages={totalPages} total={total} onPrev={() => setPage(p => p - 1)} onNext={() => setPage(p => p + 1)} />

      {showReasonDialog && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.5)',
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24, width: '100%', maxWidth: 420,
          }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1A2B47', marginBottom: 4 }}>
              {showReasonDialog.action === 'accepted' ? 'Accept Request' : 'Reject Request'}
            </h3>
            <p style={{ fontSize: 12, color: '#888', marginBottom: 16 }}>
              {showReasonDialog.action === 'accepted'
                ? 'Add a note (optional) — advocate will be notified'
                : 'Provide a reason for rejection — advocate will see this'}
            </p>
            <textarea
              data-testid="input-admin-reason"
              value={adminReason}
              onChange={e => setAdminReason(e.target.value)}
              placeholder={showReasonDialog.action === 'accepted' ? 'Admin will contact you shortly...' : 'Reason for rejection...'}
              rows={3}
              style={{
                width: '100%', padding: 12, borderRadius: 8, border: '1px solid #EDE6D3',
                fontSize: 13, resize: 'none', marginBottom: 16,
              }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => { setShowReasonDialog(null); setAdminReason(''); }}
                style={{
                  flex: 1, padding: '10px 0', borderRadius: 8, fontSize: 13, fontWeight: 700,
                  border: '1px solid #EDE6D3', background: '#fff', color: '#1A2B47', cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                data-testid="button-confirm-process"
                onClick={() => processRequest(showReasonDialog.id, showReasonDialog.action, adminReason)}
                disabled={processingId !== null || (showReasonDialog.action === 'rejected' && !adminReason.trim())}
                style={{
                  flex: 1, padding: '10px 0', borderRadius: 8, fontSize: 13, fontWeight: 700,
                  border: 'none', cursor: 'pointer',
                  background: showReasonDialog.action === 'accepted' ? '#065F46' : '#991B1B',
                  color: '#fff',
                  opacity: (showReasonDialog.action === 'rejected' && !adminReason.trim()) ? 0.4 : 1,
                }}
              >
                {processingId ? 'Processing...' : showReasonDialog.action === 'accepted' ? 'Confirm Accept' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AIUsageLimitsCard({ configs, updateConfig }: { configs: any[]; updateConfig: any }) {
  const getConfigVal = (key: string, defaultVal: string) => {
    const found = configs.find((c: any) => c.key === key);
    return found?.value || defaultVal;
  };

  const [guestAiLimit, setGuestAiLimit] = useState(getConfigVal('guest_ai_limit', '50'));
  const [memberDailyLimit, setMemberDailyLimit] = useState(getConfigVal('member_daily_limit', '20'));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setGuestAiLimit(getConfigVal('guest_ai_limit', '50'));
    setMemberDailyLimit(getConfigVal('member_daily_limit', '20'));
  }, [configs]);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await updateConfig.mutateAsync({ key: 'guest_ai_limit', value: guestAiLimit, label: 'Guest AI Lifetime Limit', category: 'limits' });
      await updateConfig.mutateAsync({ key: 'member_daily_limit', value: memberDailyLimit, label: 'Member Daily AI Limit', category: 'limits' });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {}
    setSaving(false);
  };

  return (
    <div
      className="p-4 overflow-hidden"
      style={{ background: '#1A2B47', border: '1px solid #2A3F5F', borderRadius: '12px' }}
    >
      <h3 className="font-bold mb-4 flex items-center gap-2 text-sm" style={{ color: '#C5A059', fontFamily: 'Playfair Display, serif' }}>
        <Zap size={16} style={{ color: '#C5A059' }} />
        AI Usage Limits
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: '#ffffff' }}>
            Guest AI Lifetime Limit
          </label>
          <input
            type="number"
            value={guestAiLimit}
            onChange={(e) => setGuestAiLimit(e.target.value)}
            min={0}
            className="w-full px-3 py-2 rounded-lg text-sm font-mono outline-none"
            style={{ background: '#121212', border: '1px solid #2A3F5F', color: '#ffffff' }}
            data-testid="input-guest-ai-limit"
          />
          <span className="text-[10px] mt-1 block" style={{ color: '#9CA3AF' }}>Max AI queries for guest users (lifetime)</span>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: '#ffffff' }}>
            Member Daily AI Limit
          </label>
          <input
            type="number"
            value={memberDailyLimit}
            onChange={(e) => setMemberDailyLimit(e.target.value)}
            min={0}
            className="w-full px-3 py-2 rounded-lg text-sm font-mono outline-none"
            style={{ background: '#121212', border: '1px solid #2A3F5F', color: '#ffffff' }}
            data-testid="input-member-daily-limit"
          />
          <span className="text-[10px] mt-1 block" style={{ color: '#9CA3AF' }}>Max AI queries per day for registered members</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
          style={{ background: '#C5A059', color: '#0a1628' }}
          data-testid="button-save-ai-limits"
        >
          {saving ? 'Saving...' : 'Save AI Limits'}
        </button>
        {saved && (
          <span className="text-xs flex items-center gap-1" style={{ color: '#4ADE80' }}>
            <Check size={14} /> Saved
          </span>
        )}
      </div>
    </div>
  );
}

function SettingsSection({ adminFetch, queryClient, userId }: { adminFetch: any; queryClient: any; userId: string }) {
  const { data: configs = [], isLoading } = useQuery({
    queryKey: ['admin-config'],
    queryFn: () => adminFetch('/api/admin/config'),
  });

  const updateConfig = useMutation({
    mutationFn: ({ key, value, label, category }: any) =>
      adminFetch('/api/admin/config', { method: 'POST', body: JSON.stringify({ key, value, label, category }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-config'] });
      queryClient.invalidateQueries({ queryKey: ['theme-config'] });
    },
  });

  const seedMutation = useMutation({
    mutationFn: () => adminFetch('/api/admin/seed', { method: 'POST', body: JSON.stringify({ userId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-config'] }),
  });

  const categories = ['rewards', 'limits', 'finance', 'kts'];
  const limitsConfig = configs.filter((c: any) => c.category === 'limits');

  if (isLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <CategoryModeCard adminFetch={adminFetch} />
        <VerificationModeCard configs={configs} updateConfig={updateConfig} />
      </div>

      {limitsConfig.length > 0 && (
        <div style={cardStyle} className="p-4 overflow-hidden">
          <h3 className="font-bold mb-3 flex items-center gap-2 text-xs" style={{ color: '#1B2A4A' }}>
            <Shield size={14} className="text-[#C5A059]" />
            Guest Usage Limits
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {limitsConfig.map((c: any) => (
              <div key={c.key} className="flex items-center gap-2 bg-gray-50/50 p-1.5 rounded-lg border border-gray-100">
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-gray-600 font-medium truncate">{c.label || c.key}</div>
                  <input 
                    type="number" 
                    defaultValue={c.value}
                    onBlur={(e) => updateConfig.mutate({ key: c.key, value: e.target.value, label: c.label, category: c.category })}
                    className="px-1.5 py-0.5 rounded bg-white border border-gray-300 text-[10px] outline-none w-24 font-mono"
                    style={{ color: '#1B2A4A' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <AIUsageLimitsCard configs={configs} updateConfig={updateConfig} />

      <ThemeSettingsPanel configs={configs} updateConfig={updateConfig} adminFetch={adminFetch} queryClient={queryClient} />

      {categories.map(cat => {
        const catConfigs = configs.filter((c: any) => c.category === cat);
        if (catConfigs.length === 0) return null;
        return (
          <div key={cat} style={cardStyle} className="p-4 overflow-hidden">
            <h3 className="text-[#C5A059] font-bold mb-3 capitalize text-xs flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif' }}>
              <Settings size={12} /> {cat}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {catConfigs.map((cfg: any) => (
                <ConfigRowInline key={cfg.id || cfg.key} config={cfg} onSave={(value: string) => updateConfig.mutate({ key: cfg.key, value, label: cfg.label, category: cfg.category })} />
              ))}
            </div>
          </div>
        );
      })}

      <div className="flex gap-2">
        <button
          data-testid="button-seed-configs"
          onClick={() => seedMutation.mutate()}
          disabled={seedMutation.isPending}
          className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
          style={{ background: '#C5A059', color: '#0a1628' }}
        >
          {seedMutation.isPending ? 'Seeding...' : 'Seed Defaults'}
        </button>
        <button
          data-testid="button-refresh-configs"
          onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-config'] })}
          className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:text-[#1B2A4A] bg-gray-100 flex items-center gap-2"
        >
          <RefreshCw size={12} /> Refresh
        </button>
      </div>

      {configs.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <Settings size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">No system configs found.</p>
        </div>
      )}
    </div>
  );
}

const THEME_KEYS = [
  { key: 'theme_light_bg', label: 'Light Mode — Background', defaultVal: '#FFFFFF' },
  { key: 'theme_light_text', label: 'Light Mode — Text', defaultVal: '#1A2B47' },
  { key: 'theme_light_card', label: 'Light Mode — Card', defaultVal: '#FFFFFF' },
  { key: 'theme_light_accent', label: 'Light Mode — Accent', defaultVal: '#C5A059' },
  { key: 'theme_light_border', label: 'Light Mode — Border', defaultVal: '#E5E7EB' },
  { key: 'theme_dark_bg', label: 'Dark Mode — Background', defaultVal: '#121212' },
  { key: 'theme_dark_text', label: 'Dark Mode — Text', defaultVal: '#F2F2F2' },
  { key: 'theme_dark_card', label: 'Dark Mode — Card', defaultVal: '#1A2B47' },
  { key: 'theme_dark_accent', label: 'Dark Mode — Accent', defaultVal: '#C5A059' },
  { key: 'theme_dark_border', label: 'Dark Mode — Border', defaultVal: '#2A3F5F' },
];

function ThemeSettingsPanel({ configs, updateConfig, adminFetch, queryClient }: { configs: any[]; updateConfig: any; adminFetch: any; queryClient: any }) {
  const themeConfigs = configs.filter((c: any) => c.category === 'theme');
  const getVal = (key: string) => {
    const found = themeConfigs.find((c: any) => c.key === key);
    return found?.value || THEME_KEYS.find(t => t.key === key)?.defaultVal || '#000000';
  };

  const [colors, setColors] = useState<Record<string, string>>({});
  const [isSavingAll, setIsSavingAll] = useState(false);

  useEffect(() => {
    const initial: Record<string, string> = {};
    THEME_KEYS.forEach(tk => { initial[tk.key] = getVal(tk.key); });
    setColors(initial);
  }, [configs]);

  const handleSave = (key: string) => {
    const tk = THEME_KEYS.find(t => t.key === key);
    updateConfig.mutate({ key, value: colors[key], label: tk?.label || key, category: 'theme' });
  };

  const handleSaveAll = async () => {
    setIsSavingAll(true);
    try {
      for (const tk of THEME_KEYS) {
        await adminFetch('/api/admin/config', {
          method: 'POST',
          body: JSON.stringify({ key: tk.key, value: colors[tk.key] || tk.defaultVal, label: tk.label, category: 'theme' }),
        });
      }
      queryClient.invalidateQueries({ queryKey: ['admin-config'] });
      queryClient.invalidateQueries({ queryKey: ['theme-config'] });
    } catch (e) {}
    setIsSavingAll(false);
  };

  return (
    <div style={cardStyle} className="p-4 overflow-hidden">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">
        <h3 className="text-[#C5A059] font-bold text-xs flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif' }}>
          <Eye size={14} /> Theme Settings
        </h3>
        <button
          data-testid="button-save-all-theme"
          onClick={handleSaveAll}
          disabled={isSavingAll || updateConfig.isPending}
          className="px-3 py-1 rounded-lg text-[10px] font-bold transition-all disabled:opacity-50"
          style={{ background: '#C5A059', color: '#0a1628' }}
        >
          {isSavingAll ? 'Saving...' : 'Save All Colors'}
        </button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <h4 className="text-gray-400 text-[10px] font-bold uppercase tracking-wider border-b border-gray-100 pb-1">Light Mode</h4>
          <div className="grid grid-cols-1 gap-2">
            {THEME_KEYS.filter(t => t.key.includes('light')).map(tk => (
              <ThemeColorRow
                key={tk.key}
                label={tk.label.replace('Light Mode — ', '')}
                colorKey={tk.key}
                value={colors[tk.key] || tk.defaultVal}
                onChange={(val) => setColors(prev => ({ ...prev, [tk.key]: val }))}
                onSave={() => handleSave(tk.key)}
              />
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <h4 className="text-gray-400 text-[10px] font-bold uppercase tracking-wider border-b border-gray-100 pb-1">Dark Mode</h4>
          <div className="grid grid-cols-1 gap-2">
            {THEME_KEYS.filter(t => t.key.includes('dark')).map(tk => (
              <ThemeColorRow
                key={tk.key}
                label={tk.label.replace('Dark Mode — ', '')}
                colorKey={tk.key}
                value={colors[tk.key] || tk.defaultVal}
                onChange={(val) => setColors(prev => ({ ...prev, [tk.key]: val }))}
                onSave={() => handleSave(tk.key)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 p-2 rounded-lg" style={{ background: 'rgba(212,175,55,0.05)', border: '1px solid rgba(212,175,55,0.1)' }}>
        <div className="flex gap-2 items-center">
          <div className="text-[10px] text-gray-400 font-bold uppercase">Preview:</div>
          <div className="flex gap-2">
            <div className="flex items-center gap-1">
              <div className="w-8 h-5 rounded border border-gray-200" style={{ background: colors.theme_light_bg || '#F5F1E6' }}></div>
              <span className="text-[8px] text-gray-400 uppercase">Light</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-8 h-5 rounded border border-gray-200" style={{ background: colors.theme_dark_bg || '#1A2332' }}></div>
              <span className="text-[8px] text-gray-400 uppercase">Dark</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ThemeColorRow({ label, colorKey, value, onChange, onSave }: { label: string; colorKey: string; value: string; onChange: (v: string) => void; onSave: () => void }) {
  return (
    <div className="flex items-center gap-2 bg-gray-50/50 p-1.5 rounded-lg border border-gray-100">
      <input
        data-testid={`color-${colorKey}`}
        type="color"
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-6 h-6 rounded cursor-pointer border border-gray-200 bg-transparent shrink-0"
      />
      <div className="flex-1 min-w-0">
        <div className="text-[10px] text-gray-600 font-medium truncate">{label}</div>
        <input
          data-testid={`input-${colorKey}`}
          value={value}
          onChange={e => onChange(e.target.value)}
          className="px-1.5 py-0.5 rounded bg-white border border-gray-300 text-[10px] outline-none w-16 font-mono"
          style={{ color: '#1B2A4A' }}
        />
      </div>
      <button
        data-testid={`button-save-${colorKey}`}
        onClick={onSave}
        className="px-2 py-0.5 rounded text-[9px] font-bold shrink-0"
        style={{ background: '#C5A059', color: '#0a1628' }}
      >
        Save
      </button>
    </div>
  );
}

function ConfigRowInline({ config, onSave }: { config: any; onSave: (value: string) => void }) {
  const [value, setValue] = useState(config.value);
  return (
    <div className="flex items-center gap-2 bg-gray-50/50 p-1.5 rounded-lg border border-gray-100">
      <div className="flex-1 min-w-0">
        <div className="text-[10px] text-gray-600 font-medium truncate">{config.label || config.key}</div>
        <input
          data-testid={`input-setting-${config.key}`}
          value={value}
          onChange={e => setValue(e.target.value)}
          className="px-1.5 py-0.5 rounded bg-white border border-gray-300 text-[10px] outline-none w-24 font-mono"
          style={{ color: '#1B2A4A' }}
        />
      </div>
      <button
        data-testid={`button-save-setting-${config.key}`}
        onClick={() => onSave(value)}
        className="px-2 py-0.5 rounded text-[9px] font-bold shrink-0"
        style={{ background: '#C5A059', color: '#0a1628' }}
      >
        Save
      </button>
    </div>
  );
}

function VerificationModeCard({ configs, updateConfig }: { configs: any[]; updateConfig: any }) {
  const currentConfig = configs.find((c: any) => c.key === 'verification_mode');
  const currentMode = currentConfig?.value || 'manual';

  return (
    <div style={cardStyle} className="p-3">
      <h3 className="font-bold mb-0.5 text-sm" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
        Advocate Verification
      </h3>
      <p className="text-[9px] text-gray-400 mb-2">Registration verification mode</p>
      <div className="flex items-center gap-3 p-2 rounded-lg bg-gray-50 border border-gray-200">
        <span className={`text-[11px] font-medium ${currentMode === 'manual' ? 'text-[#C5A059]' : 'text-gray-400'}`}>Manual</span>
        <button
          data-testid="toggle-verification-mode"
          onClick={() => updateConfig.mutate({
            key: 'verification_mode',
            value: currentMode === 'manual' ? 'ai' : 'manual',
            label: 'Verification Mode',
            category: 'general',
          })}
          disabled={updateConfig.isPending}
          className="relative w-10 h-5 rounded-full transition-all duration-200 disabled:opacity-50"
          style={{ background: currentMode === 'ai' ? '#C5A059' : '#1B2A4A' }}
        >
          <span
            className="absolute top-0.5 w-4 h-4 rounded-full transition-all duration-200"
            style={{ background: currentMode === 'ai' ? '#0a1628' : '#C5A059', left: currentMode === 'ai' ? '22px' : '2px' }}
          />
        </button>
        <span className={`text-[11px] font-medium ${currentMode === 'ai' ? 'text-[#C5A059]' : 'text-gray-400'}`}>AI</span>
      </div>
    </div>
  );
}

function CategoryModeCard({ adminFetch }: { adminFetch: any }) {
  const queryClient = useQueryClient();

  const { data: modeData, isLoading } = useQuery({
    queryKey: ['admin-category-mode'],
    queryFn: () => adminFetch('/api/admin/category-mode'),
  });

  const toggleMutation = useMutation({
    mutationFn: (mode: 'system' | 'ai') => adminFetch('/api/admin/category-mode', { method: 'POST', body: JSON.stringify({ mode }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-category-mode'] }),
  });

  const currentMode = modeData?.mode || 'system';

  return (
    <div style={cardStyle} className="p-3">
      <h3 className="font-bold mb-0.5 text-sm" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>Category Logic</h3>
      <p className="text-[9px] text-gray-400 mb-2">Advocate matching logic</p>
      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="flex items-center gap-3 p-2 rounded-lg bg-gray-50 border border-gray-200">
          <span className={`text-[11px] font-medium ${currentMode === 'system' ? 'text-[#C5A059]' : 'text-gray-400'}`}>System</span>
          <button
            data-testid="toggle-category-mode"
            onClick={() => toggleMutation.mutate(currentMode === 'system' ? 'ai' : 'system')}
            disabled={toggleMutation.isPending}
            className="relative w-10 h-5 rounded-full transition-all duration-200 disabled:opacity-50"
            style={{ background: currentMode === 'ai' ? '#C5A059' : '#1B2A4A' }}
          >
            <span
              className="absolute top-0.5 w-4 h-4 rounded-full transition-all duration-200"
              style={{ background: currentMode === 'ai' ? '#0a1628' : '#C5A059', left: currentMode === 'ai' ? '22px' : '2px' }}
            />
          </button>
          <span className={`text-[11px] font-medium ${currentMode === 'ai' ? 'text-[#C5A059]' : 'text-gray-400'}`}>AI (Gemini)</span>
        </div>
      )}
    </div>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <RefreshCw size={24} className="animate-spin" style={{ color: '#C5A059' }} />
    </div>
  );
}
