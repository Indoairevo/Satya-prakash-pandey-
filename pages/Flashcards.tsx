import React, { useState, useEffect, useMemo } from 'react';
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
  History,
} from 'lucide-react';
import { useAppContext } from '../App';
import { getLangInstruction, Type } from '../services/geminiService';
import { MathMarkdown } from '../components/MathMarkdown';
import { FeatureHistoryPanel, PreloadedEntry } from '../components/FeatureHistoryPanel';
import { PRELOADED_FLASHCARD_DECKS } from '../data/preloadedLibrary';
import { studyVaultService } from '../services/studyVaultService';
import { backgroundTaskService, BackgroundJobRecord } from '../services/backgroundTaskService';
import { StudyVaultItem } from '../types';

interface Flashcard {
  front: string;
  back: string;
}

interface FlashcardDeckPayload {
  topic: string;
  cards: Flashcard[];
}

export const Flashcards: React.FC = () => {
  const { user, language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';

  const [topic, setTopic] = useState('');
  const [deckTitle, setDeckTitle] = useState('');
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [knownCards, setKnownCards] = useState<Set<number>>(new Set());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<StudyVaultItem<FlashcardDeckPayload>[]>([]);
  const [activeVaultId, setActiveVaultId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [jobs, setJobs] = useState<BackgroundJobRecord[]>([]);
  const [waitingJobId, setWaitingJobId] = useState<string | null>(null);
  const [startingJob, setStartingJob] = useState(false);

  const openDeck = (title: string, deckCards: Flashcard[], vaultId: string | null) => {
    setDeckTitle(title);
    setCards(deckCards);
    setActiveVaultId(vaultId);
    setCurrentIndex(0);
    setIsFlipped(false);
    setKnownCards(new Set());
    setErrorMsg(null);
  };

  useEffect(() => {
    const refresh = () => {
      setHistoryItems(studyVaultService.listByKind<FlashcardDeckPayload>('flashcards', user?.id));
    };
    refresh();
    return studyVaultService.subscribe(refresh);
  }, [user?.id]);

  useEffect(() => {
    const onJobs = (all: BackgroundJobRecord[]) => {
      const relevant = all.filter((j) => j.feature === 'flashcards');
      setJobs(relevant);

      const pendingId = backgroundTaskService.consumePendingOpen('flashcards');
      if (pendingId) {
        const found = studyVaultService.getById<FlashcardDeckPayload>(pendingId, user?.id);
        if (found?.payload?.cards?.length) {
          openDeck(found.title, found.payload.cards, found.id);
        }
      }

      if (waitingJobId) {
        const target = relevant.find((j) => j.jobId === waitingJobId);
        if (target?.status === 'completed' && target.parsedResult) {
          const payload = target.parsedResult as FlashcardDeckPayload;
          if (Array.isArray(payload.cards) && payload.cards.length > 0) {
            openDeck(target.title, payload.cards, target.vaultItemId || null);
            addXP(30);
          }
          setWaitingJobId(null);
          backgroundTaskService.markSeen(target.jobId);
        } else if (target?.status === 'failed') {
          setErrorMsg(
            target.error ||
              (isHindi
                ? 'फ्लैशकार्ड्स तैयार नहीं हो सके। कृपया पुनः प्रयास करें।'
                : 'Flashcard generation failed. Please try again.')
          );
          setWaitingJobId(null);
        }
      }
    };

    const unsub = backgroundTaskService.subscribe(onJobs);
    void backgroundTaskService.syncFromServer();
    return unsub;
  }, [waitingJobId, user?.id, addXP, isHindi]);

  const preloadedEntries: PreloadedEntry[] = useMemo(
    () =>
      PRELOADED_FLASHCARD_DECKS.map((d) => ({
        id: d.id,
        title: isHindi ? d.titleHi : d.titleEn,
        subtitle: `${d.classLabel} · ${d.cards.length} Cards`,
        meta: isHindi ? 'ऑफ़लाइन डेक' : 'Offline Deck',
      })),
    [isHindi]
  );

  const handleSelectPreloaded = (id: string) => {
    const found = PRELOADED_FLASHCARD_DECKS.find((d) => d.id === id);
    if (found) {
      openDeck(isHindi ? found.titleHi : found.titleEn, isHindi ? found.cardsHi : found.cards, null);
    }
  };

  const generateCards = async (overrideTopic?: string) => {
    const query = (overrideTopic ?? topic).trim();
    if (!query || startingJob) return;
    setTopic(query);
    setStartingJob(true);
    setErrorMsg(null);

    try {
      const prompt = `Generate 12 high-yield NCERT Class 9-12 exam flashcards for the topic: "${query}". Include clear conceptual questions on the front and crisp formulas/definitions/memory cues on the back. Format math/physics formulas in LaTeX ($...$). ${getLangInstruction(language)}`;

      const config = {
        maxOutputTokens: 6000,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            flashcards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING },
                  back: { type: Type.STRING },
                },
                required: ['front', 'back'],
              },
            },
          },
          required: ['flashcards'],
        },
      };

      const job = await backgroundTaskService.startJob({
        feature: 'flashcards',
        title: query,
        subtitle: isHindi ? '12 NCERT फ्लैशकार्ड्स' : '12 NCERT Flashcards',
        prompt,
        config,
        model: 'gemini-3.1-flash-lite',
        meta: { topic: query },
      });

      setWaitingJobId(job.jobId);
    } catch (error: any) {
      setErrorMsg(
        error?.message ||
          (isHindi
            ? 'फ्लैशकार्ड्स बनाने में त्रुटि हुई। कृपया पुनः प्रयास करें।'
            : 'Error starting flashcard generation. Please try again.')
      );
    } finally {
      setStartingJob(false);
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

  const runningJobs = jobs.filter((j) => j.status === 'running' || j.status === 'queued');

  return (
    <div className="max-w-7xl mx-auto flex gap-6 pb-10">
      <FeatureHistoryPanel<FlashcardDeckPayload>
        language={language}
        titleEn="Flashcards History"
        titleHi="फ्लैशकार्ड इतिहास"
        items={historyItems}
        activeId={activeVaultId}
        onSelect={(item) => {
          if (item.payload?.cards?.length) {
            openDeck(item.title, item.payload.cards, item.id);
          }
        }}
        onDelete={(id) => {
          studyVaultService.deleteItem(id, user?.id);
          if (activeVaultId === id) setActiveVaultId(null);
        }}
        preloaded={preloadedEntries}
        onSelectPreloaded={handleSelectPreloaded}
        mobileOpen={mobileHistoryOpen}
        onMobileClose={() => setMobileHistoryOpen(false)}
      />

      <div className="flex-1 min-w-0 space-y-6">
        <div className="bg-white p-5 sm:p-7 rounded-2xl border border-black/[0.08] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <Layers className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-[-0.025em]">
                  {t.flashTitle}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{t.flashSubtitle}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-ink text-white text-xs font-semibold"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isHindi ? `इतिहास (${historyItems.length})` : `History (${historyItems.length})`}
              </span>
            </button>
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
              disabled={startingJob || !topic.trim()}
              className="bg-ink text-white px-6 py-3 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
            >
              {startingJob ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{startingJob ? t.flashGenerating : t.flashGenerateBtn}</span>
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

        {/* Live Background Job Banner */}
        {runningJobs.length > 0 && (
          <div role="status" className="bg-ink text-white p-5 rounded-2xl border border-black/15 space-y-2">
            {runningJobs.map((job) => (
              <div key={job.jobId} className="space-y-2">
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span className="inline-flex items-center gap-2 truncate">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{job.title}</span>
                  </span>
                  <span className="text-xs font-mono text-zinc-300">{Math.round(job.progress || 15)}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${Math.max(12, job.progress || 15)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State with Instant Preloaded Decks */}
        {cards.length === 0 && (
          <div className="bg-white p-6 rounded-2xl border border-black/[0.08] space-y-4">
            <div>
              <h2 className="text-base font-semibold text-ink">
                {isHindi ? 'प्रीलोडेड ऑफ़लाइन फ्लैशकार्ड डेक्स' : 'Preloaded Offline Flashcard Decks'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {isHindi
                  ? 'बिना इंतज़ार किए NCERT के प्रमुख सूत्र और नियम दोहराएं।'
                  : 'Flip through ready-made NCERT formula & concept decks instantly — even offline.'}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PRELOADED_FLASHCARD_DECKS.map((deck) => (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => handleSelectPreloaded(deck.id)}
                  className="text-left p-4 rounded-xl bg-paper/70 hover:bg-paper border border-black/[0.07] transition-colors space-y-1"
                >
                  <p className="text-xs font-medium text-emerald-700">
                    {deck.classLabel} · {deck.cards.length} {isHindi ? 'कार्ड्स' : 'Cards'}
                  </p>
                  <p className="text-sm font-semibold text-ink">
                    {isHindi ? deck.titleHi : deck.titleEn}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Interactive Flashcard Deck */}
        {cards.length > 0 && (
          <div className="space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-2 px-1">
              <div>
                {deckTitle && <p className="text-sm font-semibold text-ink">{deckTitle}</p>}
                <span className="text-xs font-medium text-slate-600">
                  {isHindi
                    ? `कार्ड ${currentIndex + 1} / ${cards.length}`
                    : `Card ${currentIndex + 1} of ${cards.length}`}
                </span>
              </div>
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
    </div>
  );
};
