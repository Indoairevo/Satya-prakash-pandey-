import React, { useState } from 'react';
import { GraduationCap, Sparkles, Loader2, BookOpen } from 'lucide-react';
import { generateExamQuestions } from '../services/geminiService';
import { useAppContext } from '../App';
import { ExamQuestion, Subject } from '../types';
import { SUBJECTS } from '../constants';
import { MathMarkdown } from '../components/MathMarkdown';

const BOARDS = ['CBSE', 'UP Board', 'Bihar Board', 'RBSE', 'MP Board', 'ICSE'];
const CATEGORIES = ['School Board (Class 9–12)', 'JEE Foundation', 'NEET Foundation'];

export const QuestionGenerator: React.FC = () => {
  const { language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';

  const [subject, setSubject] = useState<Subject | ''>('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [board, setBoard] = useState(BOARDS[0]);
  const [level, setLevel] = useState('Class 10');
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);

  const generateFor = async (targetSubject: Subject, targetLevel = level) => {
    setSubject(targetSubject);
    setLevel(targetLevel);
    setLoading(true);
    try {
      const res = await generateExamQuestions(targetSubject, targetLevel, board, category, language);
      setQuestions(res);
      addXP(50);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = () => {
    if (!subject) return;
    void generateFor(subject as Subject, level);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-start gap-4">
        <div
          className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <GraduationCap className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
            {t.navQuestionBank}
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 mt-1">
            {isHindi
              ? 'बोर्ड और NCERT पैटर्न पर आधारित महत्वपूर्ण अभ्यास प्रश्न और आदर्श उत्तर।'
              : 'Practice Board and NCERT pattern questions with worked-out model answers.'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="qbank-category" className="block text-xs font-semibold text-slate-700">
              {isHindi ? 'परीक्षा श्रेणी' : 'Assessment Category'}
            </label>
            <select
              id="qbank-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-3 min-h-[48px] bg-paper border border-black/12 rounded-xl font-medium text-base text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qbank-board" className="block text-xs font-semibold text-slate-700">
              {t.paperBoard}
            </label>
            <select
              id="qbank-board"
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
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="qbank-level" className="block text-xs font-semibold text-slate-700">
              {t.paperClass}
            </label>
            <input
              id="qbank-level"
              type="text"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              placeholder={isHindi ? 'जैसे: कक्षा 10 या कक्षा 12' : 'e.g., Class 10 or Class 12'}
              className="w-full px-4 py-3 min-h-[48px] bg-paper border border-black/12 rounded-xl font-medium text-base text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="qbank-subject" className="block text-xs font-semibold text-slate-700">
              {t.paperSubject}
            </label>
            <select
              id="qbank-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value as any)}
              className="w-full px-4 py-3 min-h-[48px] bg-paper border border-black/12 rounded-xl font-medium text-base text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
            >
              <option value="">{isHindi ? '-- विषय चुनें --' : '-- Choose Subject --'}</option>
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading || !subject}
          className="w-full py-3.5 min-h-[48px] bg-ink text-white rounded-xl font-semibold text-sm hover:bg-black disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {loading
              ? isHindi
                ? 'अभ्यास प्रश्न तैयार हो रहे हैं...'
                : 'Generating practice bank...'
              : isHindi
              ? 'प्रश्न बैंक बनाएं'
              : 'Generate Questions'}
          </span>
        </button>
      </div>

      {/* Empty State */}
      {!loading && questions.length === 0 && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] text-center space-y-4">
          <div
            className="w-12 h-12 rounded-xl bg-paper border border-black/[0.06] text-ink flex items-center justify-center mx-auto"
            aria-hidden="true"
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-ink">
              {isHindi
                ? 'अध्याय के महत्वपूर्ण प्रश्न एक क्लिक में पाएं'
                : 'Generate chapter-level board practice questions'}
            </h2>
            <p className="text-sm text-slate-600">
              {isHindi
                ? 'ऊपर अपना विषय चुनें या तुरंत कक्षा 10 विज्ञान के महत्वपूर्ण प्रश्न देखें।'
                : 'Select your subject above or generate a starter Class 10 Physics set.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void generateFor('Physics', 'Class 10')}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black transition-colors"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>
              {isHindi ? 'कक्षा 10 भौतिकी के प्रश्न बनाएं' : 'Generate Class 10 Physics Set'}
            </span>
          </button>
        </div>
      )}

      {/* Results */}
      {questions.length > 0 && (
        <div className="space-y-4">
          {questions.map((q, i) => (
            <article
              key={i}
              className="bg-white p-5 sm:p-6 rounded-2xl border border-black/[0.08] space-y-4"
            >
              <div className="flex justify-between items-center gap-2">
                <span className="bg-paper border border-black/[0.08] text-ink px-2.5 py-1 rounded-lg text-xs font-semibold">
                  {q.type}
                </span>
                <span className="text-xs font-semibold text-slate-600 tabular-nums">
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
  );
};