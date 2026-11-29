import { authFetch } from './authService';
import { studyVaultService } from './studyVaultService';
import { StudyVaultKind } from '../types';

export type BackgroundFeature = 'paper' | 'notes' | 'flashcards' | 'plan' | 'quiz' | 'questions';

export interface BackgroundJobRecord {
  jobId: string;
  feature: BackgroundFeature;
  title: string;
  subtitle: string;
  meta: Record<string, any>;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  resultText?: string;
  parsedResult?: any;
  vaultItemId?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
  seen?: boolean;
}

const FEATURE_ROUTES: Record<BackgroundFeature, string> = {
  paper: '/dashboard/model-paper',
  notes: '/dashboard/notes-gen',
  flashcards: '/dashboard/flashcards',
  plan: '/dashboard/planner',
  quiz: '/dashboard/quiz',
  questions: '/dashboard/questions-gen',
};

export function routeForBackgroundFeature(feature: BackgroundFeature): string {
  return FEATURE_ROUTES[feature] || '/dashboard';
}

export function robustJsonExtract(raw: string): any {
  if (!raw) return null;
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

type JobListener = (jobs: BackgroundJobRecord[]) => void;

class BackgroundTaskManager {
  private jobs: BackgroundJobRecord[] = [];
  private listeners = new Set<JobListener>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private activeUid: string | null = null;
  private savedToVaultIds = new Set<string>();
  private pendingOpenItem: { feature: BackgroundFeature; vaultItemId: string } | null = null;

  subscribe(listener: JobListener): () => void {
    this.listeners.add(listener);
    listener(this.jobs);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getJobs(): BackgroundJobRecord[] {
    return this.jobs;
  }

  getJobsForFeature(feature: BackgroundFeature): BackgroundJobRecord[] {
    return this.jobs.filter((j) => j.feature === feature);
  }

  setPendingOpen(feature: BackgroundFeature, vaultItemId: string): void {
    this.pendingOpenItem = { feature, vaultItemId };
  }

  consumePendingOpen(feature: BackgroundFeature): string | null {
    if (this.pendingOpenItem && this.pendingOpenItem.feature === feature) {
      const id = this.pendingOpenItem.vaultItemId;
      this.pendingOpenItem = null;
      return id;
    }
    return null;
  }

  setActiveUser(uid: string | null): void {
    if (this.activeUid === uid) return;
    this.activeUid = uid;
    this.jobs = [];
    this.savedToVaultIds.clear();
    this.pendingOpenItem = null;
    this.stopPolling();
    this.emit();

    if (uid) {
      void this.syncFromServer();
    }
  }

  private emit(): void {
    const snapshot = [...this.jobs];
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // ignore listener failure
      }
    });
  }

  private ensurePolling(): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => {
      const hasActive = this.jobs.some((j) => j.status === 'running' || j.status === 'queued');
      if (!hasActive) {
        this.stopPolling();
        return;
      }
      void this.syncFromServer();
    }, 2500);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private normalizeAndPersistCompletedJob(job: BackgroundJobRecord): BackgroundJobRecord {
    if (job.status !== 'completed' || !job.resultText) return job;

    const existingVaultId = job.vaultItemId || `bg_${job.jobId}`;
    const alreadySaved = this.savedToVaultIds.has(job.jobId) || Boolean(studyVaultService.getById(existingVaultId));

    const parsed = job.parsedResult ?? robustJsonExtract(job.resultText);
    if (!parsed) {
      return {
        ...job,
        status: 'failed',
        error: 'Generated response could not be parsed cleanly. Please retry.',
      };
    }

    let normalizedPayload = parsed;
    if (job.feature === 'paper' && parsed && typeof parsed === 'object') {
      normalizedPayload = {
        ...parsed,
        id: parsed.id || existingVaultId,
        board: parsed.board || job.meta?.boardOrExam || 'Board',
        level: parsed.level || job.meta?.classLevel || 'Class 10',
        subject: parsed.subject || job.meta?.subject || 'General',
        chapterFocus: job.meta?.chapter || '',
        paperMode: job.meta?.paperMode || 'auto',
        createdAt: job.completedAt || job.createdAt || Date.now(),
      };
    } else if (job.feature === 'notes' && parsed && typeof parsed === 'object') {
      normalizedPayload = {
        ...parsed,
        id: parsed.id || existingVaultId,
        classLevel: job.meta?.classLevel || '',
        subject: job.meta?.subject || '',
        chapter: job.meta?.chapter || '',
        specificTopic: job.meta?.specificTopic || '',
        depth: job.meta?.depth || 'medium',
        createdAt: job.completedAt || job.createdAt || Date.now(),
      };
    } else if (job.feature === 'flashcards' && parsed && typeof parsed === 'object') {
      normalizedPayload = {
        topic: job.meta?.topic || job.title,
        cards: Array.isArray(parsed.flashcards) ? parsed.flashcards : Array.isArray(parsed) ? parsed : [],
      };
    } else if (job.feature === 'questions') {
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
        ? parsed.questions
        : [];
      normalizedPayload = {
        meta: job.meta,
        questions: list.map((q: any, idx: number) => ({
          ...q,
          id: q.id || `eq-${job.createdAt}-${idx}`,
        })),
      };
    } else if (job.feature === 'quiz') {
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
        ? parsed.questions
        : [];
      normalizedPayload = {
        subject: job.meta?.subject || '',
        level: job.meta?.classLevel || '',
        questions: list.map((q: any, idx: number) => ({
          ...q,
          id: q.id || `q-${job.createdAt}-${idx}`,
          level: q.level || job.meta?.classLevel || 'Class 10',
        })),
      };
    }

    if (!alreadySaved && this.activeUid) {
      studyVaultService.saveItem({
        id: existingVaultId,
        kind: job.feature as StudyVaultKind,
        title: job.title,
        subtitle: job.subtitle,
        subject: job.meta?.subject,
        classLevel: job.meta?.classLevel,
        boardOrExam: job.meta?.boardOrExam,
        chapter: job.meta?.chapter,
        payload: normalizedPayload,
        userId: this.activeUid,
      });
      this.savedToVaultIds.add(job.jobId);
    }

    return {
      ...job,
      parsedResult: normalizedPayload,
      vaultItemId: existingVaultId,
    };
  }

  async syncFromServer(): Promise<BackgroundJobRecord[]> {
    if (!this.activeUid) return [];
    const uidSnapshot = this.activeUid;
    try {
      const res = await authFetch('/api/jobs/list');
      if (!res.ok) return this.jobs;
      const data = await res.json();
      if (this.activeUid !== uidSnapshot) return [];

      const incoming: BackgroundJobRecord[] = Array.isArray(data?.jobs) ? data.jobs : [];
      const seenMap = new Map(this.jobs.map((j) => [j.jobId, j.seen]));

      this.jobs = incoming.map((raw) => {
        const enriched = this.normalizeAndPersistCompletedJob({
          ...raw,
          seen: seenMap.get(raw.jobId) ?? false,
        });
        return enriched;
      });

      if (this.jobs.some((j) => j.status === 'running' || j.status === 'queued')) {
        this.ensurePolling();
      } else {
        this.stopPolling();
      }

      this.emit();
      return this.jobs;
    } catch {
      return this.jobs;
    }
  }

  async startJob(params: {
    feature: BackgroundFeature;
    title: string;
    subtitle: string;
    prompt: string;
    config?: Record<string, any>;
    model?: string;
    meta?: Record<string, any>;
  }): Promise<BackgroundJobRecord> {
    const res = await authFetch('/api/jobs/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json().catch(() => ({} as any));
    if (!res.ok) {
      if (res.status === 429 && data?.code === 'DAILY_LIMIT_EXCEEDED' && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: data }));
      }
      throw new Error(data?.error || 'Could not start background generation.');
    }

    const created: BackgroundJobRecord = {
      ...data.job,
      seen: false,
    };

    this.jobs = [created, ...this.jobs.filter((j) => j.jobId !== created.jobId)];
    this.ensurePolling();
    this.emit();
    return created;
  }

  markSeen(jobId: string): void {
    this.jobs = this.jobs.map((j) => (j.jobId === jobId ? { ...j, seen: true } : j));
    this.emit();
  }

  async dismissJob(jobId: string): Promise<void> {
    this.jobs = this.jobs.filter((j) => j.jobId !== jobId);
    this.emit();
    try {
      await authFetch(`/api/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE' });
    } catch {
      // ignore network failure on dismissal
    }
  }
}

export const backgroundTaskService = new BackgroundTaskManager();
