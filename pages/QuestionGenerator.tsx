import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  Sparkles,
  Loader2,
  BookOpen,
  History,
  AlertCircle,
  Compass,
} from 'lucide-react';
import { getLangInstruction, Type } from '../services/geminiService';
import { useAppContext } from '../App';
import { ExamQuestion, StudyVaultItem } from '../types';
import { MathMarkdown } from '../components/MathMarkdown';
import { FeatureHistoryPanel } from '../components/FeatureHistoryPanel';
import {
  ExamTrack,
  BoardId,
  BoardClassId,
  StreamId,
  CompetitiveExamId,
  BOARD_OPTIONS,
  BOARD_CLASSES,
  STREAM_OPTIONS,
  COMPETITIVE_EXAMS,
  getSubjectsForBoardClass,
  getSubjectsForCompetitiveExam,
} from '../data/curriculumCatalog';
import { studyVaultService } from '../services/studyVaultService';
import { backgroundTaskService, BackgroundJobRecord } from '../services/backgroundTaskService';

interface QuestionBankPayload {
  meta?: Record<string, any>;
  questions: ExamQuestion[];
}

const QUESTION_STYLE_OPTIONS = [
  { id: 'mixed', labelEn: 'Complete Board Mix (MCQ + 2M + 3M + 5M)', labelHi: 'संपूर्ण बोर्ड मिश्रण (MCQ + लघु + दीर्घ)' },
  { id: 'mcq', labelEn: 'MCQs Only (1 Mark)', labelHi: 'केवल बहुविकल्पीय (MCQ)' },
  { id: 'short', labelEn: 'Short Answer Only (2–3 Marks)', labelHi: 'केवल लघु उत्तरीय (2–3 अंक)' },
  { id: 'long', labelEn: 'Long Answer & Numericals (5 Marks)', labelHi: 'केवल दीर्घ उत्तरीय व आंकिक (5 अंक)' },
];

