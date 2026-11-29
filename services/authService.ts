import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from './firebaseClient';
import { loadUserProfile, saveUserProfile } from './firestoreSync';
import { dbService } from './dbService';
import { studyVaultService } from './studyVaultService';
import { backgroundTaskService } from './backgroundTaskService';
import { clearLegacyUnscopedUserStorage } from '../utils/safeStorage';
import { Badge, User } from '../types';

const DB_KEY = 'edusphere_db';
const PENDING_EMAIL_LINK_KEY = 'edusphere_pending_email_link';
const LEGACY_KEYS = ['edusphere_session', 'edusphere_local_users', 'token', 'edusphere_token'];

let cachedCurrentUser: User | null = null;
let activeRecaptchaVerifier: RecaptchaVerifier | null = null;
let authStateSeq = 0;

interface ServerAuthMeSnapshot {
  isAdmin: boolean;
  points?: number;
  streak?: number;
  badges?: Badge[];
}

const normalizeBadges = (raw: unknown): Badge[] | undefined => {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .map((item): Badge | null => {
      if (typeof item === 'string' && item.trim()) {
        return {
          id: item.trim(),
          name: item.trim(),
          emoji: '🏅',
          description: 'Earned on EduSphere AI',
        };
      }
      if (item && typeof item === 'object' && typeof (item as Badge).id === 'string') {
        const b = item as Badge;
        return {
          id: b.id,
          name: b.name || b.id,
          emoji: b.emoji || '🏅',
          description: b.description || '',
          unlockedAt: b.unlockedAt,
        };
      }
      return null;
    })
    .filter((b): b is Badge => b !== null);
};

const resolveFallbackIsAdmin = async (fbUser: FirebaseUser): Promise<boolean> => {
  try {
    const tokenResult = await fbUser.getIdTokenResult();
    const claims = tokenResult.claims || {};
    if (claims.admin === true || claims.role === 'admin') {
      return true;
    }
  } catch {
    // Fall through to Firestore /admins check
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    if (adminSnap.exists() && adminSnap.data()?.role === 'admin') {
      return true;
    }
  } catch {
    // Non-admin or offline
  }
  return false;
};

/**
 * Single authoritative admin & server-progress lookup via /api/auth/me.
 * Falls back to Firebase custom claims / Firestore /admins only if backend is unreachable.
 */
const fetchServerAuthSnapshot = async (fbUser: FirebaseUser): Promise<ServerAuthMeSnapshot> => {
  try {
    const token = await fbUser.getIdToken();
    const resp = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const data = await resp.json();
      return {
        isAdmin: data?.isAdmin === true,
        points: typeof data?.points === 'number' ? data.points : undefined,
        streak: typeof data?.streak === 'number' ? data.streak : undefined,
        badges: normalizeBadges(data?.badges),
      };
    }
  } catch {
    // Offline fallback below
  }
  const fallbackAdmin = await resolveFallbackIsAdmin(fbUser);
  return { isAdmin: fallbackAdmin };
};

const buildDefaultProfile = (
  fbUser: FirebaseUser,
  educationLevel = 'Class 10 (Board)',
  displayNameOverride?: string
): User => ({
  id: fbUser.uid,
  name:
    displayNameOverride?.trim() ||
    fbUser.displayName ||
    fbUser.email?.split('@')[0] ||
    (fbUser.phoneNumber ? `Student ${fbUser.phoneNumber.slice(-4)}` : 'Student'),
  email: fbUser.email || '',
  phone: fbUser.phoneNumber || '',
  picture: fbUser.photoURL || undefined,
  educationLevel,
  points: 100,
  streak: 1,
  joinedAt: new Date().toISOString(),
  badges: [],
  progress: {
    masteredTopics: [],
    totalStudyMinutes: 0,
    subjectStrengths: {},
    recentActivity: [],
  },
  isAdmin: false,
});

