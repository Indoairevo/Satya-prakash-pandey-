import React, { useState, useRef, useEffect } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  FileText,
  Upload,
  Sparkles,
  Loader2,
  List,
  HelpCircle,
  RefreshCcw,
  CheckCircle2,
  History,
  MessageSquare,
  Send,
  Layers,
  AlertCircle,
  Trash2,
  FolderOpen,
  BookOpen,
  X,
} from 'lucide-react';
import { analyzeDocument } from '../services/geminiService';
import { authFetch } from '../services/authService';
import { dbService } from '../services/dbService';
import { useAppContext } from '../App';
import { DocAnalysisResult } from '../types';
import { MathMarkdown } from '../components/MathMarkdown';
import { AnswerFeedback } from '../components/AnswerFeedback';
import { trackEvent } from '../services/telemetryService';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type ResultTab = 'qa' | 'summary' | 'keypoints' | 'quiz';

interface IndexedMeta {
  docId: string;
  title: string;
  chunkCount: number;
  totalChars: number;
  embeddingEngine: string;
  createdAt?: number;
}

interface SavedLibraryDoc extends IndexedMeta {
  hasAnalysis: boolean;
  createdAt: number;
}

interface CitationItem {
  chunkIndex: number;
  page?: number;
  snippet?: string;
}

interface RagAnswer {
  id: string;
  question: string;
  answer: string;
  retrievedChunkIndices: number[];
  citedPages: number[];
  citations: CitationItem[];
  totalChunks: number;
  tokenSavingsPct: number;
}

async function extractPdfText(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const maxPages = Math.min(pdf.numPages, 60);
  const pageTexts: string[] = [];

  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item: any) => (typeof item.str === 'string' ? item.str : ''))
      .filter(Boolean);
    if (strings.length > 0) {
      pageTexts.push(`[Page ${p}]\n${strings.join(' ')}`);
    }
  }
  return pageTexts.join('\n\n');
}

