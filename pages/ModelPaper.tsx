import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Trophy,
  BarChart3,
  HelpCircle,
  RefreshCw,
  ArrowLeft,
  Clock,
  AlertCircle,
  ClipboardCheck,
  Sparkles,
  Loader2,
  Printer,
  ShieldAlert,
  Play,
  FileText,
  WifiOff,
} from 'lucide-react';
import { generateModelPaperStream, evaluatePaper } from '../services/geminiService';
import { dbService } from '../services/dbService';
import { useAppContext } from '../App';
import { ModelPaper, GradedPaperResult } from '../types';
import { SUBJECTS } from '../constants';
import { MathMarkdown } from '../components/MathMarkdown';
import { AnswerFeedback } from '../components/AnswerFeedback';

const BOARDS = [
  'CBSE',
  'UP Board',
  'Bihar Board',
  'RBSE (Rajasthan)',
  'MP Board',
  'Maharashtra Board',
  'ICSE',
];
const CLASSES = [
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'JEE Foundation',
  'NEET Foundation',
];

export const ModelPaperGenerator: React.FC = () => {
  const { language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';
  const navigate = useNavigate();

  const [statusAlert, setStatusAlert] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [board, setBoard] = useState('CBSE');
  const [level, setLevel] = useState('Class 10');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [questionsFound, setQuestionsFound] = useState(0);
  const [liveQuestions, setLiveQuestions] = useState<string[]>([]);

  // Exam State
  const [paper, setPaper] = useState<ModelPaper | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [isExamActive, setIsExamActive] = useState(false);
  const [cheatingWarnings, setCheatingWarnings] = useState(0);
  const [savedPapers, setSavedPapers] = useState<ModelPaper[]>(() =>
    dbService.getSavedModelPapers()
  );

  // Results
  const [evaluating, setEvaluating] = useState(false);
  const [result, setResult] = useState<GradedPaperResult | null>(null);

  // Refs prevent stale closures on auto-submit and guard against duplicate submissions
  const paperRef = useRef<ModelPaper | null>(null);
  const answersRef = useRef<Record<string, string>>({});
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    paperRef.current = paper;
  }, [paper]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    if (!isExamActive) return;

    const handleBlur = () => {
      setCheatingWarnings((prev) => {
        const count = prev + 1;
        setStatusAlert(
          isHindi
            ? `चेतावनी #${count}: परीक्षा के दौरान टैब बदलना दर्ज किया गया है।`
            : `Warning #${count}: Tab switch detected during your timed exam session.`
        );
        return count;
      });
    };

    window.addEventListener('blur', handleBlur);
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      window.removeEventListener('blur', handleBlur);
      clearInterval(timer);
    };
  }, [isExamActive, isHindi]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + ':' : ''}${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`;
  };

  const runGenerate = async (
    targetSubject: string,
    targetLevel = level,
    targetBoard = board
  ) => {
    if (!targetSubject) return;
    setSubject(targetSubject);
    setLevel(targetLevel);
    setBoard(targetBoard);
    setStatusAlert(null);

    const aiKey = `${targetSubject}_${targetLevel}_${targetBoard}_${language}`;
    const cached = dbService.getSavedResult('paper', aiKey);
    if (cached) {
      setPaper(cached);
      dbService.saveModelPaper(cached);
      setSavedPapers(dbService.getSavedModelPapers());
      setTimeLeft(10800);
      setProgress(100);
      setQuestionsFound(25);
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatusAlert(
        isHindi
          ? 'ऑफलाइन नया पेपर नहीं बन सकता। सेव किए गए पेपर नीचे उपलब्ध हैं।'
          : 'A new paper cannot be generated offline. Your saved papers are available below.'
      );
      return;
    }

    setLoading(true);
    setPaper(null);
    setResult(null);
    setAnswers({});
    setCheatingWarnings(0);
    setProgress(0);
    setQuestionsFound(0);
    setLiveQuestions([]);

    try {
      const iterator = generateModelPaperStream(targetSubject, targetLevel, targetBoard, language);
      let finalData: ModelPaper | null = null;

      while (true) {
        const { value, done } = await iterator.next();
        if (done) {
          finalData = value as ModelPaper | null;
          break;
        }
        if (value) {
          const streamValue = value as { text: string; questionsFound: number };
          setQuestionsFound(streamValue.questionsFound);
          const estimatedProgress = Math.min(99, Math.floor((streamValue.questionsFound / 25) * 100));
          setProgress(estimatedProgress);

          const matches = [...streamValue.text.matchAll(/"question"\s*:\s*"([^"]+)"/g)];
          if (matches.length > 0) {
            setLiveQuestions(matches.map((m) => m[1]));
          }
        }
      }

      if (finalData) {
        setPaper(finalData);
        dbService.saveResult('paper', aiKey, finalData);
        dbService.saveModelPaper(finalData);
        setSavedPapers(dbService.getSavedModelPapers());
        setTimeLeft(10800);
        setProgress(100);
      } else {
        setStatusAlert(
          isHindi
            ? 'मॉडल पेपर तैयार नहीं हो सका। कृपया पुनः प्रयास करें।'
            : 'Failed to generate paper. Please try again.'
        );
      }
    } catch (e) {
      console.error(e);
      setStatusAlert(
        isHindi
          ? 'पेपर बनाते समय कनेक्शन त्रुटि हुई। कृपया पुनः प्रयास करें।'
          : 'Connection error while generating paper. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = () => {
    void runGenerate(subject, level, board);
  };

  const startExam = () => {
    setStatusAlert(null);
    if (paper) {
      const savedAnswers = dbService.getPaperAnswers(paper.id);
      setAnswers(savedAnswers);
      answersRef.current = savedAnswers;
    }
    setIsExamActive(true);
  };

  const handleAnswerChange = (qId: string, value: string) => {
    const updatedAnswers = { ...answersRef.current, [qId]: value };
    answersRef.current = updatedAnswers;
    setAnswers(updatedAnswers);
    if (paper) dbService.savePaperAnswers(paper.id, updatedAnswers);
  };

  const handleSubmit = useCallback(async () => {
    const latestPaper = paperRef.current;
    if (!latestPaper || isSubmittingRef.current) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      dbService.savePaperAnswers(latestPaper.id, answersRef.current);
      setStatusAlert(
        isHindi
          ? 'आपके उत्तर इस डिवाइस पर सेव हैं। AI मूल्यांकन के लिए इंटरनेट से जुड़कर फिर से जमा करें।'
          : 'Your answers are saved on this device. Reconnect to the internet and submit again for AI grading.'
      );
      return;
    }

    isSubmittingRef.current = true;
    setStatusAlert(null);
    setIsExamActive(false);
    setEvaluating(true);
    try {
      const graded = await evaluatePaper(latestPaper, answersRef.current, language);
      if (graded) {
        setResult(graded);
        dbService.savePaperAnswers(latestPaper.id, answersRef.current);
        addXP(graded.totalScore * 2);
      } else {
        setStatusAlert(
          isHindi
            ? 'मूल्यांकन परिणाम नहीं मिल सका। कृपया दोबारा सबमिट करें।'
            : 'Grading did not return a score. Please try submitting again.'
        );
      }
    } catch {
      dbService.savePaperAnswers(latestPaper.id, answersRef.current);
      setStatusAlert(
        isHindi
          ? 'मूल्यांकन विफल रहा। कृपया अपना इंटरनेट जांचें और पुनः प्रयास करें।'
          : 'Grading failed. Please check your connection and try again.'
      );
    } finally {
      setEvaluating(false);
      isSubmittingRef.current = false;
    }
  }, [addXP, isHindi, language]);

  const openSavedPaper = (savedPaper: ModelPaper) => {
    setPaper(savedPaper);
    setSubject(savedPaper.subject);
    setLevel(savedPaper.level);
    setBoard(savedPaper.board);
    setAnswers(dbService.getPaperAnswers(savedPaper.id));
    setResult(null);
    setTimeLeft(10800);
    setStatusAlert(null);
  };

  // Dedicated auto-submit effect when exam timer hits 0 (never triggered inside a state updater)
  useEffect(() => {
    if (isExamActive && timeLeft === 0 && paperRef.current && !isSubmittingRef.current) {
      void handleSubmit();
    }
  }, [isExamActive, timeLeft, handleSubmit]);

  // 1. EVALUATED RESULT VIEW
  if (result) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        <div className="bg-ink p-6 sm:p-8 rounded-2xl text-white border border-black/15 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div
              className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Trophy className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em]">
                {isHindi ? 'पेपर का मूल्यांकन पूरा हुआ' : 'Paper Evaluated'}
              </h1>
              <p className="text-sm text-zinc-300 mt-1">
                {isHindi
                  ? `${paper?.subject} (${paper?.level}) का विस्तृत विश्लेषण और आदर्श उत्तर नीचे देखें।`
                  : `Detailed AI examiner breakdown for your ${paper?.subject} (${paper?.level}) paper.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white text-ink text-sm font-semibold hover:bg-zinc-100 shrink-0"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>{t.paperPrint}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-black/[0.08]">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              {isHindi ? 'कुल अंक' : 'Total Score'}
            </p>
            <p className="text-3xl font-semibold text-ink tabular-nums mt-2">
              {result.totalScore}{' '}
              <span className="text-base text-slate-600 font-normal">/ {result.maxScore}</span>
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-black/[0.08]">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              {t.accuracy}
            </p>
            <p className="text-3xl font-semibold text-emerald-700 tabular-nums mt-2">
              {result.percentage}%
            </p>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-black/[0.08]">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              {isHindi ? 'परीक्षा अनुशासन' : 'Session Status'}
            </p>
            <p
              className={`text-lg font-semibold mt-2 ${
                cheatingWarnings === 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {cheatingWarnings === 0
                ? isHindi
                  ? 'पूर्णतः स्वच्छ सत्र'
                  : 'Verified Clean'
                : isHindi
                ? `${cheatingWarnings} चेतावनी दर्ज`
                : `${cheatingWarnings} Tab Warning(s)`}
            </p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-black/[0.08] space-y-2">
          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
            {isHindi ? 'समग्र टिप्पणी' : 'Overall Examiner Feedback'}
          </p>
          <MathMarkdown content={result.overallFeedback || ''} className="text-base text-ink" />
          <AnswerFeedback
            feature="model_paper"
            messageId={`paper_${paper?.subject}_${Date.now()}`}
            language={language}
            context={{ questionSnippet: `${paper?.board} ${paper?.level} ${paper?.subject}` }}
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-ink" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-ink tracking-[-0.02em]">
              {isHindi ? 'प्रश्न-वार विश्लेषण' : 'Question-wise Analysis'}
            </h2>
          </div>

          {result.questionResults.map((res, i) => (
            <article
              key={i}
              className="bg-white p-5 sm:p-6 rounded-2xl border border-black/[0.08] space-y-4"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                <div className="flex-1">
                  <span className="text-xs font-semibold text-slate-600 block mb-1">
                    {isHindi ? `प्रश्न ${i + 1}` : `Question ${i + 1}`}
                  </span>
                  <MathMarkdown content={res.questionText} className="text-base font-semibold text-ink" />
                </div>
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-semibold shrink-0 border ${
                    res.status === 'Correct'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : res.status === 'Partial'
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {res.obtainedMarks} / {res.maxMarks} {isHindi ? 'अंक' : 'Marks'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-paper rounded-xl border border-black/[0.06]">
                  <p className="text-xs font-semibold text-slate-600 mb-1.5">
                    {isHindi ? 'आपका उत्तर' : 'Your Answer'}
                  </p>
                  <p className="text-sm text-slate-800 whitespace-pre-line">
                    {res.userAnswer || (isHindi ? 'कोई उत्तर नहीं लिखा गया।' : 'No answer provided.')}
                  </p>
                </div>
                <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-200/80">
                  <p className="text-xs font-semibold text-emerald-900 mb-1.5">
                    {isHindi ? 'आदर्श उत्तर' : 'Ideal Solution'}
                  </p>
                  <MathMarkdown content={res.idealAnswer || ''} className="text-sm text-slate-900" />
                </div>
              </div>

              <div className="p-4 bg-paper rounded-xl border border-black/[0.08] flex items-start gap-3">
                <HelpCircle className="w-4 h-4 text-ink shrink-0 mt-0.5" aria-hidden="true" />
                <div className="flex-1">
                  <p className="text-xs font-semibold text-slate-700 mb-1">
                    {isHindi ? 'सुधार हेतु सुझाव' : 'Examiner Tip'}
                  </p>
                  <MathMarkdown content={res.feedback || ''} className="text-sm text-slate-800" />
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              setPaper(null);
              setResult(null);
            }}
            className="flex-1 py-3.5 min-h-[48px] bg-ink text-white rounded-xl font-semibold text-sm hover:bg-black inline-flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>{t.paperNewPaper}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex-1 py-3.5 min-h-[48px] bg-white text-ink border border-black/15 rounded-xl font-semibold text-sm hover:bg-paper inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.dashboard}</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. ACTIVE TIMED EXAM VIEW
  if (isExamActive && paper) {
    const totalQuestionCount =
      paper.sections.reduce((acc, s) => acc + (s.questions?.length || 0), 0) || 1;
    const answeredCount = Object.values(answers).filter((v) => v && v.trim().length > 0).length;
    const completionPct = Math.min(100, Math.round((answeredCount / totalQuestionCount) * 100));

    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        {statusAlert && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> {statusAlert}
            </span>
            <button
              type="button"
              onClick={() => setStatusAlert(null)}
              className="text-xs font-semibold underline shrink-0"
            >
              {t.close}
            </button>
          </div>
        )}

        <div className="bg-white/95 backdrop-blur-md border border-black/[0.08] sticky top-2 z-30 p-4 rounded-2xl shadow-[0_4px_16px_rgba(0,0,0,0.06)] flex flex-wrap justify-between items-center gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-ink">
              {paper.subject} · {paper.board} ({paper.level})
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                  timeLeft < 300 ? 'text-red-700' : 'text-slate-700'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {formatTime(timeLeft)}
              </span>
              <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-ink transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <span className="text-xs font-semibold text-slate-600">
                {answeredCount}/{totalQuestionCount}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {cheatingWarnings > 0 && (
              <span className="inline-flex items-center gap-1 text-xs bg-red-50 border border-red-200 text-red-800 px-2.5 py-1 rounded-lg font-semibold">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                {cheatingWarnings}
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleSubmit()}
              className="bg-ink text-white px-5 py-2.5 min-h-[44px] rounded-xl font-semibold hover:bg-black transition-colors text-sm"
            >
              {isHindi ? 'पेपर जमा करें' : 'Submit Paper'}
            </button>
          </div>
        </div>

        <div className="space-y-6">
          {paper.sections.map((section, idx) => (
            <section
              key={idx}
              className="bg-white p-5 sm:p-7 rounded-2xl border border-black/[0.08] space-y-6"
            >
              <div className="border-b border-black/[0.06] pb-4 flex flex-wrap justify-between items-start gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-semibold text-ink">{section.title}</h2>
                  <p className="text-xs font-medium text-slate-600 mt-1">{section.instruction}</p>
                </div>
                <span className="text-xs font-semibold text-slate-700 bg-paper px-3 py-1 rounded-lg border border-black/[0.06]">
                  {isHindi
                    ? `खंड ${String.fromCharCode(65 + idx)}`
                    : `Section ${String.fromCharCode(65 + idx)}`}
                </span>
              </div>

              <div className="space-y-6">
                {section.questions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="p-4 sm:p-5 rounded-xl bg-paper/70 border border-black/[0.06] space-y-3"
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex gap-2.5 flex-1">
                        <span className="text-sm font-semibold text-slate-700 shrink-0">
                          {qIdx + 1}.
                        </span>
                        <MathMarkdown
                          content={q.question}
                          className="text-base font-medium text-ink"
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-black/[0.08] whitespace-nowrap shrink-0">
                        {q.marks} {isHindi ? 'अंक' : 'Marks'}
                      </span>
                    </div>

                    {q.type === 'MCQ' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {q.options?.map((opt, i) => (
                          <label
                            key={i}
                            className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[48px] ${
                              answers[q.id] === opt
                                ? 'bg-white border-ink ring-1 ring-ink'
                                : 'bg-white border-black/[0.08] hover:border-black/25'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              value={opt}
                              checked={answers[q.id] === opt}
                              onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                              className="w-4 h-4 accent-slate-900 shrink-0"
                            />
                            <MathMarkdown content={opt} className="text-sm text-ink" />
                          </label>
                        ))}
                      </div>
                    ) : (
                      <div>
                        <label htmlFor={`answer-${q.id}`} className="sr-only">
                          {isHindi ? `प्रश्न ${qIdx + 1} का उत्तर` : `Answer for question ${qIdx + 1}`}
                        </label>
                        <textarea
                          id={`answer-${q.id}`}
                          value={answers[q.id] || ''}
                          onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                          placeholder={
                            isHindi
                              ? 'अपना विस्तृत उत्तर यहाँ लिखें...'
                              : 'Write your step-by-step answer here...'
                          }
                          rows={q.marks > 5 ? 7 : 4}
                          className="w-full p-3.5 rounded-xl border border-black/12 bg-white focus:border-ink focus:ring-2 focus:ring-ink/15 outline-none transition-colors text-base text-ink placeholder:text-slate-500 resize-y"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    );
  }

  // 3. GENERATOR / PREVIEW / EMPTY STATE VIEW
  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8">
      {/* Unified Header */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-start gap-4">
        <div
          className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <ClipboardCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
            {t.paperTitle}
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 mt-1">{t.paperSubtitle}</p>
        </div>
      </div>

      {statusAlert && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" /> {statusAlert}
          </span>
          <button
            type="button"
            onClick={() => setStatusAlert(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            {t.close}
          </button>
        </div>
      )}

      {paper ? (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-6">
          <h2 className="text-xl font-semibold text-ink border-b border-black/[0.06] pb-3">
            {isHindi ? 'प्रश्न-पत्र विवरण' : 'Exam Summary'}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 bg-paper rounded-xl border border-black/[0.06]">
              <p className="text-xs font-medium text-slate-600">{t.paperBoard}</p>
              <p className="text-base font-semibold text-ink mt-1">{paper.board}</p>
            </div>
            <div className="p-4 bg-paper rounded-xl border border-black/[0.06]">
              <p className="text-xs font-medium text-slate-600">{t.paperClass}</p>
              <p className="text-base font-semibold text-ink mt-1">{paper.level}</p>
            </div>
            <div className="p-4 bg-paper rounded-xl border border-black/[0.06]">
              <p className="text-xs font-medium text-slate-600">{isHindi ? 'समय' : 'Duration'}</p>
              <p className="text-base font-semibold text-ink mt-1">
                {isHindi ? '3 घंटे' : '3 Hours'}
              </p>
            </div>
            <div className="p-4 bg-paper rounded-xl border border-black/[0.06]">
              <p className="text-xs font-medium text-slate-600">
                {isHindi ? 'पूर्णांक' : 'Total Marks'}
              </p>
              <p className="text-base font-semibold text-ink mt-1">{paper.totalMarks}</p>
            </div>
          </div>

          <div className="bg-amber-50 p-5 rounded-xl border border-amber-200 space-y-2">
            <h3 className="text-xs font-semibold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>{isHindi ? 'परीक्षा निर्देश' : 'Exam Instructions'}</span>
            </h3>
            <ul className="space-y-1.5 text-amber-950 text-sm list-disc pl-5">
              <li>
                {isHindi
                  ? 'प्रश्न-पत्र में बहुविकल्पीय (खंड A) और वर्णनात्मक (खंड B–D) प्रश्न शामिल हैं।'
                  : 'Contains Objective MCQs (Section A) and Descriptive Questions (Sections B–D).'}
              </li>
              <li>
                {isHindi
                  ? 'पेपर जमा करने पर AI परीक्षक आपके उत्तरों को बोर्ड अंक योजना के अनुसार जाँचेगा।'
                  : 'Submit anytime to receive AI board-style marking and ideal NCERT solutions.'}
              </li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={startExam}
              className="flex-1 py-3.5 min-h-[48px] bg-ink text-white rounded-xl font-semibold text-sm hover:bg-black inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{isHindi ? 'परीक्षा शुरू करें' : 'Start Exam'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPaper(null)}
              className="px-6 py-3.5 min-h-[48px] bg-white border border-black/12 text-slate-700 rounded-xl font-semibold text-sm hover:bg-paper transition-colors"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="bg-white p-6 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="model-paper-board"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.paperBoard}
                </label>
                <select
                  id="model-paper-board"
                  value={board}
                  onChange={(e) => setBoard(e.target.value)}
                  className="w-full px-4 py-3 min-h-[48px] bg-paper border border-black/12 rounded-xl font-medium text-base text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                >
                  {BOARDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="model-paper-class"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {t.paperClass}
                </label>
                <select
                  id="model-paper-class"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full px-4 py-3 min-h-[48px] bg-paper border border-black/12 rounded-xl font-medium text-base text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="model-paper-subject"
                className="block text-xs font-semibold text-slate-700"
              >
                {t.paperSubject}
              </label>
              <select
                id="model-paper-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-4 py-3 min-h-[48px] bg-paper border border-black/12 rounded-xl font-semibold text-base text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
              >
                <option value="">
                  {isHindi ? '-- विषय चुनें --' : '-- Choose Subject --'}
                </option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || !subject}
              className="w-full py-3.5 min-h-[48px] bg-ink text-white rounded-xl font-semibold text-sm hover:bg-black transition-colors disabled:opacity-50 flex items-center justify-center gap-2 relative overflow-hidden"
            >
              {loading && (
                <div
                  className="absolute left-0 top-0 h-full bg-white/15 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-2">
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {loading
                    ? `${t.paperGenerating} ${progress}% (${questionsFound})`
                    : t.paperGenerate}
                </span>
              </span>
            </button>

            {loading && liveQuestions.length > 0 && (
              <div className="p-4 bg-paper rounded-xl border border-black/[0.06] max-h-56 overflow-y-auto space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  {isHindi ? 'प्रश्न तैयार हो रहे हैं...' : 'Drafting questions...'}
                </p>
                {liveQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-white rounded-xl border border-black/[0.06] text-sm text-slate-800"
                  >
                    <span className="font-semibold text-slate-600 mr-1.5">Q{idx + 1}.</span>
                    {q}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Strong Empty State Quick-Start */}
          {!loading && !subject && (
            <div className="bg-white p-6 rounded-2xl border border-black/[0.08] text-center space-y-3">
              <h2 className="text-base font-semibold text-ink">{t.paperEmptyTitle}</h2>
              <p className="text-sm text-slate-600 max-w-md mx-auto">{t.paperEmptySub}</p>
              <button
                type="button"
                onClick={() => void runGenerate('Physics', 'Class 10', 'CBSE')}
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-paper border border-black/15 text-ink font-semibold text-sm hover:bg-ink hover:text-white transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{t.paperEmptyCta}</span>
              </button>
            </div>
          )}

          {savedPapers.length > 0 && (
            <section className="bg-white p-6 rounded-2xl border border-black/[0.08] space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                  <WifiOff className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    {isHindi ? 'ऑफलाइन के लिए सेव किए गए पेपर' : 'Papers saved for offline study'}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    {isHindi
                      ? 'ये पेपर इस डिवाइस पर उपलब्ध हैं। आपके लिखे उत्तर भी अपने-आप सेव होते हैं।'
                      : 'These papers are stored on this device. Your answers are saved automatically.'}
                  </p>
                </div>
              </div>
              <div className="grid gap-2">
                {savedPapers.map((savedPaper) => (
                  <button
                    key={savedPaper.id}
                    type="button"
                    onClick={() => openSavedPaper(savedPaper)}
                    className="w-full flex items-center justify-between gap-3 p-3.5 rounded-xl border border-black/[0.08] bg-paper/60 hover:bg-paper text-left transition-colors"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink truncate">
                        {savedPaper.subject} · {savedPaper.level}
                      </span>
                      <span className="block text-xs text-slate-600 mt-0.5">
                        {savedPaper.board} · {savedPaper.totalMarks}{' '}
                        {isHindi ? 'अंक' : 'marks'}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-ink whitespace-nowrap">
                      {isHindi ? 'खोलें' : 'Open'}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {evaluating && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center"
          role="status"
        >
          <div className="bg-white p-8 rounded-2xl max-w-sm w-full space-y-3 border border-black/10">
            <Loader2 className="w-10 h-10 text-ink animate-spin mx-auto" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-ink">
              {isHindi ? 'उत्तर-पुस्तिका की जाँच हो रही है...' : 'Evaluating Your Paper...'}
            </h2>
            <p className="text-sm text-slate-600">
              {isHindi
                ? 'बोर्ड अंक योजना के अनुसार हर उत्तर की जाँच की जा रही है।'
                : 'Grading each answer against board marking criteria.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};