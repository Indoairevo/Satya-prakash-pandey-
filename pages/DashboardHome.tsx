import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useReducedMotion,
} from 'motion/react';
import { useAppContext } from '../App';
import { useDashboardScrollContainer } from '../components/Layout';
import { fetchFacts } from '../services/geminiService';
import { Fact, Subject } from '../types';
import {
  RefreshCw,
  BookOpen,
  Trophy,
  FileText,
  MessageSquare,
  PenTool,
  Layers,
  Calendar,
  Timer,
  ArrowUpRight,
  GraduationCap,
  NotebookPen,
  ClipboardCheck,
  Upload,
  Flame,
  ArrowRight,
  Download,
  Eye,
  X,
  WifiOff,
} from 'lucide-react';
import {
  StaggerGrid,
  StaggerItem,
  ScrollParallaxCard,
  SpotlightCard,
} from '../components/landing/LandingMotion';
import {
  OFFLINE_REFERENCE_ASSETS,
  type OfflineReferenceAsset,
} from '../data/preloadedLibrary';

export const DashboardHome: React.FC = () => {
  const { user, language, t } = useAppContext();
  const navigate = useNavigate();
  const scrollContainerRef = useDashboardScrollContainer();
  const heroCardRef = useRef<HTMLElement>(null);
  const conceptSectionRef = useRef<HTMLElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const [dailyFact, setDailyFact] = useState<Fact | null>(null);
  const [loadingFact, setLoadingFact] = useState(false);
  const [activeFlowStep, setActiveFlowStep] = useState(0);
  const [previewAsset, setPreviewAsset] = useState<OfflineReferenceAsset | null>(null);

  const isHindi = language === 'hi';

  // Container-aware scroll animations inside <main>
  const { scrollYProgress: containerScroll } = useScroll(
    scrollContainerRef ? { container: scrollContainerRef } : undefined
  );
  const smoothScroll = useSpring(containerScroll, {
    stiffness: 115,
    damping: 26,
    restDelta: 0.001,
  });

  const heroParallaxY = useTransform(
    smoothScroll,
    [0, 0.35],
    shouldReduceMotion ? [0, 0] : [0, -24]
  );
  const heroScale = useTransform(
    smoothScroll,
    [0, 0.35],
    shouldReduceMotion ? [1, 1] : [1, 0.975]
  );
  const heroRotateX = useTransform(
    smoothScroll,
    [0, 0.35],
    shouldReduceMotion ? [0, 0] : [0, 3]
  );
  const conceptParallaxY = useTransform(
    smoothScroll,
    [0.55, 1],
    shouldReduceMotion ? [0, 0] : [16, 0]
  );

  useEffect(() => {
    loadDailyFact();
  }, [language]);

  const loadDailyFact = async () => {
    setLoadingFact(true);
    try {
      const subjects: Subject[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
      const randomSubject = subjects[Math.floor(Math.random() * subjects.length)];
      const facts = await fetchFacts(
        randomSubject,
        (user?.educationLevel as any) || 'Class 10',
        language,
        1
      );
      if (facts && facts.length > 0) {
        setDailyFact(facts[0]);
      }
    } catch (e) {
      console.error('Failed to load fact', e);
    } finally {
      setLoadingFact(false);
    }
  };

  const studyFlowSteps = [
    {
      step: '01',
      to: '/dashboard/documind',
      titleHi: 'NCERT अध्याय PDF अपलोड',
      titleEn: 'Upload NCERT Chapter PDF',
      descHi: 'किताब या कोचिंग नोट्स अपलोड करें — हर पैराग्राफ पृष्ठ संख्या सहित इंडेक्स हो जाता है।',
      descEn: 'Drop your chapter PDF — automatically chunked & indexed with page numbers.',
      preview: isHindi
        ? 'DocuMind RAG · पृष्ठ 204 सत्यापित'
        : 'DocuMind RAG · Page 204 verified',
    },
    {
      step: '02',
      to: '/dashboard/doubt-chat',
      titleHi: 'हिंदी या अंग्रेज़ी में डाउट पूछें',
      titleEn: 'Ask Doubts Step by Step',
      descHi: 'गणित व विज्ञान के सूत्र और डेरिवेशन सरल भाषा में समझें।',
      descEn: 'Understand derivations and numericals with rendered KaTeX formulas.',
      preview: isHindi
        ? 'AI Doubt Tutor · V = I × R · चरण-दर-चरण'
        : 'AI Doubt Tutor · V = I × R · Step-by-step',
    },
    {
      step: '03',
      to: '/dashboard/flashcards',
      titleHi: 'फ्लैशकार्ड्स व नोट्स से दोहराव',
      titleEn: 'Revise with Cards & Notes',
      descHi: 'मुख्य सूत्र और परिभाषाएं परीक्षा से पहले तेजी से याद करें।',
      descEn: 'Lock in key formulas and definitions with active recall cards.',
      preview: isHindi
        ? 'सक्रिय स्मरण · मुख्य सूत्र संग्रह'
        : 'Active Recall · Core formula deck',
    },
    {
      step: '04',
      to: '/dashboard/model-paper',
      titleHi: 'बोर्ड पैटर्न मॉक टेस्ट दें',
      titleEn: 'Take Board Pattern Mock Test',
      descHi: 'टाइमर के साथ पेपर हल करें और प्रश्न-वार अंक योजना देखें।',
      descEn: 'Practice timed board papers with section-wise marking scheme.',
      preview: isHindi
        ? 'बोर्ड मॉडल पेपर · 80 अंक · AI मूल्यांकन'
        : 'Board Model Paper · 80 Marks · AI Grading',
    },
  ];

  const supportTools = [
    {
      to: '/dashboard/flashcards',
      labelHi: 'फ़्लैशकार्ड्स',
      labelEn: 'Flashcards',
      descHi: 'सूत्र और परिभाषाओं का त्वरित दोहराव',
      descEn: 'Quick formula & definition cards',
      metaHi: 'सक्रिय स्मरण',
      metaEn: 'Active Recall',
      icon: Layers,
    },
    {
      to: '/dashboard/planner',
      labelHi: 'स्टडी प्लानर',
      labelEn: 'Study Planner',
      descHi: 'बोर्ड परीक्षा का दैनिक टाइमटेबल',
      descEn: 'Daily board revision schedule',
      metaHi: 'समय-सारणी',
      metaEn: 'Schedule',
      icon: Calendar,
    },
    {
      to: '/dashboard/notes-gen',
      labelHi: 'नोट्स जनरेटर',
      labelEn: 'Notes Generator',
      descHi: 'अध्याय के संक्षिप्त परीक्षा नोट्स',
      descEn: 'Concise exam revision notes',
      metaHi: 'त्वरित सारांश',
      metaEn: 'Quick Summary',
      icon: PenTool,
    },
    {
      to: '/dashboard/notebook',
      labelHi: 'मेरी नोटबुक',
      labelEn: 'Notebook',
      descHi: 'सहेजे गए नोट्स और हल प्रश्न',
      descEn: 'Your saved notes & solutions',
      metaHi: 'स्थायी संग्रह',
      metaEn: 'Saved Library',
      icon: NotebookPen,
    },
    {
      to: '/dashboard/questions-gen',
      labelHi: 'प्रश्न बैंक',
      labelEn: 'Question Bank',
      descHi: 'अध्याय-वार अभ्यास प्रश्न',
      descEn: 'Chapter-wise practice bank',
      metaHi: 'बोर्ड अभ्यास',
      metaEn: 'Board Practice',
      icon: GraduationCap,
    },
    {
      to: '/dashboard/focus',
      labelHi: 'फ़ोकस टाइमर',
      labelEn: 'Focus Timer',
      descHi: 'बिना भटकाव पोमोडोरो सेशन',
      descEn: 'Distraction-free Pomodoro timer',
      metaHi: '25 मिनट फोकस',
      metaEn: '25m Pomodoro',
      icon: Timer,
    },
  ];

  const subjectTickerItems = isHindi
    ? [
        { label: 'भौतिकी · विद्युत व प्रकाशिकी', to: '/dashboard/doubt-chat' },
        { label: 'रसायन विज्ञान · रासायनिक समीकरण', to: '/dashboard/doubt-chat' },
        { label: 'गणित · द्विघात व त्रिकोणमिति', to: '/dashboard/doubt-chat' },
        { label: 'जीव विज्ञान · जैव प्रक्रम व आनुवंशिकी', to: '/dashboard/doubt-chat' },
        { label: 'CBSE / राज्य बोर्ड · 80 अंक मॉडल पेपर', to: '/dashboard/model-paper' },
        { label: 'DocuMind · NCERT PDF पृष्ठ-संदर्भ', to: '/dashboard/documind' },
      ]
    : [
        { label: 'Physics · Electricity & Optics', to: '/dashboard/doubt-chat' },
        { label: 'Chemistry · Chemical Reactions & Organic', to: '/dashboard/doubt-chat' },
        { label: 'Mathematics · Calculus & Trigonometry', to: '/dashboard/doubt-chat' },
        { label: 'Biology · Life Processes & Genetics', to: '/dashboard/doubt-chat' },
        { label: 'CBSE / State Board · 80-Mark Model Papers', to: '/dashboard/model-paper' },
        { label: 'DocuMind · Page-Cited NCERT PDF RAG', to: '/dashboard/documind' },
      ];

  return (
    <div className="space-y-10 pb-12">
      {/* MONUMENTAL DARK APPLE KEYNOTE WELCOME HERO — Container-Linked 3D Scroll Motion */}
      <motion.section
        ref={heroCardRef}
        style={{
          y: heroParallaxY,
          scale: heroScale,
          rotateX: heroRotateX,
          transformPerspective: 1400,
        }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden bg-night text-white p-7 sm:p-10 rounded-[34px] ring-device-dark"
      >
        {/* Subtle Editorial Ambient Light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-20 w-[420px] h-[420px] rounded-full bg-white/[0.06] blur-3xl animate-breathe"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-16 w-[360px] h-[280px] rounded-full bg-sky-400/[0.06] blur-3xl animate-cloud-left"
        />

        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8">
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center gap-3.5">
              {user?.picture ? (
                <img
                  src={user.picture}
                  alt={user.name || 'Student'}
                  className="w-12 h-12 rounded-2xl border border-white/15 object-cover shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-12 h-12 rounded-2xl bg-white text-ink flex items-center justify-center font-semibold text-lg shrink-0"
                >
                  {user?.name?.charAt(0) || 'S'}
                </div>
              )}
              <p className="text-xs sm:text-sm font-medium text-zinc-400">
                {isHindi
                  ? `कक्षा 9–12 बोर्ड · JEE/NEET फाउंडेशन · ${user?.educationLevel || 'Class 10'}`
                  : `Class 9–12 Board · JEE/NEET Foundation · ${user?.educationLevel || 'Class 10'}`}
              </p>
            </div>

            <h1 className="text-3xl sm:text-5xl font-semibold text-white tracking-[-0.035em] leading-[1.08]">
              {isHindi ? (
                <>
                  नमस्ते, {user?.name?.split(' ')[0] || 'छात्र'} —{' '}
                  <span className="text-accent-serif font-normal text-zinc-300">
                    आज का अध्ययन लक्ष्य।
                  </span>
                </>
              ) : (
                <>
                  Welcome back, {user?.name?.split(' ')[0] || 'Student'} —{' '}
                  <span className="text-accent-serif font-normal text-zinc-300">
                    built for deep focus.
                  </span>
                </>
              )}
            </h1>

            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl">
              {isHindi
                ? 'NCERT की PDF अपलोड करें, हिंदी या अंग्रेज़ी में चरण-दर-चरण डाउट पूछें, और बोर्ड पैटर्न टेस्ट दें।'
                : 'Upload an NCERT chapter PDF, clear doubts with KaTeX math formulas, or practice a timed board mock paper.'}
            </p>

            {/* Primary & Secondary Apple Keynote Pill CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.025, y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/dashboard/documind')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-full bg-white text-ink text-sm font-semibold hover:bg-zinc-100 transition-colors whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{t.docUploadPdf}</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/dashboard/doubt-chat')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-full bg-white/[0.08] border border-white/15 text-white text-sm font-semibold hover:bg-white/15 transition-colors whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                <span>{isHindi ? 'AI से डाउट पूछें' : 'Ask AI Doubt'}</span>
              </motion.button>
            </div>
          </div>

          {/* Right Dark-Glass Live Student Metrics */}
          <div className="grid grid-cols-2 gap-3 w-full lg:w-auto shrink-0">
            <div className="px-5 py-4 rounded-[22px] bg-white/[0.06] border border-white/10 min-w-[132px]">
              <p className="text-xs font-medium text-zinc-400">{t.points || 'XP'}</p>
              <p className="text-2xl font-semibold text-white tabular-nums mt-1">
                {user?.points || 100}
                <span className="text-xs font-normal text-zinc-400 ml-1">XP</span>
              </p>
            </div>
            <div className="px-5 py-4 rounded-[22px] bg-white/[0.06] border border-white/10 min-w-[132px]">
              <p className="text-xs font-medium text-zinc-400 inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>{t.streak || (isHindi ? 'स्ट्रीक' : 'Streak')}</span>
              </p>
              <p className="text-2xl font-semibold text-white tabular-nums mt-1">
                {user?.streak || 1}
                <span className="text-xs font-normal text-zinc-400 ml-1">
                  {isHindi ? 'दिन' : 'day'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* SLEEK SUBJECT QUICK-JUMP MARQUEE STRIP */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.12 }}
        aria-label={isHindi ? 'NCERT विषय त्वरित लिंक' : 'NCERT subject quick links'}
        className="relative overflow-hidden rounded-full bg-white border border-black/[0.08] py-2.5"
      >
        <div className="flex w-max animate-marquee gap-3 px-4 hover:[animation-play-state:paused]">
          {[...subjectTickerItems, ...subjectTickerItems].map((item, idx) => (
            <button
              key={`${item.label}-${idx}`}
              type="button"
              onClick={() => navigate(item.to)}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-paper border border-black/[0.06] hover:bg-ink hover:text-white text-xs font-semibold text-ink transition-colors whitespace-nowrap"
            >
              <span>{item.label}</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
            </button>
          ))}
        </div>
      </motion.div>

      {/* SECTION 01: ASYMMETRIC ARCHITECTURAL BENTO — 3 HERO STUDY PILLARS */}
      <section className="space-y-5">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-2"
        >
          <div>
            <p className="text-xs font-medium text-muted">
              {isHindi ? '01 · मुख्य अध्ययन स्तंभ' : '01 · Core Study Workspace'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.03em] mt-1">
              {isHindi ? (
                <>
                  आज की पढ़ाई{' '}
                  <span className="text-accent-serif font-normal">यहीं से शुरू करें।</span>
                </>
              ) : (
                <>
                  Choose your{' '}
                  <span className="text-accent-serif font-normal">study focus.</span>
                </>
              )}
            </h2>
          </div>
          <span className="text-xs font-medium text-muted">
            {isHindi ? '3 फ्लैगशिप AI स्तंभ' : '3 flagship NCERT pillars'}
          </span>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Flagship Wide Dark Card: 01. DocuMind PDF RAG */}
          <ScrollParallaxCard
            speed="slow"
            containerRef={scrollContainerRef}
            hoverLift
            className="lg:col-span-7"
          >
            <SpotlightCard
              dark
              className="h-full bg-night-2 text-white rounded-[34px] p-7 sm:p-8 ring-device-dark flex flex-col justify-between gap-7"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/[0.05] blur-3xl animate-breathe"
              />

              <div className="relative z-10 space-y-4">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-2 text-white font-semibold">
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    <span>01 / 03 · DocuMind PDF RAG</span>
                  </span>
                  <span className="font-mono">
                    {isHindi ? 'स्थायी लाइब्रेरी' : 'Persistent Library'}
                  </span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] leading-snug">
                  {isHindi ? 'DocuMind — PDF से Doubt Solve' : 'DocuMind — NCERT PDF & Notes AI'}
                </h3>

                <p className="text-sm sm:text-[15px] text-zinc-300 leading-relaxed max-w-xl">
                  {isHindi
                    ? 'अपनी NCERT किताब की PDF या नोट्स अपलोड करें और किसी भी पैराग्राफ का सटीक पृष्ठ-संदर्भ सहित उत्तर पाएं।'
                    : 'Upload your NCERT chapter PDF or study notes and get exact page-cited answers directly from your syllabus.'}
                </p>

                {/* Live Dark-Glass Citation Strip */}
                <div className="bg-night-3 border border-line-dark rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4 text-white" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        NCERT_Class10_Science_Ch12.pdf
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {isHindi
                          ? 'पृष्ठ 204 · भाग #3 — सीधे किताब से सत्यापित'
                          : 'Page 204 · Section #3 — verified from textbook'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-zinc-300 shrink-0 hidden sm:inline">
                    RAG Ready
                  </span>
                </div>
              </div>

              <div className="relative z-10 flex flex-col sm:flex-row gap-3">
                <NavLink
                  to="/dashboard/documind"
                  className="flex-1 inline-flex items-center justify-between px-5 h-12 rounded-full bg-white text-ink hover:bg-zinc-100 text-sm font-semibold transition-colors"
                >
                  <span>{isHindi ? 'PDF अपलोड करें' : 'Upload NCERT PDF'}</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </NavLink>
                <NavLink
                  to="/dashboard/notes-gen"
                  className="inline-flex items-center justify-center gap-2 px-5 h-12 rounded-full border border-white/15 bg-white/[0.06] text-zinc-200 hover:bg-white/12 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <PenTool className="w-4 h-4" aria-hidden="true" />
                  <span>{isHindi ? 'शॉर्ट नोट्स बनाएं' : 'Quick Notes'}</span>
                </NavLink>
              </div>
            </SpotlightCard>
          </ScrollParallaxCard>

          {/* Right Stack: 02. AI Doubt Solver + 03. Model Paper & Quiz */}
          <div className="lg:col-span-5 grid grid-cols-1 gap-5">
            {/* 02. AI Doubt Solver */}
            <ScrollParallaxCard speed="medium" containerRef={scrollContainerRef} hoverLift>
              <SpotlightCard className="h-full bg-white text-ink rounded-[34px] p-6 sm:p-7 border border-black/[0.08] shadow-[0_6px_24px_-8px_rgba(0,0,0,0.05)] hover:border-black/20 flex flex-col justify-between gap-5 transition-all">
                <div className="relative z-10">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-2 text-ink font-semibold">
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      <span>02 / 03</span>
                    </span>
                    <span>{isHindi ? 'हिंदी + English · KaTeX' : 'Hindi + English · KaTeX'}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-ink tracking-[-0.025em] mt-3">
                    AI Doubt Solver + Tutor
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mt-2">
                    {isHindi
                      ? 'हिंदी या अंग्रेज़ी में चरण-दर-चरण समझें — किसी भी NCERT सूत्र, डेरिवेशन या प्रश्न का स्पष्ट हल।'
                      : 'Step-by-step explanations in Hindi or English — master any NCERT formula, derivation, or textbook question.'}
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-2.5">
                  <NavLink
                    to="/dashboard/doubt-chat"
                    className="flex-1 inline-flex items-center justify-between px-5 h-11 rounded-full bg-ink text-white hover:bg-black text-sm font-semibold transition-colors"
                  >
                    <span>{isHindi ? 'प्रश्न पूछें' : 'Ask a Doubt'}</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </NavLink>
                  <NavLink
                    to="/dashboard/study-buddy"
                    className="inline-flex items-center justify-center gap-1.5 px-4 h-11 rounded-full bg-paper text-ink border border-black/10 hover:bg-black/[0.04] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isHindi ? 'स्टेप ट्यूटर' : 'Step Tutor'}</span>
                  </NavLink>
                </div>
              </SpotlightCard>
            </ScrollParallaxCard>

            {/* 03. Model Paper & Board Quiz */}
            <ScrollParallaxCard speed="fast" containerRef={scrollContainerRef} hoverLift>
              <SpotlightCard className="h-full bg-white text-ink rounded-[34px] p-6 sm:p-7 border border-black/[0.08] shadow-[0_6px_24px_-8px_rgba(0,0,0,0.05)] hover:border-black/20 flex flex-col justify-between gap-5 transition-all">
                <div className="relative z-10">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-2 text-ink font-semibold">
                      <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                      <span>03 / 03</span>
                    </span>
                    <span>{isHindi ? '80 अंक बोर्ड पैटर्न' : '80-Mark Board Pattern'}</span>
                  </div>
                  <h3 className="text-xl font-semibold text-ink tracking-[-0.025em] mt-3">
                    {isHindi ? 'मॉडल पेपर और क्विज़' : 'Model Paper & Board Quiz'}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mt-2">
                    {isHindi
                      ? 'कक्षा 9–12 बोर्ड और JEE/NEET फाउंडेशन पैटर्न पर आधारित मॉक पेपर व क्विज़ दें और तुरंत मूल्यांकन पाएं।'
                      : 'Take Class 9–12 Board & JEE/NEET Foundation mock tests and chapter quizzes with instant AI grading.'}
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-2.5">
                  <NavLink
                    to="/dashboard/model-paper"
                    className="flex-1 inline-flex items-center justify-between px-5 h-11 rounded-full bg-ink text-white hover:bg-black text-sm font-semibold transition-colors"
                  >
                    <span>{isHindi ? 'मॉडल पेपर बनाएं' : 'Start Model Paper'}</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </NavLink>
                  <NavLink
                    to="/dashboard/quiz"
                    className="inline-flex items-center justify-center gap-1.5 px-4 h-11 rounded-full bg-paper text-ink border border-black/10 hover:bg-black/[0.04] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isHindi ? 'क्विज़ दें' : 'Quiz'}</span>
                  </NavLink>
                </div>
              </SpotlightCard>
            </ScrollParallaxCard>
          </div>
        </div>
      </section>

      {/* SECTION 02: PITCH-BLACK INTERACTIVE 4-STEP NCERT STUDY WORKFLOW */}
      <motion.section
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.18 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="bg-night text-white rounded-[34px] p-7 sm:p-9 border border-line-dark ring-device-dark space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-zinc-400">
              {isHindi ? '02 · दैनिक अध्ययन प्रवाह' : '02 · Guided NCERT Study Flow'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-white tracking-[-0.03em] mt-1">
              {isHindi ? (
                <>
                  अध्याय PDF से बोर्ड तैयारी —{' '}
                  <span className="text-accent-serif font-normal text-zinc-300">4 चरणों में।</span>
                </>
              ) : (
                <>
                  Chapter PDF to board mastery in{' '}
                  <span className="text-accent-serif font-normal text-zinc-300">4 steps.</span>
                </>
              )}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => navigate(studyFlowSteps[activeFlowStep].to)}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-full bg-white text-ink text-xs sm:text-sm font-semibold hover:bg-zinc-100 transition-colors self-start sm:self-auto whitespace-nowrap"
          >
            <span>
              {isHindi
                ? `चरण ${studyFlowSteps[activeFlowStep].step} खोलें`
                : `Launch Step ${studyFlowSteps[activeFlowStep].step}`}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {studyFlowSteps.map((item, idx) => {
            const isSelected = activeFlowStep === idx;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                whileHover={shouldReduceMotion ? undefined : { y: -3 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.42, delay: idx * 0.06 }}
                onClick={() => setActiveFlowStep(idx)}
                onDoubleClick={() => navigate(item.to)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveFlowStep(idx);
                  }
                }}
                aria-pressed={isSelected}
                className={`cursor-pointer p-5 rounded-[24px] border text-left transition-all flex flex-col justify-between min-h-[164px] ${
                  isSelected
                    ? 'bg-white text-ink border-white shadow-[0_14px_34px_rgba(0,0,0,0.45)]'
                    : 'bg-night-2 text-white border-line-dark hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isSelected ? 'text-slate-600 font-semibold' : 'text-zinc-400'
                    }`}
                  >
                    {item.step} / 04
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(item.to);
                    }}
                    aria-label={isHindi ? item.titleHi : item.titleEn}
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      isSelected ? 'text-ink hover:underline' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span>{isHindi ? 'खोलें' : 'Open'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4">
                  <h3 className="text-sm sm:text-base font-semibold leading-snug">
                    {isHindi ? item.titleHi : item.titleEn}
                  </h3>
                  <p
                    className={`text-xs mt-1.5 leading-relaxed ${
                      isSelected ? 'text-slate-600' : 'text-zinc-400'
                    }`}
                  >
                    {isHindi ? item.descHi : item.descEn}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* SECTION 03: 6 SUPPORT REVISION TOOLS (Architectural Sculptural Bento) */}
      <section className="space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="flex items-end justify-between gap-3"
        >
          <div>
            <p className="text-xs font-medium text-muted">
              {isHindi ? '03 · रिवीज़न और अभ्यास' : '03 · Revision & Practice'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.03em] mt-1">
              {isHindi ? 'सहायक रिवीज़न टूल्स' : 'Revision & Study Tools'}
            </h2>
          </div>
          <span className="text-xs font-medium text-muted">
            {isHindi ? '6 सक्रिय टूल्स' : '6 active tools'}
          </span>
        </motion.div>

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {supportTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <StaggerItem key={tool.to} hoverLift>
                <SpotlightCard className="rounded-[28px]">
                  <NavLink
                    to={tool.to}
                    className="relative z-10 group p-5 rounded-[28px] bg-white border border-black/[0.08] hover:border-black/25 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_14px_30px_-10px_rgba(0,0,0,0.09)] transition-all flex items-center gap-4 min-h-[92px]"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-paper border border-black/[0.06] flex items-center justify-center text-ink group-hover:bg-ink group-hover:text-white transition-all duration-300 group-hover:scale-105 shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-muted">
                        {isHindi ? tool.metaHi : tool.metaEn}
                      </p>
                      <h3 className="font-semibold text-[15px] text-ink truncate mt-0.5">
                        {isHindi ? tool.labelHi : tool.labelEn}
                      </h3>
                      <p className="text-xs text-slate-600 truncate mt-0.5">
                        {isHindi ? tool.descHi : tool.descEn}
                      </p>
                    </div>
                    <ArrowUpRight
                      className="w-4 h-4 text-slate-500 group-hover:text-ink shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </NavLink>
                </SpotlightCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* SECTION 04: OFFLINE REFERENCE POSTERS & PRELOADED STUDY VAULT */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted inline-flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
              <span>
                {isHindi
                  ? '04 · ऑफलाइन संदर्भ पोस्टर व प्रीलोडेड लाइब्रेरी'
                  : '04 · Offline Reference Posters & Preloaded Vault'}
              </span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.03em] mt-1">
              {isHindi
                ? 'बिना इंटरनेट के भी तुरंत रिवीज़न शीट्स'
                : 'Zero-Internet Formula & Diagram Sheets'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <NavLink
              to="/dashboard/model-paper"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-black/12 hover:border-black/30 text-xs font-semibold text-ink transition-colors"
            >
              <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHindi ? 'प्रीलोडेड मॉडल पेपर्स' : 'Preloaded Papers'}</span>
            </NavLink>
            <NavLink
              to="/dashboard/notes-gen"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ink text-white hover:bg-black text-xs font-semibold transition-colors"
            >
              <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHindi ? 'प्रीलोडेड नोट्स' : 'Preloaded Notes'}</span>
            </NavLink>
          </div>
        </div>

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {OFFLINE_REFERENCE_ASSETS.map((asset) => (
            <StaggerItem key={asset.id} hoverLift>
              <SpotlightCard className="h-full rounded-[26px] bg-white border border-black/[0.08] hover:border-black/20 shadow-[0_2px_12px_rgba(0,0,0,0.03)] flex flex-col justify-between">
                <div className="relative z-10">
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    aria-label={isHindi ? `${asset.titleHi} देखें` : `Preview ${asset.titleEn}`}
                    className="w-full block overflow-hidden bg-slate-950 border-b border-black/[0.06] group"
                  >
                    <img
                      src={asset.fileUrl}
                      alt={isHindi ? asset.titleHi : asset.titleEn}
                      loading="lazy"
                      className="w-full h-36 object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </button>
                  <div className="p-4 space-y-1.5">
                    <span className="inline-block text-[11px] font-mono font-semibold text-slate-600 bg-paper px-2.5 py-0.5 rounded-full border border-black/[0.06]">
                      {asset.tag}
                    </span>
                    <h3 className="font-semibold text-sm text-ink leading-snug">
                      {isHindi ? asset.titleHi : asset.titleEn}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                      {isHindi ? asset.subtitleHi : asset.subtitleEn}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 px-4 pb-4 pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(asset)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-paper border border-black/10 hover:bg-black/[0.05] text-xs font-semibold text-ink transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isHindi ? 'देखें' : 'Preview'}</span>
                  </button>
                  <a
                    href={asset.fileUrl}
                    download={`${asset.id}.svg`}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-ink text-white hover:bg-black text-xs font-semibold transition-colors"
                    aria-label={isHindi ? `${asset.titleHi} डाउनलोड करें` : `Download ${asset.titleEn}`}
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isHindi ? 'सेव' : 'Save'}</span>
                  </a>
                </div>
              </SpotlightCard>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* SECTION 05: EDITORIAL DAILY NCERT CONCEPT BRIEF */}
      <motion.section
        ref={conceptSectionRef}
        style={{ y: conceptParallaxY }}
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="bg-white rounded-[34px] p-7 sm:p-9 border border-black/[0.08] shadow-[0_8px_30px_-12px_rgba(0,0,0,0.06)]"
      >
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <p className="text-xs sm:text-sm font-medium text-muted">
            {isHindi
              ? '05 · आज का NCERT कॉन्सेप्ट · कक्षा 9–12 रिवीज़न'
              : '05 · Daily NCERT Concept · Class 9–12 Revision'}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/dashboard/doubt-chat')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ink text-white hover:bg-black text-xs font-semibold transition-colors"
            >
              <span>{isHindi ? 'AI से समझें' : 'Ask AI Tutor'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={loadDailyFact}
              disabled={loadingFact}
              aria-label={isHindi ? 'नया कॉन्सेप्ट लोड करें' : 'Refresh daily concept'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/12 bg-paper hover:bg-black/[0.04] text-xs font-semibold text-ink transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingFact ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isHindi ? 'नया कॉन्सेप्ट' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {loadingFact ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-4"
            >
              <p className="text-sm text-muted">
                {isHindi ? 'NCERT कॉन्सेप्ट लोड हो रहा है…' : 'Loading NCERT concept…'}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key={dailyFact?.content || 'default'}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
            >
              <p className="text-lg sm:text-2xl font-medium leading-relaxed text-ink tracking-[-0.02em] max-w-4xl">
                &ldquo;
                {dailyFact?.content ||
                  (isHindi
                    ? 'NCERT के हर अध्याय के अंत में दिए गए उदाहरण और बॉक्स प्रश्न बोर्ड व JEE/NEET फाउंडेशन में सीधे पूछे जाते हैं।'
                    : 'Solved examples and highlighted NCERT boxes form the direct foundation for Board exams and JEE/NEET concepts.')}
                &rdquo;
              </p>
              <p className="mt-4 text-xs sm:text-sm font-medium text-muted">
                {dailyFact?.subject || (isHindi ? 'NCERT विज्ञान' : 'NCERT Science')} ·{' '}
                {dailyFact?.level || user?.educationLevel || 'Class 10'}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* OFFLINE REFERENCE POSTER LIGHTBOX MODAL */}
      <AnimatePresence>
        {previewAsset && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewAsset(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={isHindi ? previewAsset.titleHi : previewAsset.titleEn}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[28px] max-w-4xl w-full max-h-[90vh] overflow-hidden shadow-2xl border border-black/10 flex flex-col"
            >
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-black/[0.08]">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-muted">{previewAsset.tag}</p>
                  <h3 className="text-base font-semibold text-ink truncate">
                    {isHindi ? previewAsset.titleHi : previewAsset.titleEn}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={previewAsset.fileUrl}
                    download={`${previewAsset.id}.svg`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ink text-white hover:bg-black text-xs font-semibold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isHindi ? 'डाउनलोड करें' : 'Download SVG'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewAsset(null)}
                    aria-label={isHindi ? 'बंद करें' : 'Close preview'}
                    className="p-2 rounded-full bg-paper hover:bg-black/[0.08] text-ink transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="p-4 sm:p-6 overflow-auto bg-slate-950 flex-1">
                <img
                  src={previewAsset.fileUrl}
                  alt={isHindi ? previewAsset.titleHi : previewAsset.titleEn}
                  className="w-full h-auto rounded-2xl mx-auto"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
