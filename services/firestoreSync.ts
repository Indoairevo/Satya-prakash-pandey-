import {
  collection,
  doc,
  setDoc,
  updateDoc,
  getDocs,
  getDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  where,
  onSnapshot,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebaseClient';
import { NewsItem, Question, User } from '../types';
import { canonicalChatSessionId } from '../utils/safeStorage';

export const USERS_COLLECTION = 'users';
export const NEWS_COLLECTION = 'edusphere_news';
export const QUIZ_COLLECTION = 'edusphere_quizzes';
export const FACT_COLLECTION = 'edusphere_facts';
export const CHAT_SESSIONS_COLLECTION = 'edusphere_chat_sessions';

export interface StoredChatSession {
  id: string;
  userId?: string;
  title: string;
  updatedAt: number;
  model: string;
  messages: any[];
}

const sanitizeDocId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `doc_${Date.now()}`;

/**
 * Load authenticated user's profile from Firestore
 */
export const loadUserProfile = async (uid: string): Promise<User | null> => {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return null;
  const path = `${USERS_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, USERS_COLLECTION, uid));
    if (snap.exists()) {
      return snap.data() as User;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
};

/**
 * Persist authenticated user's editable profile fields to Firestore.
 * Initial creation sets server-verified defaults (points: 100, streak: 1, badges: []).
 * Subsequent updates strictly modify profile fields only; XP & badges are server-authoritative.
 */
export const saveUserProfile = async (user: User, isInitialCreate = false): Promise<void> => {
  const current = auth.currentUser;
  if (!current || current.uid !== user.id) return;
  const path = `${USERS_COLLECTION}/${current.uid}`;
  const docRef = doc(db, USERS_COLLECTION, current.uid);

  try {
    if (isInitialCreate) {
      const initialProfile = {
        id: current.uid,
        name: (user.name || current.displayName || 'Scholar').slice(0, 120),
        email: (current.email || user.email || '').slice(0, 200),
        phone: (current.phoneNumber || user.phone || '').slice(0, 32),
        picture: (user.picture || current.photoURL || '').slice(0, 500),
        educationLevel: (user.educationLevel || 'Class 10 (Board)').slice(0, 80),
        points: 100,
        streak: 1,
        joinedAt: (user.joinedAt || new Date().toISOString()).slice(0, 64),
        badges: [],
        progress: {
          masteredTopics: [],
          totalStudyMinutes: 0,
          subjectStrengths: {},
          recentActivity: [],
        },
        updatedAt: Date.now(),
      };
      await setDoc(docRef, initialProfile);
      return;
    }

    const editablePatch = {
      name: (user.name || current.displayName || 'Scholar').slice(0, 120),
      phone: (current.phoneNumber || user.phone || '').slice(0, 32),
      picture: (user.picture || current.photoURL || '').slice(0, 500),
      educationLevel: (user.educationLevel || 'Class 10 (Board)').slice(0, 80),
      updatedAt: Date.now(),
    };
    await updateDoc(docRef, editablePatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

/**
 * Save chat session permanently to Firebase Firestore using a single canonical session ID
 * (prevents double-prefixing and duplicate sessions across local + cloud merges).
 */
export const saveChatSessionToFirebase = async (session: StoredChatSession): Promise<string | null> => {
  const current = auth.currentUser;
  if (!current) return null;

  const canonicalId = canonicalChatSessionId(current.uid, session.id);
  const path = `${CHAT_SESSIONS_COLLECTION}/${canonicalId}`;
  try {
    const safeMessages = Array.isArray(session.messages)
      ? session.messages.slice(-100).map((m) => ({
          id: String(m.id || '').slice(0, 64),
          role: m.role === 'user' ? 'user' : 'ai',
          text: String(m.text || '').slice(0, 20000),
          timestamp:
            m.timestamp instanceof Date
              ? m.timestamp.toISOString()
              : String(m.timestamp || new Date().toISOString()).slice(0, 64),
          ...(m.model ? { model: String(m.model).slice(0, 80) } : {}),
        }))
      : [];

    await setDoc(
      doc(db, CHAT_SESSIONS_COLLECTION, canonicalId),
      {
        id: canonicalId,
        userId: current.uid,
        title: String(session.title || 'New Study Session').slice(0, 200),
        model: String(session.model || 'gemini-scholar').slice(0, 80),
        updatedAt: Date.now(),
        messages: safeMessages,
      },
      { merge: true }
    );
    return canonicalId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

/**
 * Fetch chat sessions owned by the currently signed-in user
 */
export const getChatSessionsFromFirebase = async (
  limitCount: number = 30
): Promise<StoredChatSession[]> => {
  const current = auth.currentUser;
  if (!current) return [];
  try {
    const q = query(
      collection(db, CHAT_SESSIONS_COLLECTION),
      where('userId', '==', current.uid),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs
        .map((d) => d.data() as StoredChatSession)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    return [];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CHAT_SESSIONS_COLLECTION);
  }
};

export const deleteChatSessionFromFirebase = async (sessionId: string): Promise<void> => {
  const current = auth.currentUser;
  if (!current) return;
  const canonicalId = canonicalChatSessionId(current.uid, sessionId);
  const path = `${CHAT_SESSIONS_COLLECTION}/${canonicalId}`;
  try {
    await deleteDoc(doc(db, CHAT_SESSIONS_COLLECTION, canonicalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

/**
 * Save news item to Firestore (admin-only per Firestore rules)
 */
export const saveNewsToFirebase = async (item: NewsItem): Promise<void> => {
  if (!auth.currentUser) return;
  const safeId = sanitizeDocId(item.id);
  const path = `${NEWS_COLLECTION}/${safeId}`;
  try {
    await setDoc(
      doc(db, NEWS_COLLECTION, safeId),
      {
        ...item,
        id: safeId,
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  } catch {
    // Non-admin clients silently rely on server-managed / local cache
  }
};

export const saveMultipleNewsToFirebase = async (items: NewsItem[]): Promise<void> => {
  if (!auth.currentUser) return;
  await Promise.allSettled(items.map((item) => saveNewsToFirebase(item)));
};

/**
 * Fetch permanent news stream from Firebase Firestore (requires signed-in user)
 */
export const getNewsFromFirebase = async (limitCount: number = 50): Promise<NewsItem[]> => {
  if (!auth.currentUser) return [];
  try {
    const q = query(collection(db, NEWS_COLLECTION), orderBy('timestamp', 'desc'), limit(limitCount));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => d.data() as NewsItem);
    }
    return [];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, NEWS_COLLECTION);
  }
};

/**
 * Listen for real-time news published across all users (only active when signed in)
 */
export const subscribeToRealtimeNews = (callback: (news: NewsItem[]) => void) => {
  if (!auth.currentUser) return () => {};
  try {
    const q = query(collection(db, NEWS_COLLECTION), orderBy('timestamp', 'desc'), limit(50));
    return onSnapshot(
      q,
      (snapshot) => {
        const news = snapshot.docs.map((d) => d.data() as NewsItem);
        if (news.length > 0) {
          callback(news);
        }
      },
      (err) => {
        console.warn('[Firebase Realtime] Subscription error:', err.message);
      }
    );
  } catch {
    return () => {};
  }
};

/**
 * Save quiz to Firestore (admin-only per Firestore rules)
 */
export const saveQuizToFirebase = async (quiz: {
  id: string;
  subject: string;
  level: string;
  timestamp: number;
  questions: Question[];
}): Promise<void> => {
  if (!auth.currentUser) return;
  const safeId = sanitizeDocId(quiz.id);
  try {
    await setDoc(doc(db, QUIZ_COLLECTION, safeId), { ...quiz, id: safeId }, { merge: true });
  } catch {
    // Non-admin clients keep quiz in local cache
  }
};

/**
 * Get permanent quizzes from Firebase
 */
export const getQuizzesFromFirebase = async (limitCount: number = 30): Promise<any[]> => {
  if (!auth.currentUser) return [];
  try {
    const q = query(collection(db, QUIZ_COLLECTION), orderBy('timestamp', 'desc'), limit(limitCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, QUIZ_COLLECTION);
  }
};

export interface FirestoreStudyVaultRecord {
  id: string;
  userId: string;
  kind: 'paper' | 'notes' | 'flashcards' | 'plan' | 'quiz' | 'questions' | 'notebook' | 'documind';
  title: string;
  subtitle?: string;
  subject?: string;
  classLevel?: string;
  boardOrExam?: string;
  chapter?: string;
  payloadJson: string;
  createdAt: number;
  updatedAt: number;
}

const STUDY_VAULT_SUBCOLLECTION = 'study_vault';

export const saveStudyVaultItemToFirebase = async (
  item: Omit<FirestoreStudyVaultRecord, 'userId'>
): Promise<void> => {
  const current = auth.currentUser;
  if (!current) return;

  const safeId = sanitizeDocId(item.id);
  const path = `${USERS_COLLECTION}/${current.uid}/${STUDY_VAULT_SUBCOLLECTION}/${safeId}`;
  const serialized = String(item.payloadJson || '{}').slice(0, 295000);
  const now = Date.now();

  const record: FirestoreStudyVaultRecord = {
    id: safeId,
    userId: current.uid,
    kind: item.kind,
    title: String(item.title || 'Saved Study Item').slice(0, 240),
    subtitle: String(item.subtitle || '').slice(0, 320),
    subject: String(item.subject || '').slice(0, 120),
    classLevel: String(item.classLevel || '').slice(0, 80),
    boardOrExam: String(item.boardOrExam || '').slice(0, 120),
    chapter: String(item.chapter || '').slice(0, 200),
    payloadJson: serialized,
    createdAt: typeof item.createdAt === 'number' && item.createdAt > 0 ? item.createdAt : now,
    updatedAt: now,
  };

  try {
    await setDoc(doc(db, USERS_COLLECTION, current.uid, STUDY_VAULT_SUBCOLLECTION, safeId), record, {
      merge: true,
    });
  } catch (error) {
    // Non-fatal offline tolerance: log structured warning without breaking local save
    console.warn('[StudyVault] Cloud mirror skipped:', path, error);
  }
};

export const getStudyVaultFromFirebase = async (
  uid?: string,
  limitCount = 120
): Promise<FirestoreStudyVaultRecord[]> => {
  const current = auth.currentUser;
  const targetUid = uid || current?.uid;
  if (!current || !targetUid || current.uid !== targetUid) return [];

  try {
    const q = query(
      collection(db, USERS_COLLECTION, current.uid, STUDY_VAULT_SUBCOLLECTION),
      orderBy('updatedAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as FirestoreStudyVaultRecord);
  } catch (error) {
    console.warn('[StudyVault] Could not load cloud vault:', error);
    return [];
  }
};

export const deleteStudyVaultItemFromFirebase = async (itemId: string): Promise<void> => {
  const current = auth.currentUser;
  if (!current) return;
  const safeId = sanitizeDocId(itemId);
  try {
    await deleteDoc(doc(db, USERS_COLLECTION, current.uid, STUDY_VAULT_SUBCOLLECTION, safeId));
  } catch (error) {
    console.warn('[StudyVault] Cloud delete skipped:', safeId, error);
  }
};
