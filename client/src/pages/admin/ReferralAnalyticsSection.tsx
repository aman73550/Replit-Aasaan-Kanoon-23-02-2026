import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users, TrendingUp, Shield, AlertTriangle, ChevronLeft, ChevronRight,
  Eye, Phone, Award, Clock, Wifi, Smartphone, Check, X, Loader2
} from 'lucide-react';

interface Props {
  adminFetch: (url: string, options?: any) => Promise<any>;
  queryClient: ReturnType<typeof useQueryClient>;
}

type DateRange = 'today' | '7d' | 'month' | 'all';
type Tab = 'leaderboard' | 'verification';

export default function ReferralAnalyticsSection({ adminFetch, queryClient }: Props) {
  const [tab, setTab] = useState<Tab>('leaderboard');
  const [range, setRange] = useState<DateRange>('all');
  const [lbPage, setLbPage] = useState(1);
  const [vPage, setVPage] = useState(1);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const [expandedWithdrawal, setExpandedWithdrawal] = useState<string | null>(null);
  const PER_PAGE = 30;

  const { data: lbData, isLoading: lbLoading } = useQuery({
    queryKey: ['admin-referral-leaderboard', range, lbPage],
    queryFn: () => adminFetch(`/api/admin/referrals/leaderboard?range=${range}&page=${lbPage}&limit=${PER_PAGE}`),
  });

  const { data: vData, isLoading: vLoading } = useQuery({
    queryKey: ['admin-withdrawal-verification', vPage],
    queryFn: () => adminFetch(`/api/admin/withdrawals/verification?page=${vPage}&limit=${PER_PAGE}`),
    enabled: tab === 'verification',
  });

  const { data: userReferrals, isLoading: userRefLoading } = useQuery({
    queryKey: ['admin-referrals-user', expandedUser],
    queryFn: () => adminFetch(`/api/admin/referrals/user/${expandedUser}`),
    enabled: !!expandedUser,
  });

  const processMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason?: string }) =>
      adminFetch(`/api/admin/withdrawals/${id}/process`, {
        method: 'POST',
        body: JSON.stringify({ status, reason }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-withdrawal-verification'] });
    },
  });

  const totalLbPages = Math.ceil((lbData?.total || 0) / PER_PAGE);
  const totalVPages = Math.ceil((vData?.total || 0) / PER_PAGE);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 border-b-2 border-gray-100">
        {[
          { key: 'leaderboard' as Tab, label: 'Referral Leaderboard', icon: <TrendingUp size={16} /> },
          { key: 'verification' as Tab, label: 'Withdrawal Verification', icon: <Shield size={16} /> },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 -mb-[2px] transition-all ${
              tab === t.key
                ? 'border-[#C5A059] text-[#1A2B47]'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'leaderboard' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mr-2">Filter:</span>
            {[
              { key: 'today' as DateRange, label: 'Today' },
              { key: '7d' as DateRange, label: '7 Days' },
              { key: 'month' as DateRange, label: 'This Month' },
              { key: 'all' as DateRange, label: 'All Time' },
            ].map(f => (
              <button
                key={f.key}
                onClick={() => { setRange(f.key); setLbPage(1); }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  range === f.key
                    ? 'bg-[#1A2B47] text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {lbLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-[#C5A059]" />
            </div>
          ) : (
            <>
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-[#1A2B47]">
                      <th className="text-left px-4 py-3 text-xs font-bold text-white uppercase tracking-wider">#</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-white uppercase tracking-wider">User</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-white uppercase tracking-wider">Phone</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-white uppercase tracking-wider">Referral Code</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-white uppercase tracking-wider">Type</th>
                      <th className="text-right px-4 py-3 text-xs font-bold text-white uppercase tracking-wider">Referrals</th>
                      <th className="text-center px-4 py-3 text-xs font-bold text-white uppercase tracking-wider">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(lbData?.leaderboard || []).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-12 text-gray-400 text-sm">No referral data found for this period.</td>
                      </tr>
                    ) : (
                      (lbData?.leaderboard || []).map((item: any, idx: number) => {
                        const rank = (lbPage - 1) * PER_PAGE + idx + 1;
                        const isTop3 = rank <= 3;
                        return (
                          <React.Fragment key={item.user?.id || idx}>
                            <tr className={`border-b border-gray-100 hover:bg-gray-50 transition-colors ${isTop3 ? 'bg-[#C5A059]/5' : ''}`}>
                              <td className="px-4 py-3">
                                {isTop3 ? (
                                  <div className="w-7 h-7 rounded-full bg-[#C5A059] flex items-center justify-center">
                                    <span className="text-white text-xs font-black">{rank}</span>
                                  </div>
                                ) : (
                                  <span className="text-sm font-bold text-gray-500">{rank}</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-sm font-bold text-[#1A2B47]">{item.user?.displayName || 'Unknown'}</span>
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-sm text-gray-600">{item.user?.phone || '—'}</span>
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-xs font-mono font-bold bg-[#1A2B47]/10 text-[#1A2B47] px-2 py-1 rounded-lg">{item.user?.referralCode || '—'}</span>
                              </td>
                              <td className="px-4 py-3">
                                <span className={`text-xs font-bold px-2 py-1 rounded-lg ${item.user?.isAdvocate ? 'bg-[#C5A059]/10 text-[#C5A059]' : 'bg-blue-50 text-blue-600'}`}>
                                  {item.user?.isAdvocate ? 'Advocate' : 'Customer'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span className="text-lg font-black text-[#1A2B47]">{item.referralCount}</span>
                              </td>
                              <td className="px-4 py-3 text-center">
                                <button
                                  onClick={() => setExpandedUser(expandedUser === item.user?.id ? null : item.user?.id)}
                                  className="p-2 rounded-xl hover:bg-[#1A2B47]/10 transition-colors"
                                >
                                  <Eye size={16} className="text-[#1A2B47]" />
                                </button>
                              </td>
                            </tr>
                            {expandedUser === item.user?.id && (
                              <tr>
                                <td colSpan={7} className="px-4 py-4 bg-gray-50">
                                  <ReferralDetailPanel
                                    data={userReferrals}
                                    loading={userRefLoading}
                                  />
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalLbPages > 1 && (
                <Pagination page={lbPage} totalPages={totalLbPages} onChange={setLbPage} />
              )}
            </>
          )}
        </div>
      )}

      {tab === 'verification' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-3 rounded-xl bg-[#C5A059]/10 border border-[#C5A059]/20">
            <Shield size={16} className="text-[#C5A059]" />
            <span className="text-xs font-bold text-[#1A2B47]">Pending withdrawal requests with fraud detection analysis</span>
          </div>

          {vLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-[#C5A059]" />
            </div>
          ) : (
            <>
              {(vData?.withdrawals || []).length === 0 ? (
                <div className="text-center py-12 text-gray-400 text-sm border border-gray-200 rounded-xl">No pending withdrawal requests.</div>
              ) : (
                <div className="space-y-4">
                  {(vData?.withdrawals || []).map((wr: any) => (
                    <WithdrawalCard
                      key={wr.id}
                      wr={wr}
                      expanded={expandedWithdrawal === wr.id}
                      onToggle={() => setExpandedWithdrawal(expandedWithdrawal === wr.id ? null : wr.id)}
                      onProcess={(status, reason) => processMutation.mutate({ id: wr.id, status, reason })}
                      processing={processMutation.isPending}
                    />
                  ))}
                </div>
              )}

              {totalVPages > 1 && (
                <Pagination page={vPage} totalPages={totalVPages} onChange={setVPage} />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ReferralDetailPanel({ data, loading }: { data: any; loading: boolean }) {
  if (loading) return (
    <div className="flex items-center justify-center py-8">
      <Loader2 className="w-5 h-5 animate-spin text-[#C5A059]" />
    </div>
  );

  const refs = data?.referrals || [];
  const fraudFlags = data?.fraudFlags || { redFlags: [], yellowFlags: [] };
  const hasFlags = fraudFlags.redFlags.length > 0 || fraudFlags.yellowFlags.length > 0;

  return (
    <div className="space-y-3">
      {hasFlags && (
        <div className="space-y-2">
          {fraudFlags.redFlags.map((f: any, i: number) => (
            <div key={`red-${i}`} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200">
              <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center shrink-0">
                <AlertTriangle size={12} className="text-white" />
              </div>
              <Smartphone size={14} className="text-red-600" />
              <span className="text-xs font-bold text-red-700">RED FLAG:</span>
              <span className="text-xs text-red-600">{f.reason}</span>
              <span className="text-[10px] font-mono text-red-400 ml-auto">ID: {f.deviceId?.slice(0, 12)}...</span>
            </div>
          ))}
          {fraudFlags.yellowFlags.map((f: any, i: number) => (
            <div key={`yellow-${i}`} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-yellow-50 border border-yellow-200">
              <div className="w-5 h-5 rounded-full bg-yellow-500 flex items-center justify-center shrink-0">
                <AlertTriangle size={12} className="text-white" />
              </div>
              <Wifi size={14} className="text-yellow-600" />
              <span className="text-xs font-bold text-yellow-700">YELLOW FLAG:</span>
              <span className="text-xs text-yellow-600">{f.reason}</span>
              <span className="text-[10px] font-mono text-yellow-400 ml-auto">IP: {f.ipAddress}</span>
            </div>
          ))}
        </div>
      )}

      {refs.length === 0 ? (
        <div className="text-center py-6 text-gray-400 text-xs">No referrals found for this user.</div>
      ) : (
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-[#1A2B47]/5">
                <th className="text-left px-3 py-2 text-[10px] font-bold text-gray-500 uppercase">Referred User</th>
                <th className="text-left px-3 py-2 text-[10px] font-bold text-gray-500 uppercase">Phone</th>
                <th className="text-left px-3 py-2 text-[10px] font-bold text-gray-500 uppercase">Joined</th>
                <th className="text-center px-3 py-2 text-[10px] font-bold text-gray-500 uppercase">Status</th>
                <th className="text-left px-3 py-2 text-[10px] font-bold text-gray-500 uppercase">Device ID</th>
                <th className="text-left px-3 py-2 text-[10px] font-bold text-gray-500 uppercase">IP</th>
              </tr>
            </thead>
            <tbody>
              {refs.map((ref: any) => (
                <tr key={ref.id} className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
                  <td className="px-3 py-2 text-xs font-bold text-[#1A2B47]">{ref.referee?.displayName || 'Unknown'}</td>
                  <td className="px-3 py-2 text-xs text-gray-600">{ref.referee?.phone || '—'}</td>
                  <td className="px-3 py-2 text-xs text-gray-500">{ref.referee?.createdAt ? new Date(ref.referee.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                  <td className="px-3 py-2 text-center">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                      ref.referee?.isActive
                        ? 'bg-green-100 text-green-700 border border-green-200'
                        : 'bg-red-100 text-red-600 border border-red-200'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${ref.referee?.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
                      {ref.referee?.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-[10px] font-mono text-gray-400">{ref.deviceId ? ref.deviceId.slice(0, 12) + '...' : '—'}</td>
                  <td className="px-3 py-2 text-[10px] font-mono text-gray-400">{ref.ipAddress || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function WithdrawalCard({ wr, expanded, onToggle, onProcess, processing }: {
  wr: any;
  expanded: boolean;
  onToggle: () => void;
  onProcess: (status: string, reason?: string) => void;
  processing: boolean;
}) {
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const hasRedFlags = (wr.fraudFlags?.redFlags || []).length > 0;
  const hasYellowFlags = (wr.fraudFlags?.yellowFlags || []).length > 0;
  const totalRefs = (wr.referrals || []).length;
  const activeRefs = (wr.referrals || []).filter((r: any) => r.referee?.isActive).length;
  const inactiveRefs = totalRefs - activeRefs;

  return (
    <div className={`border rounded-xl overflow-hidden ${hasRedFlags ? 'border-red-300 bg-red-50/30' : hasYellowFlags ? 'border-yellow-300 bg-yellow-50/30' : 'border-gray-200'}`}>
      <div className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-sm font-black text-[#1A2B47]">{wr.user?.displayName || 'Unknown'}</span>
              <span className="text-xs text-gray-500">{wr.user?.phone || ''}</span>
              {wr.user?.referralCode && (
                <span className="text-[10px] font-mono font-bold bg-[#1A2B47]/10 text-[#1A2B47] px-2 py-0.5 rounded-lg">{wr.user.referralCode}</span>
              )}
            </div>
            <div className="flex items-center gap-4 mt-2 flex-wrap">
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Amount:</span>
                <span className="text-sm font-black text-[#1A2B47]">{wr.amount} AK</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Balance:</span>
                <span className="text-sm font-bold text-gray-600">{wr.user?.withdrawableBalance || 0} AK</span>
              </div>
              <div className="flex items-center gap-1">
                <Users size={12} className="text-gray-400" />
                <span className="text-xs text-gray-500">Referrals: <strong className="text-[#1A2B47]">{totalRefs}</strong></span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-green-600 font-bold">{activeRefs} Active</span>
                <span className="text-xs text-gray-400">/</span>
                <span className="text-xs text-red-500 font-bold">{inactiveRefs} Inactive</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock size={12} className="text-gray-400" />
                <span className="text-xs text-gray-500">{wr.createdAt ? new Date(wr.createdAt).toLocaleDateString('en-IN') : '—'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasRedFlags && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-red-100 border border-red-200">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-[10px] font-black text-red-700">RED</span>
              </div>
            )}
            {hasYellowFlags && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-yellow-100 border border-yellow-200">
                <div className="w-3 h-3 rounded-full bg-yellow-500" />
                <span className="text-[10px] font-black text-yellow-700">YELLOW</span>
              </div>
            )}
            <button onClick={onToggle} className="p-2 rounded-xl hover:bg-[#1A2B47]/10 transition-colors">
              <Eye size={16} className="text-[#1A2B47]" />
            </button>
          </div>
        </div>

        {!showReject && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-200">
            <button
              onClick={() => onProcess('approved')}
              disabled={processing}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-green-600 text-white text-xs font-bold hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              <Check size={14} />
              Approve
            </button>
            <button
              onClick={() => setShowReject(true)}
              disabled={processing}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-bold hover:bg-red-600 transition-colors disabled:opacity-50"
            >
              <X size={14} />
              Reject
            </button>
          </div>
        )}

        {showReject && (
          <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
            <input
              type="text"
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Rejection reason..."
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#C5A059] bg-white"
            />
            <div className="flex items-center gap-2">
              <button
                onClick={() => { onProcess('rejected', rejectReason); setShowReject(false); setRejectReason(''); }}
                disabled={processing || !rejectReason.trim()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-bold hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                Confirm Reject
              </button>
              <button
                onClick={() => { setShowReject(false); setRejectReason(''); }}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {expanded && (
        <div className="border-t border-gray-200 p-4 bg-white">
          <h4 className="text-xs font-black text-[#1A2B47] uppercase tracking-wider mb-3">Referred Users Detail</h4>
          <ReferralDetailPanel
            data={{ referrals: wr.referrals, fraudFlags: wr.fraudFlags }}
            loading={false}
          />
        </div>
      )}
    </div>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  return (
    <div className="flex items-center justify-between pt-4">
      <span className="text-xs text-gray-500">
        Page <strong className="text-[#1A2B47]">{page}</strong> of <strong className="text-[#1A2B47]">{totalPages}</strong>
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-gray-200 text-[#1A2B47] hover:bg-gray-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={14} />
          Previous
        </button>
        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-gray-200 text-[#1A2B47] hover:bg-gray-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