export const QuestionGenerator: React.FC = () => {
  const { user, language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';

  const [track, setTrack] = useState<ExamTrack>('board');
  const [board, setBoard] = useState<BoardId>('UP Board');
  const [classId, setClassId] = useState<BoardClassId>('Class 10');
  const [stream, setStream] = useState<StreamId>('Science (PCM)');
  const [competitiveExam, setCompetitiveExam] = useState<CompetitiveExamId>('NEET UG');
  const [subject, setSubject] = useState('Science');
  const [chapter, setChapter] = useState('');
  const [style, setStyle] = useState('mixed');
  const [count, setCount] = useState(10);

  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [activeTitle, setActiveTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<StudyVaultItem<QuestionBankPayload>[]>([]);
  const [activeVaultId, setActiveVaultId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [jobs, setJobs] = useState<BackgroundJobRecord[]>([]);
  const [waitingJobId, setWaitingJobId] = useState<string | null>(null);
  const [startingJob, setStartingJob] = useState(false);

  const classMeta = useMemo(() => BOARD_CLASSES.find((c) => c.id === classId), [classId]);

  const subjectOptions = useMemo(() => {
    if (track === 'competitive') {
      return getSubjectsForCompetitiveExam(competitiveExam);
    }
    return getSubjectsForBoardClass(classId, stream, board);
  }, [track, competitiveExam, classId, stream, board]);

  useEffect(() => {
    if (subjectOptions.length > 0 && !subjectOptions.some((s) => s.value === subject)) {
      setSubject(subjectOptions[0].value);
    }
  }, [subjectOptions, subject]);

  useEffect(() => {
    const refresh = () => {
      setHistoryItems(studyVaultService.listByKind<QuestionBankPayload>('questions', user?.id));
    };
    refresh();
    return studyVaultService.subscribe(refresh);
  }, [user?.id]);

  useEffect(() => {
    const onJobs = (all: BackgroundJobRecord[]) => {
      const relevant = all.filter((j) => j.feature === 'questions');
      setJobs(relevant);

      const pendingId = backgroundTaskService.consumePendingOpen('questions');
      if (pendingId) {
        const found = studyVaultService.getById<QuestionBankPayload>(pendingId, user?.id);
        if (found?.payload?.questions?.length) {
          setQuestions(found.payload.questions);
          setActiveTitle(found.title);
          setActiveVaultId(found.id);
        }
      }

      if (waitingJobId) {
        const target = relevant.find((j) => j.jobId === waitingJobId);
        if (target?.status === 'completed' && target.parsedResult) {
          const payload = target.parsedResult as QuestionBankPayload;
          if (Array.isArray(payload.questions) && payload.questions.length > 0) {
            setQuestions(payload.questions);
            setActiveTitle(target.title);
            setActiveVaultId(target.vaultItemId || null);
            addXP(40);
          }
          setWaitingJobId(null);
          backgroundTaskService.markSeen(target.jobId);
        } else if (target?.status === 'failed') {
          setErrorMsg(
            target.error ||
              (isHindi
                ? 'प्रश्न बैंक तैयार नहीं हो सका। कृपया पुनः प्रयास करें।'
                : 'Question bank generation failed. Please try again.')
          );
          setWaitingJobId(null);
        }
      }
    };

    const unsub = backgroundTaskService.subscribe(onJobs);
    void backgroundTaskService.syncFromServer();
    return unsub;
  }, [waitingJobId, user?.id, addXP, isHindi]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || startingJob) return;
    setErrorMsg(null);
    setStartingJob(true);

    const boardOrExam = track === 'competitive' ? competitiveExam : board;
    const effectiveLevel = track === 'competitive' ? competitiveExam : classId;
    const styleObj = QUESTION_STYLE_OPTIONS.find((s) => s.id === style);

    try {
      const chapterLine = chapter.trim()
        ? `STRICT CHAPTER-WISE FOCUS: All ${count} questions MUST come from chapter/topic "${chapter.trim()}".`
        : 'Cover the highest-weightage NCERT chapters across the syllabus.';

      const prompt = `Generate ${count} high-yield exam questions with full board-topper model answers.
TRACK: ${boardOrExam} (${effectiveLevel}${track === 'board' && classMeta?.hasStream ? ` · ${stream}` : ''})
SUBJECT: ${subject}
QUESTION FORMAT: ${styleObj?.labelEn || 'Mixed Board Format'}
${chapterLine}
Format all math/physics/chemistry equations in LaTeX ($...$). ${getLangInstruction(language)}`;

      const config = {
        maxOutputTokens: 12000,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  question: { type: Type.STRING },
                  answer: { type: Type.STRING },
                },
                required: ['type', 'question', 'answer'],
              },
            },
          },
          required: ['questions'],
        },
      };

      const title = chapter.trim()
        ? `${subject} · ${chapter.trim()} (${count} Qs)`
        : `${boardOrExam} ${track === 'board' ? classId : ''} — ${subject} (${count} Qs)`;

      const job = await backgroundTaskService.startJob({
        feature: 'questions',
        title: title.replace(/\s+/g, ' '),
        subtitle: styleObj ? (isHindi ? styleObj.labelHi : styleObj.labelEn) : style,
        prompt,
        config,
        model: 'gemini-4-hydrogen',
        meta: {
          track,
          boardOrExam,
          classLevel: effectiveLevel,
          subject,
          chapter: chapter.trim(),
          count,
        },
      });

      setWaitingJobId(job.jobId);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (isHindi ? 'प्रश्न बैंक शुरू करने में त्रुटि हुई।' : 'Could not start question generation.')
      );
    } finally {
      setStartingJob(false);
    }
  };

  const runningJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued');

  return (
    <div className="max-w-7xl mx-auto flex gap-6 pb-10">
      <FeatureHistoryPanel<QuestionBankPayload>
        language={language}
        titleEn="Question Bank History"
        titleHi="प्रश्न बैंक इतिहास"
        items={historyItems}
        activeId={activeVaultId}
        onSelect={(item) => {
          if (item.payload?.questions?.length) {
            setQuestions(item.payload.questions);
            setActiveTitle(item.title);
            setActiveVaultId(item.id);
          }
        }}
        onDelete={(id) => {
          studyVaultService.deleteItem(id, user?.id);
          if (activeVaultId === id) setActiveVaultId(null);
        }}
        mobileOpen={mobileHistoryOpen}
        onMobileClose={() => setMobileHistoryOpen(false)}
      />

      <div className="flex-1 min-w-0 space-y-6">
        {/* Header */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-black/[0.08] flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-[-0.025em]">
                {t.navQuestionBank}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {isHindi
                  ? 'अध्याय-वार (Chapter-wise) महत्वपूर्ण प्रश्न और आदर्श उत्तर · बोर्ड व NEET/JEE अलग-अलग'
                  : 'Chapter-wise board & competitive practice questions with full worked solutions'}
              </p>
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

        {/* Form */}
        <form
          onSubmit={handleGenerate}
          className="bg-white p-5 sm:p-6 rounded-2xl border border-black/[0.08] space-y-4"
        >
          {/* Board vs Competitive Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-paper border border-black/[0.06]">
            <button
              type="button"
              onClick={() => setTrack('board')}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                track === 'board' ? 'bg-ink text-white' : 'text-slate-700 hover:text-ink'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHindi ? 'बोर्ड परीक्षा' : 'School Board'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTrack('competitive')}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                track === 'competitive' ? 'bg-ink text-white' : 'text-slate-700 hover:text-ink'
              }`}
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHindi ? 'प्रतियोगी (NEET/JEE)' : 'Competitive (NEET/JEE)'}</span>
            </button>
          </div>

          {track === 'board' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="qb-board" className="block text-xs font-semibold text-slate-700">
                  {t.paperBoard}
                </label>
                <select
                  id="qb-board"
                  value={board}
                  onChange={(e) => setBoard(e.target.value as BoardId)}
                  className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                >
                  {BOARD_OPTIONS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {isHindi ? b.labelHi : b.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="qb-class" className="block text-xs font-semibold text-slate-700">
                  {t.paperClass}
                </label>
                <select
                  id="qb-class"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value as BoardClassId)}
                  className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                >
                  {BOARD_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isHindi ? c.labelHi : c.labelEn}
                    </option>
                  ))}
                </select>
              </div>
              {classMeta?.hasStream && (
                <div className="space-y-1">
                  <label htmlFor="qb-stream" className="block text-xs font-semibold text-slate-700">
                    {isHindi ? 'स्ट्रीम' : 'Stream'}
                  </label>
                  <select
                    id="qb-stream"
                    value={stream}
                    onChange={(e) => setStream(e.target.value as StreamId)}
                    className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                  >
                    {STREAM_OPTIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isHindi ? s.labelHi : s.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              <label htmlFor="qb-comp" className="block text-xs font-semibold text-slate-700">
                {isHindi ? 'प्रतियोगी परीक्षा' : 'Competitive Exam'}
              </label>
              <select
                id="qb-comp"
                value={competitiveExam}
                onChange={(e) => setCompetitiveExam(e.target.value as CompetitiveExamId)}
                className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              >
                {COMPETITIVE_EXAMS.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {isHindi ? ex.labelHi : ex.labelEn}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="qb-subject" className="block text-xs font-semibold text-slate-700">
                {isHindi ? 'विषय (कक्षा के अनुसार)' : 'Subject'}
              </label>
              <select
                id="qb-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-semibold text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              >
                {subjectOptions.map((s) => (
                  <option key={s.value} value={s.value}>
                    {isHindi ? s.labelHi : s.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="qb-chapter" className="block text-xs font-semibold text-slate-700">
                {isHindi ? 'अध्याय का नाम (Chapter-wise प्रश्न)' : 'Chapter Name (Chapter-wise Questions)'}
              </label>
              <input
                id="qb-chapter"
                type="text"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                placeholder={
                  isHindi
                    ? 'जैसे: कार्बन एवं उसके यौगिक, प्रकाशिकी...'
                    : 'e.g., Carbon & Its Compounds, Ray Optics...'
                }
                className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm text-ink placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 space-y-1">
              <label htmlFor="qb-style" className="block text-xs font-semibold text-slate-700">
                {isHindi ? 'प्रश्न प्रकार' : 'Question Pattern'}
              </label>
              <select
                id="qb-style"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              >
                {QUESTION_STYLE_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {isHindi ? o.labelHi : o.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="qb-count" className="block text-xs font-semibold text-slate-700">
                {isHindi ? 'संख्या' : 'Count'}
              </label>
              <select
                id="qb-count"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              >
                {[5, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} {isHindi ? 'प्रश्न' : 'Questions'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={startingJob || !subject}
            className="w-full py-3.5 min-h-[48px] bg-ink text-white rounded-xl font-semibold text-sm hover:bg-black disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
          >
            {startingJob ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {startingJob
                ? isHindi
                  ? 'बैकग्राउंड जनरेशन शुरू हो रहा है...'
                  : 'Starting question bank generation...'
                : isHindi
                ? 'अध्याय-वार प्रश्न बैंक बनाएं'
                : 'Generate Chapter-Wise Questions'}
            </span>
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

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

        {questions.length === 0 && runningJobs.length === 0 && (
          <div className="bg-white p-6 rounded-2xl border border-black/[0.08] text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-paper border border-black/[0.06] text-ink flex items-center justify-center mx-auto">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-ink">
              {isHindi
                ? 'किसी भी अध्याय के परीक्षा प्रश्न व आदर्श उत्तर एक क्लिक में पाएं'
                : 'Generate chapter-wise exam questions with full worked solutions'}
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {isHindi
                ? 'ऊपर अपना बोर्ड/प्रतियोगी परीक्षा, विषय और अध्याय का नाम लिखें — सभी सेट आपके इतिहास में सेव रहेंगे।'
                : 'Pick your Board or Competitive track, subject, and optional chapter above — every generated bank is saved permanently to your History.'}
            </p>
          </div>
        )}

        {questions.length > 0 && (
          <div className="space-y-4">
            {activeTitle && (
              <h2 className="text-lg font-semibold text-ink px-1">{activeTitle}</h2>
            )}
            {questions.map((q, i) => (
              <article
                key={q.id || i}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-black/[0.08] space-y-4"
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="bg-paper border border-black/[0.08] text-ink px-2.5 py-1 rounded-lg text-xs font-semibold">
                    {q.type}
                  </span>
                  <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                    #{String(i + 1).padStart(2, '0')}
                  </span>
                </div>
                <MathMarkdown content={q.question} className="text-base font-semibold text-ink" />
                <div className="p-4 bg-paper rounded-xl border border-black/[0.06] space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 block">
                    {isHindi ? 'आदर्श उत्तर' : 'Model Answer'}
                  </span>
                  <MathMarkdown content={q.answer} className="text-sm text-slate-800" />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};