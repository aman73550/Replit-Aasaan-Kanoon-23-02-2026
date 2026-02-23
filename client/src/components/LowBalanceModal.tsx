import { X, AlertTriangle, CreditCard, Sparkles, Wallet } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

interface LowBalanceModalProps {
  open: boolean;
  onClose: () => void;
  requiredAmount?: number;
  context?: string;
}

export function LowBalanceModal({ open, onClose, requiredAmount = 15, context = "unlock" }: LowBalanceModalProps) {
  const { user, refreshUser } = useAppStore();
  const [, setLocation] = useLocation();
  const [purchasing, setPurchasing] = useState(false);
  const [success, setSuccess] = useState(false);
  const queryClient = useQueryClient();

  const isAdvocate = user?.isAdvocate || user?.role === 'advocate' || user?.role === 'both';
  const currentBalance = user?.lockedCredits ?? 0;

  const handleQuickPurchase = async (pack: 'customer' | 'advocate') => {
    if (!user?.id) return;
    setPurchasing(true);
    try {
      await apiRequest('POST', '/api/wallet/purchase', { userId: user.id, pack });
      setSuccess(true);
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: [`/api/wallet/${user.id}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/transactions/${user.id}`] });
      setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1500);
    } catch {
      alert("Purchase failed. Please try again.");
    }
    setPurchasing(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-end justify-center animate-fadeIn"
      onClick={() => !purchasing && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white rounded-t-3xl p-6 space-y-4 animate-slideUp"
        data-testid="modal-low-balance"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
              <AlertTriangle size={20} className="text-amber-600" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1A2B47]">Low Balance!</h3>
              <p className="text-[11px] text-gray-500">Credits insufficient for {context}</p>
            </div>
          </div>
          <button onClick={() => !purchasing && onClose()} data-testid="button-close-low-balance">
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-red-50 border border-red-100">
          <div className="flex items-center justify-between">
            <span className="text-xs text-red-600">Current Balance</span>
            <span className="font-bold text-red-600">{currentBalance} AK</span>
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs text-red-600">Required</span>
            <span className="font-bold text-red-600">{requiredAmount} AK</span>
          </div>
        </div>

        {success ? (
          <div
            className="p-4 rounded-xl bg-green-50 border border-green-200 text-center animate-scaleIn"
          >
            <Sparkles size={24} className="text-green-600 mx-auto mb-2" />
            <p className="font-bold text-green-700">Credits Added Successfully!</p>
            <p className="text-xs text-green-600 mt-1">Ab aap continue kar sakte hain</p>
          </div>
        ) : (
          <div className="space-y-3">
            {!isAdvocate && (
              <button
                data-testid="button-low-balance-customer-pack"
                onClick={() => handleQuickPurchase('customer')}
                disabled={purchasing}
                className="w-full p-4 rounded-2xl border-2 border-[#C5A059] bg-[#C5A059]/5 active:scale-[0.98] transition-transform disabled:opacity-50"
              >
                <div className="flex items-center justify-between">
                  <div className="text-left">
                    <div className="flex items-center gap-2 mb-1">
                      <CreditCard size={14} className="text-[#B08A3E]" />
                      <span className="font-bold text-sm text-[#1A2B47]">Mini Pack</span>
                    </div>
                    <p className="text-xl font-bold text-[#B08A3E]">₹29</p>
                    <p className="text-[10px] text-gray-500">150 AK Credits</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-[#C5A059] flex items-center justify-center">
                    <span className="text-white font-bold">150</span>
                  </div>
                </div>
              </button>
            )}

            <button
              data-testid="button-low-balance-advocate-pack"
              onClick={() => handleQuickPurchase('advocate')}
              disabled={purchasing}
              className="w-full p-4 rounded-2xl border-2 border-[#1A2B47] bg-[#1A2B47]/5 active:scale-[0.98] transition-transform disabled:opacity-50"
            >
              <div className="flex items-center justify-between">
                <div className="text-left">
                  <div className="flex items-center gap-2 mb-1">
                    <CreditCard size={14} className="text-[#1A2B47]" />
                    <span className="font-bold text-sm text-[#1A2B47]">Business Pack</span>
                  </div>
                  <p className="text-xl font-bold text-[#1A2B47]">₹249</p>
                  <p className="text-[10px] text-gray-500">599 AK Credits</p>
                </div>
                <div className="w-12 h-12 rounded-full bg-[#1A2B47] flex items-center justify-center">
                  <span className="text-white font-bold">599</span>
                </div>
              </div>
            </button>

            <button
              data-testid="button-go-to-wallet"
              onClick={() => { onClose(); setLocation('/wallet'); }}
              className="w-full py-2.5 rounded-xl bg-gray-100 text-[#1A2B47] font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              <Wallet size={14} />
              Go to My Wallet
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
