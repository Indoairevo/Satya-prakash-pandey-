/**
 * Pure, testable domain helpers for EduSphere server-side safety:
 * - Recoverable payment fulfillment state transitions
 * - Atomic quota accounting helpers
 * - Server-bounded XP awards
 * - Style & aspect-ratio aware SVG Visual Study Card generation
 */

export type FulfillmentStatus = 'pending' | 'activating' | 'completed';

export interface OrderFulfillmentRecord {
  fulfilled?: boolean;
  fulfillmentStatus?: FulfillmentStatus;
  fulfillmentClaimedAt?: number | Date;
}

export const FULFILLMENT_LOCK_TTL_MS = 30_000;
export const MAX_XP_PER_EVENT = 250;
export const MAX_XP_PER_DAY = 1500;

/**
 * Determines whether a payment order can be claimed for activation or recovery.
 * - Completed orders are strictly skipped (idempotent).
 * - Orders stuck in 'activating' past the lock TTL (e.g., due to a mid-flight crash)
 *   are eligible for recovery on retry or webhook redelivery.
 */
export function canClaimOrderForFulfillment(
  order: OrderFulfillmentRecord | null | undefined,
  nowMs: number = Date.now(),
  lockTtlMs: number = FULFILLMENT_LOCK_TTL_MS
): 'completed' | 'in_flight' | 'claimable' {
  if (!order) return 'claimable';
  if (order.fulfillmentStatus === 'completed' || (order.fulfilled === true && !order.fulfillmentStatus)) {
    return 'completed';
  }
  if (order.fulfillmentStatus === 'activating') {
    const claimedMs =
      order.fulfillmentClaimedAt instanceof Date
        ? order.fulfillmentClaimedAt.getTime()
        : Number(order.fulfillmentClaimedAt || 0);
    if (claimedMs > 0 && nowMs - claimedMs < lockTtlMs) {
      return 'in_flight';
    }
    return 'claimable';
  }
  return 'claimable';
}

export function computeNextSubscriptionExpiry(
  existingPlan: string | undefined,
  existingExpiresAt: number | undefined,
  targetPlan: 'plus' | 'pro',
  durationDays: number,
  nowMs: number = Date.now()
): number {
  const activeExisting = Number(existingExpiresAt || 0);
  const baseTime = existingPlan === targetPlan && activeExisting > nowMs ? activeExisting : nowMs;
  return baseTime + durationDays * 24 * 60 * 60 * 1000;
}

export function normalizeAdminSubscriptionGrant(
  rawEmail: unknown,
  rawPlan: unknown,
  rawDurationDays: unknown
): { email: string; plan: 'plus' | 'pro'; durationDays: 30 | 90 | 365 } | null {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
  const plan = typeof rawPlan === 'string' ? rawPlan.trim().toLowerCase() : '';
  const durationDays = typeof rawDurationDays === 'number' ? rawDurationDays : Number.NaN;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (plan !== 'plus' && plan !== 'pro') return null;
  if (
    !Number.isInteger(durationDays) ||
    (durationDays !== 30 && durationDays !== 90 && durationDays !== 365)
  ) {
    return null;
  }

  return {
    email,
    plan,
    durationDays,
  };
}

/**
 * Atomic single-step check-and-increment for in-memory dev quota maps.
 */
export function atomicConsumeInMemoryQuota(
  store: Record<string, number>,
  key: string,
  limit: number
): { allowed: boolean; used: number } {
  const current = Number(store[key] || 0);
  if (current >= limit) {
    return { allowed: false, used: current };
  }
  const next = current + 1;
  store[key] = next;
  return { allowed: true, used: next };
}

/**
 * Bounds client-requested XP increments server-side to prevent arbitrary XP inflation.
 */
export function computeBoundedXpAward(
  requestedAmount: number,
  alreadyEarnedToday: number,
  maxPerEvent: number = MAX_XP_PER_EVENT,
  maxPerDay: number = MAX_XP_PER_DAY
): { awarded: number; nextDailyEarned: number; capped: boolean } {
  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    return { awarded: 0, nextDailyEarned: Math.max(0, alreadyEarnedToday), capped: false };
  }
  const safeDaily = Math.max(0, Math.floor(alreadyEarnedToday));
  const remainingDaily = Math.max(0, maxPerDay - safeDaily);
  const boundedEvent = Math.min(maxPerEvent, Math.floor(requestedAmount));
  const awarded = Math.min(boundedEvent, remainingDaily);
  return {
    awarded,
    nextDailyEarned: safeDaily + awarded,
    capped: awarded < Math.floor(requestedAmount),
  };
}

export type StudyCardStyle = 'diagram' | '3d-render' | 'photorealistic' | 'artistic' | 'academic';
export type StudyCardAspect = '1:1' | '16:9' | '4:3';

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w.slice(0, maxCharsPerLine);
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : ['Visual Study Concept'];
}

