import React, { useState, useEffect } from 'react';
import { EducationLevel, Question, Subject } from '../types';
import { SUBJECTS } from '../constants';
import { fetchQuizQuestions, getQuizHint } from '../services/geminiService';
import { dbService } from '../services/dbService';
import { useAppContext } from '../App';
import { MathMarkdown } from '../components/MathMarkdown';
import { getOfflineQuizQuestions, getOfflineQuizCount } from '../services/offlineQuizService';
import { AnswerFeedback } from '../components/AnswerFeedback';
import {
  Trophy,
  Brain,
  Zap,
  Sparkles,
  Clock,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Loader2,
  BookOpen,
  Lightbulb,
  Layers,
} from 'lucide-react';

type QuizViewMode = 'quiz' | 'flashcards';
type QuizState = 'intro' | 'subject_select' | 'level_select' | 'loading' | 'active' | 'result';

const CLASS_LEVELS: EducationLevel[] = ['Class 10', 'Class 12', 'B.A', 'B.Tech', 'General Learner'];

export const Quiz: React.FC = () => {
  const { language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';

  const [gameState, setGameState] = useState<QuizState>('intro');
  const [viewMode, setViewMode] = useState<QuizViewMode>('quiz');
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(30);
  const [showHint, setShowHint] = useState(false);
  const [loadingHint, setLoadingHint] = useState(false);
  const [hintText, setHintText] = useState('');
  const [isFlipped, setIsFlipped] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [automatedQuizzes, setAutomatedQuizzes] = useState(dbService.getAutomatedQuizzes());

  useEffect(() => {
    const handleTick = () => {
      setAutomatedQuizzes(dbService.getAutomatedQuizzes());
    };
    window.addEventListener('edusphere_automation_tick', handleTick);
    return () => window.removeEventListener('edusphere_automation_tick', handleTick);
  }, []);

  const isAnswered = userAnswers.length > currentQuestionIndex;

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (gameState === 'active' && viewMode === 'quiz' && timeLeft > 0 && !isAnswered) {
      timer = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
    } else if (timeLeft === 0 && gameState === 'active' && !isAnswered) {
      handleAnswer(-1);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [gameState, timeLeft, isAnswered, viewMode]);

  const initQuiz = () => {
    setCurrentQuestionIndex(0);
    setUserAnswers([]);
    setTimeLeft(30);
    setShowHint(false);
    setHintText('');
    setIsFlipped(false);
  };

  const handleSubjectSelect = (subject: Subject) => {
    setSelectedSubject(subject);
    setGameState('level_select');
  };

  const loadQuestions = async (
    level: EducationLevel,
    forceNew = false,
    overrideSubject?: Subject
  ) => {
    const subj = overrideSubject || selectedSubject;
    if (!subj) return;
    setSelectedSubject(subj);
    setSelectedLevel(level);
    setErrorMsg(null);

    const saved = dbService.getLastQuiz(subj, level);
    if (saved.length > 0 && !forceNew) {
      setQuestions(saved);
      setGameState('active');
      initQuiz();
      return;
    }

    setGameState('loading');

    // Offline-first: try the local question bank before making a network request.
    // This keeps the quiz usable when Gemini/API access is unavailable.
    const offlineQuestions = getOfflineQuizQuestions(subj, level, 10);

    try {
      const newQuestions = await fetchQuizQuestions(level, subj, language);
      if (newQuestions.length > 0) {
        dbService.saveLastQuiz(subj, level, newQuestions);
        setQuestions(newQuestions);
        setGameState('active');
        initQuiz();
        return;
      }
    } catch {
      // Fall through to the local offline bank.
    }

    if (offlineQuestions.length > 0) {
      setQuestions(offlineQuestions);
      dbService.saveLastQuiz(subj, level, offlineQuestions);
      setGameState('active');
      initQuiz();
      return;
    }

    setGameState('subject_select');
    setErrorMsg(
      isHindi
        ? 'इस विषय के लिए ऑफलाइन प्रश्न उपलब्ध नहीं हैं। कृपया इंटरनेट से पुनः प्रयास करें।'
        : 'No offline questions are available for this combination. Please connect to the internet and try again.'
    );
  };

  const handleAnswer = (optionIndex: number) => {
    if (isAnswered) return;
    setUserAnswers((prev) => [...prev, optionIndex]);
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setTimeLeft(30);
      setShowHint(false);
      setHintText('');
      setIsFlipped(false);
    } else {
      setGameState('result');
      if (viewMode === 'flashcards') {
        addXP(questions.length * 10);
      } else {
        const score = userAnswers.filter((a, i) => a === questions[i]?.correctAnswer).length;
        addXP(score * 25);
      }
    }
  };

  const getHint = async () => {
    if (loadingHint) return;
    setLoadingHint(true);
    try {
      const h = await getQuizHint(questions[currentQuestionIndex].question, language);
      setHintText(h);
      setShowHint(true);
    } finally {
      setLoadingHint(false);
    }
  };

  // 1. COMPACT INTRO / EMPTY STATE (fits cleanly on 360px mobile without scroll!)
  if (gameState === 'intro') {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-6">
          <div className="flex items-start gap-4">
            <div
              className="w-12 h-12 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
                {t.quizTitle}
              </h1>
              <p className="text-sm sm:text-[15px] text-slate-600 mt-1">{t.quizSubtitle}</p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-paper border border-black/[0.06] space-y-4">
            <div>
              <h2 className="text-base font-semibold text-ink">{t.quizEmptyTitle}</h2>
              <p className="text-sm text-slate-600 mt-1">{t.quizEmptySub}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  setViewMode('quiz');
                  setGameState('subject_select');
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-ink text-white font-semibold text-sm hover:bg-black transition-colors"
              >
                <Zap className="w-4 h-4" aria-hidden="true" />
                <span>{t.quizStartBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('quiz');
                  loadQuestions('Class 10', false, 'Physics');
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-white border border-black/12 text-ink font-semibold text-sm hover:bg-black/[0.03] transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{t.quizEmptyCta}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('flashcards');
                  setGameState('subject_select');
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-white border border-black/12 text-ink font-semibold text-sm hover:bg-black/[0.03] transition-colors"
              >
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>{t.navFlashcards}</span>
              </button>
            </div>
          </div>

          {automatedQuizzes.length > 0 && (
            <div className="pt-4 border-t border-black/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-ink">
                  {isHindi ? 'तुरंत अभ्यास क्विज़' : 'Quick Ready Quizzes'}
                </h2>
                <span className="text-xs font-medium text-slate-600">
                  {isHindi ? '5-मिनट अभ्यास' : '5-min practice'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {automatedQuizzes.slice(0, 4).map((aq) => (
                  <button
                    key={aq.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(aq.subject as any);
                      setSelectedLevel(aq.level as any);
                      setQuestions(aq.questions);
                      setViewMode('quiz');
                      setGameState('active');
                      initQuiz();
                    }}
                    className="p-4 bg-paper hover:bg-white border border-black/[0.08] hover:border-black/25 rounded-xl text-left transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-ink truncate">{aq.subject}</div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {aq.level} · {aq.questions.length} {isHindi ? 'प्रश्न' : 'Questions'}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. SUBJECT SELECT
  if (gameState === 'subject_select') {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-ink tracking-[-0.02em]">
              {t.quizSubjectLabel}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {isHindi ? 'अभ्यास के लिए अपना विषय चुनें' : 'Pick a subject to start practicing'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGameState('intro')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-black/12 text-xs font-semibold text-ink hover:bg-black/[0.03]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.back}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-center justify-between gap-3"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-semibold underline shrink-0"
            >
              {t.close}
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {SUBJECTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSubjectSelect(s)}
              className="bg-white p-5 rounded-2xl border border-black/[0.08] hover:border-ink transition-colors text-left flex flex-col gap-3 min-h-[108px] justify-between"
            >
              <div
                className="w-9 h-9 rounded-xl bg-paper border border-black/[0.06] flex items-center justify-center text-ink"
                aria-hidden="true"
              >
                <BookOpen className="w-4 h-4" />
              </div>
              <span className="font-semibold text-sm text-ink">{s}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // 3. LEVEL SELECT
  if (gameState === 'level_select') {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-600">{selectedSubject}</p>
              <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-[-0.02em] mt-0.5">
                {isHindi ? 'अपनी कक्षा / स्तर चुनें' : 'Select Class / Level'}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setGameState('subject_select')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-paper border border-black/10 text-xs font-semibold text-ink hover:bg-black/[0.05]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.back}</span>
            </button>
          </div>

          <div className="grid gap-2.5">
            {CLASS_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => loadQuestions(lvl)}
                className="p-4 text-left bg-paper hover:bg-white rounded-xl border border-black/[0.08] hover:border-ink transition-colors font-semibold text-base text-ink flex justify-between items-center min-h-[56px]"
              >
                <span>{lvl}</span>
                <ArrowRight className="w-4 h-4 text-slate-600" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. LOADING
  if (gameState === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center" role="status">
        <Loader2 className="w-10 h-10 text-ink animate-spin mb-4" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-ink">{t.quizGenerating}</h2>
        <p className="text-sm text-slate-600 mt-1">
          {selectedSubject} · {selectedLevel}
        </p>
      </div>
    );
  }

  // 5. ACTIVE QUIZ OR FLASHCARDS
  if (gameState === 'active' && questions[currentQuestionIndex]) {
    const q = questions[currentQuestionIndex];
    const progress = ((currentQuestionIndex + (isAnswered ? 1 : 0)) / questions.length) * 100;

    if (viewMode === 'flashcards') {
      return (
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="flex justify-between items-center">
            <span className="text-xs font-semibold text-slate-700 bg-white px-3.5 py-2 rounded-xl border border-black/[0.08]">
              {isHindi
                ? `कार्ड ${currentQuestionIndex + 1} / ${questions.length}`
                : `Card ${currentQuestionIndex + 1} of ${questions.length}`}
            </span>
            <button
              type="button"
              onClick={() => setGameState('intro')}
              className="text-xs font-semibold text-slate-700 hover:text-ink px-3.5 py-2 rounded-xl bg-white border border-black/[0.08]"
            >
              {t.close}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsFlipped((prev) => !prev)}
            className={`w-full min-h-[300px] sm:min-h-[340px] rounded-2xl p-6 sm:p-10 border text-left flex flex-col justify-between transition-colors ${
              isFlipped
                ? 'bg-ink text-white border-ink'
                : 'bg-white text-ink border-black/[0.08] hover:border-black/25'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <span
                className={`text-xs font-semibold uppercase tracking-wider ${
                  isFlipped ? 'text-zinc-300' : 'text-slate-600'
                }`}
              >
                {isFlipped ? t.flashAnswer : t.flashQuestion}
              </span>
              <RefreshCw
                className={`w-4 h-4 ${isFlipped ? 'text-zinc-300' : 'text-slate-600'}`}
                aria-hidden="true"
              />
            </div>

            <div className="my-6">
              {isFlipped ? (
                <div className="space-y-4">
                  <div className="text-xl sm:text-2xl font-semibold text-white">
                    <MathMarkdown
                      content={q.options[q.correctAnswer] || ''}
                      className="text-white [&_p]:text-white [&_li]:text-zinc-200"
                    />
                  </div>
                  <div className="p-4 rounded-xl bg-white/10 border border-white/10 text-sm text-zinc-200">
                    <MathMarkdown
                      content={q.rationale || ''}
                      className="text-zinc-100 [&_p]:text-zinc-100"
                    />
                  </div>
                </div>
              ) : (
                <MathMarkdown content={q.question} className="text-lg sm:text-xl font-semibold text-ink" />
              )}
            </div>

            <span className={`text-xs font-medium ${isFlipped ? 'text-zinc-300' : 'text-slate-600'}`}>
              {t.flashTapFlip}
            </span>
          </button>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setCurrentQuestionIndex((prev) => Math.max(0, prev - 1));
                setIsFlipped(false);
              }}
              disabled={currentQuestionIndex === 0}
              className="flex-1 bg-white border border-black/12 py-3.5 min-h-[48px] rounded-xl font-semibold text-sm text-ink hover:bg-black/[0.03] disabled:opacity-40"
            >
              {t.flashPrev}
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="flex-1 bg-ink text-white py-3.5 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black"
            >
              {currentQuestionIndex === questions.length - 1 ? t.quizFinish : t.flashNext}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Progress & Timer Header */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-black/[0.08] space-y-3">
          <div className="flex justify-between items-center gap-3">
            <span className="text-sm font-semibold text-ink">
              {isHindi
                ? `प्रश्न ${currentQuestionIndex + 1} / ${questions.length}`
                : `Question ${currentQuestionIndex + 1} of ${questions.length}`}
            </span>
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border ${
                timeLeft < 10
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-paper border-black/[0.08] text-slate-700'
              }`}
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{timeLeft}s</span>
            </div>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-ink transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Question Card */}
        <div className="bg-white p-5 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-6">
          <div className="text-lg sm:text-xl font-semibold text-ink leading-snug">
            <MathMarkdown content={q.question} className="text-lg sm:text-xl font-semibold text-ink" />
          </div>

          <div className="grid gap-2.5">
            {q.options.map((opt, idx) => {
              let style =
                'bg-paper border-black/[0.08] hover:border-ink hover:bg-white text-ink';
              let icon = null;

              if (isAnswered) {
                if (idx === q.correctAnswer) {
                  style = 'bg-emerald-50 border-emerald-600 text-emerald-950';
                  icon = <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />;
                } else if (idx === userAnswers[currentQuestionIndex]) {
                  style = 'bg-red-50 border-red-500 text-red-900';
                  icon = <XCircle className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />;
                } else {
                  style = 'opacity-55 bg-paper border-black/[0.06] text-slate-600';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAnswer(idx)}
                  disabled={isAnswered}
                  className={`p-4 rounded-xl border text-left font-medium text-base transition-colors flex justify-between items-center gap-3 min-h-[52px] ${style}`}
                >
                  <div className="flex-1">
                    <MathMarkdown content={opt} className="text-sm sm:text-base" />
                  </div>
                  {icon}
                </button>
              );
            })}
          </div>

          {!isAnswered && (
            <div className="pt-1">
              <button
                type="button"
                onClick={getHint}
                disabled={loadingHint}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-ink px-3 py-2 rounded-lg bg-paper border border-black/[0.08]"
              >
                {loadingHint ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {loadingHint
                    ? t.loading
                    : isHindi
                    ? 'संकेत (Hint) देखें'
                    : 'Show Hint'}
                </span>
              </button>
              {showHint && (
                <div className="mt-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
                  <MathMarkdown content={hintText} className="text-sm text-amber-950" />
                </div>
              )}
            </div>
          )}

          {isAnswered && (
            <div className="space-y-4 pt-2 border-t border-black/[0.06]">
              <div className="p-4 sm:p-5 rounded-xl bg-paper border border-black/[0.08]">
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.quizExplanation}</span>
                </h3>
                <MathMarkdown content={q.rationale} className="text-sm text-slate-800" />
                <AnswerFeedback
                  feature="quiz"
                  messageId={`quiz_${selectedSubject}_${currentQuestionIndex}`}
                  language={language}
                  context={{ questionSnippet: q.question }}
                />
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="w-full bg-ink text-white py-3.5 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black flex justify-center items-center gap-2 transition-colors"
              >
                <span>
                  {currentQuestionIndex < questions.length - 1 ? t.quizNext : t.quizFinish}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6. RESULT
  if (gameState === 'result') {
    const score = userAnswers.filter((a, i) => a === questions[i]?.correctAnswer).length;
    const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

    return (
      <div className="max-w-xl mx-auto">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] text-center space-y-6">
          <div
            className="w-14 h-14 rounded-2xl bg-ink text-white flex items-center justify-center mx-auto"
            aria-hidden="true"
          >
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
              {viewMode === 'flashcards'
                ? isHindi
                  ? 'फ्लैशकार्ड रिवीज़न पूरा हुआ!'
                  : 'Flashcards Revision Complete!'
                : t.quizScoreTitle}
            </h1>
            <p className="text-sm text-slate-600 mt-1.5">
              {viewMode === 'flashcards'
                ? isHindi
                  ? `आपने सभी ${questions.length} कार्ड्स का दोहराव पूरा किया (+${questions.length * 10} XP)।`
                  : `You reviewed all ${questions.length} cards and earned +${questions.length * 10} XP.`
                : isHindi
                ? percentage >= 80
                  ? 'शानदार प्रदर्शन! आपकी तैयारी मज़बूत है।'
                  : 'अच्छा प्रयास! नियमित अभ्यास से स्कोर और बढ़ेगा।'
                : percentage >= 80
                ? 'Strong performance! Your chapter fundamentals are solid.'
                : 'Good practice! Review the explanations and try one more round.'}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-paper border border-black/[0.06]">
            <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              {viewMode === 'flashcards'
                ? t.flashMastered
                : isHindi
                ? 'आपका स्कोर'
                : 'Final Score'}
            </p>
            <p className="text-4xl font-semibold text-ink tabular-nums mt-2">
              {viewMode === 'flashcards' ? (
                `${questions.length}`
              ) : (
                <>
                  {score}{' '}
                  <span className="text-xl text-slate-600 font-normal">/ {questions.length}</span>
                </>
              )}
            </p>
            {viewMode === 'quiz' && (
              <p className="text-xs font-medium text-slate-600 mt-1">{percentage}% {t.accuracy}</p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => setGameState('intro')}
              className="flex-1 bg-ink text-white px-5 py-3.5 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black transition-colors"
            >
              {isHindi ? 'क्विज़ हब पर लौटें' : 'Back to Quiz Hub'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedLevel) {
                  setViewMode('quiz');
                  loadQuestions(selectedLevel, true);
                } else {
                  setGameState('subject_select');
                }
              }}
              className="flex-1 bg-white border border-black/12 text-ink px-5 py-3.5 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black/[0.03] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{t.quizRetry}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
