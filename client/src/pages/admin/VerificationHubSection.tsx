import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Shield, Users, Check, X, Ban, BadgeCheck, ChevronLeft, ChevronRight,
  Scale, User, Eye, AlertTriangle, RefreshCw, Loader2, ZoomIn, ZoomOut, Download
} from 'lucide-react';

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

type Tab = 'advocate' | 'user';

export default function VerificationHubSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [tab, setTab] = useState<Tab>('advocate');
  const [page, setPage] = useState(1);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [viewingPhoto, setViewingPhoto] = useState<{ url: string; name: string; type: 'bci' | 'profile' } | null>(null);
  const [loadingBci, setLoadingBci] = useState<string | null>(null);
  const [photoZoom, setPhotoZoom] = useState(1);
  const LIMIT = 30;

  const { data, isLoading, isFetching } = useQuery<{ requests: any[]; total: number; totalPages: number }>({
    queryKey: ['admin-verification', tab, page],
    queryFn: () => adminFetch(`/api/admin/verification-requests?type=${tab}&page=${page}&limit=${LIMIT}`),
    placeholderData: (prev: any) => prev,
  });

  const requests = data?.requests || [];
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;

  const approveMutation = useMutation({
    mutationFn: (userId: string) => adminFetch(`/api/admin/advocates/${userId}/approve`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-verification'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) =>
      adminFetch(`/api/admin/advocates/${userId}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),
    onSuccess: () => {
      setRejectId(null);
      setRejectReason('');
      queryClient.invalidateQueries({ queryKey: ['admin-verification'] });
    },
  });

  const banMutation = useMutation({
    mutationFn: (userId: string) =>
      adminFetch(`/api/admin/users/${userId}/blacklist`, { method: 'POST', body: JSON.stringify({ blacklisted: true }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-verification'] }),
  });

  const handleTabChange = (newTab: Tab) => {
    setTab(newTab);
    setPage(1);
  };

  const handleViewBciPhoto = async (userId: string, name: string) => {
    setLoadingBci(userId);
    try {
      const d = await adminFetch(`/api/admin/advocates/${userId}/bci-photo`);
      if (d.bciPhotoUrl) {
        setPhotoZoom(1);
        setViewingPhoto({ url: d.bciPhotoUrl, name, type: 'bci' });
      }
    } catch {}
    setLoadingBci(null);
  };

  const handleViewProfilePhoto = (url: string, name: string) => {
    setPhotoZoom(1);
    setViewingPhoto({ url, name, type: 'profile' });
  };

  const handleDownloadPhoto = () => {
    if (!viewingPhoto) return;
    const mimeMatch = viewingPhoto.url.match(/^data:image\/(\w+);/);
    const ext = mimeMatch ? mimeMatch[1] : 'png';
    const link = document.createElement('a');
    link.href = viewingPhoto.url;
    link.download = `${viewingPhoto.type === 'bci' ? 'BCI' : 'Profile'}_${viewingPhoto.name.replace(/\s+/g, '_')}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Shield size={20} style={{ color: '#C5A059' }} />
        <h2 className="text-lg font-bold" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
          Verification Hub
        </h2>
      </div>

      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => handleTabChange('advocate')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${
            tab === 'advocate' ? 'text-[#0a1628]' : 'text-gray-600 hover:text-[#1B2A4A] bg-gray-100'
          }`}
          style={tab === 'advocate' ? { background: '#C5A059' } : {}}
        >
          <Scale size={14} />
          Advocates
        </button>
        <button
          onClick={() => handleTabChange('user')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${
            tab === 'user' ? 'text-[#0a1628]' : 'text-gray-600 hover:text-[#1B2A4A] bg-gray-100'
          }`}
          style={tab === 'user' ? { background: '#C5A059' } : {}}
        >
          <Users size={14} />
          Users
        </button>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-gray-500">
            {total} total request{total !== 1 ? 's' : ''}
          </span>
          {isFetching && <RefreshCw size={14} className="animate-spin text-gray-400" />}
        </div>
      </div>

      <div style={cardStyle} className="overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw size={24} className="animate-spin" style={{ color: '#C5A059' }} />
          </div>
        ) : requests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <BadgeCheck size={40} className="mb-3 opacity-40" />
            <p className="text-sm">No pending {tab === 'advocate' ? 'advocate' : 'user'} verification requests</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table style={{ ...tableStyle, minWidth: tab === 'advocate' ? '900px' : '700px' }}>
                <thead>
                  <tr style={goldHeaderStyle}>
                    {tab === 'advocate' ? (
                      <>
                        <th className="px-3 py-2 text-left text-xs font-bold w-8">#</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Photo</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Name</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Phone</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">City</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Bar Council ID</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">BCI Document</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">KTS</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Registered</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Actions</th>
                      </>
                    ) : (
                      <>
                        <th className="px-3 py-2 text-left text-xs font-bold w-8">#</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Photo</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Name</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Phone</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">State</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">District</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Pincode</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Profile</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Registered</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Actions</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {requests.map((u: any, i: number) => {
                    const rowNum = (page - 1) * LIMIT + i + 1;
                    return (
                      <tr key={u.id} className={i % 2 === 0 ? 'bg-gray-50' : ''}>
                        <td className="px-3 py-2 text-xs text-gray-400">{rowNum}</td>
                        <td className="px-3 py-2">
                          {u.profilePhotoUrl ? (
                            <button
                              onClick={() => handleViewProfilePhoto(u.profilePhotoUrl, u.displayName || 'User')}
                              className="relative group"
                            >
                              <img
                                src={u.profilePhotoUrl}
                                alt={u.displayName || ''}
                                className="w-10 h-10 rounded-full object-cover border-2 border-[#C5A059]/30 cursor-pointer hover:border-[#C5A059] transition-colors"
                                onError={(e) => {
                                  const img = e.target as HTMLImageElement;
                                  const parent = img.parentElement;
                                  if (parent) {
                                    parent.innerHTML = '';
                                    const fallback = document.createElement('div');
                                    fallback.className = 'w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center';
                                    fallback.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-gray-400"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
                                    parent.replaceWith(fallback);
                                  }
                                }}
                              />
                              <div className="absolute inset-0 bg-black/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <ZoomIn size={14} className="text-white" />
                              </div>
                            </button>
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                              <User size={16} className="text-gray-400" />
                            </div>
                          )}
                        </td>
                        {tab === 'advocate' ? (
                          <>
                            <td className="px-3 py-2 text-sm text-gray-700 font-medium">{u.displayName || '—'}</td>
                            <td className="px-3 py-2 text-sm text-gray-500">{u.phone || '—'}</td>
                            <td className="px-3 py-2 text-sm text-gray-500">{u.city || '—'}</td>
                            <td className="px-3 py-2 text-sm text-gray-500">
                              {u.barCouncilId || <span className="text-yellow-600 text-xs">Not submitted</span>}
                            </td>
                            <td className="px-3 py-2">
                              {u.hasBciPhoto ? (
                                <button
                                  className="px-2.5 py-1.5 text-xs bg-[#C5A059]/20 text-[#C5A059] rounded-lg hover:bg-[#C5A059]/40 transition-colors flex items-center gap-1.5 font-medium"
                                  onClick={() => handleViewBciPhoto(u.id, u.displayName || 'Advocate')}
                                  disabled={loadingBci === u.id}
                                >
                                  {loadingBci === u.id ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <Eye size={12} />
                                  )}
                                  {loadingBci === u.id ? 'Loading...' : 'View Doc'}
                                </button>
                              ) : (
                                <span className="text-gray-400 text-[10px]">No document</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-sm font-bold" style={{ color: '#C5A059' }}>{u.ktsScore || 0}</td>
                            <td className="px-3 py-2 text-xs text-gray-400">
                              {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex gap-1">
                                <button
                                  onClick={() => approveMutation.mutate(u.id)}
                                  disabled={approveMutation.isPending}
                                  className="p-1.5 rounded-lg bg-green-600/20 text-green-600 hover:bg-green-600/40 transition-colors"
                                  title="Approve"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  onClick={() => setRejectId(u.id)}
                                  className="p-1.5 rounded-lg bg-red-600/20 text-red-500 hover:bg-red-600/40 transition-colors"
                                  title="Reject"
                                >
                                  <X size={14} />
                                </button>
                                <button
                                  onClick={() => banMutation.mutate(u.id)}
                                  className="p-1.5 rounded-lg bg-red-900/20 text-red-500 hover:bg-red-900/40 transition-colors"
                                  title="Ban"
                                >
                                  <Ban size={14} />
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-3 py-2 text-sm text-gray-700 font-medium">
                              {u.displayName || '—'}
                              {u.firstName && (
                                <span className="text-xs text-gray-400 ml-1">({u.firstName})</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-sm text-gray-500">{u.phone || '—'}</td>
                            <td className="px-3 py-2 text-sm text-gray-500">{u.profileState || '—'}</td>
                            <td className="px-3 py-2 text-sm text-gray-500">{u.profileDistrict || '—'}</td>
                            <td className="px-3 py-2 text-sm text-gray-500">{u.pincode || '—'}</td>
                            <td className="px-3 py-2">
                              {u.profileCompleted ? (
                                <span className="flex items-center gap-1 text-green-600 text-xs"><BadgeCheck size={14} /> Complete</span>
                              ) : (
                                <span className="text-yellow-600 text-xs flex items-center gap-1"><AlertTriangle size={12} /> Incomplete</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-xs text-gray-400">
                              {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex gap-1">
                                <button
                                  onClick={() => banMutation.mutate(u.id)}
                                  className="p-1.5 rounded-lg bg-red-900/20 text-red-500 hover:bg-red-900/40 transition-colors"
                                  title="Ban User"
                                >
                                  <Ban size={14} />
                                </button>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
              <span className="text-xs text-gray-500">
                Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-sm font-medium transition-all border ${
                    page <= 1
                      ? 'text-gray-300 border-gray-200 cursor-not-allowed'
                      : 'text-[#1B2A4A] border-[#C5A059]/30 hover:bg-[#C5A059]/10'
                  }`}
                >
                  <ChevronLeft size={14} />
                  Previous
                </button>
                <span className="text-sm font-medium" style={{ color: '#1B2A4A' }}>
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-sm font-medium transition-all border ${
                    page >= totalPages
                      ? 'text-gray-300 border-gray-200 cursor-not-allowed'
                      : 'text-[#1B2A4A] border-[#C5A059]/30 hover:bg-[#C5A059]/10'
                  }`}
                >
                  Next
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md">
            <h3 className="font-bold mb-3" style={{ color: '#1B2A4A' }}>Reject Reason</h3>
            <input
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Enter reason for rejection..."
              className="w-full p-3 rounded-xl bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] mb-3"
              style={{ color: '#1B2A4A' }}
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { setRejectId(null); setRejectReason(''); }}
                className="px-4 py-2 rounded-xl text-gray-500 hover:text-gray-700 transition-colors text-sm"
              >
                Cancel
              </button>
              <button
                onClick={() => rejectMutation.mutate({ userId: rejectId, reason: rejectReason })}
                disabled={rejectMutation.isPending}
                className="px-4 py-2 rounded-xl text-sm font-bold"
                style={{ background: '#C5A059', color: '#0a1628' }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingPhoto && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80"
          onClick={() => setViewingPhoto(null)}
        >
          <div
            className="relative bg-white rounded-2xl overflow-hidden max-w-[90vw] max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
              <div>
                <h3 className="text-sm font-bold" style={{ color: '#1B2A4A' }}>
                  {viewingPhoto.type === 'bci' ? 'BCI Document' : 'Profile Photo'} — {viewingPhoto.name}
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  {viewingPhoto.type === 'bci' ? 'Bar Council ID / Enrollment Certificate' : 'Advocate Profile Photo'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPhotoZoom(z => Math.max(0.5, z - 0.25))}
                  className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut size={14} className="text-gray-600" />
                </button>
                <span className="text-xs text-gray-500 font-medium w-10 text-center">{Math.round(photoZoom * 100)}%</span>
                <button
                  onClick={() => setPhotoZoom(z => Math.min(3, z + 0.25))}
                  className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn size={14} className="text-gray-600" />
                </button>
                <button
                  onClick={handleDownloadPhoto}
                  className="p-1.5 rounded-lg bg-[#C5A059]/20 hover:bg-[#C5A059]/40 transition-colors ml-1"
                  title="Download"
                >
                  <Download size={14} className="text-[#C5A059]" />
                </button>
                <button
                  onClick={() => setViewingPhoto(null)}
                  className="p-1.5 rounded-lg bg-red-100 hover:bg-red-200 transition-colors ml-1"
                  title="Close"
                >
                  <X size={14} className="text-red-500" />
                </button>
              </div>
            </div>
            <div className="overflow-auto p-4 bg-gray-100 flex items-center justify-center" style={{ minWidth: '300px', minHeight: '300px', maxHeight: '75vh' }}>
              <img
                src={viewingPhoto.url}
                alt={viewingPhoto.name}
                className="rounded-lg transition-transform duration-200"
                style={{
                  transform: `scale(${photoZoom})`,
                  transformOrigin: 'center center',
                  maxWidth: viewingPhoto.type === 'bci' ? '600px' : '300px',
                  maxHeight: '70vh',
                  objectFit: 'contain',
                }}
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  img.style.display = 'none';
                  const errDiv = document.createElement('div');
                  errDiv.className = 'flex flex-col items-center justify-center py-12 text-gray-400';
                  errDiv.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mb-3 text-red-300"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg><p class="text-sm font-medium text-red-400">Image load failed</p><p class="text-xs text-gray-400 mt-1">Document could not be displayed</p>';
                  img.parentElement?.appendChild(errDiv);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
