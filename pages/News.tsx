import React, { useState, useEffect, useRef } from 'react';
import { NewsItem, NewsCategory } from '../types';
import { fetchNews, fetchFullNewsStory } from '../services/geminiService';
import { getNewsFromFirebase } from '../services/firestoreSync';
import { streamGoogleNews, GroundingSource } from '../services/newsStreamingService';
import { getRelevantNewsImage } from '../services/newsImageMatcher';
import { useAppContext } from '../App';
import ReactMarkdown from 'react-markdown';
import DOMPurify from 'dompurify';
import { 
  Newspaper, RefreshCw, X, ArrowRight, Clock, Globe, 
  ExternalLink, Sparkles, CheckCircle2, Bookmark, BookmarkCheck, Share2, 
  BookOpen, ShieldCheck, Database, Radio, Volume2, VolumeX,
  Search, TrendingUp, SlidersHorizontal, Flame, Play, Square
} from 'lucide-react';

const CATEGORIES: { id: NewsCategory | 'All', labelEn: string, labelHi: string, emoji: string }[] = [
  { id: 'All', labelEn: 'All Feed', labelHi: 'सभी समाचार', emoji: '🌐' },
  { id: 'National', labelEn: 'India', labelHi: 'भारत (राष्ट्रीय)', emoji: '🇮🇳' },
  { id: 'Technology', labelEn: 'Tech & AI', labelHi: 'प्रौद्योगिकी एवं AI', emoji: '💻' },
  { id: 'Economy', labelEn: 'Economy', labelHi: 'अर्थव्यवस्था', emoji: '💹' },
  { id: 'Health', labelEn: 'Science & Health', labelHi: 'विज्ञान एवं स्वास्थ्य', emoji: '🏥' },
  { id: 'International', labelEn: 'World', labelHi: 'विश्व (अंतर्राष्ट्रीय)', emoji: '🌍' },
  { id: 'Politics', labelEn: 'Policy & Governance', labelHi: 'नीति एवं शासन', emoji: '🏛️' },
  { id: 'Sports', labelEn: 'Sports', labelHi: 'खेल जगत', emoji: '🏀' },
];

const STREAMING_TOPIC_PRESETS = [
  { id: 'isro', labelEn: '🚀 ISRO & Space Exploration', labelHi: '🚀 इसरो एवं अंतरिक्ष मिशन', query: 'ISRO Gaganyaan Chandrayaan space missions and satellite launches' },
  { id: 'ai', labelEn: '🤖 Generative AI & Deep Tech', labelHi: '🤖 जेनेरेटिव एआई एवं डीप टेक', query: 'Latest breakthroughs in Generative AI, Google Gemini, humanoid robotics and semiconductors' },
  { id: 'upsc', labelEn: '📚 UPSC & Competitive Exam Prep', labelHi: '📚 यूपीएससी एवं राष्ट्रीय परीक्षा अपडेट', query: 'Current affairs and national policy announcements for UPSC, state PSC and competitive exams' },
  { id: 'economy', labelEn: '📈 Indian Economy & RBI Directives', labelHi: '📈 भारतीय अर्थव्यवस्था एवं आरबीआई', query: 'Indian economic growth, RBI monetary policy, trade corridors and budget developments' },
  { id: 'science', labelEn: '🧬 Scientific Research & Health', labelHi: '🧬 वैज्ञानिक अनुसंधान एवं स्वास्थ्य', query: 'Breakthrough medical research, clean energy fusion, and biotechnology updates' },
];

const LOADING_STATUS_EN = [
  "Consulting verified Google real-time search wires...",
  "Grounding facts against authoritative governmental and scientific publications...",
  "Synthesizing curriculum impact and syllabus takeaways...",
  "Formatting bilingual scholarly briefing...",
  "Syncing permanent record to Firebase Cloud..."
];

const LOADING_STATUS_HI = [
  "गूगल सर्च एवं वास्तविक वायर डेटा से पुष्टि की जा रही है...",
  "सरकारी एवं वैज्ञानिक पोर्टलों से साक्ष्य सत्यापित हो रहे हैं...",
  "पाठ्यक्रम और प्रतियोगी परीक्षा के लिए मुख्य बिंदु तैयार हो रहे हैं...",
  "हिंदी एवं अंग्रेजी में प्रामाणिक विश्लेषण तैयार हो रहा है...",
  "क्लाउड फायरबेस में स्थायी रूप से सहेजा जा रहा है..."
];

