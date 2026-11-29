import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  Plus,
  Sparkles,
  BookOpen,
  MessageSquare,
  Loader2,
  AlertCircle,
  RefreshCw,
  History,
  Search,
  Trash2,
  X,
  Clock,
} from 'lucide-react';
import { useAppContext } from '../App';
import { getGeminiConversationResponse, AIServiceError, ConversationTurn } from '../services/geminiService';
import { ChatMessage, StudyThemeId, StudyViewMode } from '../types';
import { MathMarkdown } from '../components/MathMarkdown';
import { AnswerFeedback } from '../components/AnswerFeedback';
import { STUDY_THEMES, StudyThemeBar } from '../components/StudyThemeControls';
import {
  saveChatSessionToFirebase,
  getChatSessionsFromFirebase,
  deleteChatSessionFromFirebase,
  StoredChatSession,
} from '../services/firestoreSync';
import {
  scopedStorageKey,
  safeGetStorageItem,
  safeSetStorageItem,
  canonicalChatSessionId,
} from '../utils/safeStorage';

interface DoubtSession {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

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

function createEmptySession(uid?: string): DoubtSession {
  const rawId = `doubt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: uid ? canonicalChatSessionId(uid, rawId) : rawId,
    title: 'New Doubt Session',
    updatedAt: Date.now(),
    messages: [],
  };
}

function formatSessionTime(ts: number, isHindi: boolean): string {
  try {
    return new Date(ts).toLocaleString(isHindi ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const DoubtChat: React.FC = () => {
  const { user, language, t } = useAppContext();
  const isHindi = language === 'hi';
  const sessionsStorageKey = scopedStorageKey('edusphere_doubt_sessions_v2', user?.id);

  const [sessions, setSessions] = useState<DoubtSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  // Interactive 5 Themes + 4 Response Display Modes
  const [themeId, setThemeId] = useState<StudyThemeId>('paper');
  const [viewMode, setViewMode] = useState<StudyViewMode>('reading');

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    retryable: boolean;
    failedHistory: ConversationTurn[];
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Hydrate strictly per-user sessions (local cache + Firestore cloud merge)
  useEffect(() => {
    let cancelled = false;
    setErrorState(null);
    setInput('');

    const local = safeGetStorageItem<DoubtSession[]>(sessionsStorageKey, []);
    const validLocal = Array.isArray(local) ? local : [];

    // Migrate legacy single-thread doubt history cleanly into a session for this UID
    const legacyKey = scopedStorageKey('edusphere_doubt_history', user?.id);
    const legacyMsgs = safeGetStorageItem<ChatMessage[]>(legacyKey, []);
    let initialList = [...validLocal];
    if (initialList.length === 0 && Array.isArray(legacyMsgs) && legacyMsgs.length > 0) {
      const migrated: DoubtSession = {
        id: user?.id ? canonicalChatSessionId(user.id, 'doubt_migrated_1') : 'doubt_migrated_1',
        title: (legacyMsgs[0]?.text || 'Previous Doubt').slice(0, 60),
        updatedAt: Date.now(),
        messages: legacyMsgs,
      };
      initialList = [migrated];
      if (user?.id) {
        safeSetStorageItem(sessionsStorageKey, initialList);
      }
    }

    if (initialList.length > 0) {
      setSessions(initialList);
      setActiveSessionId(initialList[0].id);
    } else {
      const fresh = createEmptySession(user?.id);
      setSessions([fresh]);
      setActiveSessionId(fresh.id);
    }

    if (user?.id) {
      getChatSessionsFromFirebase(40)
        .then((remote) => {
          if (cancelled || !Array.isArray(remote)) return;
          const doubtRemote = remote.filter(
            (s) => s.model === 'doubt-chat' || s.id.includes('doubt_')
          );
          if (doubtRemote.length === 0) return;

          setSessions((prev) => {
            const merged = new Map<string, DoubtSession>();
            for (const s of prev) {
              if (s.messages.length > 0) merged.set(s.id, s);
            }
            for (const r of doubtRemote) {
              const mapped: DoubtSession = {
                id: r.id,
                title: r.title || 'Saved Doubt Session',
                updatedAt: r.updatedAt || Date.now(),
                messages: Array.isArray(r.messages)
                  ? r.messages.map((m: any) => ({
                      id: String(m.id || Math.random()),
                      role: m.role === 'user' ? 'user' : 'ai',
                      text: String(m.text || ''),
                      timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
                    }))
                  : [],
              };
              const existing = merged.get(mapped.id);
              if (!existing || mapped.updatedAt >= existing.updatedAt) {
                merged.set(mapped.id, mapped);
              }
            }
            const sorted = Array.from(merged.values()).sort(
              (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
            );
            if (sorted.length > 0) {
              safeSetStorageItem(sessionsStorageKey, sorted.slice(0, 40));
              return sorted;
            }
            return prev;
          });
        })
        .catch(() => {
          // Offline tolerance: keep local cache
        });
    }

    return () => {
      cancelled = true;
    };
  }, [sessionsStorageKey, user?.id]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0] || null,
    [sessions, activeSessionId]
  );

  const messages = activeSession?.messages || [];

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const persistSessions = (updatedList: DoubtSession[], changedSession?: DoubtSession) => {
    if (user?.id) {
      const nonEmpty = updatedList.filter((s) => s.messages.length > 0).slice(0, 40);
      safeSetStorageItem(sessionsStorageKey, nonEmpty);
      if (changedSession && changedSession.messages.length > 0) {
        const cloudRecord: StoredChatSession = {
          id: changedSession.id,
          userId: user.id,
          title: changedSession.title,
          updatedAt: changedSession.updatedAt,
          model: 'doubt-chat',
          messages: changedSession.messages,
        };
        saveChatSessionToFirebase(cloudRecord).catch(() => {});
      }
    }
  };

  const handleNewChat = () => {
    const fresh = createEmptySession(user?.id);
    setSessions((prev) => [fresh, ...prev.filter((s) => s.messages.length > 0)]);
    setActiveSessionId(fresh.id);
    setErrorState(null);
    setInput('');
    setMobileHistoryOpen(false);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptySession(user?.id);
        setActiveSessionId(fresh.id);
        if (user?.id) safeSetStorageItem(sessionsStorageKey, []);
        return [fresh];
      }
      if (activeSessionId === id) {
        setActiveSessionId(remaining[0].id);
      }
      if (user?.id) {
        safeSetStorageItem(
          sessionsStorageKey,
          remaining.filter((s) => s.messages.length > 0)
        );
      }
      return remaining;
    });
    deleteChatSessionFromFirebase(id).catch(() => {});
  };

  const requestAiReply = async (targetSessionId: string, turns: ConversationTurn[]) => {
    setLoading(true);
    setErrorState(null);
    try {
      const aiText = await getGeminiConversationResponse(turns, language, viewMode);
      const aiMsg: ChatMessage = {
        id: Date.now().toString() + Math.random().toString(36).substring(7),
        role: 'ai',
        text: aiText,
        timestamp: new Date(),
      };
      setSessions((prev) => {
        let updatedTarget: DoubtSession | undefined;
        const next = prev.map((s) => {
          if (s.id !== targetSessionId) return s;
          updatedTarget = {
            ...s,
            updatedAt: Date.now(),
            messages: [...s.messages, aiMsg],
          };
          return updatedTarget;
        });
        persistSessions(next, updatedTarget);
        return next;
      });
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
    if (!trimmed || loading || !activeSession) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString() + Math.random().toString(36).substring(7),
      role: 'user',
      text: trimmed,
      timestamp: new Date(),
    };

    const targetId = activeSession.id;
    const nextMessages = [...activeSession.messages, userMsg];
    const nextTitle =
      activeSession.messages.length === 0 ? trimmed.slice(0, 64) : activeSession.title;

    setSessions((prev) => {
      let updatedTarget: DoubtSession | undefined;
      const next = prev.map((s) => {
        if (s.id !== targetId) return s;
        updatedTarget = {
          ...s,
          title: nextTitle,
          updatedAt: Date.now(),
          messages: nextMessages,
        };
        return updatedTarget;
      });
      persistSessions(next, updatedTarget);
      return next;
    });

    setInput('');

    const turns: ConversationTurn[] = nextMessages.slice(-14).map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: m.text,
    }));

    await requestAiReply(targetId, turns);
  };

  const handleRetry = async () => {
    if (!errorState || loading || !activeSession) return;
    await requestAiReply(activeSession.id, errorState.failedHistory);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendPrompt(input);
  };

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sessions.filter((s) => s.messages.length > 0 || s.id === activeSessionId);
    if (!q) return list;
    return list.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.text.toLowerCase().includes(q))
    );
  }, [sessions, searchQuery, activeSessionId]);

  const theme = STUDY_THEMES[themeId];
  const starters = [t.doubtStarter1, t.doubtStarter2, t.doubtStarter3, t.doubtStarter4];

  const historySidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-black/[0.08]">
      <div className="p-3.5 border-b border-black/[0.06] flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
          <History className="w-4 h-4" aria-hidden="true" />
          <span>{isHindi ? 'चैट इतिहास' : 'Chat History'}</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-black"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isHindi ? 'नई चैट' : 'New'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileHistoryOpen(false)}
            aria-label={isHindi ? 'बंद करें' : 'Close chat history'}
            className="lg:hidden p-1.5 rounded-lg bg-paper text-ink"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="p-2.5 border-b border-black/[0.06]">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isHindi ? 'पिछली चैट खोजें...' : 'Search conversations...'}
            aria-label={isHindi ? 'पिछली चैट खोजें' : 'Search conversations'}
            className="w-full pl-8 pr-3 py-2 text-xs bg-paper border border-black/[0.08] rounded-xl text-ink placeholder:text-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filteredSessions.map((s) => {
          const isCurrent = s.id === activeSession?.id;
          return (
            <div
              key={s.id}
              className={`rounded-xl border transition-colors ${
                isCurrent
                  ? 'bg-ink text-white border-ink'
                  : 'bg-paper/60 hover:bg-paper text-ink border-black/[0.06]'
              }`}
            >
              <div className="flex items-start gap-1.5 p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSessionId(s.id);
                    setErrorState(null);
                    setMobileHistoryOpen(false);
                  }}
                  className="flex-1 text-left min-w-0 space-y-1"
                >
                  <p
                    className={`text-xs font-semibold line-clamp-2 leading-snug ${
                      isCurrent ? 'text-white' : 'text-ink'
                    }`}
                  >
                    {s.messages.length === 0
                      ? isHindi
                        ? 'नई डाउट बातचीत'
                        : 'New Doubt Session'
                      : s.title}
                  </p>
                  <div
                    className={`flex items-center gap-1 text-[11px] font-mono ${
                      isCurrent ? 'text-white/70' : 'text-slate-500'
                    }`}
                  >
                    <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{formatSessionTime(s.updatedAt, isHindi)}</span>
                  </div>
                </button>
                {s.messages.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSession(s.id);
                    }}
                    aria-label={isHindi ? 'चैट हटाएं' : 'Delete chat'}
                    className={`p-1.5 rounded-lg shrink-0 ${
                      isCurrent
                        ? 'text-white/70 hover:text-white hover:bg-white/10'
                        : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-white relative">
      {/* Persistent Desktop Chat History Sidebar (264px) */}
      <aside
        aria-label={isHindi ? 'चैट इतिहास' : 'Chat history'}
        className="hidden lg:block w-[264px] shrink-0 h-full"
      >
        {historySidebarContent}
      </aside>

      {/* Mobile Slide-Over History Drawer */}
      {mobileHistoryOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileHistoryOpen(false)}
        >
          <div className="w-[86vw] max-w-[310px] h-full" onClick={(e) => e.stopPropagation()}>
            {historySidebarContent}
          </div>
        </div>
      )}

