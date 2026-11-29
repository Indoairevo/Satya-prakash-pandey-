import React, { useState } from 'react';
import {
  Calendar,
  Sparkles,
  Loader2,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  BookOpen,
  ListChecks,
} from 'lucide-react';
import { generateStudyPlan } from '../services/geminiService';
import { dbService } from '../services/dbService';
import { useAppContext } from '../App';
import { StudyPlan } from '../types';

export const StudyPlanner: React.FC = () => {
  const { language, t } = useAppContext();
  const isHindi = language === 'hi';

  const [examName, setExamName] = useState('');
  const [days, setDays] = useState(14);
  const [subjects, setSubjects] = useState('');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<StudyPlan | null>(null);

  const EXAM_PRESETS = isHindi
    ? [
        {
          name: 'कक्षा 10 बोर्ड परीक्षा (NCERT)',
          days: 14,
          subjects: 'विज्ञान (प्रकाश, विद्युत), गणित (द्विघात, त्रिकोणमिति), सामाजिक विज्ञान',
        },
        {
          name: 'कक्षा 12 बोर्ड — PCM',
          days: 15,
          subjects: 'भौतिकी (स्थिरवैद्युत, प्रकाशिकी), रसायन, गणित (कलन)',
        },
        {
          name: 'कक्षा 12 बोर्ड — PCB / NEET फाउंडेशन',
          days: 15,
          subjects: 'जीव विज्ञान (NCERT), कार्बनिक रसायन, भौतिकी आंकिक',
        },
        {
          name: 'JEE फाउंडेशन (कक्षा 11–12)',
          days: 20,
          subjects: 'यांत्रिकी, मोल संकल्पना, द्विघात व श्रेणियाँ',
        },
      ]
    : [
        {
          name: 'Class 10 Board Exam (NCERT)',
          days: 14,
          subjects: 'Science (Light, Electricity), Maths (Quadratics, Trigonometry), Social Science',
        },
        {
          name: 'Class 12 Board — PCM',
          days: 15,
          subjects: 'Physics (Electrostatics, Optics), Chemistry, Calculus',
        },
        {
          name: 'Class 12 Board — PCB / NEET Foundation',
          days: 15,
          subjects: 'NCERT Biology, Organic Chemistry, Physics Numericals',
        },
        {
          name: 'JEE Foundation (Class 11–12)',
          days: 20,
          subjects: 'Mechanics, Mole Concept, Sequences & Series',
        },
      ];

  const handleGenerate = async (
    e?: React.FormEvent,
    preset?: { name: string; days: number; subjects: string }
  ) => {
    if (e) e.preventDefault();
    const finalExam = (preset?.name || examName).trim();
    const finalDays = preset?.days || days;
    const finalSubj = preset?.subjects || subjects;

    if (!finalExam) return;

    setLoading(true);
    const cacheKey = `${finalExam}_${finalDays}_${language}`;
    const cached = dbService.getPlan(cacheKey);
    if (cached) {
      setPlan(cached);
      setLoading(false);
      return;
    }

    try {
      const result = await generateStudyPlan(finalExam, finalDays, finalSubj, language);
      if (result) {
        dbService.savePlan(cacheKey, result);
        setPlan(result);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Unified Header */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-start gap-4">
        <div
          className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <Calendar className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
            {t.plannerTitle}
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 mt-1">{t.plannerSubtitle}</p>
        </div>
      </div>

      {loading ? (
        <div
          className="bg-white p-12 rounded-2xl border border-black/[0.08] flex flex-col items-center gap-3 text-center"
          role="status"
        >
          <Loader2 className="w-8 h-8 text-ink animate-spin" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink">{t.plannerGenerating}</p>
        </div>
      ) : !plan ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Quick Presets & Empty State CTA */}
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-black/[0.08] space-y-3">
              <h2 className="text-base font-semibold text-ink">{t.plannerEmptyTitle}</h2>
              <p className="text-sm text-slate-600">{t.plannerEmptySub}</p>
              <button
                type="button"
                onClick={() => void handleGenerate(undefined, EXAM_PRESETS[0])}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-ink text-white font-semibold text-sm hover:bg-black transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{t.plannerEmptyCta}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-wider px-1">
                {isHindi ? 'लोकप्रिय बोर्ड व फाउंडेशन प्लान' : 'Popular Board & Foundation Presets'}
              </h2>
              {EXAM_PRESETS.map((ex) => (
                <button
                  key={ex.name}
                  type="button"
                  onClick={() => void handleGenerate(undefined, ex)}
                  className="w-full p-4 bg-white rounded-2xl border border-black/[0.08] hover:border-ink transition-colors text-left flex justify-between items-center gap-3"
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

          {/* Custom Plan Form */}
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
                      ? 'जैसे: कक्षा 10 CBSE बोर्ड, कक्षा 12 भौतिकी...'
                      : 'e.g., Class 10 CBSE Board, Class 12 Physics...'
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
                  onChange={(e) => setDays(Math.max(3, Math.min(60, parseInt(e.target.value, 10) || 7)))}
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
                disabled={loading || !examName.trim()}
                className="w-full bg-ink text-white py-3.5 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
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
              onClick={() => setPlan(null)}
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
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-5">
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
                        <li
                          key={i}
                          className="text-slate-800 text-sm flex items-start gap-2"
                        >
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
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
