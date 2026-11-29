import React, { useState } from 'react';
import {
  PenTool,
  Sparkles,
  Loader2,
  BookmarkCheck,
  BookmarkPlus,
  Printer,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import { generateExamNotes } from '../services/geminiService';
import { dbService } from '../services/dbService';
import { saveUserFolders, getUserFolders } from '../services/authService';
import { useAppContext } from '../App';
import { Folder, Note } from '../types';
import { MathMarkdown } from '../components/MathMarkdown';

export const NotesGenerator: React.FC = () => {
  const { language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';

  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState<any>(null);
  const [saved, setSaved] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(
    null
  );

  const starterTopics = isHindi
    ? [
        'प्रकाश का परावर्तन और अपवर्तन (कक्षा 10)',
        'रासायनिक अभिक्रियाएं एवं समीकरण',
        'विद्युत धारा और ओम का नियम',
        'आनुवंशिकता एवं जैव विकास',
      ]
    : [
        'Light: Reflection & Refraction (Class 10)',
        'Chemical Reactions and Equations',
        'Electricity & Ohm’s Law',
        'Electrostatics (Class 12 Physics)',
      ];

  const generateForTopic = async (rawTopic: string) => {
    const clean = rawTopic.trim();
    if (!clean) return;
    setTopic(clean);
    setStatusNotice(null);

    const cached = dbService.getSavedResult('exam_notes', `${clean}_${language}`);
    if (cached) {
      setNotes(cached);
      setSaved(false);
      return;
    }

    setLoading(true);
    setSaved(false);
    try {
      const data = await generateExamNotes(clean, language);
      if (data) {
        setNotes(data);
        dbService.saveResult('exam_notes', `${clean}_${language}`, data);
        addXP(50);
      } else {
        setStatusNotice({
          type: 'error',
          text: isHindi
            ? 'नोट्स तैयार नहीं हो सके। कृपया पुनः प्रयास करें।'
            : 'Could not generate notes. Please try again.',
        });
      }
    } catch (e: any) {
      setStatusNotice({
        type: 'error',
        text:
          e?.message ||
          (isHindi ? 'नोट्स बनाने में त्रुटि आई।' : 'Generation failed. Please try again.'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void generateForTopic(topic);
  };

  const handleSaveToNotebook = () => {
    if (!notes) return;

    const folders: Folder[] = getUserFolders();
    const folderName = isHindi ? 'AI रिवीज़न नोट्स' : 'AI Generated Notes';
    let aiFolder = folders.find(
      (f) => f.name === 'AI Generated Notes' || f.name === 'AI रिवीज़न नोट्स'
    );

    if (!aiFolder) {
      aiFolder = { id: 'ai-folder-' + Date.now(), name: folderName, notes: [] };
      folders.push(aiFolder);
    }

    const newNote: Note = {
      id: 'note-' + Date.now(),
      title: notes.title,
      content: `<h3>${notes.summary}</h3><br/><h4>${isHindi ? 'मुख्य शब्दावली' : 'Key Terms'}:</h4><ul>${(
        notes.keyTerms || []
      )
        .map((item: any) => `<li><b>${item.term}:</b> ${item.definition}</li>`)
        .join('')}</ul><br/><h4>${isHindi ? 'मुख्य बिंदु' : 'Key Points'}:</h4><ul>${(
        notes.bulletPoints || []
      )
        .map((p: string) => `<li>${p}</li>`)
        .join('')}</ul>`,
      images: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    aiFolder.notes.unshift(newNote);
    saveUserFolders(folders);
    setSaved(true);
    setStatusNotice({
      type: 'info',
      text: isHindi
        ? `आपकी नोटबुक के "${aiFolder.name}" फ़ोल्डर में सहेजा गया!`
        : `Saved to "${aiFolder.name}" folder in your Notebook.`,
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">
      {/* Unified Header */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
        <div className="flex items-start gap-4">
          <div
            className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
              {t.navNotesGenerator}
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 mt-1">
              {isHindi
                ? 'किसी भी NCERT अध्याय के संक्षिप्त परीक्षा-उपयोगी नोट्स बनाएं और सीधे नोटबुक में सहेजें।'
                : 'Generate high-yield NCERT revision summaries and save them straight to your notebook.'}
            </p>
          </div>
        </div>

        {/* Stacked on Mobile, Inline on >= sm — ZERO overlapping floating button! */}
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="notes-topic-input" className="sr-only">
            {isHindi ? 'अध्याय या विषय लिखें' : 'Enter chapter or topic'}
          </label>
          <input
            id="notes-topic-input"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={
              isHindi
                ? 'अध्याय या विषय लिखें (जैसे: ओम का नियम, प्रकाश संश्लेषण)...'
                : 'Enter topic (e.g., Ohm’s Law, Photosynthesis, Electrostatics)...'
            }
            className="flex-1 px-4 py-3 min-h-[48px] bg-paper border border-black/12 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink text-base text-ink placeholder:text-slate-500 transition-colors"
          />
          <button
            type="submit"
            disabled={loading || !topic.trim()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] bg-ink text-white rounded-xl font-semibold text-sm hover:bg-black transition-colors disabled:opacity-50 shrink-0"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isHindi ? 'नोट्स बनाएं' : 'Generate Notes'}</span>
          </button>
        </form>

        {statusNotice && (
          <div
            role={statusNotice.type === 'error' ? 'alert' : 'status'}
            className={`p-3.5 rounded-xl border text-sm font-medium flex items-center gap-2 ${
              statusNotice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{statusNotice.text}</span>
          </div>
        )}
      </div>

      {/* Empty State */}
      {!loading && !notes && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] text-center space-y-5">
          <div
            className="w-12 h-12 rounded-xl bg-paper border border-black/[0.06] text-ink flex items-center justify-center mx-auto"
            aria-hidden="true"
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-ink">
              {isHindi
                ? 'बोर्ड परीक्षा के लिए तुरंत संक्षिप्त नोट्स पाएं'
                : 'Create board-ready revision notes in seconds'}
            </h2>
            <p className="text-sm text-slate-600">
              {isHindi
                ? 'ऊपर कोई विषय लिखें या नीचे दिए NCERT अध्याय से शुरू करें।'
                : 'Enter any chapter above or start with a sample NCERT topic below.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => generateForTopic(starterTopics[0])}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-ink text-white text-sm font-semibold hover:bg-black transition-colors"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>
              {isHindi ? 'सैंपल NCERT नोट्स बनाएं' : 'Generate Sample NCERT Notes'}
            </span>
          </button>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {starterTopics.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => generateForTopic(item)}
                className="px-3.5 py-2 rounded-xl bg-paper border border-black/[0.08] hover:border-ink text-xs font-semibold text-slate-800 transition-colors"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div
          className="bg-white p-12 rounded-2xl border border-black/[0.08] flex flex-col items-center gap-3 text-center"
          role="status"
        >
          <Loader2 className="w-8 h-8 text-ink animate-spin" aria-hidden="true" />
          <p className="font-semibold text-sm text-ink">
            {isHindi ? 'संक्षिप्त परीक्षा नोट्स तैयार हो रहे हैं...' : 'Writing revision notes...'}
          </p>
        </div>
      )}

      {/* Generated Notes Card */}
      {!loading && notes && (
        <article className="bg-white p-6 sm:p-8 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/[0.06] pb-4">
            <h2 className="text-xl sm:text-2xl font-semibold text-ink tracking-[-0.02em]">
              {notes.title}
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveToNotebook}
                disabled={saved}
                className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                  saved
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-ink text-white hover:bg-black'
                }`}
              >
                {saved ? (
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{saved ? t.notebookSaved : t.saveNote}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white border border-black/12 rounded-xl text-sm font-semibold text-ink hover:bg-paper transition-colors"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>{t.paperPrint}</span>
              </button>
            </div>
          </div>

          <div className="bg-paper p-5 rounded-xl border border-black/[0.06]">
            <MathMarkdown content={String(notes.summary || '')} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                {isHindi ? 'मुख्य शब्दावली एवं सूत्र' : 'Key Terms & Definitions'}
              </h3>
              <div className="space-y-2.5">
                {(notes.keyTerms || []).map((item: any, i: number) => (
                  <div
                    key={i}
                    className="p-4 bg-paper rounded-xl border border-black/[0.06]"
                  >
                    <span className="font-semibold text-ink block text-sm">{item.term}</span>
                    <MathMarkdown
                      content={String(item.definition || '')}
                      className="text-sm text-slate-700 mt-1"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                {isHindi ? 'परीक्षा के मुख्य बिंदु' : 'High-Yield Key Points'}
              </h3>
              <ul className="space-y-2.5">
                {(notes.bulletPoints || []).map((p: string, i: number) => (
                  <li
                    key={i}
                    className="flex gap-3 text-sm text-slate-800 bg-paper p-4 rounded-xl border border-black/[0.06]"
                  >
                    <span className="font-semibold text-ink shrink-0">{i + 1}.</span>
                    <MathMarkdown content={String(p)} className="text-sm flex-1" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </article>
      )}
    </div>
  );
};
