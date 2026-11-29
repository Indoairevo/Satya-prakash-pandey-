import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronUp,
  ChevronDown,
  ArrowUpRight,
  X,
  Sparkles,
} from 'lucide-react';
import {
  backgroundTaskService,
  BackgroundJobRecord,
  routeForBackgroundFeature,
} from '../services/backgroundTaskService';
import { Language } from '../types';

export const BackgroundJobsPill: React.FC<{ language: Language }> = ({ language }) => {
  const isHindi = language === 'hi';
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<BackgroundJobRecord[]>(() => backgroundTaskService.getJobs());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    return backgroundTaskService.subscribe(setJobs);
  }, []);

  const runningJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued');
  const recentFinished = jobs.filter(
    (j) => (j.status === 'completed' || j.status === 'failed') && Date.now() - (j.completedAt || j.updatedAt) < 24 * 60 * 60 * 1000
  );
  const unseenCompleted = recentFinished.filter((j) => j.status === 'completed' && !j.seen);

  const visibleJobs = [...runningJobs, ...recentFinished].slice(0, 6);
  if (visibleJobs.length === 0) return null;

  const handleOpenJob = (job: BackgroundJobRecord) => {
    backgroundTaskService.markSeen(job.jobId);
    if (job.vaultItemId) {
      backgroundTaskService.setPendingOpen(job.feature, job.vaultItemId);
    }
    setExpanded(false);
    navigate(routeForBackgroundFeature(job.feature));
  };

  return (
    <div
      data-no-pdf="true"
      className="print:hidden fixed bottom-20 xl:bottom-5 right-4 z-50 max-w-[340px] w-[calc(100vw-2rem)] sm:w-auto flex flex-col items-end gap-2"
    >
      {expanded && (
        <div
          role="region"
          aria-label={isHindi ? 'बैकग्राउंड जनरेशन सूची' : 'Background generations'}
          className="w-full sm:w-[340px] bg-white rounded-2xl border border-black/12 shadow-[0_16px_44px_rgba(0,0,0,0.16)] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-black/[0.06] flex items-center justify-between gap-2 bg-paper/60">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-ink" aria-hidden="true" />
              <span className="text-xs font-semibold text-ink">
                {isHindi ? 'बैकग्राउंड जनरेशन' : 'Background Tasks'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label={isHindi ? 'बंद करें' : 'Minimize'}
              className="w-7 h-7 rounded-lg hover:bg-black/[0.06] flex items-center justify-center text-slate-600"
            >
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-black/[0.06]">
            {visibleJobs.map((job) => (
              <div key={job.jobId} className="p-3.5 space-y-2 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {job.status === 'running' || job.status === 'queued' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-ink shrink-0" aria-hidden="true" />
                      ) : job.status === 'completed' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                      )}
                      <p className="text-xs font-semibold text-ink truncate">{job.title}</p>
                    </div>
                    {job.subtitle && (
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{job.subtitle}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void backgroundTaskService.dismissJob(job.jobId)}
                    aria-label={isHindi ? 'हटाएं' : 'Dismiss'}
                    className="p-1 rounded-md text-slate-400 hover:text-ink hover:bg-paper shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {(job.status === 'running' || job.status === 'queued') && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full bg-paper rounded-full overflow-hidden">
                      <div
                        className="h-full bg-ink rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(12, Math.min(95, job.progress || 20))}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {isHindi
                        ? `बैकग्राउंड में तैयार हो रहा है (${job.progress || 20}%) · आप ऐप में कहीं भी जा सकते हैं`
                        : `Generating on server (${job.progress || 20}%) · safe to navigate or close`}
                    </p>
                  </div>
                )}

                {job.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleOpenJob(job)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-ink text-white text-xs font-semibold hover:bg-black transition-colors"
                  >
                    <span>{isHindi ? 'तैयार है · अभी खोलें' : 'Ready · Open Now'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {job.status === 'failed' && (
                  <p className="text-[11px] text-red-700 leading-snug">
                    {job.error || (isHindi ? 'जनरेशन विफल रही।' : 'Generation failed.')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Floating Compact Pill Trigger */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full border shadow-[0_12px_32px_rgba(0,0,0,0.22)] text-xs font-semibold transition-all ${
          runningJobs.length > 0
            ? 'bg-night text-white border-white/15 hover:bg-black'
            : unseenCompleted.length > 0
            ? 'bg-emerald-700 text-white border-emerald-500/40 hover:bg-emerald-800'
            : 'bg-white text-ink border-black/15 hover:bg-paper'
        }`}
      >
        {runningJobs.length > 0 ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            <span>
              {isHindi
                ? `${runningJobs.length} बैकग्राउंड में तैयार हो रहा है...`
                : `${runningJobs.length} generating in background...`}
            </span>
          </>
        ) : unseenCompleted.length > 0 ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isHindi
                ? `${unseenCompleted.length} नया तैयार है · खोलें`
                : `${unseenCompleted.length} ready · Open`}
            </span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>
              {isHindi ? `हाल के कार्य (${visibleJobs.length})` : `Recent tasks (${visibleJobs.length})`}
            </span>
          </>
        )}
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
        ) : (
          <ChevronUp className="w-3.5 h-3.5 opacity-75" aria-hidden="true" />
        )}
      </button>
    </div>
  );
};