export const News: React.FC = () => {
  const { language, t } = useAppContext();
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [filter, setFilter] = useState<NewsCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  // Google AI Direct Live Streaming Wire State
  const [showLiveStreamPanel, setShowLiveStreamPanel] = useState(false);
  const [streamingActive, setStreamingActive] = useState(false);
  const [streamTopicQuery, setStreamTopicQuery] = useState('ISRO Gaganyaan Chandrayaan space missions and satellite launches');
  const [streamedText, setStreamedText] = useState('');
  const [streamSources, setStreamSources] = useState<GroundingSource[]>([]);
  const streamAbortRef = useRef<boolean>(false);

  // Audio speech narration state
  const [playingNewsId, setPlayingNewsId] = useState<string | null>(null);

  // Modal State
  const [selectedStory, setSelectedStory] = useState<NewsItem | null>(null);
  const [fullStoryContent, setFullStoryContent] = useState<string>('');
  const [loadingStory, setLoadingStory] = useState(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const [modalTab, setModalTab] = useState<'ai' | 'web'>('ai');

  const isHindi = language === 'hi';

  useEffect(() => {
    // Load local bookmarks
    try {
      const saved = localStorage.getItem('edusphere_news_bookmarks');
      if (saved) setBookmarkedIds(new Set(JSON.parse(saved)));
    } catch {}

    loadNewsFeed(false);

    // Listen for background automation events
    const handleAutoUpdate = () => {
      loadNewsFeed(false);
    };
    window.addEventListener('edusphere_automation_tick', handleAutoUpdate);
    return () => {
      window.removeEventListener('edusphere_automation_tick', handleAutoUpdate);
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, [language]);

  useEffect(() => {
    let interval: any;
    if (loadingStory) {
      interval = setInterval(() => {
        setStatusIndex(prev => (prev + 1) % LOADING_STATUS_EN.length);
      }, 1600);
    }
    return () => clearInterval(interval);
  }, [loadingStory]);

  const loadNewsFeed = async (forceRefresh: boolean = false) => {
    setLoading(true);
    try {
      if (!forceRefresh) {
        const firestoreNews = await getNewsFromFirebase(50);
        if (firestoreNews && firestoreNews.length > 0) {
          setNewsItems(firestoreNews);
          setLoading(false);
          return;
        }
      }

      const news = await fetchNews(language, forceRefresh);
      setNewsItems(news);
    } catch (e) {
      console.error("Error loading news feed:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    loadNewsFeed(true);
  };

  // Google Direct AI Live Streaming Wire
  const startLiveNewsStream = async (queryToStream?: string) => {
    const targetTopic = queryToStream || streamTopicQuery;
    setShowLiveStreamPanel(true);
    setStreamingActive(true);
    setStreamedText('');
    setStreamSources([]);
    streamAbortRef.current = false;

    try {
      await streamGoogleNews(
        targetTopic,
        isHindi ? 'hi' : 'en',
        (accumulated, sources) => {
          if (!streamAbortRef.current) {
            setStreamedText(accumulated);
            if (sources && sources.length > 0) {
              setStreamSources(sources);
            }
          }
        }
      );
    } catch (streamErr) {
      console.error('Google Live News Streaming error:', streamErr);
    } finally {
      setStreamingActive(false);
    }
  };

  const stopLiveNewsStream = () => {
    streamAbortRef.current = true;
    setStreamingActive(false);
  };

  // Audio Speech Synthesis for News
  const toggleSpeech = (e: React.MouseEvent, item: NewsItem) => {
    e.stopPropagation();
    if (!window.speechSynthesis) return;

    if (playingNewsId === item.id) {
      window.speechSynthesis.cancel();
      setPlayingNewsId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const titleToRead = (isHindi && item.titleHi) ? item.titleHi : item.title;
    const summaryToRead = (isHindi && item.summaryHi) ? item.summaryHi : item.summary;
    const utterance = new SpeechSynthesisUtterance(`${titleToRead}. ${summaryToRead}`);
    utterance.lang = isHindi ? 'hi-IN' : 'en-US';
    utterance.rate = 0.95;

    utterance.onend = () => setPlayingNewsId(null);
    utterance.onerror = () => setPlayingNewsId(null);

    window.speechSynthesis.speak(utterance);
    setPlayingNewsId(item.id);
  };

  // Bookmark Toggle
  const toggleBookmark = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const next = new Set(bookmarkedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setBookmarkedIds(next);
    try {
      localStorage.setItem('edusphere_news_bookmarks', JSON.stringify(Array.from(next)));
    } catch {}
  };

  const openFullStory = async (news: NewsItem) => {
    setSelectedStory(news);
    setModalTab('ai');
    setLoadingStory(true);
    setFullStoryContent('');
    setStatusIndex(0);

    const targetTitle = (isHindi && news.titleHi) ? news.titleHi : news.title;
    try {
      const content = await fetchFullNewsStory(targetTitle, language);
      setFullStoryContent(content);
    } catch (error) {
      setFullStoryContent(
        `<div class="p-6 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl font-medium">
          ${isHindi ? 'AI रिपोर्ट तैयार करने में विलंब हुआ। कृपया नीचे दिए गए स्रोत लिंक पर क्लिक करके मूल समाचार देखें।' : 'AI deep-dive report unavailable. Please use the source link below to read the original article.'}
        </div>`
      );
    } finally {
      setLoadingStory(false);
    }
  };

  const handleShare = (e: React.MouseEvent, item: NewsItem) => {
    e.stopPropagation();
    const shareUrl = item.url && item.url.startsWith('http') ? item.url : window.location.href;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${item.title}\n${shareUrl}`);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2500);
    }
  };

  // Filter and search
  const filteredNews = newsItems.filter(item => {
    const matchesCategory = filter === 'All' || item.category === filter;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return matchesCategory;
    const combined = `${item.title} ${item.titleHi || ''} ${item.summary} ${item.summaryHi || ''} ${item.category}`.toLowerCase();
    return matchesCategory && combined.includes(query);
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-7xl mx-auto pb-24 px-3 sm:px-6">
      
      {/* Top Portal Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-50/70 rounded-full blur-3xl -z-10 pointer-events-none" />
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-indigo-800 text-white flex items-center justify-center shadow-lg shadow-indigo-200 shrink-0">
              <Newspaper className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-indigo-600" />
                  {isHindi ? 'सत्यापित लाइव समाचार डेस्क' : 'Verified Live Wire Desk'}
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <Database className="w-3 h-3 text-emerald-600" />
                  {isHindi ? 'स्थायी क्लाउड सिंक' : 'Permanent Cloud Synced'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
                {isHindi ? t.newsHeadline || 'वैश्विक एवं शैक्षिक समाचार डेस्क' : t.newsHeadline || 'Global & Educational News Desk'}
              </h1>
              <p className="text-slate-500 font-medium text-xs sm:text-sm mt-1 max-w-2xl">
                {isHindi 
                  ? 'गूगल डायरेक्ट एआई लाइव स्ट्रीमिंग, विषय-सटीक छवियां, एवं प्रतियोगी परीक्षा विश्लेषण।' 
                  : 'Direct Google AI live news streaming, topic-accurate verified imagery, and curriculum analysis.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            {/* Direct Google AI Streaming Trigger */}
            <button
              onClick={() => {
                setShowLiveStreamPanel(true);
                if (!streamingActive && !streamedText) {
                  startLiveNewsStream();
                }
              }}
              className="flex-1 md:flex-initial bg-gradient-to-r from-red-600 via-rose-600 to-indigo-600 hover:opacity-95 active:scale-95 text-white px-4 py-3 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-rose-200 transition-all"
            >
              <Radio className="w-4 h-4 animate-pulse text-white" />
              <span>{isHindi ? '🔴 गूगल डायरेक्ट AI लाइव स्ट्रीम' : '🔴 Google AI Direct Live Stream'}</span>
            </button>

            <button
              onClick={handleRefresh}
              disabled={loading}
              className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 active:scale-95 px-4 py-3 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? (isHindi ? 'ताज़ा हो रहा है...' : 'Syncing...') : (isHindi ? 'ताज़ा करें' : 'Refresh News')}
            </button>
          </div>
        </div>

        {/* Live Search & Filter Bar */}
        <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isHindi ? 'समाचार खोजें (शीर्षक, विषय, कीवर्ड)...' : 'Search news headlines, topics, keywords...'}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 no-scrollbar">
            {CATEGORIES.map((cat) => {
              const label = isHindi ? cat.labelHi : cat.labelEn;
              const isSelected = filter === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setFilter(cat.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${
                    isSelected 
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm' 
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 🔴 GOOGLE AI DIRECT LIVE NEWS STREAMING TERMINAL */}
      {showLiveStreamPanel && (
        <div className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-300">
          <div className="absolute top-0 right-0 w-96 h-96 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

          {/* Terminal Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center">
                <Radio className={`w-5 h-5 ${streamingActive ? 'animate-ping' : ''}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-xs font-black tracking-widest uppercase text-red-400">
                    {streamingActive 
                      ? (isHindi ? 'गूगल AI लाइव वायर सक्रिय' : 'LIVE WIRE STREAMING ACTIVE') 
                      : (isHindi ? 'गूगल AI लाइव समाचार वायर' : 'GOOGLE AI LIVE NEWS WIRE')}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">
                  {isHindi ? 'प्रत्यक्ष गूगल लाइव समाचार एवं विश्लेषण' : 'Direct Google Real-Time Educational Wire'}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {streamingActive ? (
                <button
                  onClick={stopLiveNewsStream}
                  className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-all"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{isHindi ? 'रोकें' : 'Stop Stream'}</span>
                </button>
              ) : (
                <button
                  onClick={() => startLiveNewsStream()}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-indigo-900"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isHindi ? 'स्ट्रीम प्रारंभ करें' : 'Start Live Stream'}</span>
                </button>
              )}

              <button
                onClick={() => setShowLiveStreamPanel(false)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all"
                title={isHindi ? 'पैनल बंद करें' : 'Close Panel'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Topic Switcher Chips */}
          <div className="py-4 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              {isHindi ? 'विषय चुनें:' : 'Select Topic:'}
            </span>
            {STREAMING_TOPIC_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => {
                  setStreamTopicQuery(preset.query);
                  startLiveNewsStream(preset.query);
                }}
                disabled={streamingActive}
                className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 hover:text-white px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all disabled:opacity-50"
              >
                {isHindi ? preset.labelHi : preset.labelEn}
              </button>
            ))}
          </div>

          {/* Stream Output Window */}
          <div className="bg-slate-900/90 rounded-2xl p-5 sm:p-6 border border-slate-800 font-sans min-h-[160px] max-h-[460px] overflow-y-auto">
            {streamedText ? (
              <div className="space-y-4">
                <div className="prose prose-invert prose-sm sm:prose-base max-w-none text-slate-100 leading-relaxed">
                  <ReactMarkdown>{streamedText}</ReactMarkdown>
                </div>
                {streamingActive && (
                  <span className="inline-block w-2.5 h-4 bg-indigo-400 animate-pulse ml-1 align-middle" />
                )}
              </div>
            ) : streamingActive ? (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                <Radio className="w-8 h-8 text-red-500 animate-spin" />
                <p className="text-sm font-bold text-slate-200">
                  {isHindi ? 'गूगल सर्च ग्राउंडिंग से लाइव वायर जोड़ा जा रहा है...' : 'Connecting live Google Search wire feed...'}
                </p>
                <p className="text-xs text-slate-400">
                  {isHindi ? 'सत्यापित स्रोतों से नवीनतम समाचार प्राप्त हो रहे हैं' : 'Fetching verified live educational developments...'}
                </p>
              </div>
            ) : (
              <div className="text-center py-8 text-slate-400 text-xs sm:text-sm">
                {isHindi 
                  ? 'ऊपर दिए गए किसी भी विषय पर क्लिक करें या "स्ट्रीम प्रारंभ करें" दबाएं।' 
                  : 'Select any topic above or click "Start Live Stream" to begin direct Google AI broadcasting.'}
              </div>
            )}
          </div>

          {/* Grounded Web Sources */}
          {streamSources.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-indigo-400" />
                {isHindi ? 'गूगल द्वारा सत्यापित स्रोत:' : 'Grounded Google Sources:'}
              </span>
              {streamSources.map((src, idx) => (
                <a
                  key={idx}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-slate-900 hover:bg-slate-800 border border-slate-700/60 text-indigo-300 hover:text-white px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-all"
                >
                  <span className="truncate max-w-[160px]">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && newsItems.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((k) => (
            <div key={k} className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm animate-pulse space-y-4">
              <div className="h-48 bg-slate-200 rounded-2xl w-full" />
              <div className="h-5 bg-slate-200 rounded w-3/4" />
              <div className="h-4 bg-slate-100 rounded w-full" />
              <div className="h-4 bg-slate-100 rounded w-5/6" />
            </div>
          ))}
        </div>
      )}

      {/* Empty Search Result State */}
      {!loading && filteredNews.length === 0 && (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 shadow-sm space-y-3">
          <Newspaper className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-slate-800">
            {isHindi ? 'कोई समाचार नहीं मिला' : 'No news articles found'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            {isHindi ? 'कृपया दूसरा कीवर्ड खोजें या श्रेणी बदलें।' : 'Try searching for a different keyword or reset your category filter.'}
          </p>
          <button
            onClick={() => { setSearchQuery(''); setFilter('All'); }}
            className="mt-2 bg-indigo-600 text-white font-bold text-xs px-4 py-2 rounded-xl"
          >
            {isHindi ? 'सभी समाचार देखें' : 'View All Articles'}
          </button>
        </div>
      )}

      {/* News Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {filteredNews.map((news, idx) => {
          const displayTitle = (isHindi && news.titleHi) ? news.titleHi : news.title;
          const displaySummary = (isHindi && news.summaryHi) ? news.summaryHi : news.summary;
          const displaySource = news.sourceName || 'Verified Wire / PIB';
          const isFeatured = idx === 0 && filter === 'All' && !searchQuery;
          const isBookmarked = bookmarkedIds.has(news.id);
          const isSpeaking = playingNewsId === news.id;

          // Topic-relevant image resolution with fallback guarantee
          const resolvedImageUrl = news.imageUrl && news.imageUrl.startsWith('http') && !news.imageUrl.includes('picsum')
            ? news.imageUrl
            : getRelevantNewsImage(displayTitle, news.category, displaySummary, idx);

          return (
            <article
              key={news.id || idx}
              onClick={() => openFullStory(news)}
              className={`bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group cursor-pointer hover:-translate-y-1 relative ${
                isFeatured ? 'md:col-span-2 lg:col-span-2 md:flex-row' : ''
              }`}
            >
              {/* Image Thumbnail with Topic-relevant Fallback */}
              <div className={`relative overflow-hidden bg-slate-100 ${isFeatured ? 'md:w-1/2 h-64 md:h-auto' : 'h-52'}`}>
                <img
                  src={resolvedImageUrl}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src = getRelevantNewsImage(displayTitle, news.category, displaySummary, idx + 1);
                  }}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-80" />
                
                {/* Category & Source Badges */}
                <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                  <span className="bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1 rounded-full border border-white/20 flex items-center gap-1">
                    <Globe className="w-3 h-3 text-indigo-400" />
                    {news.category}
                  </span>
                </div>

                {/* Audio Reader & Bookmark Buttons on Image Top Right */}
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <button
                    onClick={(e) => toggleSpeech(e, news)}
                    className={`p-2 rounded-full backdrop-blur-md transition-all text-xs shadow-sm ${
                      isSpeaking 
                        ? 'bg-amber-500 text-white animate-pulse' 
                        : 'bg-black/50 text-white hover:bg-black/80'
                    }`}
                    title={isHindi ? 'समाचार सुनें' : 'Listen to Audio'}
                  >
                    {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    onClick={(e) => toggleBookmark(e, news.id)}
                    className={`p-2 rounded-full backdrop-blur-md transition-all text-xs shadow-sm ${
                      isBookmarked 
                        ? 'bg-indigo-600 text-white' 
                        : 'bg-black/50 text-white hover:bg-black/80'
                    }`}
                    title={isHindi ? 'बुकमार्क करें' : 'Bookmark'}
                  >
                    {isBookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Verified Source on Image bottom */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white/90 text-xs">
                  <span className="bg-indigo-900/90 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border border-indigo-400/30">
                    <ShieldCheck className="w-3 h-3 text-indigo-300" />
                    {displaySource}
                  </span>
                  <span className="text-[10px] font-medium text-slate-200 flex items-center gap-1 bg-black/40 px-2 py-0.5 rounded">
                    <Clock className="w-3 h-3" />
                    {news.date || 'Today'}
                  </span>
                </div>
              </div>

              {/* Text Content */}
              <div className={`p-6 flex-1 flex flex-col justify-between ${isFeatured ? 'md:w-1/2 p-8' : ''}`}>
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 mb-2">
                    <span className="text-indigo-600 font-bold uppercase tracking-wider flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-500" />
                      {isHindi ? 'शैक्षिक विश्लेषण' : 'Curriculum Briefing'}
                    </span>
                    <span>3 {isHindi ? 'मिनट पठन' : 'min read'}</span>
                  </div>

                  <h2 className={`font-black text-slate-900 leading-snug group-hover:text-indigo-600 transition-colors mb-3 ${
                    isFeatured ? 'text-2xl sm:text-3xl' : 'text-lg line-clamp-2'
                  }`}>
                    {displayTitle}
                  </h2>

                  <p className={`text-slate-600 leading-relaxed font-normal ${
                    isFeatured ? 'text-sm sm:text-base line-clamp-4 mb-4' : 'text-xs sm:text-sm line-clamp-3 mb-4'
                  }`}>
                    {displaySummary}
                  </p>

                  {/* Key Takeaways Preview */}
                  {news.takeaways && news.takeaways.length > 0 && (
                    <div className="mb-4 bg-slate-50 p-2.5 rounded-xl border border-slate-100 hidden sm:block">
                      <p className="text-[10px] font-bold uppercase text-slate-500 tracking-wider mb-1 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        {isHindi ? 'मुख्य बिंदु' : 'Key Point'}
                      </p>
                      <p className="text-xs text-slate-700 font-medium line-clamp-1">
                        {((isHindi && news.takeawaysHi?.[0]) ? news.takeawaysHi[0] : news.takeaways[0])}
                      </p>
                    </div>
                  )}
                </div>

                {/* Card Action Bar */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2 mt-auto">
                  {/* Real Web Source Link */}
                  {news.url && news.url.startsWith('http') ? (
                    <a
                      href={news.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:text-indigo-600 transition-colors group/link py-1"
                      title={isHindi ? 'मूल आधिकारिक वेबसाइट खोलें' : 'Open official source website'}
                    >
                      <Globe className="w-3.5 h-3.5 text-indigo-500 group-hover/link:text-indigo-600" />
                      <span className="underline underline-offset-2 truncate max-w-[120px] sm:max-w-none">{displaySource}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-400 font-medium truncate max-w-[120px]">
                      {displaySource}
                    </span>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => handleShare(e, news)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all text-xs"
                      title={isHindi ? 'लिंक कॉपी करें' : 'Share link'}
                    >
                      {copiedId === news.id ? (
                        <span className="text-[10px] text-emerald-600 font-bold">{isHindi ? 'कॉपी!' : 'Copied!'}</span>
                      ) : (
                        <Share2 className="w-4 h-4" />
                      )}
                    </button>
                    
                    <button className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-600 font-bold text-xs flex items-center gap-1 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <span>{isHindi ? 'पढ़ें' : 'Read'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Full Story Professional Modal */}
      {selectedStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-hidden relative flex flex-col shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-300">
            
            {/* Modal Header Bar */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase tracking-wider">
                  {selectedStory.category}
                </span>
                <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                  {selectedStory.date || 'Today'}
                </span>
              </div>

              {/* View Switcher Tabs: AI Summary vs Web Source */}
              <div className="flex items-center bg-slate-200/80 rounded-xl p-1 gap-1">
                <button
                  onClick={() => setModalTab('ai')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    modalTab === 'ai' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  {isHindi ? 'AI सारांश' : 'AI Summary'}
                </button>
                {selectedStory.url && selectedStory.url.startsWith('http') && (
                  <button
                    onClick={() => setModalTab('web')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      modalTab === 'web' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 text-sky-500" />
                    {isHindi ? 'वेब स्रोत' : 'Web Source'}
                  </button>
                )}
              </div>

              <button
                onClick={() => setSelectedStory(null)}
                className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-200 rounded-xl transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto flex-1 p-6 sm:p-8 space-y-6">
              {modalTab === 'web' && selectedStory.url ? (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-100 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-800 flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-indigo-600" />
                        {selectedStory.sourceName || 'Official News Outlet'}
                      </p>
                      <p className="text-slate-500 truncate max-w-lg mt-0.5">{selectedStory.url}</p>
                    </div>
                    <a
                      href={selectedStory.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-indigo-600 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 hover:bg-indigo-700 transition-all shrink-0"
                    >
                      <span>{isHindi ? 'नए टैब में खोलें' : 'Open in New Tab'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <iframe
                    src={selectedStory.url}
                    className="w-full h-[65vh] rounded-2xl border border-slate-200 bg-white"
                    title={selectedStory.title}
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                  />
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Banner Image */}
                  <div className="w-full h-64 sm:h-80 rounded-2xl overflow-hidden relative shadow-sm border border-slate-200">
                    <img
                      src={selectedStory.imageUrl && selectedStory.imageUrl.startsWith('http') && !selectedStory.imageUrl.includes('picsum')
                        ? selectedStory.imageUrl
                        : getRelevantNewsImage(selectedStory.title, selectedStory.category, selectedStory.summary)}
                      alt={selectedStory.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = getRelevantNewsImage(selectedStory.title, selectedStory.category, selectedStory.summary, 1);
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 text-white">
                      <span className="text-[10px] uppercase font-bold tracking-widest bg-indigo-600 px-2.5 py-1 rounded-full inline-block mb-2">
                        {selectedStory.sourceName || 'Verified Source'}
                      </span>
                      <h1 className="text-xl sm:text-2xl font-black leading-snug">
                        {(isHindi && selectedStory.titleHi) ? selectedStory.titleHi : selectedStory.title}
                      </h1>
                    </div>
                  </div>

                  {/* Executive Summary Box */}
                  <div className="p-5 bg-indigo-50/70 rounded-2xl border border-indigo-100 text-indigo-950">
                    <h3 className="font-bold text-xs uppercase tracking-wider text-indigo-700 mb-1.5 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" />
                      {isHindi ? 'त्वरित सारांश (Executive Summary)' : 'Executive Summary'}
                    </h3>
                    <p className="text-sm leading-relaxed font-medium">
                      {(isHindi && selectedStory.summaryHi) ? selectedStory.summaryHi : selectedStory.summary}
                    </p>
                  </div>

                  {/* Key Takeaways Section */}
                  {selectedStory.takeaways && selectedStory.takeaways.length > 0 && (
                    <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200">
                      <h3 className="font-bold text-xs uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        {isHindi ? 'छात्रों एवं परीक्षा के लिए मुख्य बिंदु (Key Takeaways)' : 'Key Takeaways for Students & Exams'}
                      </h3>
                      <ul className="space-y-2">
                        {((isHindi && selectedStory.takeawaysHi?.length) ? selectedStory.takeawaysHi : selectedStory.takeaways).map((point, pIdx) => (
                          <li key={pIdx} className="text-xs sm:text-sm text-slate-700 flex items-start gap-2">
                            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                              {pIdx + 1}
                            </span>
                            <span className="leading-relaxed">{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Deep AI Editorial Analysis */}
                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      {isHindi ? 'विस्तृत AI संपादकीय विश्लेषण' : 'Detailed AI Editorial Analysis'}
                    </h3>

                    {loadingStory ? (
                      <div className="py-12 text-center space-y-3">
                        <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
                        <p className="font-bold text-sm text-slate-800">
                          {isHindi ? LOADING_STATUS_HI[statusIndex] : LOADING_STATUS_EN[statusIndex]}
                        </p>
                        <p className="text-xs text-slate-400">
                          {isHindi ? 'कृपया प्रतीक्षा करें, प्रामाणिक विश्लेषण तैयार किया जा रहा है...' : 'Generating factual context grounded in verified curriculum...'}
                        </p>
                      </div>
                    ) : (
                      <div
                        className="prose prose-slate max-w-none text-sm sm:text-base leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(fullStoryContent) }}
                      />
                    )}
                  </div>

                  {/* Footer with External Link */}
                  {selectedStory.url && (
                    <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-500">
                        {isHindi ? 'मूल प्रकाशक:' : 'Original Publisher:'} <strong className="text-slate-800">{selectedStory.sourceName || 'Press Wire'}</strong>
                      </div>
                      <a
                        href={selectedStory.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-slate-900 hover:bg-indigo-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5"
                      >
                        <span>{isHindi ? 'मूल समाचार वेबसाइट पर जाएं' : 'Visit Official News Website'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