      {/* Main Themed Chat Workspace */}
      <div className={`flex-1 min-w-0 flex flex-col min-h-0 transition-colors ${theme.canvasClass}`}>
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-black/[0.08] flex flex-wrap justify-between items-center gap-3 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl bg-ink flex items-center justify-center text-white shrink-0"
              aria-hidden="true"
            >
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-ink truncate">
                {t.doubtTitle}
              </h1>
              <p className="text-xs text-slate-600 truncate">
                {isHindi
                  ? 'व्यक्तिगत क्लाउड चैट इतिहास · 5 थीम व इंटरैक्टिव उत्तर शैली'
                  : 'Private per-account history · 5 study themes & interactive answer styles'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-ink bg-paper border border-black/10 px-3 py-2 min-h-[38px] rounded-xl"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHindi ? 'इतिहास' : 'History'}</span>
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-ink hover:bg-black px-3.5 py-2 min-h-[38px] rounded-xl transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.doubtNewChat}</span>
            </button>
          </div>
        </div>

        {/* 5 Themes + 4 Display Style Controls */}
        <div className="px-3 sm:px-5 py-2.5 border-b border-black/[0.06] bg-paper/70 shrink-0">
          <StudyThemeBar
            themeId={themeId}
            onThemeChange={setThemeId}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            language={language}
            showViewModes={true}
          />
        </div>

