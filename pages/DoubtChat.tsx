import React, { useState, useEffect, useRef } from 'react';
import { Send, RotateCcw, Sparkles, BookOpen, MessageSquare, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { useAppContext } from '../App';
import { getGeminiConversationResponse, AIServiceError, ConversationTurn } from '../services/geminiService';
import { ChatMessage } from '../types';
import { MathMarkdown } from '../components/MathMarkdown';
import { AnswerFeedback } from '../components/AnswerFeedback';
import {
  scopedStorageKey,
  safeGetStorageItem,
  safeSetStorageItem,
  safeRemoveStorageItem,
} from '../utils/safeStorage';

function isChatMessageArray(value: unknown): value is ChatMessage[] {
  return Array.isArray(value);
}

/**
 * Extracts lightweight NCERT / textbook reference labels mentioned in an AI answer
 * (e.g. "NCERT Class 10 Science, Chapter 12" or "Page 14") for citation chips.
 */
function extractCitations(text: string): string[] {
  const found = new Set<string>();
  const patterns = [
    /(?:NCERT\s+Class\s+\d+[^.\n,]{0,40})/gi,
    /(?:Class\s+\d+\s+(?:Physics|Chemistry|Maths|Mathematics|Biology|Science)[^.\n,]{0,30})/gi,
    /(?:Chapter\s+\d+(?:\s*[:\-–]\s*[^.\n,]{2,30})?)/gi,
    /(?:अध्याय\s+\d+(?:\s*[:\-–]\s*[^.\n,।]{2,30})?)/gi,
    /(?:(?:Page|पृष्ठ)\s+\d+)/gi,
  ];
  for (const regex of patterns) {
    const matches = text.match(regex);
    if (matches) {
      for (const m of matches) {
        const cleaned = m.trim().replace(/[()[\]*`]+/g, '');
        if (cleaned.length >= 5 && cleaned.length <= 52) {
          found.add(cleaned);
        }
        if (found.size >= 3) break;
      }
    }
    if (found.size >= 3) break;
  }
  return Array.from(found);
}

export const DoubtChat: React.FC = () => {
  const { user, language, t } = useAppContext();
  const isHindi = language === 'hi';
  const storageKey = scopedStorageKey('edusphere_doubt_history', user?.id);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    safeGetStorageItem<ChatMessage[]>(storageKey, [], isChatMessageArray)
  );
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retryable: boolean;
    failedHistory: ConversationTurn[];
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Reset & rehydrate scoped chat history whenever active account changes
  useEffect(() => {
    setMessages(safeGetStorageItem<ChatMessage[]>(storageKey, [], isChatMessageArray));
    setErrorState(null);
    setConfirmReset(false);
    setInput('');
  }, [storageKey]);

  useEffect(() => {
    if (user?.id) {
      safeSetStorageItem(storageKey, messages.slice(-60));
    }
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, storageKey, user?.id]);

  const requestAiReply = async (turns: ConversationTurn[]) => {
    setLoading(true);
    setErrorState(null);
    try {
      const aiText = await getGeminiConversationResponse(turns, language);
      const aiMsg: ChatMessage = {
        id: Date.now().toString() + Math.random().toString(36).substring(7),
        role: 'ai',
        text: aiText,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error: unknown) {
      const fallbackMsg = isHindi
        ? 'उत्तर प्राप्त करने में त्रुटि हुई। कृपया अपना इंटरनेट जांचें या पुनः प्रयास करें।'
        : 'Could not get an answer right now. Please check your connection and try again.';
      if (error instanceof AIServiceError) {
        setErrorState({
          message: error.message || fallbackMsg,
          retryable: error.retryable,
          failedHistory: turns,
        });
      } else {
        setErrorState({
          message: error instanceof Error && error.message ? error.message : fallbackMsg,
          retryable: true,
          failedHistory: turns,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const sendPrompt = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString() + Math.random().toString(36).substring(7),
      role: 'user',
      text: trimmed,
      timestamp: new Date(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setConfirmReset(false);

    const turns: ConversationTurn[] = nextMessages.slice(-14).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: m.text,
    }));

    await requestAiReply(turns);
  };

  const handleRetry = async () => {
    if (!errorState || loading) return;
    await requestAiReply(errorState.failedHistory);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendPrompt(input);
  };

  const handleClearChat = () => {
    setMessages([]);
    setErrorState(null);
    safeRemoveStorageItem(storageKey);
    setConfirmReset(false);
  };

  const starters = [t.doubtStarter1, t.doubtStarter2, t.doubtStarter3, t.doubtStarter4];

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-white overflow-hidden relative">
      {/* Header */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3 bg-white shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-700 flex items-center justify-center text-white shadow-sm shrink-0"
            aria-hidden="true"
          >
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
              {t.doubtTitle}
            </h1>
            <p className="text-xs font-medium text-slate-600 truncate">{t.doubtSubtitle}</p>
          </div>
        </div>

        {messages.length > 0 && (
          <div className="flex items-center gap-2">
            {confirmReset ? (
              <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 px-2.5 py-1.5 rounded-xl">
                <span className="text-xs font-semibold text-red-900">{t.doubtClearConfirm}</span>
                <button
                  type="button"
                  onClick={handleClearChat}
                  className="px-2.5 py-1 rounded-lg bg-red-700 text-white text-xs font-bold hover:bg-red-800"
                >
                  {t.confirm}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                >
                  {t.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                aria-label={t.doubtNewChat}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-red-50 hover:text-red-700 px-3.5 py-2 min-h-[40px] rounded-xl transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.doubtNewChat}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Chat Area */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-6 bg-slate-50/70">
        {messages.length === 0 ? (
          <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-8 space-y-6">
            <div
              className="w-16 h-16 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-center text-indigo-700"
              aria-hidden="true"
            >
              <Sparkles className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {t.doubtEmptyTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto">
                {t.doubtEmptySub}
              </p>
            </div>
            <button
              type="button"
              onClick={() => sendPrompt(t.doubtStarter1)}
              className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-indigo-700 transition-colors shadow-md"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>{t.doubtStartBtn}</span>
            </button>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full pt-2">
              {starters.map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => sendPrompt(promptText)}
                  className="text-left p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 text-sm font-medium text-slate-800 transition-colors"
                >
                  {promptText}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-5">
            {messages.map((msg, idx) => {
              const citations = msg.role === 'ai' ? extractCitations(msg.text) : [];
              const prevQuestion = idx > 0 && messages[idx - 1]?.role === 'user' ? messages[idx - 1].text : undefined;

              return (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] p-4 sm:p-5 rounded-2xl shadow-xs ${
                      msg.role === 'user'
                        ? 'bg-indigo-700 text-white rounded-tr-sm'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="text-base font-medium leading-relaxed whitespace-pre-line">
                        {msg.text}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        <MathMarkdown content={msg.text} />

                        {/* NCERT / Textbook Citation Chips */}
                        {citations.length > 0 && (
                          <div
                            className="flex flex-wrap items-center gap-1.5 pt-1"
                            aria-label={t.doubtNcertRef}
                          >
                            {citations.map((cite) => (
                              <span
                                key={cite}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold"
                              >
                                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                {cite}
                              </span>
                            ))}
                          </div>
                        )}

                        <AnswerFeedback
                          feature="doubt_chat"
                          messageId={msg.id}
                          language={language}
                          context={{ questionSnippet: prevQuestion }}
                        />
                      </div>
                    )}

                    <span
                      className={`text-xs font-medium mt-2.5 block ${
                        msg.role === 'user' ? 'text-indigo-100 text-right' : 'text-slate-600 text-left'
                      }`}
                    >
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {loading && (
          <div className="max-w-4xl mx-auto flex justify-start" role="status">
            <div className="bg-white border border-slate-200 px-5 py-4 rounded-2xl rounded-tl-sm flex items-center gap-3 shadow-xs">
              <Loader2 className="w-4 h-4 text-indigo-700 animate-spin" aria-hidden="true" />
              <span className="text-xs font-bold text-slate-700">{t.doubtThinking}</span>
            </div>
          </div>
        )}

        {errorState && !loading && (
          <div
            role="alert"
            className="max-w-4xl mx-auto bg-red-50 border border-red-200 rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-red-900"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm font-medium leading-snug">{errorState.message}</p>
            </div>
            {errorState.retryable && (
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isHindi ? 'पुनः प्रयास करें' : 'Retry'}</span>
              </button>
            )}
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {/* Input Area — pinned safely inside dvh layout */}
      <div className="p-3 sm:p-4 bg-white border-t border-slate-200 shrink-0">
        <form onSubmit={handleSend} className="flex gap-2.5 max-w-4xl mx-auto">
          <label htmlFor="doubt-chat-input" className="sr-only">
            {t.doubtPlaceholder}
          </label>
          <input
            id="doubt-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.doubtPlaceholder}
            className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 min-h-[48px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600 font-medium text-base text-slate-900 placeholder:text-slate-500 transition-all"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label={t.doubtSend}
            className="bg-slate-900 text-white px-5 sm:px-6 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-indigo-700 active:scale-95 disabled:opacity-50 transition-all inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t.doubtSend}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
