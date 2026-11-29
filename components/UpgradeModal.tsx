import React, { useState } from 'react';
import { X, Check, ShieldCheck, Loader2, AlertCircle } from 'lucide-react';
import { PaidPlanId, startRazorpayCheckout } from '../services/paymentService';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPlan?: PaidPlanId;
  reasonMessage?: string;
  user?: { name?: string; email?: string; phone?: string } | null;
  onUpgraded?: (plan: PaidPlanId) => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  onClose,
  defaultPlan = 'plus',
  reasonMessage,
  user,
  onUpgraded,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanId>(defaultPlan);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheckout = async (planId: PaidPlanId) => {
    setSelectedPlan(planId);
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    const result = await startRazorpayCheckout(planId, {
      name: user?.name,
      email: user?.email,
      phone: user?.phone,
    });

    setLoading(false);
    if (result.success) {
      setSuccessMsg(
        `${planId === 'pro' ? 'EduSphere Pro (₹499/mo)' : 'EduSphere Plus (₹199/mo)'} activate ho gaya hai! Ab aap bina rukawat padh sakte hain.`
      );
      onUpgraded?.(planId);
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      setError(result.error || 'Checkout complete nahi ho paya.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-white border border-black/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-black/8 flex items-start justify-between gap-4 bg-paper/60">
          <div>
            <p className="text-xs font-semibold text-muted">Secure Razorpay UPI / Card / NetBanking</p>
            <h3 className="text-xl font-bold text-ink mt-0.5">EduSphere AI Plan Upgrade</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-black/10 flex items-center justify-center text-muted hover:text-ink"
            aria-label="Close upgrade modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {reasonMessage && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{reasonMessage}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
              {successMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* PLUS PLAN */}
            <div
              className={`rounded-2xl border p-5 flex flex-col justify-between transition-colors ${
                selectedPlan === 'plus' ? 'border-ink bg-paper/40' : 'border-black/10 bg-white'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-bold text-ink">Plus</span>
                  <span className="text-xs text-muted">Board &amp; Foundation</span>
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-ink tabular-nums">₹199</span>
                  <span className="text-xs text-muted">/ mahina</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-ink/80">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>100 daily AI doubts &amp; DocuMind PDF queries</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>Flagship Gemini 4 Scholar + Deep Reasoner unlocked</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>Board Model Papers, Notes Gen &amp; Flashcards</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleCheckout('plus')}
                className="mt-5 w-full h-10 rounded-pill bg-ink text-white text-xs font-semibold hover:bg-black disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
              >
                {loading && selectedPlan === 'plus' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Pay ₹199 via Razorpay'
                )}
              </button>
            </div>

            {/* PRO PLAN */}
            <div
              className={`rounded-2xl border p-5 flex flex-col justify-between bg-night-2 text-white ${
                selectedPlan === 'pro' ? 'border-white/40' : 'border-white/15'
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-bold">Pro</span>
                  <span className="text-xs text-white/60">Exam Aspirants</span>
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-bold tabular-nums">₹499</span>
                  <span className="text-xs text-white/60">/ mahina</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-white/85">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>300 daily AI doubts, DocuMind RAG &amp; Model Papers</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>Flagship Gemini 4 + Early Pro Roadmap Access</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>Priority WhatsApp support (24h reply)</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleCheckout('pro')}
                className="mt-5 w-full h-10 rounded-pill bg-white text-ink text-xs font-semibold hover:bg-paper disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
              >
                {loading && selectedPlan === 'pro' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Pay ₹499 via Razorpay'
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-muted pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>HMAC-SHA256 server-verified checkout · UPI, RuPay, Cards &amp; NetBanking supported</span>
          </div>
        </div>
      </div>
    </div>
  );
};