const STYLE_THEMES: Record<
  StudyCardStyle,
  { start: string; end: string; accentA: string; accentB: string; badge: string }
> = {
  diagram: {
    start: '#0f172a',
    end: '#1e3a8a',
    accentA: '#38bdf8',
    accentB: '#818cf8',
    badge: 'SCIENTIFIC DIAGRAM CARD',
  },
  '3d-render': {
    start: '#18181b',
    end: '#4c1d95',
    accentA: '#a78bfa',
    accentB: '#2dd4bf',
    badge: '3D CONCEPT STUDY CARD',
  },
  photorealistic: {
    start: '#0c191e',
    end: '#134e4a',
    accentA: '#34d399',
    accentB: '#38bdf8',
    badge: 'VISUAL REFERENCE CARD',
  },
  artistic: {
    start: '#271033',
    end: '#831843',
    accentA: '#f472b6',
    accentB: '#fbbf24',
    badge: 'ILLUSTRATED STUDY CARD',
  },
  academic: {
    start: '#111827',
    end: '#1f2937',
    accentA: '#60a5fa',
    accentB: '#a5b4fc',
    badge: 'NCERT CONCEPT CARD',
  },
};

const ASPECT_DIMENSIONS: Record<StudyCardAspect, { width: number; height: number }> = {
  '1:1': { width: 720, height: 720 },
  '16:9': { width: 800, height: 450 },
  '4:3': { width: 800, height: 600 },
};

/**
 * Generates a clean SVG Visual Study Card that genuinely respects the requested style & aspect ratio.
 */
export function buildVisualStudyCardSvg(
  rawPrompt: string,
  rawStyle?: string,
  rawAspectRatio?: string
): { svg: string; width: number; height: number; style: StudyCardStyle; aspectRatio: StudyCardAspect } {
  const style: StudyCardStyle =
    rawStyle && rawStyle in STYLE_THEMES ? (rawStyle as StudyCardStyle) : 'diagram';
  const aspectRatio: StudyCardAspect =
    rawAspectRatio && rawAspectRatio in ASPECT_DIMENSIONS
      ? (rawAspectRatio as StudyCardAspect)
      : '16:9';

  const { width, height } = ASPECT_DIMENSIONS[aspectRatio];
  const theme = STYLE_THEMES[style];
  const cleanPrompt = String(rawPrompt || 'Educational Concept').trim().slice(0, 140);
  const lines = wrapLines(cleanPrompt, aspectRatio === '1:1' ? 28 : 36, 3);

  const titleStartY = Math.round(height * 0.48);
  const lineSvg = lines
    .map(
      (line, idx) =>
        `<text x="64" y="${titleStartY + idx * 42}" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="800">${escapeXml(line)}</text>`
    )
    .join('\n      ');

  const gridLines =
    style === 'diagram'
      ? `<g stroke="#ffffff" stroke-opacity="0.06" stroke-width="1">
        <line x1="0" y1="${Math.round(height * 0.25)}" x2="${width}" y2="${Math.round(height * 0.25)}"/>
        <line x1="0" y1="${Math.round(height * 0.75)}" x2="${width}" y2="${Math.round(height * 0.75)}"/>
        <line x1="${Math.round(width * 0.25)}" y1="0" x2="${Math.round(width * 0.25)}" y2="${height}"/>
        <line x1="${Math.round(width * 0.75)}" y1="0" x2="${Math.round(width * 0.75)}" y2="${height}"/>
      </g>`
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${theme.start}"/>
          <stop offset="100%" stop-color="${theme.end}"/>
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bg)"/>
      ${gridLines}
      <circle cx="${Math.round(width * 0.84)}" cy="${Math.round(height * 0.22)}" r="${Math.round(Math.min(width, height) * 0.24)}" fill="${theme.accentA}" fill-opacity="0.18"/>
      <circle cx="${Math.round(width * 0.16)}" cy="${Math.round(height * 0.82)}" r="${Math.round(Math.min(width, height) * 0.2)}" fill="${theme.accentB}" fill-opacity="0.16"/>
      <rect x="64" y="${Math.round(height * 0.28)}" width="290" height="32" rx="8" fill="#ffffff" fill-opacity="0.12"/>
      <text x="78" y="${Math.round(height * 0.28) + 21}" fill="${theme.accentA}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" letter-spacing="2">EDUSPHERE · ${theme.badge}</text>
      ${lineSvg}
      <text x="64" y="${height - 48}" fill="#cbd5e1" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="500">Aspect ${aspectRatio} · Style: ${style} · SVG Concept Summary Card</text>
    </svg>`;

  return { svg, width, height, style, aspectRatio };
}
