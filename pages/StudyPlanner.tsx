import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Sparkles,
  Loader2,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  BookOpen,
  ListChecks,
  History,
  AlertCircle,
} from 'lucide-react';
import { getLangInstruction, Type } from '../services/geminiService';
import { useAppContext } from '../App';
import { StudyPlan, StudyVaultItem } from '../types';
import { FeatureHistoryPanel, PreloadedEntry } from '../components/FeatureHistoryPanel';
import { PRELOADED_STUDY_PLANS } from '../data/preloadedLibrary';
import { studyVaultService } from '../services/studyVaultService';
import { backgroundTaskService, BackgroundJobRecord } from '../services/backgroundTaskService';
import { MathMarkdown } from '../components/MathMarkdown';

export const StudyPlanner: React.FC = () => {
  const { user, language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';

  const [examName, setExamName] = useState('');
  const [days, setDays] = useState(14);
  const [subjects, setSubjects] = useState('');
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<StudyVaultItem<StudyPlan>[]>([]);
  const [activeVaultId, setActiveVaultId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [jobs, setJobs] = useState<BackgroundJobRecord[]>([]);
  const [waitingJobId, setWaitingJobId] = useState<string | null>(null);
  const [startingJob, setStartingJob] = useState(false);

  const EXAM_PRESETS = isHindi
    ? [
        {
          name: 'कक्षा 10 बोर्ड परीक्षा (UP / CBSE NCERT)',
          days: 14,
          subjects: 'विज्ञान (प्रकाश, विद्युत), गणित (द्विघात, त्रिकोणमिति), सामाजिक विज्ञान',
        },
        {
          name: 'कक्षा 12 बोर्ड — PCM',
          days: 15,
          subjects: 'भौतिकी (स्थिरवैद्युत, प्रकाशिकी), रसायन, गणित (कलन)',
        },
        {
          name: 'NEET UG NCERT बायोलॉजी व केमिस्ट्री बूस्टर',
          days: 15,
          subjects: 'जीव विज्ञान (NCERT), कार्बनिक रसायन, भौतिकी आंकिक',
        },
        {
          name: 'JEE Main 20-दिवसीय स्कोर बूस्टर',
          days: 20,
          subjects: 'यांत्रिकी, मोल संकल्पना, द्विघात व कलन',
        },
      ]
    : [
        {
          name: 'Class 10 Board Exam (UP / CBSE NCERT)',
          days: 14,
          subjects: 'Science (Light, Electricity), Maths (Quadratics, Trigonometry), Social Science',
        },
        {
          name: 'Class 12 Board — PCM',
          days: 15,
          subjects: 'Physics (Electrostatics, Optics), Chemistry, Calculus',
        },
        {
          name: 'NEET UG NCERT Biology & Chemistry Booster',
          days: 15,
          subjects: 'NCERT Biology, Organic Chemistry, Physics Numericals',
        },
        {
          name: 'JEE Main 20-Day Score Booster',
          days: 20,
          subjects: 'Mechanics, Mole Concept, Calculus & Coordinate Geometry',
        },
      ];

  useEffect(() => {
    const refresh = () => {
      setHistoryItems(studyVaultService.listByKind<StudyPlan>('plan', user?.id));
    };
    refresh();
    return studyVaultService.subscribe(refresh);
  }, [user?.id]);

  useEffect(() => {
    const onJobs = (all: BackgroundJobRecord[]) => {
      const relevant = all.filter((j) => j.feature === 'plan');
      setJobs(relevant);

      const pendingId = backgroundTaskService.consumePendingOpen('plan');
      if (pendingId) {
        const found = studyVaultService.getById<StudyPlan>(pendingId, user?.id);
        if (found?.payload?.schedule) {
          setPlan(found.payload);
          setActiveVaultId(found.id);
        }
      }

      if (waitingJobId) {
        const target = relevant.find((j) => j.jobId === waitingJobId);
        if (target?.status === 'completed' && target.parsedResult) {
          setPlan(target.parsedResult as StudyPlan);
          setActiveVaultId(target.vaultItemId || null);
          setWaitingJobId(null);
          backgroundTaskService.markSeen(target.jobId);
          addXP(40);
        } else if (target?.status === 'failed') {
          setErrorMsg(
            target.error ||
              (isHindi
                ? 'अध्ययन योजना तैयार नहीं हो सकी। कृपया पुनः प्रयास करें।'
                : 'Study plan generation failed. Please try again.')
          );
          setWaitingJobId(null);
        }
      }
    };

    const unsub = backgroundTaskService.subscribe(onJobs);
    void backgroundTaskService.syncFromServer();
    return unsub;
  }, [waitingJobId, user?.id, addXP, isHindi]);

  const preloadedList = useMemo(() => Object.entries(PRELOADED_STUDY_PLANS), []);
  const preloadedEntries: PreloadedEntry[] = useMemo(
    () =>
      preloadedList.map(([key, p]) => ({
        id: key,
        title: p.examName,
        subtitle: `${p.totalDays} ${isHindi ? 'दिन की योजना' : 'Day Plan'}`,
        meta: isHindi ? 'ऑफ़लाइन प्लान' : 'Offline Plan',
      })),
    [preloadedList, isHindi]
  );

  const handleSelectPreloaded = (key: string) => {
    const found = PRELOADED_STUDY_PLANS[key];
    if (found) {
      setPlan(found);
      setActiveVaultId(null);
      setErrorMsg(null);
    }
  };

  const handleGenerate = async (
    e?: React.FormEvent,
    preset?: { name: string; days: number; subjects: string }
  ) => {
    if (e) e.preventDefault();
    const finalExam = (preset?.name || examName).trim();
    const finalDays = preset?.days || days;
    const finalSubj = preset?.subjects || subjects;

    if (!finalExam || startingJob) return;
    setErrorMsg(null);
    setStartingJob(true);

    try {
      const prompt = `Create a structured, realistic ${finalDays}-day study plan for Indian student exam "${finalExam}". Focus subjects / weak areas: "${finalSubj || 'All core NCERT chapters'}". Include clear daily topics, 3 actionable tasks, and a high-yield exam tip for every day. ${getLangInstruction(language)}`;

      const config = {
        maxOutputTokens: 10000,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            examName: { type: Type.STRING },
            totalDays: { type: Type.NUMBER },
            schedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.NUMBER },
                  topics: { type: Type.ARRAY, items: { type: Type.STRING } },
                  tasks: { type: Type.ARRAY, items: { type: Type.STRING } },
                  tip: { type: Type.STRING },
                },
                required: ['day', 'topics', 'tasks'],
              },
            },
          },
          required: ['examName', 'totalDays', 'schedule'],
        },
      };

      const job = await backgroundTaskService.startJob({
        feature: 'plan',
        title: finalExam,
        subtitle: `${finalDays} ${isHindi ? 'दिन की योजना' : 'Day Schedule'}`,
        prompt,
        config,
        model: 'gemini-4-hydrogen',
        meta: { examName: finalExam, days: finalDays },
      });

      setWaitingJobId(job.jobId);
      setPlan(null);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (isHindi ? 'प्लान शुरू करने में त्रुटि आई।' : 'Could not start study plan generation.')
      );
    } finally {
      setStartingJob(false);
    }
  };

  const runningJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued');

  return (
    <div className="max-w-7xl mx-auto flex gap-6 pb-10">
      <FeatureHistoryPanel<StudyPlan>
        language={language}
        titleEn="Study Plans History"
        titleHi="स्टडी प्लान इतिहास"
        items={historyItems}
        activeId={activeVaultId}
        onSelect={(item) => {
          setPlan(item.payload);
          setActiveVaultId(item.id);
        }}
        onDelete={(id) => {
          studyVaultService.deleteItem(id, user?.id);
          if (activeVaultId === id) setActiveVaultId(null);
        }}
        preloaded={preloadedEntries}
        onSelectPreloaded={handleSelectPreloaded}
        mobileOpen={mobileHistoryOpen}
        onMobileClose={() => setMobileHistoryOpen(false)}
      />

      <div className="flex-1 min-w-0 space-y-6">
        <div className="bg-white p-5 sm:p-7 rounded-2xl border border-black/[0.08] flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-[-0.025em]">
                {t.plannerTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{t.plannerSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileHistoryOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-ink text-white text-xs font-semibold"
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isHindi ? `इतिहास (${historyItems.length})` : `History (${historyItems.length})`}
            </span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {runningJobs.length > 0 && (
          <div role="status" className="bg-ink text-white p-5 rounded-2xl border border-black/15 space-y-2">
            {runningJobs.map((job) => (
              <div key={job.jobId} className="space-y-2">
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span className="inline-flex items-center gap-2 truncate">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{job.title}</span>
                  </span>
                  <span className="text-xs font-mono text-zinc-300">{Math.round(job.progress || 15)}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${Math.max(12, job.progress || 15)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {!plan ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              {/* Instant Preloaded Plans */}
              <div className="bg-white p-5 rounded-2xl border border-black/[0.08] space-y-3">
                <h2 className="text-sm font-semibold text-ink">
                  {isHindi ? 'प्रीलोडेड ऑफ़लाइन स्टडी प्लान' : 'Preloaded Offline Study Plans'}
                </h2>
                <div className="space-y-2">
                  {preloadedList.map(([key, p]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectPreloaded(key)}
                      className="w-full p-3.5 rounded-xl bg-paper/70 hover:bg-paper border border-black/[0.06] text-left flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-emerald-700">
                          {p.totalDays} {isHindi ? 'दिन · ऑफ़लाइन तैयार' : 'Days · Offline Ready'}
                        </p>
                        <p className="text-sm font-semibold text-ink truncate">{p.examName}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-wider px-1">
                  {isHindi ? 'कस्टम AI प्लान प्रीसेट' : 'Quick AI Plan Presets'}
                </h2>
                {EXAM_PRESETS.map((ex) => (
                  <button
                    key={ex.name}
                    type="button"
                    onClick={() => void handleGenerate(undefined, ex)}
                    disabled={startingJob}
                    className="w-full p-4 bg-white rounded-2xl border border-black/[0.08] hover:border-ink transition-colors text-left flex justify-between items-center gap-3 disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <h3 className="font-semibold text-sm text-ink truncate">{ex.name}</h3>
                      <p className="text-xs text-slate-600 truncate mt-0.5">
                        {ex.days} {isHindi ? 'दिन' : 'days'} · {ex.subjects}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-black/[0.08] h-fit">
              <form onSubmit={handleGenerate} className="space-y-4">
                <div>
                  <label
                    htmlFor="planner-exam-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.plannerExamLabel}
                  </label>
                  <input
                    id="planner-exam-input"
                    type="text"
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder={
                      isHindi
                        ? 'जैसे: कक्षा 10 UP बोर्ड, कक्षा 12 भौतिकी...'
                        : 'e.g., Class 10 UP Board, Class 12 Physics...'
                    }
                    className="w-full px-4 py-3 min-h-[48px] rounded-xl bg-paper border border-black/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink text-base text-ink placeholder:text-slate-500"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="planner-days-input"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.plannerDaysLabel}
                  </label>
                  <input
                    id="planner-days-input"
                    type="number"
                    min={3}
                    max={60}
                    value={days}
                    onChange={(e) =>
                      setDays(Math.max(3, Math.min(60, parseInt(e.target.value, 10) || 7)))
                    }
                    className="w-full px-4 py-3 min-h-[48px] rounded-xl bg-paper border border-black/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink text-base text-ink"
                  />
                </div>

                <div>
                  <label
                    htmlFor="planner-weak-textarea"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t.plannerWeakLabel}
                  </label>
                  <textarea
                    id="planner-weak-textarea"
                    value={subjects}
                    onChange={(e) => setSubjects(e.target.value)}
                    placeholder={t.plannerWeakPlaceholder}
                    className="w-full p-4 rounded-xl bg-paper border border-black/12 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink text-base text-ink placeholder:text-slate-500 h-24 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={startingJob || !examName.trim()}
                  className="w-full bg-ink text-white py-3.5 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {startingJob ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{t.plannerGenerateBtn}</span>
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="bg-ink text-white p-6 rounded-2xl flex flex-wrap justify-between items-center gap-4">
              <div>
                <p className="text-xs font-medium text-zinc-300">
                  {isHindi ? 'आपकी दैनिक अध्ययन योजना' : 'Your Study Schedule'}
                </p>
                <h2 className="text-xl sm:text-2xl font-semibold mt-0.5">{plan.examName}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPlan(null);
                  setActiveVaultId(null);
                }}
                className="inline-flex items-center gap-2 bg-white text-ink hover:bg-zinc-100 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>{t.plannerReset}</span>
              </button>
            </div>

            <div className="grid gap-4">
              {plan.schedule.map((day) => (
                <article
                  key={day.day}
                  className="bg-white p-5 sm:p-6 rounded-2xl border border-black/[0.08] flex flex-col sm:flex-row gap-5"
                >
                  <div className="sm:w-20 shrink-0">
                    <div className="bg-paper border border-black/[0.08] text-ink w-16 h-16 rounded-xl flex flex-col items-center justify-center">
                      <span className="text-xs font-medium text-slate-600">
                        {isHindi ? 'दिन' : 'Day'}
                      </span>
                      <span className="text-xl font-semibold tabular-nums">{day.day}</span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isHindi ? 'अध्याय / विषय' : 'Topics'}</span>
                        </h3>
                        <ul className="space-y-2">
                          {day.topics.map((topicItem, i) => (
                            <li
                              key={i}
                              className="text-slate-800 text-sm bg-paper px-3.5 py-2 rounded-xl border border-black/[0.05]"
                            >
                              {topicItem}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                          <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isHindi ? 'दैनिक लक्ष्य' : 'Daily Tasks'}</span>
                        </h3>
                        <ul className="space-y-2">
                          {day.tasks.map((taskItem, i) => (
                            <li key={i} className="text-slate-800 text-sm flex items-start gap-2">
                              <CheckCircle2
                                className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{taskItem}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    {day.tip && (
                      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-950">
                        <MathMarkdown content={`**Tip:** ${day.tip}`} className="text-xs" />
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
