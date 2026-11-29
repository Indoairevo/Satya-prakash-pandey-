import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  PenTool,
  Sparkles,
  Loader2,
  BookmarkCheck,
  BookmarkPlus,
  Printer,
  Download,
  AlertCircle,
  BookOpen,
  History,
  Brain,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  GitBranch,
} from 'lucide-react';
import { buildRichNotesRequest } from '../services/geminiService';
import { saveUserFolders, getUserFolders } from '../services/authService';
import { useAppContext } from '../App';
import {
  Folder,
  Note,
  NoteDepth,
  RichNoteDocument,
  StudyThemeId,
  StudyViewMode,
  StudyVaultItem,
} from '../types';
import { MathMarkdown } from '../components/MathMarkdown';
import { FeatureHistoryPanel, PreloadedEntry } from '../components/FeatureHistoryPanel';
import { STUDY_THEMES, StudyThemeBar, VisualChartRenderer } from '../components/StudyThemeControls';
import {
  BOARD_CLASSES,
  BoardClassId,
  getSubjectsForBoardClass,
  getSubjectsForCompetitiveExam,
  CompetitiveExamId,
} from '../data/curriculumCatalog';
import { PRELOADED_EXAM_NOTES, PreloadedNoteDeck } from '../data/preloadedLibrary';
import { studyVaultService } from '../services/studyVaultService';
import { backgroundTaskService, BackgroundJobRecord } from '../services/backgroundTaskService';
import { downloadElementAsPdf, printStudyDocument } from '../services/pdfExportService';

const CLASS_OR_EXAM_OPTIONS = [
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'NEET UG',
  'JEE Main',
  'CUET UG',
] as const;

const DEPTH_OPTIONS: {
  id: NoteDepth;
  labelEn: string;
  labelHi: string;
  descEn: string;
  descHi: string;
}[] = [
  {
    id: 'short',
    labelEn: 'Short Notes',
    labelHi: 'शॉर्ट नोट्स',
    descEn: 'Crisp last-day revision + 1 chart',
    descHi: 'त्वरित रिवीज़न + 1 चार्ट',
  },
  {
    id: 'medium',
    labelEn: 'Medium Master',
    labelHi: 'मीडियम मास्टर',
    descEn: 'Detailed NCERT sections + 2 charts + tricks',
    descHi: 'विस्तृत NCERT + 2 चार्ट + मेमोरी ट्रिक्स',
  },
  {
    id: 'long',
    labelEn: 'Long Deep Guide',
    labelHi: 'लॉन्ग डीप गाइड',
    descEn: 'Full chapter book + 3 charts + solved examples',
    descHi: 'संपूर्ण अध्याय + 3 चार्ट + हल उदाहरण',
  },
];

function preloadedDeckToRichNote(deck: PreloadedNoteDeck, isHindi: boolean): RichNoteDocument {
  const keyTerms = isHindi ? deck.keyTermsHi : deck.keyTerms;
  const bullets = isHindi ? deck.bulletPointsHi : deck.bulletPoints;
  const summary = isHindi ? deck.summaryHi : deck.summary;
  const examTips = isHindi ? deck.examTipsHi : deck.examTips;

  return {
    id: deck.id,
    title: isHindi ? deck.titleHi : deck.title,
    classLevel: deck.classLabel,
    subject: deck.subject,
    chapter: isHindi ? deck.topicHi : deck.topicEn,
    depth: 'medium',
    summary,
    sections: [
      {
        heading: isHindi ? 'मुख्य अवधारणाएं और सूत्र' : 'Core Concepts & Formulas',
        explanation: summary,
        bullets,
        highlightBox: examTips,
      },
    ],
    visualCharts: [
      {
        type: 'comparison',
        title: isHindi ? 'त्वरित सूत्र एवं परिभाषा सारणी' : 'Quick Formula & Concept Comparison Table',
        subtitle: deck.classLabel,
        columns: [
          isHindi ? 'मुख्य शब्दावली' : 'Concept / Term',
          isHindi ? 'सूत्र एवं परिभाषा' : 'Formula & Key Definition',
        ],
        rows: keyTerms.map((k) => [k.term, k.definition]),
      },
      {
        type: 'flowchart',
        title: isHindi ? 'परीक्षा रिवीज़न स्टेप-फ्लो' : 'Exam Mastery Revision Flow',
        steps: bullets.slice(0, 4).map((b, i) => ({
          label: isHindi ? `चरण ${i + 1}` : `Step ${i + 1}`,
          detail: b,
        })),
      },
    ],
    keyTerms,
    bulletPoints: bullets,
    memoryTricks: [
      {
        title: isHindi ? 'टॉपर याद रखने की ट्रिक' : 'Topper Exam Recall Hook',
        mnemonic: isHindi
          ? 'सूत्र → SI मात्रक → आरेख → चिह्न जाँच'
          : 'Formula → SI Units → Diagram → Sign Check',
        explanation: examTips,
      },
    ],
    commonMistakes: [
      isHindi
        ? 'आंकिक प्रश्नों में SI मात्रक बदले बिना मान रख देना।'
        : 'Substituting values before converting everything into consistent SI units.',
      isHindi
        ? 'किरण या परिपथ आरेख में तीर और लेबल छोड़ देना।'
        : 'Skipping arrows and clear labels on ray or circuit diagrams.',
    ],
    examTips,
  };
}

