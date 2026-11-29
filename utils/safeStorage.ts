/**
 * Safe JSON & UID-scoped localStorage helpers.
 * Prevents corrupted storage crashes and isolates per-account client data across logins.
 */

export const LEGACY_UNSCOPED_USER_KEYS = [
  'edusphere_doubt_history',
  'edusphere_chat_v2',
  'edusphere_current_session_id',
  'edusphere_all_chat_sessions',
  'edu_lm_sources',
] as const;

export function sanitizeScopeSegment(uid: string | null | undefined): string {
  const cleaned = String(uid || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return cleaned || 'anon';
}

export function scopedStorageKey(baseKey: string, uid: string | null | undefined): string {
  return `${baseKey}__${sanitizeScopeSegment(uid)}`;
}

/**
 * Generates one canonical Firestore/local session ID per user so syncing local + cloud
 * never double-prefixes the UID segment or duplicates sessions.
 */
export function canonicalChatSessionId(uid: string, rawSessionId: string): string {
  const uidPrefix = sanitizeScopeSegment(uid).slice(0, 12);
  const cleanRaw = String(rawSessionId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 100);
  const fallback = `session_${Date.now()}`;
  const base = cleanRaw || fallback;
  if (base.startsWith(`${uidPrefix}_`)) {
    return base.slice(0, 120);
  }
  return `${uidPrefix}_${base}`.slice(0, 120);
}

export function safeJsonParse<T>(
  raw: string | null | undefined,
  fallback: T,
  validator?: (value: unknown) => value is T
): T {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return fallback;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (validator) {
      return validator(parsed) ? parsed : fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function safeGetStorageItem<T>(
  key: string,
  fallback: T,
  validator?: (value: unknown) => value is T
): T {
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    return safeJsonParse<T>(raw, fallback, validator);
  } catch {
    return fallback;
  }
}

export function safeSetStorageItem(key: string, value: unknown): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveStorageItem(key: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function clearLegacyUnscopedUserStorage(): void {
  for (const key of LEGACY_UNSCOPED_USER_KEYS) {
    safeRemoveStorageItem(key);
  }
}
