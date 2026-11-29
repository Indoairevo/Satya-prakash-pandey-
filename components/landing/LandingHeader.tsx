import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Language } from '../../types';

interface LandingHeaderProps {
  language: Language;
  setLanguage: (lang: Language) => void;
  onStart: () => void;
  onScrollTo: (sectionId: string) => void;
}

export const LandingHeader: React.FC<LandingHeaderProps> = ({
  language,
  setLanguage,
  onStart,
  onScrollTo,
}) => {
  const isHindi = language === 'hi';

  return (
    <header className="sticky top-0 z-50 pt-3 pb-1 pointer-events-none">
      <div className="container-site pointer-events-auto">
        <div className="glass rounded-full px-3.5 sm:px-5 h-14 flex items-center justify-between gap-4 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
          {/* Brand */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-ink font-semibold text-[15px] tracking-[-0.02em] whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-full bg-ink text-white flex items-center justify-center shrink-0">
              <svg width="15" height="13" viewBox="0 0 30 24" fill="none" aria-hidden="true">
                <path
                  d="M15 2L2 8.5L15 15L28 8.5L15 2Z"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M6 12.5V18.5C6 20.5 10 22 15 22C20 22 24 20.5 24 18.5V12.5"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>EduSphere AI</span>
          </a>

          {/* Desktop Nav */}
          <nav
            aria-label={isHindi ? 'मुख्य अनुभाग' : 'Landing sections'}
            className="hidden md:flex items-center gap-7 text-[13px] font-medium text-slate-700"
          >
            <button
              type="button"
              onClick={() => onScrollTo('features')}
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              {isHindi ? 'फीचर्स' : 'Features'}
            </button>
            <button
              type="button"
              onClick={() => onScrollTo('workflow')}
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              {isHindi ? 'कैसे काम करता है' : 'Workflow'}
            </button>
            <button
              type="button"
              onClick={() => onScrollTo('roadmap')}
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              {isHindi ? 'रोडमैप' : 'Roadmap'}
            </button>
            <button
              type="button"
              onClick={() => onScrollTo('pricing')}
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              {isHindi ? 'कीमतें' : 'Pricing'}
            </button>
          </nav>

          {/* Language Toggle + Primary Pill CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className="flex bg-black/[0.06] rounded-full p-0.5 border border-black/[0.06]"
              role="group"
              aria-label={isHindi ? 'भाषा चुनें' : 'Select language'}
            >
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                aria-pressed={language === 'hi'}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  language === 'hi' ? 'bg-ink text-white' : 'text-slate-700 hover:text-ink'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  language === 'en' ? 'bg-white text-ink shadow-xs' : 'text-slate-700 hover:text-ink'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-full bg-ink text-white text-xs sm:text-[13px] font-semibold hover:bg-black transition-all whitespace-nowrap shrink-0"
            >
              <span>{isHindi ? 'फ्री शुरू करें' : 'Start Free'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