export const NotesGenerator: React.FC = () => {
  const { user, language, addXP, t } = useAppContext();
  const isHindi = language === 'hi';

  // Form State
  const [classLevel, setClassLevel] = useState<string>('Class 10');
  const [subject, setSubject] = useState<string>('Science');
  const [chapter, setChapter] = useState<string>('');
  const [specificTopic, setSpecificTopic] = useState<string>('');
  const [depth, setDepth] = useState<NoteDepth>('long');

  // Theme & Interactive View State
  const [themeId, setThemeId] = useState<StudyThemeId>('paper');
  const [viewMode, setViewMode] = useState<StudyViewMode>('reading');

  // History, Jobs & Active Notes
  const [historyItems, setHistoryItems] = useState<StudyVaultItem<RichNoteDocument>[]>([]);
  const [activeVaultId, setActiveVaultId] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [noteJobs, setNoteJobs] = useState<BackgroundJobRecord[]>([]);
  const [waitingJobId, setWaitingJobId] = useState<string | null>(null);
  const [startingJob, setStartingJob] = useState(false);

  const [notes, setNotes] = useState<RichNoteDocument | null>(null);
  const [saved, setSaved] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(
    null
  );

  const pdfNoteRef = useRef<HTMLDivElement>(null);

  const subjectOptions = useMemo(() => {
    const isBoardClass = BOARD_CLASSES.some((c) => c.id === classLevel);
    if (isBoardClass) {
      return getSubjectsForBoardClass(classLevel as BoardClassId, 'Science (PCM)');
    }
    return getSubjectsForCompetitiveExam(classLevel as CompetitiveExamId);
  }, [classLevel]);

  useEffect(() => {
    if (subjectOptions.length > 0 && !subjectOptions.some((s) => s.value === subject)) {
      setSubject(subjectOptions[0].value);
    }
  }, [subjectOptions, subject]);

  // Subscribe to per-user Study Vault
  useEffect(() => {
    const refresh = () => {
      setHistoryItems(studyVaultService.listByKind<RichNoteDocument>('notes', user?.id));
    };
    refresh();
    return studyVaultService.subscribe(refresh);
  }, [user?.id]);

  // Subscribe to Background Jobs
  useEffect(() => {
    const onJobs = (all: BackgroundJobRecord[]) => {
      const relevant = all.filter((j) => j.feature === 'notes');
      setNoteJobs(relevant);

      const pendingId = backgroundTaskService.consumePendingOpen('notes');
      if (pendingId) {
        const found = studyVaultService.getById<RichNoteDocument>(pendingId, user?.id);
        if (found?.payload) {
          setNotes(found.payload);
          setActiveVaultId(found.id);
          setSaved(false);
        }
      }

      if (waitingJobId) {
        const target = relevant.find((j) => j.jobId === waitingJobId);
        if (target?.status === 'completed' && target.parsedResult) {
          setNotes(target.parsedResult as RichNoteDocument);
          setActiveVaultId(target.vaultItemId || null);
          setWaitingJobId(null);
          setSaved(false);
          backgroundTaskService.markSeen(target.jobId);
          addXP(50);
        } else if (target?.status === 'failed') {
          setStatusNotice({
            type: 'error',
            text:
              target.error ||
              (isHindi
                ? 'नोट्स तैयार नहीं हो सके। कृपया पुनः प्रयास करें।'
                : 'Notes generation failed. Please try again.'),
          });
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
      PRELOADED_EXAM_NOTES.map((n) => ({
        id: n.id,
        title: isHindi ? n.titleHi : n.title,
        subtitle: `${n.classLabel} · ${n.subject}`,
        meta: isHindi ? 'ऑफ़लाइन नोट्स' : 'Offline Notes',
      })),
    [isHindi]
  );

  const handleSelectPreloaded = (id: string) => {
    const found = PRELOADED_EXAM_NOTES.find((n) => n.id === id);
    if (found) {
      setNotes(preloadedDeckToRichNote(found, isHindi));
      setActiveVaultId(null);
      setSaved(false);
      setStatusNotice(null);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanChapter = chapter.trim();
    const cleanTopic = specificTopic.trim();
    const finalTopic = cleanChapter || cleanTopic;
    if (!finalTopic || startingJob) return;

    setStatusNotice(null);
    setStartingJob(true);
    setSaved(false);

    try {
      const { prompt, config } = buildRichNotesRequest({
        topic: cleanTopic ? `${cleanChapter || subject} — Focus: ${cleanTopic}` : cleanChapter,
        classLevel,
        subject,
        chapter: cleanChapter || undefined,
        specificTopic: cleanTopic || undefined,
        depth,
        lang: language,
      });

      const depthLabel = DEPTH_OPTIONS.find((d) => d.id === depth);
      const title = cleanTopic
        ? `${cleanTopic} (${cleanChapter || subject})`
        : `${cleanChapter} — ${subject}`;
      const subtitle = `${classLevel} · ${
        depthLabel ? (isHindi ? depthLabel.labelHi : depthLabel.labelEn) : depth
      }`;

      const job = await backgroundTaskService.startJob({
        feature: 'notes',
        title,
        subtitle,
        prompt,
        config,
        model: 'gemini-4-hydrogen',
        meta: {
          classLevel,
          subject,
          chapter: cleanChapter,
          specificTopic: cleanTopic,
          depth,
        },
      });

      setWaitingJobId(job.jobId);
    } catch (err: any) {
      setStatusNotice({
        type: 'error',
        text:
          err?.message ||
          (isHindi ? 'नोट्स शुरू करने में त्रुटि आई।' : 'Could not start notes generation.'),
      });
    } finally {
      setStartingJob(false);
    }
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

    const htmlSections = (notes.sections || [])
      .map(
        (s) =>
          `<h4>${s.heading}</h4><p>${s.explanation}</p><ul>${(s.bullets || [])
            .map((b) => `<li>${b}</li>`)
            .join('')}</ul>`
      )
      .join('');

    const newNote: Note = {
      id: 'note-' + Date.now(),
      title: notes.title,
      content: `<h3>${notes.summary}</h3><br/>${htmlSections}<h4>${
        isHindi ? 'मुख्य शब्दावली' : 'Key Terms'
      }:</h4><ul>${(notes.keyTerms || [])
        .map((item) => `<li><b>${item.term}:</b> ${item.definition}</li>`)
        .join('')}</ul>`,
      images: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    aiFolder.notes.unshift(newNote);
    saveUserFolders(folders);

    // Also mirror permanently to user's Cloud Study Vault
    if (user?.id) {
      studyVaultService.saveItem({
        id: newNote.id,
        kind: 'notebook',
        title: notes.title,
        subtitle: `${notes.classLevel || classLevel} · ${notes.subject || subject}`,
        subject: notes.subject || subject,
        classLevel: notes.classLevel || classLevel,
        chapter: notes.chapter || chapter,
        payload: newNote,
        userId: user.id,
      });
    }

    setSaved(true);
    setStatusNotice({
      type: 'info',
      text: isHindi
        ? `आपकी नोटबुक के "${aiFolder.name}" फ़ोल्डर में सहेजा गया!`
        : `Saved permanently to "${aiFolder.name}" in your Notebook.`,
    });
  };

  const handleDownloadPdf = async () => {
    if (!notes || exportingPdf) return;
    setExportingPdf(true);
    setStatusNotice(null);
    try {
      await downloadElementAsPdf(pdfNoteRef.current, `Notes-${notes.title}`);
    } catch {
      setStatusNotice({
        type: 'error',
        text: isHindi
          ? 'PDF डाउनलोड नहीं हो सकी। कृपया प्रिंट / PDF सेव बटन का उपयोग करें।'
          : 'Direct PDF download failed. Please use the Print / Save PDF button.',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const theme = STUDY_THEMES[themeId];
  const runningJobs = noteJobs.filter((j) => j.status === 'running' || j.status === 'queued');

  return (
    <div className="max-w-7xl mx-auto flex gap-6 pb-10">
      {/* Persistent Desktop Sidebar + Mobile History Drawer */}
      <FeatureHistoryPanel<RichNoteDocument>
        language={language}
        titleEn="Notes History"
        titleHi="नोट्स इतिहास"
        items={historyItems}
        activeId={activeVaultId}
        onSelect={(item) => {
          setNotes(item.payload);
          setActiveVaultId(item.id);
          setSaved(false);
          setStatusNotice(null);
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

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 space-y-5">
        {/* Header + Structured Generator Form */}
        <div
          data-no-pdf="true"
          className="print:hidden bg-white p-5 sm:p-7 rounded-2xl border border-black/[0.08] space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <PenTool className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-[-0.025em]">
                  {t.navNotesGenerator}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  {isHindi
                    ? 'विज़ुअल चार्ट, मेमोरी ट्रिक्स, 5 थीम व PDF डाउनलोड के साथ शॉर्ट / मीडियम / लॉन्ग NCERT नोट्स'
                    : 'Short, Medium & Long NCERT notes with visual charts, memory tricks, 5 study themes & PDF export'}
                </p>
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

          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label htmlFor="notes-class" className="block text-xs font-semibold text-slate-700">
                  {isHindi ? 'कक्षा / परीक्षा' : 'Class / Exam'}
                </label>
                <select
                  id="notes-class"
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value)}
                  className="w-full px-3.5 py-3 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                >
                  {CLASS_OR_EXAM_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="notes-subject" className="block text-xs font-semibold text-slate-700">
                  {isHindi ? 'विषय' : 'Subject'}
                </label>
                <select
                  id="notes-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-3 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm font-medium text-ink focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                >
                  {subjectOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {isHindi ? s.labelHi : s.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label htmlFor="notes-chapter" className="block text-xs font-semibold text-slate-700">
                  {isHindi ? 'अध्याय का नाम (Chapter)' : 'Chapter Name'}
                </label>
                <input
                  id="notes-chapter"
                  type="text"
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder={
                    isHindi
                      ? 'जैसे: प्रकाश परावर्तन एवं अपवर्तन, विद्युत धारा...'
                      : 'e.g., Light: Reflection & Refraction, Electrostatics...'
                  }
                  className="w-full px-3.5 py-3 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm text-ink placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="notes-specific-topic"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {isHindi
                    ? 'विशेष टॉपिक (वैकल्पिक — सिर्फ उसी टॉपिक के नोट्स)'
                    : 'Specific Topic Inside Chapter (Optional)'}
                </label>
                <input
                  id="notes-specific-topic"
                  type="text"
                  value={specificTopic}
                  onChange={(e) => setSpecificTopic(e.target.value)}
                  placeholder={
                    isHindi
                      ? 'जैसे: दर्पण सूत्र, ओम का नियम, रेडॉक्स अभिक्रिया...'
                      : 'e.g., Mirror Formula, Ohm’s Law, Gauss’s Law...'
                  }
                  className="w-full px-3.5 py-3 min-h-[46px] bg-paper border border-black/12 rounded-xl text-sm text-ink placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
                />
              </div>
            </div>

            {/* Depth Selector: Short / Medium / Long */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                {isHindi ? 'नोट्स की गहराई (लम्बाई) चुनें' : 'Note Depth & Length'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {DEPTH_OPTIONS.map((opt) => {
                  const active = depth === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDepth(opt.id)}
                      aria-pressed={active}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-ink text-white border-ink'
                          : 'bg-paper/70 hover:bg-paper text-ink border-black/[0.08]'
                      }`}
                    >
                      <p className="text-xs font-semibold">
                        {isHindi ? opt.labelHi : opt.labelEn}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          active ? 'text-zinc-300' : 'text-slate-600'
                        }`}
                      >
                        {isHindi ? opt.descHi : opt.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={startingJob || (!chapter.trim() && !specificTopic.trim())}
              className="w-full py-3.5 min-h-[48px] bg-ink text-white rounded-xl font-semibold text-sm hover:bg-black transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              {startingJob ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {startingJob
                  ? isHindi
                    ? 'बैकग्राउंड जनरेशन शुरू हो रहा है...'
                    : 'Starting background notes generation...'
                  : isHindi
                  ? 'विज़ुअल चार्ट व मेमोरी ट्रिक्स के साथ नोट्स बनाएं'
                  : 'Generate Rich Notes with Visual Charts & Memory Tricks'}
              </span>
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

        {/* Active Background Job Progress */}
        {runningJobs.length > 0 && (
          <div
            data-no-pdf="true"
            role="status"
            className="print:hidden bg-ink text-white p-5 rounded-2xl border border-black/15 space-y-2.5"
          >
            {runningJobs.map((job) => (
              <div key={job.jobId} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold truncate">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{job.title}</span>
                  </span>
                  <span className="text-xs font-mono text-zinc-300 tabular-nums">
                    {Math.round(job.progress || 12)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${Math.max(10, job.progress || 12)}%` }}
                  />
                </div>
                <p className="text-xs text-zinc-300">
                  {isHindi
                    ? 'विस्तृत नोट्स, चार्ट और मेमोरी ट्रिक्स बैकग्राउंड में तैयार हो रहे हैं — आप ऐप के दूसरे हिस्से उपयोग कर सकते हैं।'
                    : 'Generating comprehensive notes, visual charts & mnemonics in the background — feel free to use other tools.'}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Empty State with Instant Preloaded Cards */}
        {!notes && runningJobs.length === 0 && (
          <div className="bg-white p-6 rounded-2xl border border-black/[0.08] space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-paper border border-black/[0.08] flex items-center justify-center text-ink">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {isHindi
                    ? 'प्रीलोडेड ऑफ़लाइन NCERT नोट्स (तुरंत पढ़ें या PDF डाउनलोड करें)'
                    : 'Preloaded Offline NCERT Study Notes (Open Instantly)'}
                </h2>
                <p className="text-xs text-slate-600">
                  {isHindi
                    ? 'सभी 5 थीम, तुलनात्मक सारणी, फ्लोचार्ट और मेमोरी ट्रिक्स के साथ उपलब्ध।'
                    : 'Try all 5 visual themes, comparison charts, flowcharts & PDF export right away.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PRELOADED_EXAM_NOTES.map((deck) => (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => handleSelectPreloaded(deck.id)}
                  className="text-left p-4 rounded-xl bg-paper/70 hover:bg-paper border border-black/[0.07] transition-colors space-y-1.5"
                >
                  <p className="text-xs font-medium text-emerald-700">
                    {deck.classLabel} · {deck.subject}
                  </p>
                  <p className="text-sm font-semibold text-ink">
                    {isHindi ? deck.titleHi : deck.title}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {isHindi ? deck.summaryHi : deck.summary}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Interactive Rich Notes Document View */}
        {notes && (
          <div className="space-y-4">
            {/* 5 Themes + 4 View Modes Control Bar */}
            <StudyThemeBar
              themeId={themeId}
              onThemeChange={setThemeId}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              language={language}
              showViewModes={true}
            />

            {/* Export & Notebook Action Row */}
            <div
              data-no-pdf="true"
              className="print:hidden flex flex-wrap items-center justify-between gap-2.5 bg-white p-3.5 rounded-2xl border border-black/[0.08]"
            >
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-ink text-white text-xs sm:text-sm font-semibold hover:bg-black disabled:opacity-60"
                >
                  {exportingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{isHindi ? 'PDF डाउनलोड करें' : 'Download PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={printStudyDocument}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-paper border border-black/12 text-ink text-xs sm:text-sm font-semibold hover:bg-black/[0.06]"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>{isHindi ? 'प्रिंट / PDF सेव' : 'Print / Save PDF'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveToNotebook}
                disabled={saved}
                className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                  saved
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-white border border-black/15 text-ink hover:bg-paper'
                }`}
              >
                {saved ? (
                  <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{saved ? t.notebookSaved : t.saveNote}</span>
              </button>
            </div>

            {/* Themed Printable Notes Canvas */}
            <article
              ref={pdfNoteRef}
              className={`rounded-2xl border p-6 sm:p-8 space-y-7 transition-colors ${theme.surfaceClass}`}
            >
              {/* Title & Metadata Header */}
              <header className={`border-b pb-5 space-y-2 ${theme.borderClass}`}>
                <p className={`text-xs font-medium ${theme.mutedClass}`}>
                  {[notes.classLevel, notes.subject, notes.chapter, notes.depth ? `${notes.depth.toUpperCase()} GUIDE` : '']
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h2 className={`text-2xl sm:text-3xl font-semibold tracking-[-0.025em] ${theme.titleClass}`}>
                  {notes.title}
                </h2>
                <div className={`p-4 rounded-xl border mt-3 ${theme.subtleBoxClass}`}>
                  <MathMarkdown content={String(notes.summary || '')} className={`text-sm sm:text-base leading-relaxed ${theme.bodyClass}`} />
                </div>
              </header>

              {/* VIEW MODE: READING (Full Comprehensive Document) */}
              {viewMode === 'reading' && (
                <>
                  {/* Detailed Sections */}
                  {Array.isArray(notes.sections) && notes.sections.length > 0 && (
                    <div className="space-y-5">
                      {notes.sections.map((sec, idx) => (
                        <section
                          key={idx}
                          className={`rounded-2xl border p-5 space-y-3 print-avoid-break ${theme.subtleBoxClass}`}
                        >
                          <div className="flex items-baseline gap-2.5">
                            <span className={`text-xs font-mono font-semibold ${theme.mutedClass}`}>
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <h3 className={`text-lg font-semibold ${theme.titleClass}`}>
                              {sec.heading}
                            </h3>
                          </div>
                          <MathMarkdown
                            content={sec.explanation}
                            className={`text-sm sm:text-[15px] leading-relaxed ${theme.bodyClass}`}
                          />
                          {sec.formula && (
                            <div className={`p-3.5 rounded-xl border font-medium ${theme.accentCardClass}`}>
                              <MathMarkdown content={sec.formula} className="text-sm sm:text-base" />
                            </div>
                          )}
                          {Array.isArray(sec.bullets) && sec.bullets.length > 0 && (
                            <ul className="space-y-2 pt-1">
                              {sec.bullets.map((b, bIdx) => (
                                <li key={bIdx} className={`flex items-start gap-2.5 text-sm ${theme.bodyClass}`}>
                                  <span className={`font-semibold shrink-0 ${theme.mutedClass}`}>•</span>
                                  <MathMarkdown content={b} className="text-sm flex-1" />
                                </li>
                              ))}
                            </ul>
                          )}
                          {sec.highlightBox && (
                            <div className={`p-3.5 rounded-xl border text-xs sm:text-sm ${theme.memoryCardClass}`}>
                              <MathMarkdown content={sec.highlightBox} />
                            </div>
                          )}
                        </section>
                      ))}
                    </div>
                  )}

                  {/* Visual Charts & Comparison Tables */}
                  {Array.isArray(notes.visualCharts) && notes.visualCharts.length > 0 && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <GitBranch className={`w-4 h-4 ${theme.titleClass}`} aria-hidden="true" />
                        <h3 className={`text-lg font-semibold ${theme.titleClass}`}>
                          {isHindi ? 'विज़ुअल चार्ट, फ्लोचार्ट और तुलना सारणी' : 'Visual Charts, Flowcharts & Tables'}
                        </h3>
                      </div>
                      <div className="space-y-4">
                        {notes.visualCharts.map((chart, cIdx) => (
                          <div key={cIdx} className="print-avoid-break">
                            <VisualChartRenderer chart={chart} theme={theme} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Memory Tricks & Mnemonics */}
                  {Array.isArray(notes.memoryTricks) && notes.memoryTricks.length > 0 && (
                    <div className="space-y-3 print-avoid-break">
                      <div className="flex items-center gap-2">
                        <Brain className={`w-4 h-4 ${theme.titleClass}`} aria-hidden="true" />
                        <h3 className={`text-lg font-semibold ${theme.titleClass}`}>
                          {isHindi ? 'आसान मेमोरी ट्रिक्स (जल्दी याद करें)' : 'Easy-to-Learn Memory Tricks & Mnemonics'}
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {notes.memoryTricks.map((m, idx) => (
                          <div key={idx} className={`p-4 rounded-xl border space-y-1.5 ${theme.memoryCardClass}`}>
                            <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                              {m.title}
                            </p>
                            <p className="text-base font-bold">{m.mnemonic}</p>
                            <MathMarkdown content={m.explanation} className="text-sm leading-relaxed" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Key Terms + High-Yield Bullets */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {Array.isArray(notes.keyTerms) && notes.keyTerms.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className={`text-xs font-semibold uppercase tracking-wider ${theme.mutedClass}`}>
                          {isHindi ? 'मुख्य शब्दावली एवं सूत्र' : 'Key Terms & Formulas'}
                        </h3>
                        <div className="space-y-2">
                          {notes.keyTerms.map((item, i) => (
                            <div key={i} className={`p-3.5 rounded-xl border print-avoid-break ${theme.subtleBoxClass}`}>
                              <span className={`font-semibold text-sm block ${theme.titleClass}`}>
                                {item.term}
                              </span>
                              <MathMarkdown content={item.definition} className={`text-sm mt-1 ${theme.bodyClass}`} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {Array.isArray(notes.bulletPoints) && notes.bulletPoints.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className={`text-xs font-semibold uppercase tracking-wider ${theme.mutedClass}`}>
                          {isHindi ? 'परीक्षा के मुख्य बुलेट पॉइंट्स' : 'High-Yield Exam Bullet Points'}
                        </h3>
                        <ul className="space-y-2">
                          {notes.bulletPoints.map((p, i) => (
                            <li
                              key={i}
                              className={`flex gap-2.5 p-3.5 rounded-xl border text-sm print-avoid-break ${theme.subtleBoxClass}`}
                            >
                              <span className={`font-mono font-semibold text-xs shrink-0 mt-0.5 ${theme.mutedClass}`}>
                                {String(i + 1).padStart(2, '0')}
                              </span>
                              <MathMarkdown content={String(p)} className={`text-sm flex-1 ${theme.bodyClass}`} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Solved Board Examples */}
                  {Array.isArray(notes.solvedExamples) && notes.solvedExamples.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className={`w-4 h-4 ${theme.titleClass}`} aria-hidden="true" />
                        <h3 className={`text-lg font-semibold ${theme.titleClass}`}>
                          {isHindi ? 'बोर्ड परीक्षा के हल किए गए उदाहरण' : 'Solved Board Examples'}
                        </h3>
                      </div>
                      <div className="space-y-3">
                        {notes.solvedExamples.map((ex, i) => (
                          <div key={i} className={`p-4 rounded-xl border space-y-2 print-avoid-break ${theme.subtleBoxClass}`}>
                            <div className={`text-sm font-semibold ${theme.titleClass}`}>
                              <MathMarkdown content={`**Q${i + 1}.** ${ex.question}`} />
                            </div>
                            <div className={`text-sm border-t pt-2 ${theme.borderClass} ${theme.bodyClass}`}>
                              <MathMarkdown content={ex.solution} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Common Mistakes + Board Scoring Tip */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print-avoid-break">
                    {Array.isArray(notes.commonMistakes) && notes.commonMistakes.length > 0 && (
                      <div className={`p-4 rounded-xl border space-y-2 ${theme.mistakeCardClass}`}>
                        <p className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isHindi ? 'इन सामान्य गलतियों से बचें' : 'Common Mistakes to Avoid'}</span>
                        </p>
                        <ul className="space-y-1.5 text-sm list-disc pl-5">
                          {notes.commonMistakes.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {notes.examTips && (
                      <div className={`p-4 rounded-xl border space-y-2 ${theme.accentCardClass}`}>
                        <p className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isHindi ? 'बोर्ड स्कोरिंग रणनीति' : 'Board Scoring Strategy'}</span>
                        </p>
                        <MathMarkdown content={notes.examTips} className="text-sm leading-relaxed" />
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* VIEW MODE: BULLETS */}
              {viewMode === 'bullets' && (
                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <h3 className={`text-base font-semibold ${theme.titleClass}`}>
                      {isHindi ? 'सभी मुख्य बुलेट पॉइंट्स' : 'All High-Yield Bullet Points'}
                    </h3>
                    <ul className="space-y-2">
                      {[
                        ...(notes.bulletPoints || []),
                        ...(notes.sections || []).flatMap((s) => s.bullets || []),
                      ].map((pt, idx) => (
                        <li
                          key={idx}
                          className={`flex gap-3 p-3.5 rounded-xl border text-sm ${theme.subtleBoxClass}`}
                        >
                          <span className={`font-mono text-xs font-semibold shrink-0 mt-0.5 ${theme.mutedClass}`}>
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <MathMarkdown content={String(pt)} className={`flex-1 ${theme.bodyClass}`} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  {Array.isArray(notes.keyTerms) && notes.keyTerms.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {notes.keyTerms.map((k, idx) => (
                        <div key={idx} className={`p-3.5 rounded-xl border ${theme.subtleBoxClass}`}>
                          <p className={`text-sm font-semibold ${theme.titleClass}`}>{k.term}</p>
                          <MathMarkdown content={k.definition} className={`text-xs mt-1 ${theme.bodyClass}`} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* VIEW MODE: CHARTS & TABLES */}
              {viewMode === 'charts' && (
                <div className="space-y-5">
                  {Array.isArray(notes.visualCharts) && notes.visualCharts.length > 0 ? (
                    notes.visualCharts.map((chart, cIdx) => (
                      <VisualChartRenderer key={cIdx} chart={chart} theme={theme} />
                    ))
                  ) : (
                    <div className={`p-6 rounded-xl border text-sm ${theme.subtleBoxClass}`}>
                      {isHindi
                        ? 'इस नोट के लिए कोई अतिरिक्त चार्ट नहीं है। नीचे मुख्य सूत्र सारणी देखें।'
                        : 'No extra flowchart included — showing formula reference table below.'}
                    </div>
                  )}

                  {Array.isArray(notes.keyTerms) && notes.keyTerms.length > 0 && (
                    <VisualChartRenderer
                      chart={{
                        type: 'comparison',
                        title: isHindi ? 'संपूर्ण सूत्र एवं परिभाषा चार्ट' : 'Master Terms & Formulas Table',
                        columns: [isHindi ? 'विषय' : 'Term', isHindi ? 'सूत्र / परिभाषा' : 'Definition / Formula'],
                        rows: notes.keyTerms.map((k) => [k.term, k.definition]),
                      }}
                      theme={theme}
                    />
                  )}
                </div>
              )}

              {/* VIEW MODE: MEMORY TRICKS */}
              {viewMode === 'memory' && (
                <div className="space-y-5">
                  {Array.isArray(notes.memoryTricks) && notes.memoryTricks.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {notes.memoryTricks.map((m, idx) => (
                        <div key={idx} className={`p-5 rounded-2xl border space-y-2 ${theme.memoryCardClass}`}>
                          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                            {m.title}
                          </p>
                          <p className="text-lg font-bold">{m.mnemonic}</p>
                          <MathMarkdown content={m.explanation} className="text-sm leading-relaxed" />
                        </div>
                      ))}
                    </div>
                  )}
                  {Array.isArray(notes.commonMistakes) && notes.commonMistakes.length > 0 && (
                    <div className={`p-5 rounded-2xl border space-y-2 ${theme.mistakeCardClass}`}>
                      <h3 className="text-sm font-semibold">
                        {isHindi ? 'परीक्षा में ये गलतियाँ न करें' : 'Common Mistakes to Watch Out For'}
                      </h3>
                      <ul className="list-disc pl-5 space-y-1.5 text-sm">
                        {notes.commonMistakes.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {notes.examTips && (
                    <div className={`p-5 rounded-2xl border space-y-1.5 ${theme.accentCardClass}`}>
                      <h3 className="text-sm font-semibold">
                        {isHindi ? 'बोर्ड परीक्षा टिप' : 'Exam Hall Tip'}
                      </h3>
                      <MathMarkdown content={notes.examTips} className="text-sm leading-relaxed" />
                    </div>
                  )}
                </div>
              )}
            </article>
          </div>
        )}
      </div>
    </div>
  );
};
