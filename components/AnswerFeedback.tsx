import React, { useState } from 'react';
import { ThumbsUp, ThumbsDown, Check } from 'lucide-react';
import { authFetch } from '../services/authService';
import { APP_TRANSLATIONS } from '../translations';
import { Language } from '../types';

interface AnswerFeedbackProps {
  feature: 'documind' | 'doubt_chat' | 'model_paper' | 'quiz';
  messageId: string;
  language: Language;
  context?: {
    docId?: string;
    citedPages?: number[];
    questionSnippet?: string;
  };
  className?: string;
}

export const AnswerFeedback: React.FC<AnswerFeedbackProps> = ({
  feature,
  messageId,
  language,
  context,
  className = '',
}) => {
  const t = APP_TRANSLATIONS[language] || APP_TRANSLATIONS.en;
  const [rating, setRating] = useState<'up' | 'down' | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleVote = async (vote: 'up' | 'down') => {
    if (submitting || rating === vote) return;
    setRating(vote);
    setSubmitting(true);
    try {
      await authFetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feature,
          messageId,
          rating: vote,
          docId: context?.docId,
          citedPages: context?.citedPages,
          questionSnippet: context?.questionSnippet?.slice(0, 180),
        }),
      });
    } catch {
      // Non-blocking feedback telemetry
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-2 pt-2 mt-2 border-t border-slate-200/80 text-xs ${className}`}
      role="group"
      aria-label={t.feedbackPrompt}
    >
      <span className="text-slate-600 font-medium">{t.feedbackPrompt}</span>
      <button
        type="button"
        onClick={() => handleVote('up')}
        disabled={submitting}
        aria-label={t.feedbackYes}
        aria-pressed={rating === 'up'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
          rating === 'up'
            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
        }`}
      >
        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{language === 'hi' ? 'हाँ' : 'Yes'}</span>
      </button>
      <button
        type="button"
        onClick={() => handleVote('down')}
        disabled={submitting}
        aria-label={t.feedbackNo}
        aria-pressed={rating === 'down'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
          rating === 'down'
            ? 'bg-amber-50 border-amber-300 text-amber-900'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
        }`}
      >
        <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{language === 'hi' ? 'नहीं' : 'No'}</span>
      </button>
      {rating && (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 ml-1" role="status">
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          {rating === 'up' ? t.feedbackThanksUp : t.feedbackThanksDown}
        </span>
      )}
    </div>
  );
};
