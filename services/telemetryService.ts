import * as Sentry from '@sentry/react';
import posthog from 'posthog-js';

let initialized = false;

const SENTRY_DSN = (import.meta.env.VITE_SENTRY_DSN || '').trim();
const POSTHOG_KEY = (import.meta.env.VITE_POSTHOG_KEY || '').trim();
const POSTHOG_HOST = (import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com').trim();
const CLARITY_PROJECT_ID = (import.meta.env.VITE_CLARITY_PROJECT_ID || '').trim();

function loadMicrosoftClarity(projectId: string) {
  if (!projectId || typeof window === 'undefined' || typeof document === 'undefined') return;
  if ((window as any).clarity) return;
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(projectId)) return;

  const w = window as any;
  w.clarity =
    w.clarity ||
    function (...args: any[]) {
      (w.clarity.q = w.clarity.q || []).push(args);
    };
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
  document.head.appendChild(script);
}

/**
 * Initialize Sentry error monitoring, PostHog product analytics, and Microsoft Clarity
 * exclusively from public VITE_* environment variables.
 */
export function initTelemetry() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (SENTRY_DSN) {
    try {
      Sentry.init({
        dsn: SENTRY_DSN,
        environment: import.meta.env.MODE || 'production',
        tracesSampleRate: 0.15,
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0.5,
      });
    } catch {
      // ignore init failure
    }
  }

  if (POSTHOG_KEY) {
    try {
      posthog.init(POSTHOG_KEY, {
        api_host: POSTHOG_HOST,
        person_profiles: 'identified_only',
        capture_pageview: true,
        capture_pageleave: true,
      });
    } catch {
      // ignore init failure
    }
  }

  if (CLARITY_PROJECT_ID) {
    loadMicrosoftClarity(CLARITY_PROJECT_ID);
  }
}

export function identifyTelemetryUser(user: { id: string; email?: string; educationLevel?: string } | null) {
  if (!user) {
    if (POSTHOG_KEY) {
      try {
        posthog.reset();
      } catch {
        // ignore
      }
    }
    if (SENTRY_DSN) {
      Sentry.setUser(null);
    }
    return;
  }

  if (SENTRY_DSN) {
    Sentry.setUser({ id: user.id });
  }
  if (POSTHOG_KEY) {
    try {
      posthog.identify(user.id, {
        educationLevel: user.educationLevel || 'Class 10 (Board)',
      });
    } catch {
      // ignore
    }
  }
}

export function trackEvent(eventName: string, props?: Record<string, any>) {
  if (!POSTHOG_KEY) return;
  try {
    posthog.capture(eventName, props);
  } catch {
    // ignore
  }
}

export function captureAppError(error: Error, context?: Record<string, any>) {
  if (SENTRY_DSN) {
    Sentry.captureException(error, context ? { extra: context } : undefined);
  }
}