const clearLegacyStorage = () => {
  for (const key of LEGACY_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  clearLegacyUnscopedUserStorage();
};

const hydrateAndSyncProfile = async (
  fbUser: FirebaseUser,
  educationLevel?: string,
  displayNameOverride?: string
): Promise<User> => {
  dbService.setActiveUser(fbUser.uid);
  studyVaultService.setActiveUser(fbUser.uid);
  backgroundTaskService.setActiveUser(fbUser.uid);
  void studyVaultService.hydrateFromCloud(fbUser.uid);
  const [serverSnapshot, loadedProfile] = await Promise.all([
    fetchServerAuthSnapshot(fbUser),
    loadUserProfile(fbUser.uid).catch(() => null),
  ]);

  let profile: User | null = loadedProfile;

  if (!profile) {
    profile = buildDefaultProfile(
      fbUser,
      educationLevel || 'Class 10 (Board)',
      displayNameOverride
    );
    try {
      await saveUserProfile(profile, true);
    } catch (err) {
      console.warn('[AuthService] Could not persist initial profile:', err);
    }
  } else {
    let needsSave = false;
    const updated: User = { ...profile };

    if (educationLevel && updated.educationLevel !== educationLevel) {
      updated.educationLevel = educationLevel;
      needsSave = true;
    }
    if (displayNameOverride?.trim() && updated.name !== displayNameOverride.trim()) {
      updated.name = displayNameOverride.trim();
      needsSave = true;
    }
    if (fbUser.phoneNumber && updated.phone !== fbUser.phoneNumber) {
      updated.phone = fbUser.phoneNumber;
      needsSave = true;
    }

    profile = updated;
    if (needsSave) {
      try {
        await saveUserProfile(profile, false);
      } catch (err) {
        console.warn('[AuthService] Could not update profile:', err);
      }
    }
  }

  const hydrated: User = {
    ...profile,
    isAdmin: serverSnapshot.isAdmin,
    points: serverSnapshot.points ?? profile.points ?? 100,
    streak: serverSnapshot.streak ?? profile.streak ?? 1,
    badges: serverSnapshot.badges ?? profile.badges ?? [],
  };

  // Only update cached user if this Firebase user is still the active session
  if (auth.currentUser?.uid === fbUser.uid) {
    cachedCurrentUser = hydrated;
  }
  return hydrated;
};

export const signInWithGoogle = async (educationLevel?: string): Promise<User> => {
  clearLegacyStorage();
  const credential = await signInWithPopup(auth, googleProvider);
  return hydrateAndSyncProfile(credential.user, educationLevel);
};

export const normalizeIndianPhone = (raw: string): string => {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
};

export const resetPhoneRecaptcha = (): void => {
  if (activeRecaptchaVerifier) {
    try {
      activeRecaptchaVerifier.clear();
    } catch {
      // ignore
    }
    activeRecaptchaVerifier = null;
  }
};

export const sendPhoneOtp = async (
  rawPhone: string,
  containerId = 'recaptcha-container',
  useVisibleChallenge = false
): Promise<ConfirmationResult> => {
  clearLegacyStorage();
  const formattedPhone = normalizeIndianPhone(rawPhone);
  if (!/^\+\d{10,15}$/.test(formattedPhone)) {
    throw new Error('कृपया सही 10-अंकों का मोबाइल नंबर डालें (e.g. 9876543210)।');
  }

  resetPhoneRecaptcha();
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error('reCAPTCHA container not found. Please refresh and try again.');
  }
  container.innerHTML = '';

  activeRecaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
    size: useVisibleChallenge ? 'normal' : 'invisible',
  });

  try {
    return await signInWithPhoneNumber(auth, formattedPhone, activeRecaptchaVerifier);
  } catch (err) {
    resetPhoneRecaptcha();
    throw err;
  }
};

export const verifyPhoneOtp = async (
  confirmationResult: ConfirmationResult,
  otpCode: string,
  educationLevel?: string,
  displayName?: string
): Promise<User> => {
  const code = otpCode.replace(/\D/g, '').trim();
  if (code.length !== 6) {
    throw new Error('कृपया 6-अंकों का OTP कोड डालें (Enter 6-digit OTP).');
  }

  const credential = await confirmationResult.confirm(code);
  if (displayName?.trim() && !credential.user.displayName) {
    try {
      await updateProfile(credential.user, { displayName: displayName.trim() });
    } catch {
      // non-fatal
    }
  }
  resetPhoneRecaptcha();
  return hydrateAndSyncProfile(credential.user, educationLevel, displayName);
};

export const sendEmailMagicLink = async (
  email: string,
  educationLevel?: string
): Promise<void> => {
  clearLegacyStorage();
  const trimmedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    throw new Error('कृपया सही ईमेल पता डालें (Please enter a valid email address).');
  }

  const continueUrl = `${window.location.origin}${window.location.pathname}#/register`;
  await sendSignInLinkToEmail(auth, trimmedEmail, {
    url: continueUrl,
    handleCodeInApp: true,
  });

  try {
    localStorage.setItem(
      PENDING_EMAIL_LINK_KEY,
      JSON.stringify({ email: trimmedEmail, educationLevel: educationLevel || 'Class 10 (Board)' })
    );
  } catch {
    // ignore storage errors
  }
};

export const isPendingEmailSignInLink = (): boolean => {
  try {
    return isSignInWithEmailLink(auth, window.location.href);
  } catch {
    return false;
  }
};

