import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  MessageSquare, Trash2, AlertTriangle, Check, ChevronLeft, ChevronRight,
  Eye, EyeOff, Flag, Shield, Bell, RefreshCw, X, Users, Filter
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

type Tab = 'posts' | 'shadow-banned';

function highlightBannedWords(text: string, flaggedWords: string | null): React.ReactNode {
  if (!flaggedWords || !text) return text;
  const words = flaggedWords.split(',').map(w => w.trim()).filter(Boolean);
  if (words.length === 0) return text;
  const pattern = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = text.split(pattern);
  return parts.map((part, i) => {
    if (words.some(w => w.toLowerCase() === part.toLowerCase())) {
      return <span key={i} className="px-1 py-0.5 rounded font-bold" style={{ background: '#fee2e2', color: '#dc2626' }}>{part}</span>;
    }
    return part;
  });
}

export default function ForumManagerSection({ adminFetch, queryClient }: { adminFetch: any; queryClient: any }) {
  const [tab, setTab] = useState<Tab>('posts');
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<string>('all');
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'post' | 'reply'; id: string; postId?: string } | null>(null);
  const [warnTarget, setWarnTarget] = useState<{ userId: string; postId?: string; name?: string } | null>(null);
  const [warnReason, setWarnReason] = useState('');
  const [confirmResult, setConfirmResult] = useState<string | null>(null);
  const LIMIT = 30;

  const { data: postsData, isLoading, isFetching } = useQuery<{ posts: any[]; total: number; totalPages: number }>({
    queryKey: ['admin-forum-posts', page, filter],
    queryFn: () => adminFetch(`/api/admin/forum/posts?page=${page}&limit=${LIMIT}${filter === 'flagged' ? '&filter=flagged' : ''}`),
    placeholderData: (prev: any) => prev,
  });

  const posts = postsData?.posts || [];
  const total = postsData?.total || 0;
  const totalPages = postsData?.totalPages || 1;

  const { data: shadowBannedUsers = [], isLoading: loadingSB } = useQuery<any[]>({
    queryKey: ['admin-shadow-banned'],
    queryFn: () => adminFetch('/api/admin/forum/shadow-banned'),
    enabled: tab === 'shadow-banned',
  });

  const { data: replies = [], isLoading: loadingReplies } = useQuery<any[]>({
    queryKey: ['admin-forum-replies', expandedPost],
    queryFn: () => adminFetch(`/api/admin/forum/posts/${expandedPost}/replies`),
    enabled: !!expandedPost,
  });

  const deletePostMutation = useMutation({
    mutationFn: (postId: string) => adminFetch(`/api/admin/posts/${postId}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-forum-posts'] });
    },
  });

  const deleteReplyMutation = useMutation({
    mutationFn: (replyId: string) => adminFetch(`/api/admin/forum/replies/${replyId}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-forum-replies'] });
      queryClient.invalidateQueries({ queryKey: ['admin-forum-posts'] });
    },
  });

  const warnMutation = useMutation({
    mutationFn: ({ userId, postId, reason }: { userId: string; postId?: string; reason: string }) =>
      adminFetch(`/api/admin/forum/warn/${userId}`, { method: 'POST', body: JSON.stringify({ postId, reason }) }),
    onSuccess: () => {
      setWarnTarget(null);
      setWarnReason('');
      setConfirmResult('Warning notification sent successfully');
      setTimeout(() => setConfirmResult(null), 3000);
    },
  });

  const shadowBanMutation = useMutation({
    mutationFn: (userId: string) => adminFetch(`/api/admin/forum/shadow-ban/${userId}`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-forum-posts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-shadow-banned'] });
      setConfirmResult('User shadow banned');
      setTimeout(() => setConfirmResult(null), 3000);
    },
  });

  const unbanMutation = useMutation({
    mutationFn: (userId: string) => adminFetch(`/api/admin/forum/shadow-unban/${userId}`, { method: 'POST' }),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['admin-shadow-banned'] });
      queryClient.invalidateQueries({ queryKey: ['admin-forum-posts'] });
      setConfirmResult(data?.notificationSent ? 'User unbanned — notification delivered' : 'User unbanned');
      setTimeout(() => setConfirmResult(null), 3000);
    },
  });

  const handleTabChange = (t: Tab) => { setTab(t); setPage(1); };
  const handleFilterChange = (f: string) => { setFilter(f); setPage(1); };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <MessageSquare size={20} style={{ color: '#C5A059' }} />
        <h2 className="text-lg font-bold" style={{ fontFamily: 'Playfair Display, serif', color: '#1B2A4A' }}>
          Forum Manager
        </h2>
        {confirmResult && (
          <div className="ml-auto flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium" style={{ background: '#C5A059', color: '#0a1628' }}>
            <Check size={14} />
            {confirmResult}
          </div>
        )}
      </div>

      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => handleTabChange('posts')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === 'posts' ? 'text-[#0a1628]' : 'text-gray-600 hover:text-[#1B2A4A] bg-gray-100'}`}
          style={tab === 'posts' ? { background: '#C5A059' } : {}}
        >
          <MessageSquare size={14} />
          All Posts
        </button>
        <button
          onClick={() => handleTabChange('shadow-banned')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === 'shadow-banned' ? 'text-[#0a1628]' : 'text-gray-600 hover:text-[#1B2A4A] bg-gray-100'}`}
          style={tab === 'shadow-banned' ? { background: '#C5A059' } : {}}
        >
          <EyeOff size={14} />
          Shadow Banned
        </button>
      </div>

      {tab === 'posts' && (
        <>
          <div className="flex gap-2 flex-wrap items-center">
            <Filter size={14} className="text-gray-400" />
            {['all', 'flagged'].map(f => (
              <button
                key={f}
                onClick={() => handleFilterChange(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${filter === f ? 'text-white' : 'text-gray-500 bg-gray-100 hover:bg-gray-200'}`}
                style={filter === f ? { background: '#1B2A4A' } : {}}
              >
                {f === 'all' ? 'All Posts' : 'Flagged Only'}
              </button>
            ))}
            <span className="ml-auto text-xs text-gray-400">
              {total} post{total !== 1 ? 's' : ''} {filter === 'flagged' ? '(flagged)' : ''}
            </span>
            {isFetching && <RefreshCw size={14} className="animate-spin text-gray-400" />}
          </div>

          <div style={cardStyle} className="overflow-hidden">
            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <RefreshCw size={24} className="animate-spin" style={{ color: '#C5A059' }} />
              </div>
            ) : posts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <MessageSquare size={40} className="mb-3 opacity-40" />
                <p className="text-sm">No forum posts found</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '900px' }}>
                    <thead>
                      <tr style={goldHeaderStyle}>
                        <th className="px-3 py-2 text-left text-xs font-bold w-8">#</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Content</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Author</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Category</th>
                        <th className="px-3 py-2 text-left text-xs font-bold w-16">Likes</th>
                        <th className="px-3 py-2 text-left text-xs font-bold w-16">Replies</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Status</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Date</th>
                        <th className="px-3 py-2 text-left text-xs font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {posts.map((p: any, i: number) => {
                        const rowNum = (page - 1) * LIMIT + i + 1;
                        const isShadowBannedAuthor = p.author?.isShadowBanned;
                        return (
                          <React.Fragment key={p.id}>
                            <tr
                              className={`transition-colors ${p.isFlagged ? '' : (i % 2 === 0 ? 'bg-gray-50' : '')}`}
                              style={p.isFlagged ? { background: '#fef2f2' } : {}}
                            >
                              <td className="px-3 py-2 text-xs text-gray-400">{rowNum}</td>
                              <td className="px-3 py-2 text-sm max-w-[300px]">
                                {p.title && (
                                  <div className="font-medium mb-0.5" style={{ color: '#1B2A4A' }}>
                                    {p.isFlagged ? highlightBannedWords(p.title, p.flaggedWords) : p.title}
                                  </div>
                                )}
                                <div className="text-gray-600 text-xs line-clamp-2">
                                  {p.isFlagged ? highlightBannedWords(p.content, p.flaggedWords) : p.content}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-sm">
                                <div className="flex items-center gap-1">
                                  <span className="text-gray-700">{p.author?.displayName || 'Anonymous'}</span>
                                  {isShadowBannedAuthor && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: '#1B2A4A', color: '#C5A059' }}>
                                      <EyeOff size={10} /> SB
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-gray-100 text-gray-600">
                                  {p.category || 'general'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-sm text-center font-medium" style={{ color: '#C5A059' }}>{p.upvotes || 0}</td>
                              <td className="px-3 py-2 text-sm text-center text-gray-600">
                                <button
                                  onClick={() => setExpandedPost(expandedPost === p.id ? null : p.id)}
                                  className="flex items-center gap-1 hover:text-[#1B2A4A] transition-colors mx-auto"
                                >
                                  {p.replyCount || 0}
                                  <Eye size={12} />
                                </button>
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex flex-col gap-1">
                                  {p.isFlagged && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: '#fee2e2', color: '#dc2626' }}>
                                      <Flag size={10} /> Flagged
                                    </span>
                                  )}
                                  {isShadowBannedAuthor && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: '#1B2A4A', color: '#C5A059' }}>
                                      <EyeOff size={10} /> Hidden
                                    </span>
                                  )}
                                  {!p.isFlagged && !isShadowBannedAuthor && (
                                    <span className="text-[10px] text-green-600">Clean</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-xs text-gray-400 whitespace-nowrap">
                                {p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex gap-1">
                                  <button
                                    onClick={() => setDeleteTarget({ type: 'post', id: p.id })}
                                    className="p-1.5 rounded-lg bg-red-600/20 text-red-500 hover:bg-red-600/40 transition-colors"
                                    title="Delete Post"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                  {p.author?.id && (
                                    <>
                                      <button
                                        onClick={() => setWarnTarget({ userId: p.author.id, postId: p.id, name: p.author.displayName })}
                                        className="p-1.5 rounded-lg bg-yellow-500/20 text-yellow-600 hover:bg-yellow-500/40 transition-colors"
                                        title="Issue Warning"
                                      >
                                        <Bell size={14} />
                                      </button>
                                      {!isShadowBannedAuthor && (
                                        <button
                                          onClick={() => shadowBanMutation.mutate(p.author.id)}
                                          className="p-1.5 rounded-lg transition-colors"
                                          style={{ background: 'rgba(26,43,71,0.15)', color: '#1B2A4A' }}
                                          title="Shadow Ban"
                                        >
                                          <EyeOff size={14} />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                            {expandedPost === p.id && (
                              <tr>
                                <td colSpan={9} className="px-6 py-3" style={{ background: '#f8fafc' }}>
                                  <div className="text-xs font-bold mb-2" style={{ color: '#1B2A4A' }}>
                                    Replies ({replies.length})
                                  </div>
                                  {loadingReplies ? (
                                    <div className="flex items-center gap-2 text-gray-400 text-xs py-2">
                                      <RefreshCw size={12} className="animate-spin" /> Loading...
                                    </div>
                                  ) : replies.length === 0 ? (
                                    <p className="text-xs text-gray-400">No replies yet</p>
                                  ) : (
                                    <div className="space-y-2 max-h-[200px] overflow-y-auto">
                                      {replies.map((r: any) => (
                                        <div
                                          key={r.id}
                                          className="flex items-start gap-3 p-2 rounded-xl"
                                          style={r.isFlagged ? { background: '#fef2f2' } : { background: '#ffffff', border: '1px solid #e8ecf1' }}
                                        >
                                          <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-0.5">
                                              <span className="text-xs font-medium text-gray-700">
                                                {r.author?.displayName || 'Anonymous'}
                                              </span>
                                              {r.isAdvocate && (
                                                <span className="px-1 py-0.5 rounded text-[9px] font-bold" style={{ background: '#C5A059', color: '#0a1628' }}>ADV</span>
                                              )}
                                              {r.isFlagged && (
                                                <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-bold" style={{ background: '#fee2e2', color: '#dc2626' }}>
                                                  <Flag size={8} /> Flagged
                                                </span>
                                              )}
                                              {r.author?.isShadowBanned && (
                                                <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-bold" style={{ background: '#1B2A4A', color: '#C5A059' }}>
                                                  <EyeOff size={8} /> SB
                                                </span>
                                              )}
                                            </div>
                                            <p className="text-xs text-gray-600">
                                              {r.isFlagged ? highlightBannedWords(r.content, r.flaggedWords) : r.content}
                                            </p>
                                          </div>
                                          <div className="flex gap-1 shrink-0">
                                            <button
                                              onClick={() => setDeleteTarget({ type: 'reply', id: r.id, postId: p.id })}
                                              className="p-1 rounded bg-red-600/20 text-red-500 hover:bg-red-600/40 transition-colors"
                                              title="Delete Reply"
                                            >
                                              <Trash2 size={12} />
                                            </button>
                                            {r.userId && (
                                              <button
                                                onClick={() => setWarnTarget({ userId: r.userId, postId: p.id, name: r.author?.displayName })}
                                                className="p-1 rounded bg-yellow-500/20 text-yellow-600 hover:bg-yellow-500/40 transition-colors"
                                                title="Warn User"
                                              >
                                                <Bell size={12} />
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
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
                        page <= 1 ? 'text-gray-300 border-gray-200 cursor-not-allowed' : 'text-[#1B2A4A] border-[#C5A059]/30 hover:bg-[#C5A059]/10'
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
                        page >= totalPages ? 'text-gray-300 border-gray-200 cursor-not-allowed' : 'text-[#1B2A4A] border-[#C5A059]/30 hover:bg-[#C5A059]/10'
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
        </>
      )}

      {tab === 'shadow-banned' && (
        <div style={cardStyle} className="overflow-hidden">
          {loadingSB ? (
            <div className="flex items-center justify-center py-16">
              <RefreshCw size={24} className="animate-spin" style={{ color: '#C5A059' }} />
            </div>
          ) : shadowBannedUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Shield size={40} className="mb-3 opacity-40" />
              <p className="text-sm">No shadow banned users</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '600px' }}>
                <thead>
                  <tr style={goldHeaderStyle}>
                    <th className="px-3 py-2 text-left text-xs font-bold">#</th>
                    <th className="px-3 py-2 text-left text-xs font-bold">Name</th>
                    <th className="px-3 py-2 text-left text-xs font-bold">Phone</th>
                    <th className="px-3 py-2 text-left text-xs font-bold">Role</th>
                    <th className="px-3 py-2 text-left text-xs font-bold">Registered</th>
                    <th className="px-3 py-2 text-left text-xs font-bold">Status</th>
                    <th className="px-3 py-2 text-left text-xs font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shadowBannedUsers.map((u: any, i: number) => (
                    <tr key={u.id} className={i % 2 === 0 ? 'bg-gray-50' : ''}>
                      <td className="px-3 py-2 text-xs text-gray-400">{i + 1}</td>
                      <td className="px-3 py-2 text-sm text-gray-700 font-medium">{u.displayName || '—'}</td>
                      <td className="px-3 py-2 text-sm text-gray-500">{u.phone || '—'}</td>
                      <td className="px-3 py-2">
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-medium bg-gray-100 text-gray-600 capitalize">{u.role}</span>
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-400">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) : '—'}
                      </td>
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: '#1B2A4A', color: '#C5A059' }}>
                          <EyeOff size={10} /> Shadow Banned
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <button
                          onClick={() => unbanMutation.mutate(u.id)}
                          disabled={unbanMutation.isPending}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all hover:opacity-80"
                          style={{ background: '#C5A059', color: '#0a1628' }}
                        >
                          <Eye size={12} />
                          Unban
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md text-center">
            <AlertTriangle size={40} className="mx-auto mb-3 text-red-500" />
            <h3 className="font-bold mb-2" style={{ color: '#1B2A4A' }}>
              Delete {deleteTarget.type === 'post' ? 'Post' : 'Reply'}?
            </h3>
            <p className="text-gray-500 text-sm mb-4">This action cannot be undone.</p>
            <div className="flex gap-2 justify-center">
              <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-xl text-gray-500 hover:text-gray-700 text-sm">
                Cancel
              </button>
              <button
                onClick={() => {
                  if (deleteTarget.type === 'post') deletePostMutation.mutate(deleteTarget.id);
                  else deleteReplyMutation.mutate(deleteTarget.id);
                }}
                disabled={deletePostMutation.isPending || deleteReplyMutation.isPending}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {warnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div style={cardStyle} className="p-6 w-full max-w-md">
            <div className="flex items-center gap-2 mb-3">
              <Bell size={20} style={{ color: '#C5A059' }} />
              <h3 className="font-bold" style={{ color: '#1B2A4A' }}>Issue Warning</h3>
            </div>
            <p className="text-sm text-gray-500 mb-3">
              Send a warning to <span className="font-bold text-gray-700">{warnTarget.name || 'this user'}</span>
            </p>
            <textarea
              value={warnReason}
              onChange={e => setWarnReason(e.target.value)}
              placeholder="Warning reason (optional - default message will be sent if empty)..."
              className="w-full p-3 rounded-xl bg-white border border-gray-300 text-sm outline-none focus:border-[#C5A059] mb-3 h-20 resize-none"
              style={{ color: '#1B2A4A' }}
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setWarnTarget(null); setWarnReason(''); }} className="px-4 py-2 rounded-xl text-gray-500 hover:text-gray-700 text-sm">
                Cancel
              </button>
              <button
                onClick={() => warnMutation.mutate({ userId: warnTarget.userId, postId: warnTarget.postId, reason: warnReason })}
                disabled={warnMutation.isPending}
                className="px-4 py-2 rounded-xl text-sm font-bold"
                style={{ background: '#C5A059', color: '#0a1628' }}
              >
                Send Warning
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
