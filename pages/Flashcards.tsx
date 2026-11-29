import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Layers,
  Sparkles,
  Loader2,
  ChevronRight,
  ChevronLeft,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';
import { useAppContext } from '../App';
import { getAI, getLangInstruction, Type } from '../services/geminiService';
import { MathMarkdown } from '../components/MathMarkdown';

interface Flashcard {
  front: string;
  back: string;
}

export const Flashcards: React.FC = () => {
  const { language, t } = useAppContext();
  const isHindi = language === 'hi';

  const [topic, setTopic] = useState('');
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [knownCards, setKnownCards] = useState<Set<number>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const starterTopics = isHindi
    ? [
        'कक्षा 10 भौतिकी के मुख्य सूत्र (प्रकाश व विद्युत)',
        'आवर्त सारणी के नियम और गुणधर्म',
        'त्रिकोणमिति के महत्वपूर्ण सूत्र',
        'कोशिका और पादप ऊतक परिभाषाएं',
      ]
    : [
        'Class 10 Physics Formulas (Light & Electricity)',
        'Organic Chemistry Named Reactions',
        'Trigonometry Identities & Formulas',
        'Class 12 Electrostatics Definitions',
      ];

  const generateCards = async (overrideTopic?: string) => {
    const query = (overrideTopic ?? topic).trim();
    if (!query) return;
    setTopic(query);
    setLoading(true);
    setErrorMsg(null);
    setCards([]);
    setCurrentIndex(0);
    setIsFlipped(false);
    setKnownCards(new Set());

    try {
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Generate 10 high-yield NCERT Class 9-12 flashcards for the topic: "${query}". Format math/physics formulas in LaTeX ($...$). ${getLangInstruction(language)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING, description: 'The question or concept' },
                    back: { type: Type.STRING, description: 'The concise answer or formula' },
                  },
                  required: ['front', 'back'],
                },
              },
            },
            required: ['flashcards'],
          },
        },
      });

      const text = response.text || '{}';
      const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const data = JSON.parse(cleaned);

      if (data && Array.isArray(data.flashcards) && data.flashcards.length > 0) {
        setCards(data.flashcards);
      } else {
        setErrorMsg(
          isHindi
            ? 'फ्लैशकार्ड्स तैयार नहीं हो सके। कृपया कोई अन्य विषय आज़माएं।'
            : 'Failed to generate flashcards. Please try another topic.'
        );
      }
    } catch (error) {
      console.error(error);
      setErrorMsg(
        isHindi
          ? 'फ्लैशकार्ड्स बनाने में त्रुटि हुई। कृपया पुनः प्रयास करें।'
          : 'Error generating flashcards. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void generateCards();
  };

  const nextCard = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => Math.min(prev + 1, cards.length - 1));
  };

  const prevCard = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => Math.max(prev - 1, 0));
  };

  const markKnown = () => {
    const newSet = new Set(knownCards);
    newSet.add(currentIndex);
    setKnownCards(newSet);
    if (currentIndex < cards.length - 1) nextCard();
  };

  const markUnknown = () => {
    const newSet = new Set(knownCards);
    newSet.delete(currentIndex);
    setKnownCards(newSet);
    if (currentIndex < cards.length - 1) nextCard();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8">
      {/* Unified Header + Input */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
        <div className="flex items-start gap-4">
          <div
            className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
              {t.flashTitle}
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 mt-1">{t.flashSubtitle}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="flashcards-topic-input" className="sr-only">
            {t.flashTopicLabel}
          </label>
          <input
            id="flashcards-topic-input"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={t.flashTopicPlaceholder}
            className="flex-1 bg-paper border border-black/12 rounded-xl px-4 py-3 min-h-[48px] text-base text-ink placeholder:text-slate-500 focus:bg-white focus:ring-2 focus:ring-ink outline-none"
          />
          <button
            type="submit"
            disabled={loading || !topic.trim()}
            className="bg-ink text-white px-6 py-3 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{loading ? t.flashGenerating : t.flashGenerateBtn}</span>
          </button>
        </form>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-center justify-between gap-2"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs font-semibold underline shrink-0"
            >
              {t.close}
            </button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {!loading && cards.length === 0 && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] text-center space-y-5">
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-ink">{t.flashEmptyTitle}</h2>
            <p className="text-sm text-slate-600">{t.flashEmptySub}</p>
          </div>
          <button
            type="button"
            onClick={() => void generateCards(starterTopics[0])}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black transition-colors"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{t.flashEmptyCta}</span>
          </button>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {starterTopics.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => void generateCards(item)}
                className="px-3.5 py-2 rounded-xl bg-paper border border-black/[0.08] hover:border-ink text-xs font-semibold text-slate-800 transition-colors"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div
          className="bg-white p-12 rounded-2xl border border-black/[0.08] flex flex-col items-center gap-3 text-center"
          role="status"
        >
          <Loader2 className="w-8 h-8 text-ink animate-spin" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink">{t.flashGenerating}</p>
        </div>
      )}

      {/* Interactive Flashcard Deck */}
      {!loading && cards.length > 0 && (
        <div className="space-y-5">
          <div className="flex justify-between items-center px-1">
            <span className="text-sm font-semibold text-slate-700">
              {isHindi
                ? `कार्ड ${currentIndex + 1} / ${cards.length}`
                : `Card ${currentIndex + 1} of ${cards.length}`}
            </span>
            <span className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
              {knownCards.size} {t.flashMastered}
            </span>
          </div>

          <AnimatePresence mode="wait">
            <motion.button
              type="button"
              key={`${currentIndex}-${isFlipped ? 'back' : 'front'}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsFlipped((prev) => !prev)}
              aria-label={t.flashTapFlip}
              className={`w-full min-h-[280px] sm:min-h-[320px] rounded-2xl p-6 sm:p-10 flex flex-col justify-between text-left border transition-colors ${
                isFlipped
                  ? 'bg-ink border-ink text-white'
                  : 'bg-white border-black/[0.08] text-ink hover:border-black/25'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    isFlipped ? 'text-zinc-300' : 'text-slate-600'
                  }`}
                >
                  {isFlipped ? t.flashAnswer : t.flashQuestion}
                </span>
                <RotateCcw
                  className={`w-4 h-4 ${isFlipped ? 'text-zinc-300' : 'text-slate-600'}`}
                  aria-hidden="true"
                />
              </div>

              <div className="my-6 w-full">
                <MathMarkdown
                  content={isFlipped ? cards[currentIndex].back : cards[currentIndex].front}
                  className={
                    isFlipped
                      ? 'text-lg sm:text-xl font-medium text-white [&_p]:text-white [&_li]:text-zinc-200'
                      : 'text-lg sm:text-2xl font-semibold text-ink'
                  }
                />
              </div>

              <span className={`text-xs font-medium ${isFlipped ? 'text-zinc-300' : 'text-slate-600'}`}>
                {t.flashTapFlip}
              </span>
            </motion.button>
          </AnimatePresence>

          <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={prevCard}
              disabled={currentIndex === 0}
              aria-label={t.flashPrev}
              className="h-12 rounded-xl bg-white border border-black/12 flex items-center justify-center text-ink hover:bg-paper disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={markUnknown}
              aria-label={t.flashPractice}
              className="h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center gap-1.5 text-red-800 hover:bg-red-100 text-xs font-semibold transition-colors px-2"
            >
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.flashReview}</span>
            </button>

            <button
              type="button"
              onClick={markKnown}
              aria-label={t.flashKnow}
              className="h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center gap-1.5 text-emerald-900 hover:bg-emerald-100 text-xs font-semibold transition-colors px-2"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t.flashKnow}</span>
            </button>

            <button
              type="button"
              onClick={nextCard}
              disabled={currentIndex === cards.length - 1}
              aria-label={t.flashNext}
              className="h-12 rounded-xl bg-white border border-black/12 flex items-center justify-center text-ink hover:bg-paper disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