export const getPendingEmailLinkAddress = (): string => {
  try {
    const raw = localStorage.getItem(PENDING_EMAIL_LINK_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return typeof parsed?.email === 'string' ? parsed.email : '';
  } catch {
    return '';
  }
};

export const completeEmailMagicLink = async (
  emailOverride?: string,
  educationLevelOverride?: string
): Promise<User> => {
  if (!isSignInWithEmailLink(auth, window.location.href)) {
    throw new Error('Invalid or expired sign-in link.');
  }

  let savedEmail = '';
  let savedLevel = educationLevelOverride;
  try {
    const raw = localStorage.getItem(PENDING_EMAIL_LINK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      savedEmail = parsed?.email || '';
      if (!savedLevel && parsed?.educationLevel) {
        savedLevel = parsed.educationLevel;
      }
    }
  } catch {
    // ignore
  }

  const emailToUse = (emailOverride || savedEmail).trim().toLowerCase();
  if (!emailToUse) {
    throw new Error('NEED_EMAIL_CONFIRMATION');
  }

  const credential = await signInWithEmailLink(auth, emailToUse, window.location.href);
  try {
    localStorage.removeItem(PENDING_EMAIL_LINK_KEY);
  } catch {
    // ignore
  }

  // Strip Firebase oobCode query parameters from URL without reloading
  try {
    const cleanUrl = `${window.location.origin}${window.location.pathname}#/dashboard`;
    window.history.replaceState({}, document.title, cleanUrl);
  } catch {
    // ignore
  }

  return hydrateAndSyncProfile(credential.user, savedLevel);
};

export const subscribeToAuthState = (callback: (user: User | null) => void): (() => void) => {
  clearLegacyStorage();
  return onAuthStateChanged(auth, async (fbUser) => {
    const seq = ++authStateSeq;

    if (!fbUser) {
      cachedCurrentUser = null;
      dbService.setActiveUser(null);
      studyVaultService.setActiveUser(null);
      backgroundTaskService.setActiveUser(null);
      clearLegacyUnscopedUserStorage();
      callback(null);
      return;
    }

    dbService.setActiveUser(fbUser.uid);
    studyVaultService.setActiveUser(fbUser.uid);
    backgroundTaskService.setActiveUser(fbUser.uid);
    void studyVaultService.hydrateFromCloud(fbUser.uid);

    try {
      const hydrated = await hydrateAndSyncProfile(fbUser);
      if (seq !== authStateSeq || auth.currentUser?.uid !== fbUser.uid) {
        return;
      }
      cachedCurrentUser = hydrated;
      callback(hydrated);
    } catch {
      const snapshot = await fetchServerAuthSnapshot(fbUser);
      if (seq !== authStateSeq || auth.currentUser?.uid !== fbUser.uid) {
        return;
      }
      const fallbackProfile: User = {
        ...buildDefaultProfile(fbUser),
        isAdmin: snapshot.isAdmin,
        points: snapshot.points ?? 100,
        streak: snapshot.streak ?? 1,
        badges: snapshot.badges ?? [],
      };
      cachedCurrentUser = fallbackProfile;
      callback(fallbackProfile);
    }
  });
};

export const logoutUser = async (): Promise<void> => {
  authStateSeq += 1;
  clearLegacyStorage();
  resetPhoneRecaptcha();
  cachedCurrentUser = null;
  dbService.setActiveUser(null);
  studyVaultService.setActiveUser(null);
  backgroundTaskService.setActiveUser(null);
  await signOut(auth);
};

export const getCurrentUser = (): User | null => {
  return cachedCurrentUser;
};

export const getAuthToken = async (forceRefresh = false): Promise<string | null> => {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
};

export const authFetch = async (
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> => {
  const token = await getAuthToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
};

/**
 * Awards XP through the server-authoritative /api/progress/xp endpoint so XP & streaks
 * cannot be tampered with via client Firestore writes.
 */
export const awardServerXP = async (
  amount: number
): Promise<{ points: number; streak: number; badges: Badge[] } | null> => {
  if (!auth.currentUser || !Number.isFinite(amount) || amount <= 0) return null;
  try {
    const resp = await authFetch('/api/progress/xp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: Math.round(amount) }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (typeof data?.points === 'number') {
      const normalizedBadges = normalizeBadges(data?.badges) ?? cachedCurrentUser?.badges ?? [];
      if (cachedCurrentUser) {
        cachedCurrentUser = {
          ...cachedCurrentUser,
          points: data.points,
          streak: typeof data.streak === 'number' ? data.streak : cachedCurrentUser.streak,
          badges: normalizedBadges,
        };
      }
      return {
        points: data.points,
        streak: typeof data.streak === 'number' ? data.streak : 1,
        badges: normalizedBadges,
      };
    }
    return null;
  } catch {
    return null;
  }
};

export const syncUserProgress = async (user: User): Promise<void> => {
  cachedCurrentUser = user;
  if (auth.currentUser && auth.currentUser.uid === user.id) {
    try {
      await saveUserProfile(user, false);
    } catch (err) {
      console.warn('[AuthService] Failed to sync user profile to Firestore:', err);
    }
  }
};

export const getUserFolders = () => {
  try {
    const dbStr = localStorage.getItem(DB_KEY) || '{"notebooks":{}}';
    const db = JSON.parse(dbStr);
    const user = getCurrentUser();
    return user ? db.notebooks[user.id] || [] : [];
  } catch {
    return [];
  }
};

export const saveUserFolders = async (folders: any) => {
  const user = getCurrentUser();
  if (!user) return;
  try {
    const dbStr = localStorage.getItem(DB_KEY) || '{"notebooks":{}}';
    const db = JSON.parse(dbStr);
    db.notebooks[user.id] = folders;
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
};