export const DocuMind: React.FC = () => {
  const { language, t } = useAppContext();
  const isHindi = language === 'hi';
  const [docTitle, setDocTitle] = useState('');
  const [inputText, setInputText] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // RAG Indexed Document State
  const [indexedDoc, setIndexedDoc] = useState<IndexedMeta | null>(null);
  const [result, setResult] = useState<DocAnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>('qa');

  // Chunk-grounded Q&A State
  const [doubtInput, setDoubtInput] = useState('');
  const [askingDoubt, setAskingDoubt] = useState(false);
  const [ragQaList, setRagQaList] = useState<RagAnswer[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persistent Library & Local History
  const [libraryDocs, setLibraryDocs] = useState<SavedLibraryDoc[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [history, setHistory] = useState<DocAnalysisResult[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Mini-Quiz State
  const [userAnswers, setUserAnswers] = useState<number[]>([]);
  const [showResults, setShowResults] = useState(false);

  const loadLibrary = async () => {
    setLoadingLibrary(true);
    try {
      const res = await authFetch('/api/documind/documents');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.documents)) {
          setLibraryDocs(data.documents);
        }
      }
    } catch {
      // ignore background fetch errors
    } finally {
      setLoadingLibrary(false);
    }
  };

  useEffect(() => {
    loadLibrary();
  }, []);

  useEffect(() => {
    setHistory(dbService.getDocAnalysis());
  }, [result]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setExtractingPdf(true);
      try {
        const extracted = await extractPdfText(file);
        if (extracted.trim().length < 40) {
          setErrorMsg(
            isHindi
              ? 'इस PDF में पढ़ा जाने योग्य टेक्स्ट नहीं मिला (शायद यह स्कैन की हुई इमेज PDF है)। कृपया टेक्स्ट पेस्ट करें या पेज की फोटो अपलोड करें।'
              : 'No selectable text found in this PDF (it may be a scanned image). Please paste notes or upload a photo of the page.'
          );
        } else {
          setDocTitle(file.name.replace(/\.pdf$/i, ''));
          setInputText(extracted);
          setImage(null);
        }
      } catch (err) {
        console.error('[DocuMind PDF] Extract error:', err);
        setErrorMsg(
          isHindi
            ? 'PDF फाइल नहीं पढ़ी जा सकी। कृपया दूसरी NCERT PDF आज़माएं या टेक्स्ट पेस्ट करें।'
            : 'Could not read PDF file. Please try another NCERT PDF or paste text.'
        );
      } finally {
        setExtractingPdf(false);
      }
      return;
    }

    if (file.type.startsWith('text/') || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
      const text = await file.text();
      setDocTitle(file.name.replace(/\.(txt|md)$/i, ''));
      setInputText(text);
      setImage(null);
      return;
    }

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) {
          setDocTitle(file.name);
          setImage(ev.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyze = async () => {
    if (!inputText.trim() && !image) return;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    setIndexedDoc(null);
    setRagQaList([]);
    setShowResults(false);
    setUserAnswers([]);

    try {
      if (inputText.trim().length >= 40) {
        const indexRes = await authFetch('/api/documind/index', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: docTitle || (isHindi ? 'NCERT अध्याय नोट्स' : 'NCERT Chapter Notes'),
            text: inputText,
          }),
        });

        if (indexRes.status === 429) {
          const errData = await indexRes.json().catch(() => ({}));
          if (
            errData.code === 'PDF_INDEX_LIMIT_EXCEEDED' ||
            errData.code === 'DAILY_LIMIT_EXCEEDED'
          ) {
            window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: errData }));
          }
          throw new Error(errData.error || t.docQuotaExceeded);
        }

        const indexData = await indexRes.json().catch(() => ({}));
        if (!indexRes.ok) {
          throw new Error(indexData.error || (isHindi ? 'PDF इंडेक्स नहीं हो सकी।' : 'Could not index document chunks.'));
        }

        const meta: IndexedMeta = {
          docId: indexData.docId,
          title: indexData.title,
          chunkCount: indexData.chunkCount,
          totalChars: indexData.totalChars,
          embeddingEngine: indexData.embeddingEngine,
          createdAt: indexData.createdAt,
        };
        setIndexedDoc(meta);
        loadLibrary();
        trackEvent('documind_indexed', {
          chunks: meta.chunkCount,
          totalChars: meta.totalChars,
          engine: meta.embeddingEngine,
        });

        const analyzeRes = await authFetch('/api/documind/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            docId: meta.docId,
            language,
          }),
        });

        if (analyzeRes.status === 429) {
          const errData = await analyzeRes.json().catch(() => ({}));
          if (errData.code === 'DAILY_LIMIT_EXCEEDED') {
            window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: errData }));
          }
          throw new Error(errData.error || t.docQuotaExceeded);
        }

        const analyzeData = await analyzeRes.json().catch(() => ({}));
        if (!analyzeRes.ok || !analyzeData.analysis) {
          throw new Error(analyzeData.error || (isHindi ? 'विश्लेषण विफल रहा।' : 'Document analysis failed.'));
        }

        const analysis: DocAnalysisResult = analyzeData.analysis;
        setResult(analysis);
        dbService.saveDocAnalysis(analysis);
        setUserAnswers(new Array((analysis.quiz || []).length).fill(-1));
        setActiveTab('qa');
        return;
      }

      const data = await analyzeDocument(inputText, image, '', language);
      if (data) {
        setResult(data);
        dbService.saveDocAnalysis(data);
        setUserAnswers(new Array(data.quiz.length).fill(-1));
        setActiveTab('summary');
      }
    } catch (e: any) {
      setErrorMsg(e?.message || (isHindi ? 'दस्तावेज़ विश्लेषण विफल रहा। कृपया पुनः प्रयास करें।' : 'Document analysis failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const askQuestion = async (q: string) => {
    if (!indexedDoc || !q.trim() || askingDoubt) return;
    setAskingDoubt(true);
    setErrorMsg(null);
    setDoubtInput('');

    try {
      const res = await authFetch('/api/documind/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docId: indexedDoc.docId,
          question: q.trim(),
          language,
        }),
      });

      if (res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        if (errData.code === 'DAILY_LIMIT_EXCEEDED') {
          window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: errData }));
        }
        throw new Error(errData.error || t.docQuotaExceeded);
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || (isHindi ? 'इस PDF से उत्तर नहीं मिला।' : 'Could not answer from document.'));
      }

      trackEvent('documind_doubt_answered', {
        totalChunks: data.totalChunks,
        tokenSavingsPct: data.tokenSavingsPct,
      });

      const answerId = `docqa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setRagQaList((prev) => [
        {
          id: answerId,
          question: q.trim(),
          answer: data.answer || '',
          retrievedChunkIndices: Array.isArray(data.retrievedChunkIndices) ? data.retrievedChunkIndices : [],
          citedPages: Array.isArray(data.citedPages) ? data.citedPages : [],
          citations: Array.isArray(data.citations) ? data.citations : [],
          totalChunks: data.totalChunks || indexedDoc.chunkCount,
          tokenSavingsPct: data.tokenSavingsPct || 0,
        },
        ...prev,
      ]);
    } catch (err: any) {
      setErrorMsg(err?.message || (isHindi ? 'उत्तर प्राप्त करने में समस्या आई।' : 'Failed to query document.'));
    } finally {
      setAskingDoubt(false);
    }
  };

  const handleAskDocumentDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    await askQuestion(doubtInput);
  };

  const openLibraryDocument = async (docId: string) => {
    setOpeningDocId(docId);
    setErrorMsg(null);
    setRagQaList([]);
    setShowResults(false);
    setUserAnswers([]);
    try {
      const res = await authFetch(`/api/documind/documents/${encodeURIComponent(docId)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.document) {
        throw new Error(data.error || (isHindi ? 'सहेजी गई PDF नहीं खुल सकी।' : 'Could not open saved PDF.'));
      }
      setIndexedDoc(data.document);
      if (data.analysis) {
        setResult(data.analysis);
        setUserAnswers(new Array((data.analysis.quiz || []).length).fill(-1));
      } else {
        setResult({
          id: data.document.docId,
          title: data.document.title,
          summary: isHindi
            ? 'यह PDF आपकी लाइब्रेरी में सुरक्षित है। नीचे "PDF से पूछें" टैब में सीधे सवाल पूछें।'
            : 'This PDF is loaded from your persistent library. Ask any question directly in the "Ask PDF" tab.',
          keyPoints: [],
          quiz: [],
          timestamp: data.document.createdAt || Date.now(),
        });
      }
      setActiveTab('qa');
      setShowHistory(false);
    } catch (err: any) {
      setErrorMsg(err?.message || (isHindi ? 'PDF लोड नहीं हो सकी।' : 'Could not load saved PDF.'));
    } finally {
      setOpeningDocId(null);
    }
  };

  const deleteLibraryDocument = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await authFetch(`/api/documind/documents/${encodeURIComponent(docId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setLibraryDocs((prev) => prev.filter((d) => d.docId !== docId));
        if (indexedDoc?.docId === docId) {
          handleReset();
        }
      }
    } catch {
      // ignore
    }
  };

  const loadFromHistory = (item: DocAnalysisResult) => {
    setResult(item);
    setIndexedDoc(null);
    setUserAnswers(new Array(item.quiz.length).fill(-1));
    setShowResults(false);
    setShowHistory(false);
    setActiveTab('summary');
  };

  const handleReset = () => {
    setResult(null);
    setIndexedDoc(null);
    setRagQaList([]);
    setImage(null);
    setDocTitle('');
    setInputText('');
    setErrorMsg(null);
    setUserAnswers([]);
    setShowResults(false);
  };

  const handleAnswer = (qIndex: number, optionIndex: number) => {
    const newAnswers = [...userAnswers];
    newAnswers[qIndex] = optionIndex;
    setUserAnswers(newAnswers);
  };

  const calculateScore = () => {
    if (!result) return 0;
    return userAnswers.reduce(
      (acc, ans, idx) => (ans === result.quiz[idx]?.correctAnswer ? acc + 1 : acc),
      0
    );
  };

  const sampleQuestions = isHindi
    ? [
        'इस अध्याय के सभी मुख्य सूत्र सूचीबद्ध करें',
        'बोर्ड परीक्षा के लिए 3 महत्वपूर्ण प्रश्न बताएं',
        'मुख्य परिभाषा को सरल उदाहरण से समझाएं',
      ]
    : [
        'List all key formulas from this chapter',
        'Give 3 important board exam questions from this PDF',
        'Explain the main concept with a simple example',
      ];

  return (
    <div className="space-y-8 pb-6 relative">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
            <span className="bg-teal-100 p-2 rounded-xl" aria-hidden="true">
              <FileText className="w-6 h-6 text-teal-700" />
            </span>
            {t.docTitle}
          </h1>
          <p className="text-slate-600 mt-2 max-w-2xl text-sm sm:text-base">{t.docSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              loadLibrary();
              setShowHistory(!showHistory);
            }}
            className="inline-flex items-center gap-2 text-slate-800 hover:text-teal-700 font-semibold text-sm transition-colors bg-white border border-slate-300 px-4 py-2.5 min-h-[44px] rounded-xl shadow-xs"
          >
            <FolderOpen className="w-4 h-4" aria-hidden="true" />
            <span>
              {t.docLibraryTitle} ({libraryDocs.length})
            </span>
          </button>
          {(result || indexedDoc) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 text-slate-700 hover:text-teal-700 font-semibold text-sm bg-slate-100 hover:bg-teal-50 px-4 py-2.5 min-h-[44px] rounded-xl transition-colors"
            >
              <RefreshCcw className="w-4 h-4" aria-hidden="true" />
              <span>{t.docUploadNew}</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="max-w-3xl mx-auto p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Persistent PDF Library & History Drawer */}
      {showHistory && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t.docLibraryTitle}
          onClick={() => setShowHistory(false)}
        >
          <div
            className="w-96 max-w-full bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg text-slate-900">{t.docLibraryTitle}</h2>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                aria-label={t.close}
                className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2.5">
              {loadingLibrary ? (
                <div className="flex items-center gap-2 text-sm text-slate-600 py-4">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{t.docLibraryLoading}</span>
                </div>
              ) : libraryDocs.length === 0 ? (
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
                  <p className="text-slate-700 text-sm">{t.docLibraryEmpty}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowHistory(false);
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{t.docUploadPdf}</span>
                  </button>
                </div>
              ) : (
                libraryDocs.map((doc) => (
                  <div
                    key={doc.docId}
                    className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 transition-all flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => openLibraryDocument(doc.docId)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <h3 className="font-bold text-slate-900 text-sm truncate">{doc.title}</h3>
                      <p className="text-xs text-slate-600 mt-1">
                        {doc.chunkCount} {t.docSavedChunks} · {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {openingDocId === doc.docId ? (
                        <Loader2 className="w-4 h-4 animate-spin text-teal-700" aria-hidden="true" />
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => deleteLibraryDocument(doc.docId, e)}
                          className="p-2 rounded-lg text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                          aria-label={`${t.docDeleteSaved}: ${doc.title}`}
                          title={t.docDeleteSaved}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {history.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isHindi ? 'हाल के सारांश' : 'Recent Summaries'}</span>
                </h3>
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => loadFromHistory(item)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-teal-400 hover:bg-teal-50 transition-all"
                  >
                    <p className="font-semibold text-slate-800 text-sm line-clamp-1">{item.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {new Date(item.timestamp).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload / Empty State View */}
      {!result && !loading && (
        <div className="max-w-3xl mx-auto space-y-6">
          {libraryDocs.length > 0 && (
            <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-xs border border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  <span>
                    {isHindi
                      ? 'आपकी सहेजी गई PDFs (सीधे खोलें और प्रश्न पूछें)'
                      : 'Your Saved PDF Library (Reopen & Ask Doubts)'}
                  </span>
                </h2>
                <span className="text-xs font-medium text-slate-600">
                  {libraryDocs.length} {isHindi ? 'सहेजी गई' : 'saved'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {libraryDocs.slice(0, 4).map((doc) => (
                  <button
                    key={doc.docId}
                    type="button"
                    onClick={() => openLibraryDocument(doc.docId)}
                    className="p-3.5 rounded-2xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 transition-all text-left flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{doc.title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {doc.chunkCount} {t.docSavedChunks} · {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    {openingDocId === doc.docId ? (
                      <Loader2 className="w-4 h-4 animate-spin text-teal-700 shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="text-xs font-bold text-teal-700 shrink-0">{t.docOpenSaved} →</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-lg border border-slate-200">
            <div className="space-y-6">
              {/* Accessible File Upload Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-slate-300 rounded-2xl p-7 sm:p-8 flex flex-col items-center justify-center cursor-pointer hover:border-teal-600 hover:bg-teal-50/50 transition-all group text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <span className="bg-slate-100 p-4 rounded-full mb-3 group-hover:bg-white group-hover:shadow-xs transition-all">
                  {extractingPdf ? (
                    <Loader2 className="w-8 h-8 text-teal-700 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="w-8 h-8 text-slate-700 group-hover:text-teal-700" aria-hidden="true" />
                  )}
                </span>
                <span className="font-bold text-base text-slate-900">
                  {extractingPdf ? t.docIndexing : t.docDropHint}
                </span>
                <span className="text-xs text-slate-600 mt-1.5 max-w-md">{t.docDropSub}</span>
                {docTitle && (
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-300 px-3 py-1 rounded-full">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    {docTitle} ({inputText.length.toLocaleString()} {isHindi ? 'अक्षर' : 'chars'})
                  </span>
                )}
              </button>

              <label htmlFor="documind-file-upload" className="sr-only">
                {t.docUploadPdf}
              </label>
              <input
                id="documind-file-upload"
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".pdf,.txt,.md,application/pdf,text/plain,image/*"
                onChange={handleFileUpload}
              />

              {/* Text Area */}
              <div>
                <label
                  htmlFor="documind-notes-textarea"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2"
                >
                  {isHindi ? 'या सीधे अध्याय का टेक्स्ट / नोट्स पेस्ट करें' : 'Or Paste Chapter Text / Notes'}
                </label>
                <textarea
                  id="documind-notes-textarea"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    isHindi
                      ? 'अपना NCERT अध्याय या क्लास नोट्स यहाँ पेस्ट करें...'
                      : 'Paste your NCERT chapter or study material here...'
                  }
                  className="w-full h-36 p-4 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600 resize-none bg-slate-50 focus:bg-white transition-colors text-base text-slate-900 placeholder:text-slate-500"
                />
              </div>

              {image && (
                <div className="relative group">
                  <img
                    src={image}
                    alt={docTitle || (isHindi ? 'अपलोड किया गया नोट्स पृष्ठ' : 'Uploaded study notes page')}
                    className="h-48 w-full object-cover rounded-xl border-2 border-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    className="mt-2 inline-flex items-center gap-1.5 bg-red-50 text-red-700 border border-red-200 px-3.5 py-2 rounded-xl font-semibold text-xs hover:bg-red-100"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isHindi ? 'इमेज हटाएं' : 'Remove Image'}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={(!inputText.trim() && !image) || extractingPdf}
                className="w-full bg-slate-900 text-white py-4 rounded-xl font-bold text-base hover:bg-slate-800 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-h-[52px]"
              >
                <Sparkles className="w-5 h-5 text-teal-400" aria-hidden="true" />
                <span>{t.docGenerateStudyPack}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-20 text-center" role="status">
          <Loader2 className="w-12 h-12 text-teal-700 animate-spin mb-5" aria-hidden="true" />
          <h2 className="text-xl font-bold text-slate-900">{t.docIndexing}</h2>
          <p className="text-slate-600 text-sm mt-1.5 max-w-md">{t.docGeneratingPack}</p>
        </div>
      )}

      {/* Analyzed / Indexed Document Workspace */}
      {result && !loading && (
        <div className="max-w-5xl mx-auto space-y-6">
          {indexedDoc && (
            <div className="bg-teal-50 border border-teal-200 rounded-2xl px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-teal-950">
              <div className="flex items-center gap-2 font-semibold">
                <Layers className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>
                  {indexedDoc.title} · {indexedDoc.chunkCount} {t.docSavedChunks}
                </span>
              </div>
              <span className="text-teal-800 font-semibold">
                {isHindi ? 'सटीक पृष्ठ-संदर्भ मोड सक्रिय' : 'Exact page-citation retrieval active'}
              </span>
            </div>
          )}

          {/* Tabs */}
          <div
            role="tablist"
            aria-label={isHindi ? 'दस्तावेज़ अनुभाग' : 'Document sections'}
            className="bg-white p-2 rounded-2xl shadow-xs border border-slate-200 grid grid-cols-2 sm:flex gap-2"
          >
            {[
              ...(indexedDoc
                ? [{ id: 'qa' as const, label: t.docTabChat, icon: MessageSquare }]
                : []),
              { id: 'summary' as const, label: t.docTabOverview, icon: FileText },
              { id: 'keypoints' as const, label: isHindi ? 'मुख्य बिंदु' : 'Key Points', icon: List },
              { id: 'quiz' as const, label: t.docTabQuiz, icon: HelpCircle },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-3 min-h-[44px] rounded-xl font-bold text-sm transition-all ${
                  activeTab === tab.id
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <tab.icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="bg-white p-5 sm:p-8 rounded-3xl shadow-md border border-slate-200 min-h-[380px]">
            {activeTab === 'qa' && indexedDoc && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">{t.docEmptyChatTitle}</h2>
                  <p className="text-sm text-slate-600 mt-1">{t.docEmptyChatSub}</p>
                </div>

                <form onSubmit={handleAskDocumentDoubt} className="flex flex-col sm:flex-row gap-3">
                  <label htmlFor="documind-question-input" className="sr-only">
                    {t.docAskPlaceholder}
                  </label>
                  <input
                    id="documind-question-input"
                    type="text"
                    value={doubtInput}
                    onChange={(e) => setDoubtInput(e.target.value)}
                    placeholder={t.docAskPlaceholder}
                    className="flex-1 px-4 py-3.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 text-base text-slate-900 placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={askingDoubt || !doubtInput.trim()}
                    className="px-6 py-3.5 min-h-[48px] rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {askingDoubt ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{t.docAskButton}</span>
                  </button>
                </form>

                {ragQaList.length === 0 ? (
                  <div className="p-6 sm:p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-4">
                    <p className="text-sm font-medium text-slate-700">{t.docEmptyChatSub}</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {sampleQuestions.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => askQuestion(q)}
                          disabled={askingDoubt}
                          className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 hover:border-teal-600 hover:bg-teal-50 text-xs font-semibold transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {ragQaList.map((item) => (
                      <article
                        key={item.id}
                        className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-bold text-slate-900 text-base">{item.question}</h3>
                          {/* Page & Chunk Citation Chips */}
                          <div className="flex flex-wrap items-center gap-1.5" aria-label={t.citationSource}>
                            {item.citedPages.length > 0 ? (
                              item.citedPages.map((pg) => (
                                <span
                                  key={pg}
                                  className="inline-flex items-center gap-1 text-xs font-bold text-teal-900 bg-teal-100 border border-teal-300 px-2.5 py-1 rounded-lg"
                                >
                                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                  {t.citationPage} {pg}
                                </span>
                              ))
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 px-2.5 py-1 rounded-lg">
                                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                {t.citationSection} #{item.retrievedChunkIndices.join(', #')}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200">
                          <MathMarkdown content={item.answer} />
                          <AnswerFeedback
                            feature="documind"
                            messageId={item.id}
                            language={language}
                            context={{
                              docId: indexedDoc.docId,
                              citedPages: item.citedPages,
                              questionSnippet: item.question,
                            }}
                          />
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'summary' && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-slate-900">{result.title}</h2>
                <MathMarkdown content={result.summary} />
                <AnswerFeedback
                  feature="documind"
                  messageId={`summary_${result.id}`}
                  language={language}
                  context={{ docId: indexedDoc?.docId, questionSnippet: result.title }}
                />
              </div>
            )}

            {activeTab === 'keypoints' && (
              <div>
                <h2 className="text-2xl font-bold text-slate-900 mb-6">
                  {isHindi ? 'अध्याय के मुख्य बिंदु' : 'Key Takeaways'}
                </h2>
                <ul className="grid gap-4">
                  {result.keyPoints.map((point, idx) => (
                    <li
                      key={idx}
                      className="flex gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200"
                    >
                      <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold shrink-0 text-sm">
                        {idx + 1}
                      </div>
                      <div className="flex-1 pt-0.5">
                        <MathMarkdown content={point} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeTab === 'quiz' && (
              <div>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
                  <h2 className="text-2xl font-bold text-slate-900">{t.docTabQuiz}</h2>
                  {showResults ? (
                    <div className="bg-slate-900 text-white px-4 py-2 rounded-xl font-bold text-sm">
                      {isHindi ? 'स्कोर' : 'Score'}: {calculateScore()} / {result.quiz.length}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowResults(true)}
                      disabled={userAnswers.includes(-1) || result.quiz.length === 0}
                      className="bg-teal-700 text-white px-6 py-2.5 min-h-[44px] rounded-xl font-bold text-sm hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {isHindi ? 'उत्तर जमा करें' : 'Submit Answers'}
                    </button>
                  )}
                </div>

                {result.quiz.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    {isHindi
                      ? 'इस दस्तावेज़ के लिए क्विज़ उपलब्ध नहीं है। नई PDF अपलोड करें या "PDF से पूछें" टैब का उपयोग करें।'
                      : 'No quiz questions generated for this document yet. Ask questions in the "Ask PDF" tab.'}
                  </p>
                ) : (
                  <div className="space-y-6">
                    {result.quiz.map((q, qIdx) => (
                      <div
                        key={qIdx}
                        className="bg-slate-50 p-5 sm:p-6 rounded-2xl border border-slate-200"
                      >
                        <div className="font-bold text-base text-slate-900 mb-4 flex gap-2">
                          <span>{qIdx + 1}.</span>
                          <MathMarkdown content={q.question} className="text-base font-bold" />
                        </div>
                        <div className="space-y-2.5">
                          {q.options.map((opt, oIdx) => {
                            let statusClass = 'border-slate-300 bg-white text-slate-900 hover:bg-slate-100';
                            if (showResults) {
                              if (oIdx === q.correctAnswer)
                                statusClass = 'bg-emerald-50 border-emerald-600 text-emerald-950 ring-1 ring-emerald-600';
                              else if (oIdx === userAnswers[qIdx])
                                statusClass = 'bg-red-50 border-red-400 text-red-900';
                            } else if (userAnswers[qIdx] === oIdx) {
                              statusClass = 'bg-teal-700 text-white border-teal-700 shadow-xs';
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() => !showResults && handleAnswer(qIdx, oIdx)}
                                className={`w-full text-left p-4 rounded-xl border transition-all font-medium min-h-[48px] ${statusClass}`}
                                disabled={showResults}
                              >
                                <div className="flex justify-between items-center gap-2">
                                  <MathMarkdown
                                    content={opt}
                                    className={
                                      userAnswers[qIdx] === oIdx && !showResults
                                        ? 'text-white [&_p]:text-white'
                                        : ''
                                    }
                                  />
                                  {showResults && oIdx === q.correctAnswer && (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {showResults && (
                          <div className="mt-4 p-4 bg-white rounded-xl border border-slate-200 text-sm text-slate-700">
                            <span className="font-bold text-slate-900 block mb-1">
                              {t.quizExplanation}:
                            </span>
                            <MathMarkdown content={q.rationale} className="text-sm" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