        {/* Messages Feed */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center max-w-2xl mx-auto py-6 space-y-5">
              <div
                className={`w-14 h-14 rounded-2xl border flex items-center justify-center ${theme.surfaceClass}`}
                aria-hidden="true"
              >
                <Sparkles className="w-7 h-7" />
              </div>
              <div className="space-y-1.5">
                <h2 className={`text-xl sm:text-2xl font-semibold ${theme.titleClass}`}>
                  {t.doubtEmptyTitle}
                </h2>
                <p className={`text-sm max-w-lg mx-auto ${theme.mutedClass}`}>
                  {t.doubtEmptySub}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full pt-1">
                {starters.map((promptText, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendPrompt(promptText)}
                    className={`text-left p-3.5 rounded-xl border text-sm font-medium transition-colors ${theme.surfaceClass} hover:opacity-90`}
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-4">
              {messages.map((msg, idx) => {
                const citations = msg.role === 'ai' ? extractCitations(msg.text) : [];
                const prevQuestion =
                  idx > 0 && messages[idx - 1]?.role === 'user'
                    ? messages[idx - 1].text
                    : undefined;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[82%] p-4 sm:p-5 rounded-2xl ${
                        msg.role === 'user'
                          ? `${theme.userBubbleClass} rounded-tr-sm`
                          : `${theme.aiBubbleClass} rounded-tl-sm`
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="text-base font-medium leading-relaxed whitespace-pre-line">
                          {msg.text}
                        </p>
                      ) : (
                        <div className="space-y-3">
                          <MathMarkdown
                            content={msg.text}
                            className={themeId === 'dark' ? 'text-zinc-100' : ''}
                          />

                          {citations.length > 0 && (
                            <div
                              className="flex flex-wrap items-center gap-1.5 pt-1"
                              aria-label={t.doubtNcertRef}
                            >
                              {citations.map((cite) => (
                                <span
                                  key={cite}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold ${theme.accentCardClass}`}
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
                        className={`text-[11px] font-mono mt-2 block opacity-75 ${
                          msg.role === 'user' ? 'text-right' : 'text-left'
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
              <div
                className={`px-5 py-3.5 rounded-2xl rounded-tl-sm flex items-center gap-3 ${theme.aiBubbleClass}`}
              >
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span className="text-xs font-semibold">{t.doubtThinking}</span>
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
                  onClick={() => void handleRetry()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-red-700 text-white text-xs font-semibold hover:bg-red-800 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isHindi ? 'पुनः प्रयास करें' : 'Retry'}</span>
                </button>
              )}
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Input Composer */}
        <div className="p-3 sm:p-4 bg-white border-t border-black/[0.08] shrink-0">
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
              className="flex-1 bg-paper border border-black/15 rounded-xl px-4 py-3 min-h-[48px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-ink text-base text-ink placeholder:text-slate-500 transition-all"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={t.doubtSend}
              className="bg-ink text-white px-5 sm:px-6 min-h-[48px] rounded-xl font-semibold text-sm hover:bg-black active:scale-95 disabled:opacity-50 transition-all inline-flex items-center justify-center gap-2 shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.doubtSend}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
