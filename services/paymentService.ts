import { authFetch } from './authService';
import { trackEvent, captureAppError } from './telemetryService';

export type PaidPlanId = 'plus' | 'pro';
export type PlanTier = 'free' | 'plus' | 'pro';

export interface UsageStatus {
  plan: PlanTier;
  planExpiresAt: number;
  isAdmin: boolean;
  used: number;
  limit: number;
  remaining: number;
  pdfIndexUsed?: number;
  pdfIndexLimit?: number;
  pdfIndexRemaining?: number;
  resetsAt: string;
  defaultModel: string;
  allowedModels: string[];
}

export interface PaymentResult {
  success: boolean;
  plan?: PlanTier;
  expiresAt?: number;
  error?: string;
  code?: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export async function fetchUsageStatus(): Promise<UsageStatus | null> {
  try {
    const res = await authFetch('/api/usage/me');
    if (!res.ok) return null;
    return (await res.json()) as UsageStatus;
  } catch {
    return null;
  }
}

export async function fetchPaymentGatewayStatus(): Promise<{ configured: boolean; keyId: string | null }> {
  try {
    const res = await fetch('/api/payments/config');
    if (!res.ok) return { configured: false, keyId: null };
    const data = await res.json();
    return { configured: Boolean(data.configured), keyId: data.keyId || null };
  } catch {
    return { configured: false, keyId: null };
  }
}

/**
 * Initiates a server-verified Razorpay Checkout flow for EduSphere Plus (₹199) or Pro (₹499).
 */
export async function startRazorpayCheckout(
  planId: PaidPlanId,
  prefill?: { name?: string; email?: string; phone?: string }
): Promise<PaymentResult> {
  trackEvent('checkout_started', { planId });

  try {
    const orderRes = await authFetch('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId }),
    });

    const orderData = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok) {
      return {
        success: false,
        error: orderData.error || 'Could not initialize payment order.',
        code: orderData.code,
      };
    }

    const scriptReady = await loadRazorpayCheckoutScript();
    if (!scriptReady || !window.Razorpay) {
      return {
        success: false,
        error: 'Unable to load Razorpay Checkout script. Please check your internet connection.',
      };
    }

    return await new Promise<PaymentResult>((resolve) => {
      const rzp = new window.Razorpay!({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'EduSphere AI',
        description: `${orderData.planName || planId.toUpperCase()} — 30 Days Subscription`,
        order_id: orderData.orderId,
        prefill: {
          name: prefill?.name || '',
          email: prefill?.email || '',
          contact: prefill?.phone || '',
        },
        theme: {
          color: '#09090b',
        },
        modal: {
          ondismiss: () => {
            trackEvent('checkout_dismissed', { planId });
            resolve({ success: false, error: 'Checkout cancelled.' });
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await authFetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json().catch(() => ({}));
            if (verifyRes.ok && verifyData.verified) {
              trackEvent('checkout_completed', { planId: verifyData.plan });
              resolve({
                success: true,
                plan: verifyData.plan,
                expiresAt: verifyData.expiresAt,
              });
            } else {
              resolve({
                success: false,
                error: verifyData.error || 'Payment verification failed.',
              });
            }
          } catch (err: any) {
            captureAppError(err instanceof Error ? err : new Error(String(err)), {
              stage: 'razorpay_verify',
              planId,
            });
            resolve({ success: false, error: 'Verification network error. Contact support with payment ID.' });
          }
        },
      });

      rzp.on('payment.failed', (failure: any) => {
        trackEvent('checkout_failed', { planId, reason: failure?.error?.reason });
        resolve({
          success: false,
          error: failure?.error?.description || 'Payment failed. Please try again.',
        });
      });

      rzp.open();
    });
  } catch (err: any) {
    captureAppError(err instanceof Error ? err : new Error(String(err)), { stage: 'razorpay_checkout', planId });
    return { success: false, error: err?.message || 'Unexpected payment error.' };
  }
}
