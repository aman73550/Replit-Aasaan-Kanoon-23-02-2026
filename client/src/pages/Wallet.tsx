import { Layout } from "@/components/Layout";
import { Lock, Wallet as WalletIcon, ArrowLeft, Zap, Gift, Clock, ArrowDownRight, ArrowUpRight, Banknote, Copy, Check, Share2, IndianRupee, AlertTriangle, X, CreditCard, Sparkles, HelpCircle } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface TransactionData {
  id: string;
  txnId?: string;
  type: string;
  amount: number;
  description: string;
  walletType: string;
  status?: string;
  createdAt: string;
}

interface WalletData {
  lockedCredits: number;
  withdrawableBalance: number;
  totalBalance: number;
  lockedEntries: { id: string; amount: number; source: string; expiresAt: string }[];
}

export default function MyWallet() {
  const { mode, user, refreshUser } = useAppStore();
  const [, setLocation] = useLocation();
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [upiId, setUpiId] = useState("");
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseSuccess, setPurchaseSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const queryClient = useQueryClient();

  const isAdvocate = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';

  useEffect(() => {
    if (mode === 'user') refreshUser();
  }, [mode]);

  const { data: walletData } = useQuery<WalletData>({
    queryKey: [`/api/wallet/${user?.id}`],
    enabled: !!user?.id,
  });

  const { data: transactions = [] } = useQuery<TransactionData[]>({
    queryKey: [`/api/transactions/${user?.id}`],
    enabled: !!user?.id,
  });

  const lockedCredits = walletData?.lockedCredits ?? user?.lockedCredits ?? 0;
  const withdrawable = walletData?.withdrawableBalance ?? user?.withdrawableBalance ?? 0;
  const canWithdraw = withdrawable >= 500;

  const nearestExpiry = walletData?.lockedEntries?.[0]?.expiresAt;
  const expiryMonths = nearestExpiry ? Math.max(0, Math.ceil((new Date(nearestExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30))) : null;

  const handlePurchase = async (pack: 'customer' | 'advocate') => {
    if (!user?.id) return;
    setPurchaseLoading(true);
    try {
      await apiRequest('POST', '/api/wallet/purchase', {
        userId: user.id,
        pack,
      });
      setPurchaseSuccess(true);
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: [`/api/wallet/${user.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/transactions/${user.id}`] });
      setTimeout(() => {
        setPurchaseSuccess(false);
        setShowRechargeModal(false);
      }, 2000);
    } catch (e: any) {
      alert(e.message || "Purchase failed");
    }
    setPurchaseLoading(false);
  };

  const handleWithdraw = async () => {
    if (!user?.id || !upiId.trim()) return;
    setWithdrawLoading(true);
    try {
      await apiRequest('POST', '/api/wallet/withdraw', {
        userId: user.id,
        amount: withdrawable,
        upiId: upiId.trim(),
      });
      setWithdrawSuccess(true);
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: [`/api/wallet/${user.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/transactions/${user.id}`] });
      setTimeout(() => {
        setWithdrawSuccess(false);
        setShowWithdrawModal(false);
        setUpiId("");
      }, 2000);
    } catch (e: any) {
      alert(e.message || "Withdrawal request failed");
    }
    setWithdrawLoading(false);
  };

  const handleCopyReferral = () => {
    if (user?.referralCode) {
      navigator.clipboard.writeText(user.referralCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (mode !== 'user' || !user) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
          <WalletIcon size={48} className="text-gray-300" />
          <p className="text-gray-500 text-sm">Login karein apna wallet dekhne ke liye</p>
          <button
            data-testid="button-wallet-login"
            onClick={() => setLocation('/login')}
            className="px-6 py-3 rounded-xl bg-[#B08A3E] text-white font-bold text-sm active:scale-95 transition-transform"
          >
            Login Karein
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-5 pb-6">
        <div className="flex items-center gap-3 mt-2">
          <button data-testid="button-wallet-back" onClick={() => setLocation('/accounts')} className="w-9 h-9 rounded-full bg-white dark:bg-[#1A2B47] flex items-center justify-center active:scale-95 transition-transform">
            <ArrowLeft size={18} className="text-[#1A2B47]" />
          </button>
          <h2 className="text-xl font-bold text-[#1A2B47]" style={{ fontFamily: 'sans-serif' }} data-testid="text-wallet-title">My AK Wallet</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 items-stretch">
          <div
            className="animate-slideUp p-4 rounded-2xl bg-[#1A2B47] relative overflow-hidden flex flex-col justify-between h-full"
            data-testid="card-locked-balance"
          >
            <div>
              <div className="absolute -right-4 -top-4 w-20 h-20 bg-[#C5A059]/10 rounded-full blur-2xl" />
              <div className="flex items-center gap-1.5 mb-3">
                <Lock size={14} className="text-[#C5A059]" />
                <span className="text-[10px] font-bold text-[#C5A059] uppercase tracking-wider">Locked Balance</span>
              </div>
              <p className="text-3xl font-bold text-white mb-1" data-testid="text-locked-credits">{lockedCredits} <span className="text-sm font-normal text-gray-300">AK</span></p>
              {expiryMonths !== null && (
                <div className="flex items-center gap-1 mt-1">
                  <Clock size={10} className="text-gray-400" />
                  <span className="text-[9px] text-gray-400">Expires in {expiryMonths} months</span>
                </div>
              )}
            </div>
            <button
              data-testid="button-recharge-locked"
              onClick={() => setShowRechargeModal(true)}
              className="mt-4 w-full py-2.5 rounded-xl bg-[#C5A059] text-[#1A2B47] font-bold text-[11px] active:scale-95 transition-transform flex items-center justify-center gap-1.5"
            >
              <Sparkles size={12} />
              Recharge Now
            </button>
          </div>

          <div
            className="animate-slideUp p-4 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] relative overflow-hidden flex flex-col justify-between h-full"
            data-testid="card-withdrawable-balance"
          >
            <div>
              <div className="absolute -right-4 -top-4 w-20 h-20 bg-green-100 rounded-full blur-2xl" />
              <div className="flex items-center gap-1.5 mb-3">
                <Banknote size={14} className="text-green-600" />
                <span className="text-[10px] font-bold text-green-600 uppercase tracking-wider">Withdrawable</span>
              </div>
              <div className="flex items-end gap-1.5 mb-1">
                <span className="text-3xl font-bold text-[#1A2B47] dark:text-gray-100" data-testid="text-withdrawable-balance">{withdrawable}</span>
                <span className="text-sm font-bold text-[#C5A059] mb-1">AK</span>
                {canWithdraw && <span className="w-3 h-3 rounded-full bg-green-500 mb-1.5 animate-pulse" />}
              </div>
              <p className="text-[9px] text-gray-500 font-medium">500 AK = ₹100 {canWithdraw ? `• ₹${Math.floor(withdrawable / 5)} ready` : ''}</p>
              <div className="flex items-center gap-1 mt-1">
                <Zap size={10} className="text-green-500" />
                <span className="text-[9px] text-gray-500">Lifetime Validity</span>
              </div>
            </div>
            <button
              data-testid="button-withdraw-bank"
              onClick={() => canWithdraw ? setShowWithdrawModal(true) : null}
              disabled={!canWithdraw}
              className={`mt-4 w-full py-2.5 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all ${
                canWithdraw
                  ? "bg-green-500 text-white active:scale-95"
                  : "bg-gray-100 text-gray-400 cursor-not-allowed"
              }`}
            >
              <IndianRupee size={12} />
              {canWithdraw ? `UPI Withdraw ₹${Math.floor(withdrawable / 5)}` : "Min 500 AK Required"}
            </button>
          </div>
        </div>

        <div
          className="animate-slideUp p-4 rounded-2xl bg-orange-50 dark:bg-orange-900/15 border border-[#C5A059]/20"
          data-testid="banner-refer-earn"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#C5A059]/15 flex items-center justify-center">
                <Gift size={20} className="text-[#B08A3E]" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#1A2B47]">Refer & Earn 40 AK</h4>
                <p className="text-[10px] text-gray-500">Apne dost ko refer karein, dono ko credits milenge</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-3">
            <div className="flex-1 h-10 px-4 rounded-lg bg-white flex items-center text-sm font-mono text-[#1A2B47] tracking-wider" data-testid="text-wallet-referral-code">
              {user?.referralCode || "—"}
            </div>
            <button
              data-testid="button-wallet-copy-referral"
              onClick={handleCopyReferral}
              className="h-10 w-10 rounded-lg bg-[#B08A3E] text-white flex items-center justify-center active:scale-95 transition-transform"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
            </button>
            <button
              data-testid="button-wallet-share"
              onClick={() => {
                if (navigator.share) {
                  navigator.share({ title: 'Aasaan Kanoon', text: `Aasaan Kanoon par join karein aur free credits payein! Mera referral code: ${user?.referralCode}`, url: window.location.origin });
                }
              }}
              className="h-10 w-10 rounded-lg bg-[#1A2B47] text-white flex items-center justify-center active:scale-95 transition-transform"
            >
              <Share2 size={16} />
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-3" style={{ fontFamily: 'sans-serif' }}>Passbook / Ledger</h3>
          {transactions.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F] text-center">
              <WalletIcon size={32} className="text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-400">Abhi tak koi transaction nahi hui</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 20).map((tx) => (
                <div
                  key={tx.id}
                  className="animate-slideUp p-3 rounded-xl bg-white dark:bg-[#1A2B47] border border-gray-200 dark:border-[#2A3F5F]"
                  data-testid={`row-transaction-${tx.id}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${tx.amount > 0 ? 'bg-green-50' : 'bg-red-50'}`}>
                        {tx.amount > 0 ? <ArrowDownRight size={14} className="text-green-600" /> : <ArrowUpRight size={14} className="text-red-500" />}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#1A2B47] dark:text-[#C8D4E8] leading-tight">{tx.description}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{new Date(tx.createdAt).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-bold ${tx.amount > 0 ? 'text-green-600' : 'text-red-500'}`}>
                        {tx.amount > 0 ? '+' : ''}{tx.amount} AK
                      </span>
                      {tx.walletType && (
                        <p className="text-[9px] text-gray-400">{tx.walletType === 'locked' ? '🔒 Locked' : '💸 Withdrawable'}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100 dark:border-[#2A3F5F]">
                    <div className="flex items-center gap-2">
                      {tx.txnId && <span className="text-[9px] font-mono text-gray-400">{tx.txnId}</span>}
                      {tx.status && tx.status !== 'success' && (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase ${tx.status === 'failed' ? 'bg-red-600/20 text-red-500' : tx.status === 'pending' ? 'bg-yellow-500/20 text-yellow-600' : tx.status === 'refunded' ? 'bg-orange-500/20 text-orange-500' : ''}`}>{tx.status}</span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        const msg = `Help with Transaction\nTXN ID: ${tx.txnId || tx.id}\nAmount: ${tx.amount} AK\nDate: ${new Date(tx.createdAt).toLocaleDateString()}\nStatus: ${tx.status || 'success'}`;
                        if (navigator.share) {
                          navigator.share({ title: 'Transaction Help - Aasaan Kanoon', text: msg }).catch(() => {});
                        } else {
                          navigator.clipboard.writeText(msg).catch(() => {});
                          alert('Transaction details copied! Share with support.');
                        }
                      }}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold text-[#C5A059] border border-[#C5A059]/30 hover:bg-[#C5A059]/10 transition-colors"
                    >
                      <HelpCircle size={10} />
                      Help
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <>
        {showRechargeModal && (
          <div
            className="animate-slideUp fixed inset-0 bg-black/60 z-50 flex items-end justify-center"
            onClick={() => !purchaseLoading && setShowRechargeModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slideUp w-full max-w-lg bg-white dark:bg-[#1A2B47] rounded-t-3xl p-6 space-y-4"
              data-testid="modal-recharge"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#1A2B47]" style={{ fontFamily: 'sans-serif' }}>Recharge AK Credits</h3>
                <button onClick={() => !purchaseLoading && setShowRechargeModal(false)} data-testid="button-close-recharge">
                  <X size={20} className="text-gray-400" />
                </button>
              </div>

              <div className="space-y-3">
                {!isAdvocate && (
                  <button
                    data-testid="button-purchase-customer"
                    onClick={() => handlePurchase('customer')}
                    disabled={purchaseLoading}
                    className="w-full p-4 rounded-2xl border-2 border-[#C5A059] bg-[#C5A059]/5 dark:bg-[#C5A059]/10 relative overflow-hidden disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-left">
                        <div className="flex items-center gap-2 mb-1">
                          <CreditCard size={16} className="text-[#B08A3E]" />
                          <span className="font-bold text-[#1A2B47]">Customer Pack</span>
                        </div>
                        <p className="text-2xl font-bold text-[#B08A3E]">₹29</p>
                        <p className="text-[11px] text-gray-500">150 AK Credits milenge</p>
                      </div>
                      <div className="text-right">
                        <div className="w-14 h-14 rounded-full bg-[#C5A059] flex items-center justify-center">
                          <span className="text-white font-bold text-lg">150</span>
                        </div>
                        <p className="text-[9px] text-gray-400 mt-1">AK Credits</p>
                      </div>
                    </div>
                  </button>
                )}

                <button
                  data-testid="button-purchase-advocate"
                  onClick={() => handlePurchase('advocate')}
                  disabled={purchaseLoading}
                  className="w-full p-4 rounded-2xl border-2 border-[#1A2B47] bg-[#1A2B47]/5 dark:bg-[#1A2B47]/15 relative overflow-hidden disabled:opacity-50"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <CreditCard size={16} className="text-[#1A2B47]" />
                        <span className="font-bold text-[#1A2B47]">{isAdvocate ? 'Advocate Pack' : 'Business Pack'}</span>
                      </div>
                      <p className="text-2xl font-bold text-[#1A2B47]">₹249</p>
                      <p className="text-[11px] text-gray-500">599 AK Credits milenge</p>
                    </div>
                    <div className="text-right">
                      <div className="w-14 h-14 rounded-full bg-[#1A2B47] flex items-center justify-center">
                        <span className="text-white font-bold text-lg">599</span>
                      </div>
                      <p className="text-[9px] text-gray-400 mt-1">AK Credits</p>
                    </div>
                  </div>
                </button>
              </div>

              {purchaseSuccess && (
                <div
                  className="animate-scaleIn p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30 flex items-center gap-2"
                >
                  <Check size={16} className="text-green-600" />
                  <span className="text-sm font-semibold text-green-700">Credits successfully added!</span>
                </div>
              )}

              <p className="text-[10px] text-gray-400 text-center">Payment gateway integration coming soon. Demo mode mein credits instantly add honge.</p>
            </div>
          </div>
        )}
      </>

      <>
        {showWithdrawModal && (
          <div
            className="animate-slideUp fixed inset-0 bg-black/60 z-50 flex items-end justify-center"
            onClick={() => !withdrawLoading && setShowWithdrawModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-slideUp w-full max-w-lg bg-white dark:bg-[#1A2B47] rounded-t-3xl p-6 space-y-4"
              data-testid="modal-withdraw"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#1A2B47] dark:text-gray-100" style={{ fontFamily: 'sans-serif' }}>UPI Withdrawal</h3>
                <button onClick={() => !withdrawLoading && setShowWithdrawModal(false)} data-testid="button-close-withdraw">
                  <X size={20} className="text-gray-400" />
                </button>
              </div>

              <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-green-700">Withdrawable Amount</span>
                  <span className="text-xl font-bold text-green-700">{withdrawable} AK</span>
                </div>
                <p className="text-[10px] text-green-600 mt-1">= ₹{Math.floor(withdrawable / 5)} (500 AK = ₹100)</p>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase mb-2 block">UPI ID / Bank Account</label>
                <input
                  data-testid="input-upi-id"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="e.g. yourname@paytm or A/C number"
                  className="w-full h-12 px-4 rounded-xl bg-white/30 border border-[#C5A059]/20 text-sm text-[#1A2B47] placeholder:text-gray-400 focus:outline-none focus:border-[#C5A059]"
                />
              </div>

              <button
                data-testid="button-submit-withdraw"
                onClick={handleWithdraw}
                disabled={withdrawLoading || !upiId.trim()}
                className="w-full py-3.5 rounded-xl bg-green-600 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 transition-transform"
              >
                {withdrawSuccess ? (
                  <><Check size={16} /> Request Submitted!</>
                ) : withdrawLoading ? (
                  "Processing..."
                ) : (
                  <><IndianRupee size={16} /> Withdraw ₹{Math.floor(withdrawable / 5)}</>
                )}
              </button>

              {withdrawSuccess && (
                <div
                  className="animate-slideUp p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/30"
                >
                  <p className="text-xs text-blue-700">Aapki withdrawal request submit ho gayi hai. 2-3 business days mein aapke account mein transfer ho jayega.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </>
    </Layout>
  );
}
