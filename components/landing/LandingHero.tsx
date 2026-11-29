import React, { useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useReducedMotion,
} from 'motion/react';
import {
  ArrowRight,
  FileText,
  MessageSquare,
  ClipboardCheck,
  BookOpen,
  Check,
  ChevronRight,
} from 'lucide-react';
import { Language } from '../../types';

interface LandingHeroProps {
  language: Language;
  onStart: () => void;
  onScrollToPricing: () => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  language,
  onStart,
  onScrollToPricing,
}) => {
  const isHindi = language === 'hi';
  const heroRef = useRef<HTMLElement>(null);
  const deviceStageRef = useRef<HTMLDivElement>(null);
  const shouldReduce = useReducedMotion();
  const [activePreview, setActivePreview] = useState<'pdf' | 'doubt' | 'paper'>('pdf');

  // Smooth scroll-linked 3D perspective device reveal
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.001,
  });

  const heroTitleY = useTransform(smoothScroll, [0, 0.7], shouldReduce ? [0, 0] : [0, -28]);
  const heroTitleOpacity = useTransform(smoothScroll, [0, 0.75], shouldReduce ? [1, 1] : [1, 0.65]);

  const { scrollYProgress: deviceProgress } = useScroll({
    target: deviceStageRef,
    offset: ['start 0.95', 'center 0.45'],
  });
  const smoothDevice = useSpring(deviceProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });

  const deviceRotateX = useTransform(smoothDevice, [0, 1], shouldReduce ? [0, 0] : [14, 0]);
  const deviceScale = useTransform(smoothDevice, [0, 1], shouldReduce ? [1, 1] : [0.93, 1]);
  const deviceY = useTransform(smoothDevice, [0, 1], shouldReduce ? [0, 0] : [36, 0]);

  const previewContent = {
    pdf: {
      tabHi: 'DocuMind PDF',
      tabEn: 'DocuMind PDF',
      fileHi: 'NCERT_Class10_Science_Ch12_Electricity.pdf',
      fileEn: 'NCERT_Class10_Science_Ch12_Electricity.pdf',
      questionHi: 'ओम का नियम क्या है और इसका सूत्र व SI मात्रक बताएं?',
      questionEn: 'State Ohm’s Law and write its formula with SI unit.',
      answerHi:
        'नियत ताप पर किसी चालक के सिरों के बीच विभवांतर (V), उसमें प्रवाहित विद्युत धारा (I) के समानुपाती होता है: V = I × R (जहाँ R प्रतिरोध है और इसका SI मात्रक ओम Ω है)।',
      answerEn:
        'At constant temperature, the potential difference (V) across a metallic conductor is directly proportional to current (I): V = I × R (where R is resistance, SI unit Ohm Ω).',
      citeHi: 'पृष्ठ 204 · भाग #3',
      citeEn: 'Page 204 · Section #3',
      formula: 'V = I · R   |   R = V / I (Ω)',
      metaHi: 'स्रोत सत्यापित · स्थायी PDF लाइब्रेरी',
      metaEn: 'Source grounded · Persistent PDF Library',
    },
    doubt: {
      tabHi: 'AI डाउट शिक्षक',
      tabEn: 'AI Doubt Tutor',
      fileHi: 'कक्षा 10 गणित · द्विघात समीकरण (अध्याय 4)',
      fileEn: 'Class 10 Maths · Quadratic Equations (Ch. 4)',
      questionHi: 'x² − 5x + 6 = 0 को गुणनखंड विधि से चरण-दर-चरण हल करें।',
      questionEn: 'Solve x² − 5x + 6 = 0 step by step by factorisation.',
      answerHi:
        'चरण 1: मध्य पद −5x को −2x − 3x में तोड़ें → x² − 2x − 3x + 6 = 0। चरण 2: उभयनिष्ठ लें → x(x − 2) − 3(x − 2) = 0 → (x − 2)(x − 3) = 0। अतः मूल x = 2 या x = 3 हैं।',
      answerEn:
        'Step 1: Split middle term −5x into −2x − 3x → x² − 2x − 3x + 6 = 0. Step 2: Factor out common terms → (x − 2)(x − 3) = 0. Hence roots are x = 2 or x = 3.',
      citeHi: 'NCERT कक्षा 10 · उदाहरण 3',
      citeEn: 'NCERT Class 10 · Example 3',
      formula: 'x² − 5x + 6 = (x − 2)(x − 3) = 0  ⇒  x ∈ {2, 3}',
      metaHi: 'KaTeX गणितीय सूत्र · हिंदी व अंग्रेज़ी',
      metaEn: 'KaTeX Math Formulas · Hindi & English',
    },
    paper: {
      tabHi: 'बोर्ड मॉडल पेपर',
      tabEn: 'Board Model Paper',
      fileHi: 'CBSE / UP बोर्ड · कक्षा 10 विज्ञान (80 अंक · 3 घंटे)',
      fileEn: 'CBSE / State Board · Class 10 Science (80 Marks · 3 Hrs)',
      questionHi:
        'खंड B (3 अंक): अवतल दर्पण में फोकस (F) व वक्रता केंद्र (C) के बीच रखी वस्तु का किरण आरेख व प्रतिबिंब के गुणधर्म लिखें।',
      questionEn:
        'Section B (3 Marks): Draw the ray diagram when an object is placed between C and F of a concave mirror and state image properties.',
      answerHi:
        'प्रतिबिंब की स्थिति: C से परे। आकार: वस्तु से बड़ा (आवर्धित)। प्रकृति: वास्तविक तथा उल्टा। बोर्ड अंक योजना: सही किरण आरेख 2 अंक + प्रतिबिंब के 3 गुणधर्म 1 अंक।',
      answerEn:
        'Image position: Beyond C. Size: Magnified. Nature: Real and inverted. Board marking scheme: Accurate ray diagram 2 marks + 3 properties 1 mark.',
      citeHi: 'अंक योजना सहित · 3/3 अंक',
      citeEn: 'Marking Scheme · 3/3 Marks',
      formula: '1/f = 1/v + 1/u   |   m = −v / u',
      metaHi: 'तुरंत AI मूल्यांकन · अध्याय-वार फीडबैक',
      metaEn: 'Instant AI Grading · Chapter-wise Feedback',
    },
  }[activePreview];

  const headlineWords = isHindi
    ? ['अपनी', 'NCERT', 'PDF', 'से']
    : ['Study', 'NCERT', 'with'];

  return (
    <section
      id="top"
      ref={heroRef}
      className="relative pt-12 pb-20 sm:pt-20 sm:pb-28 overflow-x-clip bg-paper"
    >
      {/* Signature Drifting Sky & Atmospheric Light Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[1100px] h-[520px] rounded-full bg-gradient-to-b from-sky-200/45 via-indigo-100/25 to-transparent blur-3xl animate-breathe"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 -left-24 w-[420px] h-[260px] rounded-full bg-white/80 blur-3xl animate-cloud-left"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 -right-24 w-[460px] h-[280px] rounded-full bg-sky-100/60 blur-3xl animate-cloud-right"
      />

      <div className="container-site relative z-10">
        {/* Centered Monumental Apple Keynote Hero Copy */}
        <motion.div
          style={{ y: heroTitleY, opacity: heroTitleOpacity }}
          className="max-w-4xl mx-auto text-center space-y-6"
        >
          <p className="text-xs sm:text-sm font-medium text-muted tracking-tight">
            {isHindi
              ? 'कक्षा 9–12 बोर्ड · CBSE व राज्य बोर्ड · JEE/NEET फाउंडेशन'
              : 'Class 9–12 Boards · CBSE & State Boards · JEE/NEET Foundation'}
          </p>

          <h1 className="text-display-1 text-ink">
            {headlineWords.map((word, idx) => (
              <span
                key={`${word}-${idx}`}
                className="animate-word-rise mr-[0.22em]"
                style={{ animationDelay: `${idx * 75}ms` }}
              >
                {word}
              </span>
            ))}
            <span
              className="animate-word-rise text-accent-serif font-normal text-ink block sm:inline"
              style={{ animationDelay: '320ms' }}
            >
              {isHindi ? 'बेहतरीन स्पष्टता।' : 'complete clarity.'}
            </span>
          </h1>

          <p className="text-lead text-muted max-w-2xl mx-auto">
            {isHindi
              ? 'अपनी NCERT किताब अपलोड करें, हिंदी या अंग्रेज़ी में चरण-दर-चरण डाउट पूछें, और बोर्ड पैटर्न मॉडल पेपर से परीक्षा जैसी तैयारी करें।'
              : 'Upload your NCERT chapters, resolve doubts step by step in Hindi or English, and master board-style model papers in one calm workspace.'}
          </p>

          {/* Keynote Pill CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <motion.button
              type="button"
              whileHover={{ scale: 1.025, y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={onStart}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[52px] rounded-full bg-ink text-white text-sm sm:text-[15px] font-semibold hover:bg-black transition-all shadow-[0_14px_34px_rgba(0,0,0,0.18)]"
            >
              <span>{isHindi ? 'फ्री में पढ़ाई शुरू करें' : 'Start Studying Free'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={onScrollToPricing}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-7 py-3.5 min-h-[52px] rounded-full bg-white/85 backdrop-blur-md text-ink border border-black/12 text-sm sm:text-[15px] font-semibold hover:bg-white transition-all"
            >
              <span>{isHindi ? 'प्लान देखें (₹0 से शुरू)' : 'View Plans (Starts at ₹0)'}</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </motion.button>
          </div>

          {/* Clean Unboxed Trust Line */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs sm:text-sm font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-ink" aria-hidden="true" />
              {isHindi ? '5 फ्री डाउट रोज़ाना' : '5 Free Doubts Daily'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-ink" aria-hidden="true" />
              {isHindi ? 'पृष्ठ-संदर्भ सहित PDF उत्तर' : 'Page-Cited PDF Answers'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-ink" aria-hidden="true" />
              {isHindi ? 'हिंदी और अंग्रेज़ी माध्यम' : 'Hindi & English Medium'}
            </span>
          </div>
        </motion.div>

        {/* SIGNATURE CENTERED FLOATING DARK APPLE DEVICE SHOWCASE (Scroll-Driven 3D Tilt) */}
        <div ref={deviceStageRef} className="mt-14 sm:mt-20 max-w-5xl mx-auto">
          <motion.div
            style={{
              rotateX: deviceRotateX,
              scale: deviceScale,
              y: deviceY,
              transformPerspective: 1400,
            }}
            className="bg-night-2 text-white rounded-[32px] sm:rounded-[46px] p-4 sm:p-7 ring-device-dark relative overflow-hidden"
          >
            {/* Subtle top glass light reflection */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-white/[0.06] to-transparent"
            />

            {/* Device Top Window Chrome + Interactive Mode Switcher */}
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-white/25" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                </div>
                <span className="text-xs font-mono text-zinc-400 truncate">
                  {isHindi ? previewContent.fileHi : previewContent.fileEn}
                </span>
              </div>

              <div
                role="tablist"
                aria-label={isHindi ? 'वर्कस्पेस झलक चुनें' : 'Select workspace preview'}
                className="grid grid-cols-3 gap-1 p-1 bg-white/[0.06] rounded-full border border-white/10 shrink-0"
              >
                {[
                  { id: 'pdf' as const, icon: FileText, labelHi: 'DocuMind PDF', labelEn: 'DocuMind PDF' },
                  { id: 'doubt' as const, icon: MessageSquare, labelHi: 'AI डाउट', labelEn: 'Doubt AI' },
                  { id: 'paper' as const, icon: ClipboardCheck, labelHi: 'मॉडल पेपर', labelEn: 'Model Paper' },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activePreview === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActivePreview(tab.id)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                        active ? 'bg-white text-ink' : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{isHindi ? tab.labelHi : tab.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Dark Glass Study Workspace Canvas */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activePreview}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 pt-6"
              >
                {/* Left Column: Active NCERT Context + Formula Bar */}
                <div className="lg:col-span-5 bg-night-3 border border-line-dark rounded-[24px] p-5 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 text-white font-semibold">
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        {isHindi ? previewContent.citeHi : previewContent.citeEn}
                      </span>
                      <span className="font-mono text-zinc-400">NCERT</span>
                    </div>

                    <div className="p-4 rounded-2xl bg-black/50 border border-white/10 font-mono text-xs sm:text-sm text-zinc-100 tracking-tight">
                      {previewContent.formula}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-zinc-400 pt-3 border-t border-white/10">
                    <span>{isHindi ? previewContent.metaHi : previewContent.metaEn}</span>
                    <button
                      type="button"
                      onClick={onStart}
                      className="text-white font-semibold hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <span>{isHindi ? 'खोलें' : 'Try live'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Right Column: Question + Grounded Answer */}
                <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                  <div className="flex justify-end">
                    <div className="bg-white text-ink rounded-[22px] rounded-tr-sm px-5 py-3.5 text-sm sm:text-[15px] font-semibold max-w-[92%]">
                      {isHindi ? previewContent.questionHi : previewContent.questionEn}
                    </div>
                  </div>

                  <div className="bg-white/[0.06] border border-white/10 rounded-[24px] rounded-tl-sm p-5 space-y-3">
                    <p className="text-sm sm:text-[15px] text-zinc-100 leading-relaxed">
                      {isHindi ? previewContent.answerHi : previewContent.answerEn}
                    </p>
                    <p className="text-xs text-zinc-400 pt-2 border-t border-white/10">
                      {isHindi
                        ? 'EduSphere AI · 100% NCERT पाठ्यक्रम आधारित'
                        : 'EduSphere AI · 100% NCERT Syllabus Grounded'}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
