import { StudyVaultItem, StudyVaultKind } from '../types';
import {
  sanitizeScopeSegment,
  safeGetStorageItem,
  safeSetStorageItem,
} from '../utils/safeStorage';
import {
  saveStudyVaultItemToFirebase,
  getStudyVaultFromFirebase,
  deleteStudyVaultItemFromFirebase,
} from './firestoreSync';

const VAULT_KEY_PREFIX = 'edusphere_study_vault_v2_';

type VaultListener = () => void;
const listeners = new Set<VaultListener>();
let activeUid: string | null = null;
let hydratedForUid: string | null = null;

function notifyVaultListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

function storageKeyFor(uid: string | null): string {
  return `${VAULT_KEY_PREFIX}${sanitizeScopeSegment(uid)}`;
}

function readLocalVault(uid: string | null): StudyVaultItem[] {
  if (!uid) return [];
  const raw = safeGetStorageItem<StudyVaultItem[]>(storageKeyFor(uid), []);
  return Array.isArray(raw) ? raw : [];
}

function writeLocalVault(uid: string | null, items: StudyVaultItem[]): void {
  if (!uid) return;
  const capped = items
    .slice()
    .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .slice(0, 150);
  safeSetStorageItem(storageKeyFor(uid), capped);
}

export const studyVaultService = {
  subscribe(listener: VaultListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  setActiveUser(uid: string | null): void {
    if (activeUid === uid) return;
    activeUid = uid;
    if (!uid) {
      hydratedForUid = null;
    }
    notifyVaultListeners();
  },

  getActiveUser(): string | null {
    return activeUid;
  },

  async hydrateFromCloud(uid: string): Promise<void> {
    if (!uid || hydratedForUid === uid) return;
    activeUid = uid;
    hydratedForUid = uid;
    try {
      const remoteRecords = await getStudyVaultFromFirebase(uid, 120);
      if (activeUid !== uid) return; // account switched mid-flight
      if (!remoteRecords.length) {
        notifyVaultListeners();
        return;
      }

      const localItems = readLocalVault(uid);
      const merged = new Map<string, StudyVaultItem>();
      for (const item of localItems) {
        if (item && item.id) merged.set(item.id, item);
      }

      for (const rec of remoteRecords) {
        try {
          const parsedPayload = JSON.parse(rec.payloadJson);
          const existing = merged.get(rec.id);
          if (!existing || (rec.updatedAt || 0) >= (existing.updatedAt || 0)) {
            merged.set(rec.id, {
              id: rec.id,
              userId: uid,
              kind: rec.kind,
              title: rec.title,
              subtitle: rec.subtitle,
              subject: rec.subject,
              classLevel: rec.classLevel,
              boardOrExam: rec.boardOrExam,
              chapter: rec.chapter,
              payload: parsedPayload,
              createdAt: rec.createdAt || Date.now(),
              updatedAt: rec.updatedAt || Date.now(),
            });
          }
        } catch {
          // skip corrupt JSON record
        }
      }

      writeLocalVault(uid, Array.from(merged.values()));
      notifyVaultListeners();
    } catch (err) {
      console.warn('[StudyVault] Hydrate error:', err);
    }
  },

  listByKind<T = any>(kind: StudyVaultKind, uidOverride?: string | null): StudyVaultItem<T>[] {
    const uid = uidOverride ?? activeUid;
    if (!uid) return [];
    return readLocalVault(uid)
      .filter((item) => item.kind === kind && item.userId === uid)
      .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)) as StudyVaultItem<T>[];
  },

  listAll(uidOverride?: string | null): StudyVaultItem[] {
    const uid = uidOverride ?? activeUid;
    if (!uid) return [];
    return readLocalVault(uid)
      .filter((item) => item.userId === uid)
      .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
  },

  getById<T = any>(id: string, uidOverride?: string | null): StudyVaultItem<T> | null {
    const uid = uidOverride ?? activeUid;
    if (!uid) return null;
    return (readLocalVault(uid).find((i) => i.id === id && i.userId === uid) as StudyVaultItem<T>) || null;
  },

  saveItem<T = any>(input: {
    id?: string;
    kind: StudyVaultKind;
    title: string;
    subtitle?: string;
    subject?: string;
    classLevel?: string;
    boardOrExam?: string;
    chapter?: string;
    payload: T;
    userId?: string | null;
  }): StudyVaultItem<T> | null {
    const uid = input.userId ?? activeUid;
    if (!uid) return null;

    const now = Date.now();
    const safeId =
      (input.id || `${input.kind}_${now}_${Math.random().toString(36).slice(2, 7)}`)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 120);

    const existingList = readLocalVault(uid);
    const existing = existingList.find((i) => i.id === safeId);

    const item: StudyVaultItem<T> = {
      id: safeId,
      userId: uid,
      kind: input.kind,
      title: String(input.title || 'Untitled').slice(0, 240),
      subtitle: input.subtitle ? String(input.subtitle).slice(0, 320) : undefined,
      subject: input.subject ? String(input.subject).slice(0, 120) : undefined,
      classLevel: input.classLevel ? String(input.classLevel).slice(0, 80) : undefined,
      boardOrExam: input.boardOrExam ? String(input.boardOrExam).slice(0, 120) : undefined,
      chapter: input.chapter ? String(input.chapter).slice(0, 200) : undefined,
      payload: input.payload,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    const nextList = [item, ...existingList.filter((i) => i.id !== safeId)];
    writeLocalVault(uid, nextList);
    notifyVaultListeners();

    // Mirror asynchronously to Firestore for permanent cross-device persistence
    try {
      const payloadJson = JSON.stringify(input.payload);
      if (payloadJson.length <= 295000) {
        void saveStudyVaultItemToFirebase({
          id: item.id,
          kind: item.kind,
          title: item.title,
          subtitle: item.subtitle,
          subject: item.subject,
          classLevel: item.classLevel,
          boardOrExam: item.boardOrExam,
          chapter: item.chapter,
          payloadJson,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        });
      }
    } catch {
      // keep local persistence even if serialization fails
    }

    return item;
  },

  deleteItem(id: string, uidOverride?: string | null): void {
    const uid = uidOverride ?? activeUid;
    if (!uid) return;
    const nextList = readLocalVault(uid).filter((i) => i.id !== id);
    writeLocalVault(uid, nextList);
    notifyVaultListeners();
    void deleteStudyVaultItemFromFirebase(id);
  },
};
