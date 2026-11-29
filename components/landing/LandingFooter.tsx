import React, { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { Language } from '../../types';
import { ScrollReveal } from './LandingMotion';

interface LandingFooterProps {
  language: Language;
  onStart: () => void;
  onScrollTo: (sectionId: string) => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({
  language,
  onStart,
  onScrollTo,
}) => {
  const isHindi = language === 'hi';
  const [copied, setCopied] = useState(false);

  const supportEmail = 'support@edusphere.ai';

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(supportEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <footer className="bg-night text-white overflow-x-clip">
      {/* Monumental Apple Keynote Finale */}
      <div className="container-site py-20 sm:py-32 border-b border-white/10">
        <ScrollReveal className="max-w-4xl space-y-7">
          <h2 className="text-display-2 text-white">
            {isHindi ? (
              <>
                आज ही पहली NCERT PDF अपलोड करें और{' '}
                <span className="text-accent-serif font-normal text-zinc-300">
                  फर्क महसूस करें।
                </span>
              </>
            ) : (
              <>
                Upload your first NCERT chapter and{' '}
                <span className="text-accent-serif font-normal text-zinc-300">
                  feel the clarity.
                </span>
              </>
            )}
          </h2>
          <p className="text-lead text-zinc-400 max-w-2xl">
            {isHindi
              ? 'मुफ़्त खाते में रोज़ाना 5 डाउट्स, 2 PDF इंडेक्स, मॉडल पेपर और सभी 6 रिवीज़न टूल्स शामिल हैं।'
              : 'Start free with 5 daily doubts, 2 PDF indexes per day, board model papers, and all 6 revision tools.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-3.5 pt-2">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[52px] rounded-full bg-white text-ink text-sm sm:text-[15px] font-semibold hover:bg-zinc-100 transition-colors"
            >
              <span>{isHindi ? 'फ्री खाता बनाएं' : 'Create Free Account'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[52px] rounded-full bg-white/[0.08] border border-white/15 text-white text-sm font-semibold hover:bg-white/15 transition-colors"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copied ? (isHindi ? 'ईमेल कॉपी हो गया' : 'Email Copied') : supportEmail}</span>
            </button>
          </div>
        </ScrollReveal>
      </div>

      {/* Quiet Footer Links */}
      <div className="container-site py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-400">
        <div className="flex items-center gap-2.5 font-semibold text-white">
          <span>EduSphere AI</span>
          <span className="text-zinc-500 font-normal">
            · {isHindi ? 'कक्षा 9–12 NCERT अध्ययन साथी' : 'Class 9–12 NCERT Study Companion'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <button
            type="button"
            onClick={() => onScrollTo('features')}
            className="hover:text-white transition-colors"
          >
            {isHindi ? 'फीचर्स' : 'Features'}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('workflow')}
            className="hover:text-white transition-colors"
          >
            {isHindi ? 'प्रक्रिया' : 'Workflow'}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('roadmap')}
            className="hover:text-white transition-colors"
          >
            {isHindi ? 'आगामी' : 'Coming Soon'}
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('pricing')}
            className="hover:text-white transition-colors"
          >
            {isHindi ? 'कीमतें' : 'Pricing'}
          </button>
        </div>
      </div>
    </footer>
  );
};
