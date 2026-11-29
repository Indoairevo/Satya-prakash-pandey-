import React from 'react';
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
} from 'lucide-react';
import { Language } from '../../types';
import { PaidPlanId } from '../../services/paymentService';
import { ScrollReveal } from './LandingMotion';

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

  const comingSoonItems = [
    {
      icon: Mic,
      titleHi: 'Live Voice Tutor',
      titleEn: 'Live Voice Tutor',
      descHi: 'बोलकर सीधे हिंदी/अंग्रेज़ी में रीयल-टाइम वॉइस डाउट सेशन (लागत अनुकूलन के बाद)।',
      descEn: 'Real-time spoken Hindi & English voice tutoring (launching after cost tuning).',
    },
    {
      icon: Camera,
      titleHi: 'Scholar Lens (फोटो सॉल्वर)',
      titleEn: 'Scholar Lens (Photo Solver)',
      descHi: 'किताब या कॉपी के प्रश्न की फोटो खींचकर तुरंत चरण-दर-चरण हल।',
      descEn: 'Snap a textbook or notebook question for instant worked-out solutions.',
    },
    {
      icon: Award,
      titleHi: 'Competition Mode (JEE/NEET/UPSC)',
      titleEn: 'Competition Mode (JEE/NEET/UPSC)',
      descHi: 'फुल-लेंथ मॉक टेस्ट, PYQ बैंक, स्कोर और रैंक विश्लेषण।',
      descEn: 'Full-length mocks, verified PYQ bank, scorecards, and rank analytics.',
    },
    {
      icon: GitBranch,
      titleHi: 'विज़ुअल माइंड मैप',
      titleEn: 'Visual Mind Maps',
      descHi: 'बड़े अध्यायों का एक-पेज रिवीज़न कॉन्सेप्ट मैप।',
      descEn: 'One-page chapter concept maps for rapid pre-exam revision.',
    },
    {
      icon: Compass,
      titleHi: 'करियर कम्पास',
      titleEn: 'Career Compass',
      descHi: 'कक्षा 10 व 12 के बाद सही स्ट्रीम और कॉलेज रोडमैप मार्गदर्शन।',
      descEn: 'Stream, exam, and college roadmap guidance after Class 10 & 12.',
    },
  ];

  const plans = [
    {
      id: 'free' as const,
      featured: false,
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
      {/* Coming Soon Roadmap Section */}
      <section id="roadmap" className="py-20 sm:py-28 bg-paper border-b border-black/[0.06]">
        <div className="container-site space-y-10">
          <ScrollReveal className="max-w-3xl">
            <p className="text-xs sm:text-sm font-medium text-muted">
              {isHindi ? '04 · जल्द आ रहा है' : '04 · Coming Soon'}
            </p>
            <h2 className="text-display-2 text-ink mt-3">
              {isHindi ? (
                <>
                  अगले चरण में{' '}
                  <span className="text-accent-serif font-normal">जुड़ने वाले फीचर्स।</span>
                </>
              ) : (
                <>
                  Carefully crafted for{' '}
                  <span className="text-accent-serif font-normal">what comes next.</span>
                </>
              )}
            </h2>
            <p className="text-lead text-muted mt-3 max-w-2xl">
              {isHindi
                ? 'हम हर फीचर को पूरी गुणवत्ता और सही लागत के साथ ही छात्रों के लिए खोलते हैं।'
                : 'We keep the student workspace calm today and unlock advanced modules only once quality and reliability are verified.'}
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {comingSoonItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <ScrollReveal key={item.titleEn} delay={idx * 0.05} hoverLift>
                  <div className="h-full bg-white p-6 sm:p-7 rounded-[30px] border border-black/[0.08] hover:border-black/20 transition-all flex flex-col justify-between gap-5">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <div className="w-11 h-11 rounded-2xl bg-paper border border-black/[0.06] flex items-center justify-center text-ink">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {isHindi ? 'जल्द आ रहा है' : 'Coming Soon'}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-ink tracking-[-0.02em]">
                        {isHindi ? item.titleHi : item.titleEn}
                      </h3>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        {isHindi ? item.descHi : item.descEn}
                      </p>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Transparent Pricing Section */}
      <section id="pricing" className="py-20 sm:py-28 bg-white border-b border-black/[0.06]">
        <div className="container-site space-y-12">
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

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {plans.map((plan, idx) => (
              <ScrollReveal key={plan.id} delay={idx * 0.08} hoverLift>
                <div
                  className={`h-full rounded-[34px] p-7 sm:p-8 border flex flex-col justify-between transition-shadow duration-300 ${
                    plan.featured
                      ? 'bg-night text-white border-night ring-device-dark'
                      : 'bg-paper text-ink border-black/[0.08] hover:border-black/20'
                  }`}
                >
                  <div>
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

                  <button
                    type="button"
                    onClick={() =>
                      plan.id === 'free' ? onStartFree() : onSelectPaidPlan(plan.id)
                    }
                    className={`mt-8 w-full inline-flex items-center justify-center gap-2 py-3.5 min-h-[50px] rounded-full text-sm font-semibold transition-colors ${
                      plan.featured
                        ? 'bg-white text-ink hover:bg-zinc-100'
                        : 'bg-ink text-white hover:bg-black'
                    }`}
                  >
                    <span>{isHindi ? plan.ctaHi : plan.ctaEn}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </ScrollReveal>
            ))}
          </div>

          {/* Coaching / Teacher B2B Roadmap Note */}
          <ScrollReveal className="p-6 sm:p-7 rounded-[28px] bg-paper border border-black/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-2xl bg-white border border-black/[0.08] flex items-center justify-center text-ink shrink-0">
                <Building2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-semibold text-ink tracking-[-0.015em]">
                  {isHindi
                    ? 'कोचिंग और शिक्षक प्लान (₹2,000–₹5,000/माह प्रति सेंटर)'
                    : 'Coaching & Teacher Plan (₹2,000–₹5,000/mo per centre)'}
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  {isHindi
                    ? 'बैच प्रबंधन, असाइनमेंट पेपर और कमज़ोर-छात्र डैशबोर्ड — अगले B2B चरण में लॉन्च होगा।'
                    : 'Batch management, paper assignment, and weak-student analytics — planned for our upcoming B2B release.'}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-muted whitespace-nowrap shrink-0 self-start sm:self-center">
              {isHindi ? 'आगामी B2B चरण' : 'Planned Next'}
            </span>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
};
