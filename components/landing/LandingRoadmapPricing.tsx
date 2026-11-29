import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Clock,
  ArrowRight,
  Mic,
  Camera,
  Award,
  GitBranch,
  Compass,
  Building2,
  Users,
  FileSpreadsheet,
  BarChart3,
  FolderKanban,
} from 'lucide-react';
import { Language } from '../../types';
import { PaidPlanId } from '../../services/paymentService';
import {
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
  ScrollParallaxCard,
  SpotlightCard,
  type ParallaxSpeed,
} from './LandingMotion';
import { CoachingRequestModal } from '../CoachingRequestModal';

interface LandingRoadmapPricingProps {
  language: Language;
  onStartFree: () => void;
  onSelectPaidPlan: (plan: PaidPlanId) => void;
}

export const LandingRoadmapPricing: React.FC<LandingRoadmapPricingProps> = ({
  language,
  onStartFree,
  onSelectPaidPlan,
}) => {
  const isHindi = language === 'hi';
  const shouldReduce = useReducedMotion();
  const [coachingModalOpen, setCoachingModalOpen] = useState(false);

  const comingSoonItems: Array<{
    icon: React.ComponentType<{ className?: string }>;
    speed: ParallaxSpeed;
    tierHi: string;
    tierEn: string;
    titleHi: string;
    titleEn: string;
    descHi: string;
    descEn: string;
    highlightsHi: string[];
    highlightsEn: string[];
  }> = [
    {
      icon: Mic,
      speed: 'slow',
      tierHi: 'आगामी · Pro रोलआउट',
      tierEn: 'Upcoming · Pro Rollout',
      titleHi: 'Live Voice Tutor',
      titleEn: 'Live Voice Tutor',
      descHi: 'बोलकर सीधे हिंदी/अंग्रेज़ी में रीयल-टाइम वॉइस डाउट सेशन।',
      descEn: 'Real-time spoken Hindi & English voice tutoring.',
      highlightsHi: [
        'दो-तरफ़ा बातचीत — बीच में रोककर दोबारा सवाल पूछें',
        'बोलचाल की हिंदी और हिंग्लिश में कॉन्सेप्ट समझाना',
        'हर कॉल के बाद मुख्य सूत्रों का लिखित सारांश सेव',
      ],
      highlightsEn: [
        'Two-way live conversation — interrupt anytime for clarity',
        'Natural Hindi, Hinglish, and English voice explanations',
        'Auto-saved text summary & key formulas after each call',
      ],
    },
    {
      icon: Camera,
      speed: 'fast',
      tierHi: 'आगामी · Plus / Pro',
      tierEn: 'Upcoming · Plus / Pro',
      titleHi: 'Scholar Lens (फोटो सॉल्वर)',
      titleEn: 'Scholar Lens (Photo Solver)',
      descHi: 'किताब या हस्तलिखित कॉपी के सवाल की फोटो से तुरंत हल।',
      descEn: 'Snap a textbook or handwritten notebook question for instant help.',
      highlightsHi: [
        'किताब या कॉपी के सवाल की सीधी फोटो स्कैन',
        'चरण-दर-चरण हल और KaTeX गणित/भौतिकी सूत्र',
        'सर्किट, ग्राफ़ और किरण आरेख (Ray Diagram) व्याख्या',
      ],
      highlightsEn: [
        'Instant scan of printed NCERT or handwritten notebook questions',
        'Step-by-step worked derivations with KaTeX math rendering',
        'Explains physics circuits, graphs, and ray diagrams',
      ],
    },
    {
      icon: Award,
      speed: 'medium',
      tierHi: 'आगामी · Pro पैक',
      tierEn: 'Upcoming · Pro Track',
      titleHi: 'Competition Mode (JEE/NEET/UPSC)',
      titleEn: 'Competition Mode (JEE/NEET/UPSC)',
      descHi: 'फुल-लेंथ मॉक टेस्ट, सत्यापित PYQ बैंक और रैंक एनालिटिक्स।',
      descEn: 'Full-length NTA-style mocks, verified PYQ bank, and score analytics.',
      highlightsHi: [
        'नेगेटिव मार्किंग के साथ 3-घंटे का फुल मॉक टेस्ट',
        'अध्याय-वार पिछले वर्षों के सत्यापित प्रश्न (PYQ)',
        'सटीकता, समय प्रबंधन और कमज़ोर टॉपिक रिपोर्ट',
      ],
      highlightsEn: [
        'Full 3-hour timed mock exams with negative marking',
        'Chapter-wise verified Previous Year Questions (PYQ)',
        'Accuracy, pacing, and weak-chapter diagnostic report',
      ],
    },
    {
      icon: GitBranch,
      speed: 'medium',
      tierHi: 'आगामी · सभी प्लान',
      tierEn: 'Upcoming · All Plans',
      titleHi: 'विज़ुअल माइंड मैप',
      titleEn: 'Visual Mind Maps',
      descHi: 'बड़े अध्यायों का 1-पेज विज़ुअल रिवीज़न कॉन्सेप्ट मैप।',
      descEn: 'One-page chapter concept maps for rapid pre-exam revision.',
      highlightsHi: [
        'पूरा NCERT अध्याय एक इंटरैक्टिव ट्री-मैप में',
        'सूत्र, नियम, परिभाषा और अपवादों के बीच जुड़ाव',
        'परीक्षा की सुबह 5 मिनट में पूरा अध्याय दोहराएं',
      ],
      highlightsEn: [
        'Entire NCERT chapter structured as an interactive visual tree',
        'Links formulas, laws, definitions, and edge cases together',
        '5-minute rapid exam-morning revision mode',
      ],
    },
    {
      icon: Compass,
      speed: 'slow',
      tierHi: 'आगामी · छात्र मार्गदर्शन',
      tierEn: 'Upcoming · Guidance',
      titleHi: 'करियर कम्पास',
      titleEn: 'Career Compass',
      descHi: 'कक्षा 10 व 12 के बाद सही स्ट्रीम, परीक्षा और कॉलेज रोडमैप।',
      descEn: 'Stream, entrance exam, and college roadmap guidance after Class 10 & 12.',
      highlightsHi: [
        'PCM, PCB, Commerce व Humanities करियर तुलना',
        'JEE, NEET, CUET, NDA व सरकारी छात्रवृत्ति जानकारी',
        'छात्र की रुचि और टेस्ट स्कोर पर आधारित व्यक्तिगत सुझाव',
      ],
      highlightsEn: [
        'Clear comparison of PCM, PCB, Commerce & Humanities paths',
        'Entrance timelines for JEE, NEET, CUET, NDA & scholarships',
        'Personalized roadmap based on quiz strengths & interests',
      ],
    },
  ];

  const coachingPanelCapabilities = [
    {
      icon: Users,
      titleHi: 'बैच व छात्र प्रबंधन (Batch Roster)',
      titleEn: 'Batch & Student Management',
      descHi:
        'कक्षा 9–12 और JEE/NEET के अलग-अलग बैच बनाएं, छात्र जोड़ें और दैनिक पढ़ाई की प्रगति देखें।',
      descEn:
        'Organize Class 9–12 & JEE/NEET batches, onboard students in bulk, and track daily engagement.',
    },
    {
      icon: FileSpreadsheet,
      titleHi: '1-क्लिक कोचिंग मॉडल पेपर व टेस्ट',
      titleEn: 'Branded Model Papers & Tests',
      descHi:
        'अपने सेंटर के नाम से साप्ताहिक बोर्ड टेस्ट पेपर, MCQ क्विज़ और अंक योजना (Marking Scheme) असाइन करें।',
      descEn:
        'Generate institute-branded weekly board papers, timed quizzes, and answer keys in one click.',
    },
    {
      icon: BarChart3,
      titleHi: 'कमज़ोर छात्र व अध्याय एनालिटिक्स',
      titleEn: 'Weak-Student & Chapter Insights',
      descHi:
        'तुरंत पहचानें कि बैच के किन छात्रों को किस अध्याय या सूत्र में अतिरिक्त ध्यान की ज़रूरत है।',
      descEn:
        'Spot struggling students and low-accuracy NCERT chapters automatically before board exams.',
    },
    {
      icon: FolderKanban,
      titleHi: 'साझा कोचिंग PDF और नोट्स लाइब्रेरी',
      titleEn: 'Shared Coaching PDF Library',
      descHi:
        'शिक्षक के नोट्स और अभ्यास शीट एक बार अपलोड करें — पूरे बैच के DocuMind AI में तुरंत उपलब्ध।',
      descEn:
        'Upload teacher notes & DPPs once — instantly searchable in DocuMind AI for your entire batch.',
    },
  ];

  const plans = [
    {
      id: 'free' as const,
      featured: false,
      speed: 'slow' as ParallaxSpeed,
      nameHi: 'फ्री (Free)',
      nameEn: 'Free',
      price: '₹0',
      periodHi: 'हमेशा के लिए',
      periodEn: '/ forever',
      descHi: 'रोज़ाना की NCERT पढ़ाई शुरू करने के लिए।',
      descEn: 'Everything needed to start daily NCERT practice.',
      ctaHi: 'फ्री शुरू करें',
      ctaEn: 'Start Free',
      features: isHindi
        ? [
            'रोज़ाना 5 AI डाउट्स और PDF प्रश्न',
            'रोज़ाना 2 NCERT PDF इंडेक्स + लाइब्रेरी',
            'मॉडल पेपर और अध्याय क्विज़',
            'फ्लैशकार्ड्स, स्टडी प्लानर और नोटबुक',
          ]
        : [
            '5 daily AI doubts & PDF Q&A',
            '2 daily NCERT PDF uploads + saved library',
            'Model Paper & Chapter Quiz access',
            'Flashcards, Study Planner & Notebook',
          ],
    },
    {
      id: 'plus' as const,
      featured: true,
      speed: 'fast' as ParallaxSpeed,
      nameHi: 'प्लस (Plus)',
      nameEn: 'Plus',
      price: '₹199',
      periodHi: '/ माह',
      periodEn: '/ month',
      descHi: 'कक्षा 9–12 बोर्ड छात्रों के लिए सबसे लोकप्रिय प्लान।',
      descEn: 'Most popular for Class 9–12 CBSE & State Board students.',
      ctaHi: 'Plus चुनें (Razorpay)',
      ctaEn: 'Upgrade to Plus',
      features: isHindi
        ? [
            'रोज़ाना 100 AI डाउट्स और PDF प्रश्न',
            'रोज़ाना 15 NCERT PDF अपलोड + स्थायी लाइब्रेरी',
            'असीमित बोर्ड मॉडल पेपर और AI मूल्यांकन',
            'सभी 6 रिवीज़न टूल्स बिना रुकावट',
          ]
        : [
            '100 daily AI doubts & PDF Q&A',
            '15 daily NCERT PDF uploads + persistent library',
            'Board model papers & step-wise AI grading',
            'Full access to all 6 revision support tools',
          ],
    },
    {
      id: 'pro' as const,
      featured: false,
      speed: 'medium' as ParallaxSpeed,
      nameHi: 'प्रो (Pro)',
      nameEn: 'Pro',
      price: '₹499',
      periodHi: '/ माह',
      periodEn: '/ month',
      descHi: 'गहन बोर्ड + JEE/NEET फाउंडेशन परीक्षार्थियों के लिए।',
      descEn: 'Built for serious Board + JEE/NEET Foundation aspirants.',
      ctaHi: 'Pro चुनें (Razorpay)',
      ctaEn: 'Upgrade to Pro',
      features: isHindi
        ? [
            'सभी Plus फीचर्स + रोज़ाना 300 AI प्रश्न',
            'रोज़ाना 50 PDF इंडेक्स सीमा',
            'PYQ बैंक व Competition Mode अर्ली एक्सेस',
            '24 घंटे के भीतर प्राथमिकता सहायता (WhatsApp)',
          ]
        : [
            'All Plus features + 300 daily AI queries',
            '50 daily PDF index limit',
            'Early access to PYQ Bank & Competition Mode',
            'Priority WhatsApp support within 24 hours',
          ],
    },
  ];

  return (
    <div className="overflow-x-clip">
      {/* COMING SOON ROADMAP — Staggered Bottom-to-Top Reveal + Differential Parallax + Detailed Breakdown */}
      <section id="roadmap" className="py-20 sm:py-28 bg-paper border-b border-black/[0.06]">
        <div className="container-site space-y-12">
          <ScrollReveal className="max-w-3xl">
            <p className="text-xs sm:text-sm font-medium text-muted">
              {isHindi ? '04 · जल्द आ रहा है (Coming Soon)' : '04 · Coming Soon Roadmap'}
            </p>
            <h2 className="text-display-2 text-ink mt-3">
              {isHindi ? (
                <>
                  आने वाले फीचर्स में{' '}
                  <span className="text-accent-serif font-normal">क्या-क्या होगा।</span>
                </>
              ) : (
                <>
                  Exactly what we are{' '}
                  <span className="text-accent-serif font-normal">building next.</span>
                </>
              )}
            </h2>
            <p className="text-lead text-muted mt-3 max-w-2xl">
              {isHindi
                ? 'हर आगामी फीचर के भीतर मिलने वाली वास्तविक क्षमताएं नीचे देखें — पूरी गुणवत्ता और सटीकता जांच के बाद ही इन्हें खोला जाएगा।'
                : 'See the exact capabilities planned inside each upcoming module — unlocked only once accuracy and speed are verified.'}
            </p>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {comingSoonItems.map((item) => {
              const Icon = item.icon;
              const highlights = isHindi ? item.highlightsHi : item.highlightsEn;
              return (
                <StaggerItem key={item.titleEn}>
                  <ScrollParallaxCard speed={item.speed} hoverLift className="h-full">
                    <SpotlightCard className="h-full bg-white p-6 sm:p-7 rounded-[30px] border border-black/[0.08] hover:border-black/25 shadow-[0_6px_24px_-10px_rgba(0,0,0,0.05)] transition-all flex flex-col justify-between gap-5">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2 text-xs text-muted">
                          <div className="w-11 h-11 rounded-2xl bg-paper border border-black/[0.06] flex items-center justify-center text-ink">
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </div>
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {isHindi ? item.tierHi : item.tierEn}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-lg sm:text-xl font-semibold text-ink tracking-[-0.02em]">
                            {isHindi ? item.titleHi : item.titleEn}
                          </h3>
                          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                            {isHindi ? item.descHi : item.descEn}
                          </p>
                        </div>

                        {/* Concrete "What will be inside" breakdown */}
                        <div className="pt-3 border-t border-black/[0.06] space-y-2">
                          <p className="text-xs font-semibold text-ink">
                            {isHindi ? 'इसमें क्या मिलेगा:' : 'What will be inside:'}
                          </p>
                          <ul className="space-y-2">
                            {highlights.map((pt) => (
                              <li
                                key={pt}
                                className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-700 leading-snug"
                              >
                                <Check
                                  className="w-3.5 h-3.5 text-ink shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </SpotlightCard>
                  </ScrollParallaxCard>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </section>

      {/* TRANSPARENT PRICING + FLAGSHIP COACHING PANEL WITH LIVE REQUEST FORM */}
      <section id="pricing" className="py-20 sm:py-28 bg-white border-b border-black/[0.06]">
        <div className="container-site space-y-14">
          <ScrollReveal className="max-w-3xl">
            <p className="text-xs sm:text-sm font-medium text-muted">
              {isHindi ? '05 · सरल और पारदर्शी प्लान' : '05 · Transparent Pricing'}
            </p>
            <h2 className="text-display-2 text-ink mt-3">
              {isHindi ? (
                <>
                  फ्री से शुरू करें,{' '}
                  <span className="text-accent-serif font-normal">ज़रूरत पर अपग्रेड करें।</span>
                </>
              ) : (
                <>
                  Start free,{' '}
                  <span className="text-accent-serif font-normal">upgrade when ready.</span>
                </>
              )}
            </h2>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <StaggerItem key={plan.id}>
                <ScrollParallaxCard speed={plan.speed} hoverLift className="h-full">
                  <SpotlightCard
                    dark={plan.featured}
                    className={`h-full rounded-[34px] p-7 sm:p-8 border flex flex-col justify-between transition-shadow duration-300 ${
                      plan.featured
                        ? 'bg-night text-white border-night ring-device-dark'
                        : 'bg-paper text-ink border-black/[0.08] hover:border-black/20'
                    }`}
                  >
                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xl font-semibold tracking-[-0.02em]">
                          {isHindi ? plan.nameHi : plan.nameEn}
                        </h3>
                        {plan.featured && (
                          <span className="text-xs font-semibold text-zinc-300">
                            {isHindi ? 'सबसे लोकप्रिय' : 'Most Popular'}
                          </span>
                        )}
                      </div>

                      <div className="mt-5 flex items-baseline gap-1.5">
                        <span className="text-5xl font-semibold tabular-nums tracking-[-0.04em]">
                          {plan.price}
                        </span>
                        <span
                          className={`text-sm font-medium ${
                            plan.featured ? 'text-zinc-400' : 'text-muted'
                          }`}
                        >
                          {isHindi ? plan.periodHi : plan.periodEn}
                        </span>
                      </div>

                      <p
                        className={`text-sm mt-3 ${
                          plan.featured ? 'text-zinc-300' : 'text-slate-600'
                        }`}
                      >
                        {isHindi ? plan.descHi : plan.descEn}
                      </p>

                      <ul className="mt-7 space-y-3.5">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5 text-sm">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                plan.featured ? 'text-white' : 'text-ink'
                              }`}
                              aria-hidden="true"
                            />
                            <span className={plan.featured ? 'text-zinc-200' : 'text-slate-800'}>
                              {feat}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <motion.button
                      type="button"
                      whileHover={shouldReduce ? undefined : { scale: 1.015 }}
                      whileTap={shouldReduce ? undefined : { scale: 0.985 }}
                      onClick={() =>
                        plan.id === 'free' ? onStartFree() : onSelectPaidPlan(plan.id)
                      }
                      className={`relative z-10 mt-8 w-full inline-flex items-center justify-center gap-2 py-3.5 min-h-[50px] rounded-full text-sm font-semibold transition-colors ${
                        plan.featured
                          ? 'bg-white text-ink hover:bg-zinc-100'
                          : 'bg-ink text-white hover:bg-black'
                      }`}
                    >
                      <span>{isHindi ? plan.ctaHi : plan.ctaEn}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </motion.button>
                  </SpotlightCard>
                </ScrollParallaxCard>
              </StaggerItem>
            ))}
          </StaggerGrid>

          {/* DEDICATED COACHING & TEACHER PANEL (B2B) WITH FULL BREAKDOWN & ACTIVE REQUEST FORM */}
          <ScrollReveal>
            <SpotlightCard
              dark
              className="bg-night text-white rounded-[34px] p-7 sm:p-10 border border-line-dark ring-device-dark space-y-8"
            >
              <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-white/10">
                <div className="space-y-3 max-w-2xl">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-zinc-400">
                    <Building2 className="w-4 h-4 text-white" aria-hidden="true" />
                    <span>
                      {isHindi
                        ? 'कोचिंग व स्कूल पैनल (B2B) · पायलट रिक्वेस्ट अभी खुली है'
                        : 'Coaching & School Panel (B2B) · Pilot Requests Open Now'}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-4xl font-semibold text-white tracking-[-0.03em] leading-tight">
                    {isHindi ? (
                      <>
                        कोचिंग सेंटर व शिक्षकों के लिए{' '}
                        <span className="text-accent-serif font-normal text-zinc-300">
                          संपूर्ण AI पैनल।
                        </span>
                      </>
                    ) : (
                      <>
                        Complete AI command panel for{' '}
                        <span className="text-accent-serif font-normal text-zinc-300">
                          coaching centres &amp; teachers.
                        </span>
                      </>
                    )}
                  </h3>

                  <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                    {isHindi
                      ? '₹2,000–₹5,000/माह प्रति सेंटर (छात्र संख्या के अनुसार)। अपने कोचिंग सेंटर के लिए अभी पायलट रिक्वेस्ट भेजें — हम 24 घंटे में लाइव डेमो और बैच सेटअप करवाएंगे।'
                      : '₹2,000–₹5,000/month per centre based on batch size. Submit your institute request now and our team will schedule a live demo within 24 hours.'}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                  <motion.button
                    type="button"
                    whileHover={shouldReduce ? undefined : { scale: 1.025, y: -1 }}
                    whileTap={shouldReduce ? undefined : { scale: 0.98 }}
                    onClick={() => setCoachingModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[52px] rounded-full bg-white text-ink text-sm sm:text-[15px] font-semibold hover:bg-zinc-100 transition-colors whitespace-nowrap shadow-[0_12px_28px_rgba(0,0,0,0.35)]"
                  >
                    <span>
                      {isHindi ? 'कोचिंग एक्सेस रिक्वेस्ट भेजें' : 'Request Coaching Access'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </motion.button>
                  <span className="text-xs text-zinc-400 text-center lg:text-right">
                    {isHindi
                      ? 'निःशुल्क डेमो · कोई अग्रिम भुगतान नहीं'
                      : 'Free live demo · No upfront payment'}
                  </span>
                </div>
              </div>

              {/* 4 Detailed Capabilities Inside Coaching Panel */}
              <StaggerGrid className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {coachingPanelCapabilities.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <StaggerItem key={cap.titleEn}>
                      <div className="h-full p-5 rounded-[24px] bg-night-2 border border-line-dark hover:border-white/20 transition-colors space-y-3">
                        <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-white">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <h4 className="text-sm sm:text-[15px] font-semibold text-white leading-snug">
                          {isHindi ? cap.titleHi : cap.titleEn}
                        </h4>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          {isHindi ? cap.descHi : cap.descEn}
                        </p>
                      </div>
                    </StaggerItem>
                  );
                })}
              </StaggerGrid>
            </SpotlightCard>
          </ScrollReveal>
        </div>
      </section>

      <CoachingRequestModal
        isOpen={coachingModalOpen}
        onClose={() => setCoachingModalOpen(false)}
        language={language}
      />
    </div>
  );
};
