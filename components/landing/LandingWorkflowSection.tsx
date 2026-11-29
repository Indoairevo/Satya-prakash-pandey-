import React, { useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useMotionValueEvent,
  useReducedMotion,
} from 'motion/react';
import {
  FileText,
  MessageSquare,
  ClipboardCheck,
  Layers,
  Calendar,
  PenTool,
  NotebookPen,
  GraduationCap,
  Timer,
  ArrowUpRight,
  BookOpen,
} from 'lucide-react';
import { Language } from '../../types';
import {
  ScrollReveal,
  ScrollWordReveal,
  StaggerGrid,
  StaggerItem,
  ScrollParallaxCard,
  SpotlightCard,
} from './LandingMotion';

interface LandingWorkflowSectionProps {
  language: Language;
  onStart: () => void;
}

export const LandingWorkflowSection: React.FC<LandingWorkflowSectionProps> = ({
  language,
  onStart,
}) => {
  const isHindi = language === 'hi';
  const [activeStep, setActiveStep] = useState(0);
  const workflowRef = useRef<HTMLElement>(null);
  const shouldReduce = useReducedMotion();

  const { scrollYProgress: workflowScroll } = useScroll({
    target: workflowRef,
    offset: ['start 0.35', 'end 0.75'],
  });

  useMotionValueEvent(workflowScroll, 'change', (latest) => {
    if (shouldReduce) return;
    if (latest < 0.25) setActiveStep(0);
    else if (latest < 0.52) setActiveStep(1);
    else if (latest < 0.78) setActiveStep(2);
    else setActiveStep(3);
  });

  const marqueeBadges = isHindi
    ? [
        'NCERT कक्षा 9–12 पाठ्यक्रम',
        'CBSE व राज्य बोर्ड पैटर्न',
        'JEE / NEET फाउंडेशन',
        'DocuMind पृष्ठ-संदर्भ RAG',
        'KaTeX गणित व भौतिकी सूत्र',
        'द्विभाषी हिंदी + English AI शिक्षक',
      ]
    : [
        'NCERT Class 9–12 Syllabus',
        'CBSE & State Board Patterns',
        'JEE / NEET Foundation',
        'DocuMind Page-Cited RAG',
        'KaTeX Math & Physics Formulas',
        'Bilingual Hindi + English AI Tutor',
      ];

  const steps = isHindi
    ? [
        {
          num: '01',
          title: 'अपना NCERT अध्याय अपलोड करें',
          desc: 'किताब या क्लास नोट्स की PDF डालें — हर पैराग्राफ पृष्ठ संख्या के साथ इंडेक्स होकर आपकी स्थायी लाइब्रेरी में सेव हो जाता है।',
          previewTag: 'DocuMind PDF लाइब्रेरी',
          previewLine: 'NCERT_Class12_Physics_Ch1.pdf · 28 पृष्ठ इंडेक्स · तैयार',
        },
        {
          num: '02',
          title: 'सरल हिंदी या अंग्रेज़ी में डाउट पूछें',
          desc: 'किसी भी सूत्र, डेरिवेशन या आंकिक प्रश्न को चरण-दर-चरण समझें और तुरंत पृष्ठ-संदर्भ से सत्यापित करें।',
          previewTag: 'AI Doubt Solver + KaTeX',
          previewLine: 'गॉस का प्रमेय: Φ = ∮ E · dA = q / ε₀ (पृष्ठ 33)',
        },
        {
          num: '03',
          title: 'फ्लैशकार्ड्स और शॉर्ट नोट्स से दोहराएं',
          desc: 'बड़े अध्यायों को परीक्षा-उपयोगी संक्षिप्त नोट्स और फॉर्मूला फ्लैशकार्ड्स में बदलकर अपनी नोटबुक में सहेजें।',
          previewTag: '6 रिवीज़न टूल्स',
          previewLine: '12 मुख्य सूत्र · सक्रिय स्मरण कार्ड्स सहेजे गए',
        },
        {
          num: '04',
          title: 'बोर्ड पैटर्न मॉडल पेपर से अभ्यास करें',
          desc: 'CBSE और राज्य बोर्ड पैटर्न पर पूर्ण 80-अंक मॉडल पेपर व अध्याय क्विज़ हल करें और अंक योजना सहित मूल्यांकन पाएं।',
          previewTag: 'बोर्ड मॉडल पेपर और क्विज़',
          previewLine: 'खंड A–E · 3 घंटे टाइमर · AI अंक मूल्यांकन सक्रिय',
        },
      ]
    : [
        {
          num: '01',
          title: 'Upload your NCERT chapter PDF',
          desc: 'Drop any textbook chapter or coaching notes — automatically chunked with exact page numbers and saved to your personal library.',
          previewTag: 'DocuMind PDF Library',
          previewLine: 'NCERT_Class12_Physics_Ch1.pdf · 28 pages indexed · Ready',
        },
        {
          num: '02',
          title: 'Clear doubts step by step',
          desc: 'Understand formulas, derivations, and numericals in Hindi or English with crisp KaTeX math and exact page citations.',
          previewTag: 'AI Doubt Solver + KaTeX',
          previewLine: 'Gauss Law: Φ = ∮ E · dA = q / ε₀ (Page 33)',
        },
        {
          num: '03',
          title: 'Revise with flashcards & concise notes',
          desc: 'Turn dense chapters into clean exam-day notes, active-recall flashcards, and saved notebook entries.',
          previewTag: '6 Revision Support Tools',
          previewLine: '12 core formulas · Active recall deck saved',
        },
        {
          num: '04',
          title: 'Test yourself on board patterns',
          desc: 'Practice CBSE & State Board 80-mark model papers and chapter quizzes with instant question-by-question AI grading.',
          previewTag: 'Board Model Paper & Quiz',
          previewLine: 'Sections A–E · 3-hr Timer · AI Marking Scheme Ready',
        },
      ];

  const supportTools = [
    { icon: Layers, hi: 'फ़्लैशकार्ड्स', en: 'Flashcards' },
    { icon: Calendar, hi: 'स्टडी प्लानर', en: 'Study Planner' },
    { icon: PenTool, hi: 'नोट्स जनरेटर', en: 'Notes Generator' },
    { icon: NotebookPen, hi: 'मेरी नोटबुक', en: 'Study Notebook' },
    { icon: GraduationCap, hi: 'प्रश्न बैंक', en: 'Question Bank' },
    { icon: Timer, hi: 'फ़ोकस टाइमर', en: 'Focus Timer' },
  ];

  return (
    <div className="overflow-x-clip">
      {/* Infinite Dark Marquee Ticker */}
      <div className="bg-night text-white py-4 border-y border-white/10 overflow-hidden">
        <div className="flex w-max animate-marquee gap-10 px-4">
          {[...marqueeBadges, ...marqueeBadges].map((badge, idx) => (
            <span
              key={`${badge}-${idx}`}
              className="inline-flex items-center gap-3 text-xs sm:text-sm font-medium text-zinc-300 whitespace-nowrap"
            >
              <span className="text-zinc-500" aria-hidden="true">
                /
              </span>
              <span>{badge}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Scroll-Linked Editorial Manifesto (Massive Word-by-Word Scroll Reveal) */}
      <section className="py-24 sm:py-36 bg-white border-b border-black/[0.06]">
        <div className="container-site max-w-5xl">
          <p className="text-xs sm:text-sm font-medium text-muted mb-6">
            {isHindi ? '01 · हमारा दृष्टिकोण' : '01 · Designed for real board focus'}
          </p>
          <ScrollWordReveal
            text={
              isHindi
                ? 'हर छात्र को महंगी कोचिंग नहीं, बल्कि एक शांत और सटीक अध्ययन साथी चाहिए — जो उनकी अपनी NCERT किताब से, उनकी अपनी भाषा में समझाए।'
                : 'Students do not need 30 noisy widgets. They need one calm, accurate study companion that teaches directly from their own NCERT textbook in their own language.'
            }
            className="text-display-2 text-ink leading-[1.12]"
          />
        </div>
      </section>

      {/* ASYMMETRIC ARCHITECTURAL BENTO — 3 HERO PILLARS */}
      <section id="features" className="py-20 sm:py-28 bg-paper border-b border-black/[0.06]">
        <div className="container-site space-y-12">
          <ScrollReveal className="max-w-3xl">
            <p className="text-xs sm:text-sm font-medium text-muted">
              {isHindi ? '02 · मुख्य अध्ययन स्तंभ' : '02 · Core Study Pillars'}
            </p>
            <h2 className="text-display-2 text-ink mt-3">
              {isHindi ? (
                <>
                  रोज़ाना की पढ़ाई के लिए{' '}
                  <span className="text-accent-serif font-normal">तीन मजबूत स्तंभ।</span>
                </>
              ) : (
                <>
                  Three focused pillars for{' '}
                  <span className="text-accent-serif font-normal">daily mastery.</span>
                </>
              )}
            </h2>
          </ScrollReveal>

          {/* Asymmetric Bento: Wide Dark Flagship Card + 2 Crisp Light Cards with Differential Parallax */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 01. Flagship Wide Dark DocuMind Card */}
            <ScrollParallaxCard speed="slow" className="lg:col-span-7" hoverLift>
              <SpotlightCard
                dark
                className="h-full bg-night text-white rounded-[34px] p-7 sm:p-9 ring-device-dark flex flex-col justify-between gap-8"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-white/[0.05] blur-3xl animate-breathe"
                />

                <div className="relative z-10 space-y-5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-2 text-white font-semibold">
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      <span>01 · DocuMind PDF RAG</span>
                    </span>
                    <span className="font-mono">PDF → Citations</span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] leading-tight">
                    {isHindi
                      ? 'अपनी NCERT PDF अपलोड करें और पृष्ठ संख्या सहित उत्तर पाएं।'
                      : 'Upload your NCERT chapter once and get page-cited answers forever.'}
                  </h3>

                  <p className="text-sm sm:text-[15px] text-zinc-300 leading-relaxed max-w-xl">
                    {isHindi
                      ? 'किताब या कोचिंग नोट्स अपलोड करने पर EduSphere उन्हें आपकी स्थायी लाइब्रेरी में सहेजता है और हर सवाल का जवाब सीधे सटीक पैराग्राफ से देता है।'
                      : 'Your chapters stay indexed in your personal library. Ask anything and jump straight to the exact paragraph and page number.'}
                  </p>

                  {/* Embedded Dark-Glass Mini Citation Window */}
                  <div className="bg-night-3 border border-line-dark rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4 text-white" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          NCERT_Class10_Science_Ch12.pdf
                        </p>
                        <p className="text-xs text-zinc-400 truncate">
                          {isHindi ? 'पृष्ठ 204 · ओम का नियम सत्यापित' : 'Page 204 · Ohm’s Law verified'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-zinc-300 shrink-0">RAG Indexed</span>
                  </div>
                </div>

                <div className="relative z-10">
                  <button
                    type="button"
                    onClick={onStart}
                    className="inline-flex items-center justify-between gap-3 px-6 h-12 rounded-full bg-white text-ink text-sm font-semibold hover:bg-zinc-100 transition-colors"
                  >
                    <span>{isHindi ? 'DocuMind खोलें' : 'Open DocuMind'}</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </SpotlightCard>
            </ScrollParallaxCard>

            {/* Right Stack: 02 Doubt Solver + 03 Model Paper */}
            <div className="lg:col-span-5 grid grid-cols-1 gap-5">
              <ScrollParallaxCard speed="medium" hoverLift>
                <SpotlightCard className="h-full bg-white text-ink rounded-[34px] p-7 border border-black/[0.08] flex flex-col justify-between gap-6">
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span className="inline-flex items-center gap-2 text-ink font-semibold">
                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                        <span>02 · AI Doubt Tutor</span>
                      </span>
                      <span>KaTeX Math</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold tracking-[-0.025em]">
                      {isHindi ? '24×7 द्विभाषी AI डाउट शिक्षक' : '24×7 Bilingual Doubt Tutor'}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {isHindi
                        ? 'भौतिकी, रसायन, गणित और जीव विज्ञान के कठिन प्रश्नों का चरण-दर-चरण स्पष्ट हल हिंदी या अंग्रेज़ी में।'
                        : 'Step-by-step NCERT derivations and numericals rendered with crisp KaTeX formulas in Hindi or English.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onStart}
                    className="relative z-10 w-full inline-flex items-center justify-between px-5 h-11 rounded-full bg-paper text-ink border border-black/10 hover:bg-ink hover:text-white text-sm font-semibold transition-colors"
                  >
                    <span>{isHindi ? 'डाउट पूछें' : 'Ask a Doubt'}</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </SpotlightCard>
              </ScrollParallaxCard>

              <ScrollParallaxCard speed="fast" hoverLift>
                <SpotlightCard className="h-full bg-white text-ink rounded-[34px] p-7 border border-black/[0.08] flex flex-col justify-between gap-6">
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span className="inline-flex items-center gap-2 text-ink font-semibold">
                        <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                        <span>03 · Board Tests</span>
                      </span>
                      <span>80-Mark Pattern</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold tracking-[-0.025em]">
                      {isHindi ? 'मॉडल पेपर और अध्याय क्विज़' : 'Model Papers & Chapter Quizzes'}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {isHindi
                        ? 'CBSE और राज्य बोर्ड पैटर्न पर पूर्ण प्रश्न-पत्र बनाएं, टाइमर के साथ हल करें और तुरंत अंक मूल्यांकन पाएं।'
                        : 'Generate CBSE & State Board mock papers with section-wise marking schemes and instant AI evaluation.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onStart}
                    className="relative z-10 w-full inline-flex items-center justify-between px-5 h-11 rounded-full bg-paper text-ink border border-black/10 hover:bg-ink hover:text-white text-sm font-semibold transition-colors"
                  >
                    <span>{isHindi ? 'मॉडल पेपर शुरू करें' : 'Start Model Paper'}</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </SpotlightCard>
              </ScrollParallaxCard>
            </div>
          </div>

          {/* 6 Revision Support Tools Architectural Bar */}
          <ScrollReveal className="bg-white rounded-[28px] border border-black/[0.08] p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-ink">
                {isHindi ? 'साथ में शामिल 6 रिवीज़न टूल्स' : 'Plus 6 Built-In Revision Support Tools'}
              </h3>
              <span className="text-xs font-medium text-muted">
                {isHindi ? 'सभी छात्र खातों में उपलब्ध' : 'Included in every student workspace'}
              </span>
            </div>
            <StaggerGrid className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {supportTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <StaggerItem key={tool.en} hoverLift>
                    <button
                      type="button"
                      onClick={onStart}
                      className="w-full flex items-center gap-2.5 p-3.5 rounded-2xl bg-paper border border-black/[0.06] hover:border-black/25 text-xs font-semibold text-ink transition-colors text-left"
                    >
                      <Icon className="w-4 h-4 shrink-0 text-slate-700" aria-hidden="true" />
                      <span className="truncate">{isHindi ? tool.hi : tool.en}</span>
                    </button>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          </ScrollReveal>
        </div>
      </section>

      {/* PITCH-BLACK STICKY SCROLL-DRIVEN 4-STEP STORYTELLING SECTION */}
      <section
        id="workflow"
        ref={workflowRef}
        className="py-24 sm:py-32 bg-night text-white border-b border-white/10"
      >
        <div className="container-site grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Sticky Left Keynote Panel */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <p className="text-xs sm:text-sm font-medium text-zinc-400">
              {isHindi ? '03 · दैनिक अध्ययन प्रवाह' : '03 · Daily Study Flow'}
            </p>
            <h2 className="text-display-2 text-white">
              {isHindi ? (
                <>
                  अध्याय से परीक्षा तक{' '}
                  <span className="text-accent-serif font-normal text-zinc-300">4 सरल कदम।</span>
                </>
              ) : (
                <>
                  Chapter PDF to exam ready in{' '}
                  <span className="text-accent-serif font-normal text-zinc-300">4 steps.</span>
                </>
              )}
            </h2>

            {/* Scroll-Synced Live Dark-Glass Step Preview */}
            <div className="bg-night-2 border border-line-dark rounded-[28px] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>{steps[activeStep].previewTag}</span>
                <span className="font-mono tabular-nums text-white">
                  {steps[activeStep].num} / 04
                </span>
              </div>
              <AnimatePresence mode="wait">
                <motion.p
                  key={activeStep}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="font-mono text-xs sm:text-sm text-zinc-100 bg-black/50 border border-white/10 rounded-xl px-4 py-3"
                >
                  {steps[activeStep].previewLine}
                </motion.p>
              </AnimatePresence>
              {/* Scroll progress bars for 4 steps */}
              <div className="grid grid-cols-4 gap-1.5 pt-1" aria-hidden="true">
                {steps.map((s, idx) => (
                  <div
                    key={s.num}
                    className={`h-1 rounded-full transition-colors duration-300 ${
                      idx <= activeStep ? 'bg-white' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right Scrolling Step Cards */}
          <StaggerGrid className="lg:col-span-7 space-y-5">
            {steps.map((step, idx) => {
              const isSelected = activeStep === idx;
              return (
                <StaggerItem key={step.num}>
                  <SpotlightCard dark className="rounded-[30px]">
                    <button
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`relative z-10 w-full text-left p-7 sm:p-8 rounded-[30px] border transition-all duration-300 ${
                        isSelected
                          ? 'bg-night-3 border-white/30 shadow-[0_24px_60px_rgba(0,0,0,0.65)]'
                          : 'bg-night-2 border-line-dark hover:border-white/20 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-mono tabular-nums text-zinc-400">
                          STEP {step.num}
                        </span>
                        <span className="text-xs text-zinc-400">{step.previewTag}</span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-[-0.02em] mt-3">
                        {step.title}
                      </h3>
                      <p className="text-sm sm:text-base text-zinc-300 leading-relaxed mt-2.5">
                        {step.desc}
                      </p>
                    </button>
                  </SpotlightCard>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </section>
    </div>
  );
};
