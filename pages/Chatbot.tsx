import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { ChatMessage, Language } from '../types';
import { 
  Send, Bot, Trash2, Loader2, Sparkles, Copy, Check, 
  Volume2, Paperclip, X, Search, ArrowUp, RefreshCw,
  Download, Globe, ChevronDown, CheckCircle2, Terminal,
  Mic, MicOff, Image as ImageIcon, History, Plus, MessageSquare, Clock,
  Maximize2, ExternalLink, HelpCircle
} from 'lucide-react';
import { performGlobalSearch, generateSpeech } from '../services/geminiService';
import { AVAILABLE_AI_MODELS, multiModelStreamChat, enterpriseTxt2Img, AIModelDefinition } from '../services/puterService';
import { saveChatSessionToFirebase, getChatSessionsFromFirebase, StoredChatSession } from '../services/firestoreSync';
import { useAppContext } from '../App';
import {
  scopedStorageKey,
  safeGetStorageItem,
  safeSetStorageItem,
  safeRemoveStorageItem,
  canonicalChatSessionId,
} from '../utils/safeStorage';

import { MathMarkdown } from '../components/MathMarkdown';

function isArrayGuard<T>(val: unknown): val is T[] {
  return Array.isArray(val);
}

/**
 * Enhanced Markdown + KaTeX Math Component
 */
const RichText: React.FC<{ text: string; isUser: boolean }> = ({ text, isUser }) => {
  if (isUser) {
    return <p className="whitespace-pre-wrap text-white text-[15px] leading-relaxed font-normal">{text}</p>;
  }

  return <MathMarkdown content={text} />;
};

export const Chatbot: React.FC = () => {
  const { user, language } = useAppContext();
  const location = useLocation();
  const uid = user?.id || 'anon';

  const chatStorageKey = scopedStorageKey('edusphere_chat_v2', uid);
  const currentSessionKey = scopedStorageKey('edusphere_current_session_id', uid);
  const allSessionsKey = scopedStorageKey('edusphere_all_chat_sessions', uid);

  const makeNewSessionId = useCallback(
    () => canonicalChatSessionId(uid, `session_${Date.now()}`),
    [uid]
  );

  // Current canonical session ID (scoped per user)
  const [currentSessionId, setCurrentSessionId] = useState<string>(() => {
    const saved = safeGetStorageItem<string>(currentSessionKey, '');
    return saved ? canonicalChatSessionId(uid, saved) : canonicalChatSessionId(uid, `session_${Date.now()}`);
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    safeGetStorageItem<ChatMessage[]>(chatStorageKey, [], isArrayGuard)
  );

  // Past Chat Sessions History (UID-scoped LocalStorage + synced to Firebase)
  const [chatSessions, setChatSessions] = useState<StoredChatSession[]>(() =>
    safeGetStorageItem<StoredChatSession[]>(allSessionsKey, [], isArrayGuard)
  );

  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModelId, setSelectedModelId] = useState<string>('gemini-quick-lite');
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastSavedSignatureRef = useRef<string>('');

  // Voice to Text State
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Image Generation Modal State
  const [showImageGenModal, setShowImageGenModal] = useState(false);
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageStyle, setImageStyle] = useState<'diagram' | 'photorealistic' | '3d-render' | 'artistic'>('diagram');
  const [imageAspectRatio, setImageAspectRatio] = useState<'1:1' | '16:9' | '4:3'>('1:1');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [activeLightboxUrl, setActiveLightboxUrl] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const currentModel = AVAILABLE_AI_MODELS.find(m => m.id === selectedModelId) || AVAILABLE_AI_MODELS[0];

  // Keep scroll smooth and persist lightweight local state during streaming
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  // Reset & rehydrate scoped chat state whenever active user switches
  useEffect(() => {
    const savedSessionId = safeGetStorageItem<string>(currentSessionKey, '');
    setCurrentSessionId(savedSessionId ? canonicalChatSessionId(uid, savedSessionId) : makeNewSessionId());
    setMessages(safeGetStorageItem<ChatMessage[]>(chatStorageKey, [], isArrayGuard));
    setChatSessions(safeGetStorageItem<StoredChatSession[]>(allSessionsKey, [], isArrayGuard));
    lastSavedSignatureRef.current = '';
    setConfirmClear(false);
  }, [uid, chatStorageKey, currentSessionKey, allSessionsKey, makeNewSessionId]);

  // Persist to UID-scoped localStorage & Firestore ONLY when streaming completes
  useEffect(() => {
    if (!user?.id) return;
    const canonicalId = canonicalChatSessionId(uid, currentSessionId);
    safeSetStorageItem(chatStorageKey, messages);
    safeSetStorageItem(currentSessionKey, canonicalId);

    if (isLoading || messages.length === 0) return;

    const lastMsg = messages[messages.length - 1];
    const signature = `${canonicalId}:${messages.length}:${lastMsg?.id || ''}:${lastMsg?.text?.length || 0}`;
    if (signature === lastSavedSignatureRef.current) return;

    const timer = setTimeout(() => {
      const firstUserMsg = messages.find(m => m.role === 'user')?.text || 'Study Session';
      const cleanTitle = firstUserMsg.slice(0, 36) + (firstUserMsg.length > 36 ? '...' : '');

      const sessionObj: StoredChatSession = {
        id: canonicalId,
        title: cleanTitle,
        updatedAt: Date.now(),
        model: currentModel.name,
        messages
      };

      setChatSessions(prev => {
        const filtered = prev.filter(s => canonicalChatSessionId(uid, s.id) !== canonicalId);
        const updated = [sessionObj, ...filtered];
        safeSetStorageItem(allSessionsKey, updated.slice(0, 30));
        return updated;
      });

      lastSavedSignatureRef.current = signature;
      saveChatSessionToFirebase(sessionObj).catch(() => {});
    }, 500);

    return () => clearTimeout(timer);
  }, [messages, isLoading, currentSessionId, currentModel.name, uid, user?.id, chatStorageKey, currentSessionKey, allSessionsKey]);

  // Load chat history from Firestore for active user (canonical IDs prevent duplicates)
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    getChatSessionsFromFirebase(20).then(sessions => {
      if (cancelled || !sessions || sessions.length === 0) return;
      setChatSessions(prev => {
        const mergedMap = new Map<string, StoredChatSession>();
        [...prev, ...sessions].forEach(s => {
          const cid = canonicalChatSessionId(uid, s.id);
          const existing = mergedMap.get(cid);
          if (!existing || (s.updatedAt || 0) >= (existing.updatedAt || 0)) {
            mergedMap.set(cid, { ...s, id: cid });
          }
        });
        const merged = Array.from(mergedMap.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        safeSetStorageItem(allSessionsKey, merged);
        return merged;
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [uid, user?.id, allSessionsKey]);

  // Adjust textarea height dynamically
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [input]);

  // Handle incoming query from location state if any
  useEffect(() => {
    if (location.state && (location.state as any).initialQuery) {
      const q = (location.state as any).initialQuery;
      setInput(q);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Speech Recognition (Voice to Text) Setup
  const toggleVoiceRecording = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setChatNotice(language === 'hi' 
        ? 'आपके ब्राउज़र में वॉइस रिकॉग्निशन समर्थित नहीं है। कृपया Chrome या Edge का उपयोग करें।' 
        : 'Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (isRecording) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language === 'hi' ? 'hi-IN' : 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInput(prev => (prev ? `${prev} ${transcript}` : transcript));
        }
        setIsRecording(false);
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.warn('Speech recognition start failed:', err);
      setIsRecording(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setChatNotice(language === 'hi' ? 'फ़ाइल का आकार 5MB से कम होना चाहिए।' : 'File size exceeds 5MB limit.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFileBase64(reader.result as string);
        setFileName(file.name);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearAttachment = () => {
    setFileBase64(null);
    setFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Start a fresh chat session
  const handleNewChat = () => {
    const newId = makeNewSessionId();
    setCurrentSessionId(newId);
    setMessages([]);
    safeRemoveStorageItem(chatStorageKey);
    safeSetStorageItem(currentSessionKey, newId);
    setShowHistoryDrawer(false);
  };

  // Switch to a past chat session and read its history
  const handleSelectPastSession = (session: StoredChatSession) => {
    const cid = canonicalChatSessionId(uid, session.id);
    setCurrentSessionId(cid);
    setMessages(session.messages || []);
    safeSetStorageItem(chatStorageKey, session.messages || []);
    safeSetStorageItem(currentSessionKey, cid);
    setShowHistoryDrawer(false);
  };

  // Visual Study Card Generator Handler
  const handleGenerateImage = async (promptOverride?: string) => {
    const promptToUse = (promptOverride || imagePrompt).trim();
    if (!promptToUse) return;
    setIsGeneratingImage(true);
    try {
      const imageUrl = await enterpriseTxt2Img(promptToUse, {
        style: imageStyle,
        aspectRatio: imageAspectRatio
      });

      if (imageUrl) {
        const imgMsg: ChatMessage = {
          id: `img-${Date.now()}`,
          role: 'ai',
          text: `**Visual Study Card (${imageStyle})** for: *"${promptToUse}"*\n\n*Aspect Ratio: ${imageAspectRatio} • Format: SVG Concept Card*`,
          timestamp: new Date(),
          attachmentUrl: imageUrl,
          attachmentType: 'image',
          model: 'EduSphere Visual Study Card Engine'
        };
        setMessages(prev => [...prev, imgMsg]);
        setShowImageGenModal(false);
        setImagePrompt('');
      } else {
        setChatNotice(language === 'hi' ? 'विज़ुअल स्टडी कार्ड बनाने में समस्या आई, कृपया पुनः प्रयास करें।' : 'Failed to create visual study card. Please try again.');
      }
    } catch (e) {
      console.error('Study card gen error:', e);
      setChatNotice(language === 'hi' ? 'विज़ुअल स्टडी कार्ड बनाने में समस्या आई।' : 'Could not generate visual study card.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Send Message with Full Multi-Turn History Reading Awareness
  const handleSend = async (overridePrompt?: string) => {
    const textToSend = overridePrompt || input;
    if ((!textToSend.trim() && !fileBase64) || isLoading) return;

    const userMessageId = `msg-${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMessageId,
      role: 'user',
      text: textToSend.trim(),
      timestamp: new Date(),
      attachmentType: fileBase64 ? 'image' : undefined,
      attachmentUrl: fileBase64 || undefined
    };

    // Check if user naturally asked for an image or diagram
    const lower = textToSend.toLowerCase().trim();
    const isImageRequest = 
      lower.startsWith('generate image') ||
      lower.startsWith('create image') ||
      lower.startsWith('draw a ') ||
      lower.startsWith('draw an ') ||
      lower.startsWith('make an image') ||
      lower.startsWith('show image of') ||
      lower.startsWith('show diagram of') ||
      lower.startsWith('generate diagram') ||
      lower.includes('चित्र बनाओ') ||
      lower.includes('आरेख बनाओ');

    if (isImageRequest && !fileBase64) {
      const subject = textToSend
        .replace(/^(generate image of|create image of|draw a diagram of|draw an |draw a |make an image of|show image of|show diagram of|generate diagram of|चित्र बनाओ|आरेख बनाओ)/i, '')
        .trim() || textToSend;

      setMessages(prev => [...prev, userMsg]);
      setInput('');
      setIsLoading(true);

      const aiMsgId = `ai-img-${Date.now()}`;
      setMessages(prev => [
        ...prev,
        {
          id: aiMsgId,
          role: 'ai',
          text: language === 'hi' 
            ? `🎨 "${subject}" का शैक्षणिक आरेख एवं वैज्ञानिक विश्लेषण तैयार किया जा रहा है...` 
            : `🎨 Synthesizing high-resolution educational visual & concept breakdown for: "${subject}"...`,
          timestamp: new Date(),
          model: 'Gemini Image / Diffusion Engine'
        }
      ]);

      try {
        const genImgUrl = await enterpriseTxt2Img(subject, { style: 'diagram', aspectRatio: '1:1' });
        
        // Also stream an educational scientific summary for the concept
        const teachPrompt = `Provide a structured educational conceptual breakdown of: "${subject}". Include: 1. Core Scientific Definition 2. Key Components/Mechanism 3. Important Exam/Practical Takeaway. ${language === 'hi' ? 'Explain in clear Hindi.' : 'Explain in English.'}`;
        
        await multiModelStreamChat(
          teachPrompt,
          currentModel.id,
          (accumulated: string) => {
            setMessages(prev =>
              prev.map(m => (m.id === aiMsgId ? {
                ...m,
                text: `🖼️ **Visual Concept:** *"${subject}"*\n\n${accumulated}`,
                attachmentUrl: genImgUrl || undefined,
                attachmentType: genImgUrl ? 'image' : undefined
              } : m))
            );
          }
        );
      } catch (err) {
        console.error('Image chat error:', err);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Construct conversation history from last messages so the AI can read past chats
    const pastContext = messages.map(m => ({
      role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
      content: m.text
    }));

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    const attachedImage = fileBase64;
    clearAttachment();
    setIsLoading(true);

    const aiMessageId = `ai-${Date.now()}`;
    const modelToUse = currentModel;

    // Create empty placeholder for streaming response
    setMessages(prev => [
      ...prev,
      {
        id: aiMessageId,
        role: 'ai',
        text: '',
        timestamp: new Date(),
        model: modelToUse.name
      }
    ]);

    try {
      if (searchMode) {
        // Grounded Web Search Flow
        const searchRes = await performGlobalSearch(textToSend, language);
        const text = searchRes.text || 'No detailed search results found.';
        const sources = (searchRes.citations || []).map(c => ({ title: c.title, url: c.uri }));
        setMessages(prev =>
          prev.map(m => (m.id === aiMessageId ? { ...m, text, sources, model: `${modelToUse.name} + Web Search` } : m))
        );
      } else {
        // Multi-Model Execution passing past conversation history so it reads last chats
        const langDirective = language === 'hi'
          ? '\n(उत्तर पूरी तरह से प्रामाणिक, उच्च स्तरीय हिंदी (Devanagari) में दें। वैज्ञानिक शब्दावली का हिंदी व अंग्रेजी रूप साथ रखें।)'
          : '';

        const fullPrompt = `${textToSend}${langDirective}`;

        await multiModelStreamChat(
          fullPrompt,
          modelToUse.id,
          (accumulatedChunk: string) => {
            setMessages(prev =>
              prev.map(m => (m.id === aiMessageId ? { ...m, text: accumulatedChunk } : m))
            );
          },
          attachedImage,
          pastContext
        );
      }
    } catch (err: any) {
      console.error('Chat error:', err);
      setMessages(prev =>
        prev.map(m =>
          m.id === aiMessageId
            ? { ...m, text: '⚠️ An error occurred while generating the answer. Please try switching models or re-sending.' }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleTTS = async (id: string, text: string) => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (speakingId === id) {
      window.speechSynthesis?.cancel();
      setSpeakingId(null);
      return;
    }

    setSpeakingId(id);
    try {
      const cleanText = text.replace(/```[\s\S]*?```/g, '').replace(/[#*_`]/g, '').trim().slice(0, 800);
      const audioUrl = await generateSpeech(cleanText, language);
      if (audioUrl) {
        const audio = new Audio(audioUrl);
        activeAudioRef.current = audio;
        audio.onended = () => {
          activeAudioRef.current = null;
          setSpeakingId(null);
        };
        audio.onerror = () => {
          activeAudioRef.current = null;
          fallbackBrowserTTS(cleanText);
        };
        await audio.play();
      } else {
        fallbackBrowserTTS(cleanText);
      }
    } catch {
      fallbackBrowserTTS(text.slice(0, 500));
    }
  };

  const fallbackBrowserTTS = (text: string) => {
    if (!('speechSynthesis' in window)) {
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'hi' ? 'hi-IN' : 'en-US';
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    window.speechSynthesis.speak(utterance);
  };

  const handleRegenerate = async (index: number) => {
    const prevUserMsg = messages.slice(0, index).reverse().find(m => m.role === 'user');
    if (prevUserMsg) {
      await handleSend(prevUserMsg.text);
    }
  };

  const handleClearHistory = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setChatNotice(
        language === 'hi'
          ? 'इतिहास साफ़ करने के लिए क्लियर बटन एक बार फिर दबाएं।'
          : 'Click Clear again to confirm clearing this chat session.'
      );
      return;
    }
    setMessages([]);
    safeRemoveStorageItem(chatStorageKey);
    setConfirmClear(false);
    setChatNotice(null);
  };

  const handleExportChat = () => {
    if (messages.length === 0) return;
    const content = messages
      .map(m => `### ${m.role === 'user' ? 'User' : m.model || 'AI'}\n${m.text}\n`)
      .join('\n---\n\n');
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edusphere-chat-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const starterSuggestions = language === 'hi' ? [
    { label: 'क्वांटम भौतिकी', text: 'क्वांटम सुपरपोजिशन को वास्तविक दुनिया के उदाहरणों और सूत्रों के साथ समझाइए।' },
    { label: 'भारतीय संविधान', text: 'भारतीय संविधान में मूल संरचना सिद्धांत (Basic Structure Doctrine) और केशवानंद भारती केस का विश्लेषण करें।' },
    { label: 'गणितीय व्युत्पत्ति', text: 'द्विघात सूत्र (Quadratic Formula) को मूल सिद्धांत से चरण-दर-चरण सिद्ध कीजिए।' },
    { label: 'एल्गोरिदम व कोडिंग', text: 'पायथन में O(1) टाइम कॉम्प्लेक्सिटी के साथ LRU Cache का संपूर्ण कोड और व्याख्या लिखें।' }
  ] : [
    { label: 'Quantum Physics', text: 'Explain Quantum Superposition with intuitive analogies and core mathematical principles.' },
    { label: 'Constitutional Law', text: 'Analyze the Basic Structure Doctrine in Indian Constitutional Law and its landmark precedents.' },
    { label: 'Mathematical Derivation', text: 'Derive the Quadratic Formula from first principles step-by-step with proofs.' },
    { label: 'Data Structures & Code', text: 'Implement an optimal LRU Cache in Python with O(1) time complexity and tests.' }
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-slate-50 relative overflow-hidden font-sans">
      {/* Top Professional Header */}
      <header className="flex-none bg-white border-b border-slate-200/80 px-3 sm:px-8 py-3 z-20 shadow-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Left: Model Selector & Chat History Trigger */}
          <div className="flex items-center gap-2">
            {/* History Toggle Button */}
            <button
              onClick={() => setShowHistoryDrawer(!showHistoryDrawer)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 text-xs font-bold transition-all shadow-2xs"
              title="Chat History & Sessions"
            >
              <History className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">{language === 'hi' ? 'इतिहास' : 'History'}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                {chatSessions.length}
              </span>
            </button>

            {/* New Chat Button */}
            <button
              onClick={handleNewChat}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-indigo-600 text-xs font-semibold transition-all shadow-2xs"
              title="Start New Chat"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{language === 'hi' ? 'नई चैट' : 'New Chat'}</span>
            </button>

            {/* Model Selector Dropdown Button */}
            <div className="relative">
              <button
                onClick={() => setShowModelMenu(!showModelMenu)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-indigo-100 bg-indigo-50/40 hover:bg-indigo-50 hover:border-indigo-300 transition-all text-left shadow-2xs"
                title="Select AI Model"
              >
                <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white text-xs font-black shadow-2xs">
                  {currentModel.provider[0]}
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-xs sm:text-sm text-slate-900 truncate max-w-[130px] sm:max-w-none">
                      {currentModel.name}
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-white text-indigo-700 border border-indigo-200 shadow-2xs hidden sm:inline">
                      {currentModel.provider}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-medium hidden md:inline">{currentModel.badge}</span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-400 ml-0.5 transition-transform ${showModelMenu ? 'rotate-180' : ''}`} />
              </button>

              {/* Model Selection Dropdown */}
              {showModelMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40 bg-slate-900/10 backdrop-blur-xs"
                    onClick={() => setShowModelMenu(false)}
                  />
                  <div className="absolute top-full left-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3 py-2 border-b border-slate-100 mb-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                        {language === 'hi' ? 'Gemini अध्ययन मोड चुनें' : 'Select Gemini Study Mode'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {language === 'hi' 
                          ? 'सभी मोड्स Google Gemini पर चलते हैं और आपके चैट संदर्भ को सुरक्षित रखते हैं।' 
                          : 'Specialized Google Gemini teaching modes that retain full conversation context.'}
                      </p>
                    </div>

                    <div className="max-h-[360px] overflow-y-auto space-y-1 pr-1">
                      {AVAILABLE_AI_MODELS.map(model => {
                        const isSelected = model.id === currentModel.id;
                        return (
                          <button
                            key={model.id}
                            onClick={() => {
                              setSelectedModelId(model.id);
                              setShowModelMenu(false);
                            }}
                            className={`w-full text-left p-2 rounded-xl transition-all flex items-start gap-2.5 border ${
                              isSelected
                                ? 'bg-indigo-50/70 border-indigo-300 text-indigo-950'
                                : 'border-transparent hover:bg-slate-50 hover:border-slate-200 text-slate-700'
                            }`}
                          >
                            <div className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                              isSelected ? 'bg-indigo-600 text-white shadow-2xs' : 'bg-slate-100 text-slate-700'
                            }`}>
                              {model.provider[0]}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-900 truncate">{model.name}</span>
                                <span className="text-[10px] font-semibold text-slate-500">{model.badge}</span>
                              </div>
                              <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                {language === 'hi' ? model.descHi : model.descEn}
                              </p>
                            </div>
                            {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-1" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Right Controls: Image Gen, Web Search, Export, Clear */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Image Generation Button */}
            <button
              onClick={() => setShowImageGenModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-purple-200 bg-purple-50/50 hover:bg-purple-100/70 text-purple-700 text-xs font-bold transition-all shadow-2xs"
              title="Generate Educational Image"
            >
              <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
              <span className="hidden sm:inline">{language === 'hi' ? 'चित्र बनाएं' : 'Generate Image'}</span>
            </button>

            {/* Live Search Toggle */}
            <button
              onClick={() => setSearchMode(!searchMode)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                searchMode
                  ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title={searchMode ? 'Web Search Enabled' : 'Enable Live Web Search'}
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{searchMode ? 'Live Web ON' : 'Web'}</span>
            </button>

            {/* Export Chat */}
            {messages.length > 0 && (
              <button
                onClick={handleExportChat}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                title="Export Markdown"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            {/* Clear History */}
            {messages.length > 0 && (
              <button
                onClick={handleClearHistory}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                title="Clear current messages"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {chatNotice && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-bold text-amber-800 flex items-center justify-between">
          <span>{chatNotice}</span>
          <button onClick={() => setChatNotice(null)} className="underline ml-3">Dismiss</button>
        </div>
      )}

      {/* Main Chat Layout with Slide-over History Drawer */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Chat History Slide-over Drawer */}
        {showHistoryDrawer && (
          <div className="absolute inset-0 z-30 flex">
            <div 
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-2xs"
              onClick={() => setShowHistoryDrawer(false)}
            />
            <div className="relative w-80 max-w-[85vw] bg-white border-r border-slate-200 shadow-2xl flex flex-col z-40 animate-in slide-in-from-left duration-200">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    {language === 'hi' ? 'चैट इतिहास एवं सत्र' : 'Conversation History'}
                  </h3>
                </div>
                <button
                  onClick={() => setShowHistoryDrawer(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 border-b border-slate-100">
                <button
                  onClick={handleNewChat}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>{language === 'hi' ? 'नया वार्तालाप शुरू करें' : 'Start New Conversation'}</span>
                </button>
              </div>

              {/* List of Previous Sessions */}
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {chatSessions.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 text-xs">
                    {language === 'hi' ? 'कोई पूर्व सत्र नहीं मिला।' : 'No previous chat history found.'}
                  </div>
                ) : (
                  chatSessions.map(session => {
                    const isActive = session.id === currentSessionId;
                    return (
                      <button
                        key={session.id}
                        onClick={() => handleSelectPastSession(session)}
                        className={`w-full text-left p-2.5 rounded-xl transition-all flex flex-col border ${
                          isActive
                            ? 'bg-indigo-50/80 border-indigo-200 text-indigo-900'
                            : 'border-transparent hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                          <span className="text-xs font-bold truncate flex-1">{session.title || 'Untitled Session'}</span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1 pl-5">
                          <span>{session.model || 'Multi-Model'}</span>
                          <span>{new Date(session.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="p-3 border-t border-slate-100 text-[11px] text-slate-400 text-center bg-slate-50">
                {language === 'hi' ? 'क्लाउड सिंक: Firestore डेटाबेस में सुरक्षित' : 'Sync: Secured in Cloud Database'}
              </div>
            </div>
          </div>
        )}

        {/* Messages Stream Container */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-6 space-y-5 max-w-4xl mx-auto w-full">
          {/* Welcome Screen if no messages */}
          {messages.length === 0 && (
            <div className="text-center py-10 sm:py-16 px-4 animate-in fade-in zoom-in-95 duration-300">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-100">
                <Sparkles className="w-7 h-7" />
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {language === 'hi' ? 'EduSphere AI व्यावसायिक शोध सहायक' : 'EduSphere AI Professional Research Assistant'}
              </h2>
              <p className="text-slate-500 text-xs sm:text-sm max-w-xl mx-auto mt-2 leading-relaxed">
                {language === 'hi'
                  ? `${currentModel.name} सक्रिय है। यह आपकी पिछली बातचीत को याद रखता है, चित्र बना सकता है और वॉइस इनपुट लेता है।`
                  : `${currentModel.name} is active. Retains deep context of past chats, supports voice-to-text, and generates conceptual images.`}
              </p>

              {/* Starter Suggestions Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8 max-w-2xl mx-auto text-left">
                {starterSuggestions.map((s, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(s.text)}
                    className="p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all group flex flex-col justify-between"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-1">
                      {s.label}
                    </span>
                    <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900 leading-snug">
                      {s.text}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Render Messages */}
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id || index}
                className={`flex gap-3 sm:gap-4 ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in duration-300`}
              >
                {/* AI Avatar */}
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-1">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}

                <div className={`max-w-[88%] sm:max-w-[80%] flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  {/* Model & Time Meta */}
                  <div className="flex items-center gap-2 mb-1 px-1">
                    {!isUser && (
                      <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                        {msg.model || currentModel.name}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Bubble Container */}
                  <div
                    className={`rounded-2xl px-4 sm:px-5 py-3.5 shadow-xs ${
                      isUser
                        ? 'bg-indigo-600 text-white rounded-tr-none'
                        : 'bg-white border border-slate-200/90 text-slate-800 rounded-tl-none'
                    }`}
                  >
                    {/* User Attached Image Preview or Generated Image */}
                    {msg.attachmentUrl && (
                      <div className="mb-3 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/50 max-w-sm group relative">
                        <div 
                          onClick={() => setActiveLightboxUrl(msg.attachmentUrl || null)}
                          className="relative cursor-pointer overflow-hidden rounded-t-xl"
                        >
                          <img
                            src={msg.attachmentUrl}
                            alt="Visual attachment"
                            referrerPolicy="no-referrer"
                            className="w-full h-auto max-h-80 object-cover group-hover:scale-102 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <span className="px-3 py-1.5 rounded-full bg-slate-900/80 text-white text-xs font-semibold backdrop-blur-xs flex items-center gap-1.5 shadow-lg">
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>{language === 'hi' ? 'बड़ा करके देखें' : 'Click to Expand'}</span>
                            </span>
                          </div>
                        </div>

                        {/* Quick Visual Toolbar */}
                        <div className="p-1.5 bg-slate-100/80 flex items-center justify-between text-xs text-slate-600 border-t border-slate-200/60">
                          <button
                            onClick={() => setActiveLightboxUrl(msg.attachmentUrl || null)}
                            className="p-1 px-2 rounded-md hover:bg-white hover:text-indigo-600 transition-colors flex items-center gap-1"
                            title="Expand visual"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-medium">{language === 'hi' ? 'विस्तार' : 'Expand'}</span>
                          </button>

                          <a
                            href={msg.attachmentUrl}
                            download="edusphere-visual.png"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 px-2 rounded-md hover:bg-white hover:text-indigo-600 transition-colors flex items-center gap-1"
                            title="Download Image"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-medium">{language === 'hi' ? 'डाउनलोड' : 'Save'}</span>
                          </a>

                          {!isUser && (
                            <button
                              onClick={() => handleSend(language === 'hi' ? `इस आरेख और वैज्ञानिक विषय को विस्तार से समझाएं` : `Explain the scientific concept and mechanism in this visual in detail`)}
                              className="p-1 px-2 rounded-md hover:bg-white hover:text-purple-600 transition-colors flex items-center gap-1 font-semibold text-purple-700"
                              title="Explain Concept"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span className="text-[11px]">{language === 'hi' ? 'समझाएं' : 'Explain'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Content */}
                    {msg.text ? (
                      <RichText text={msg.text} isUser={isUser} />
                    ) : (
                      <div className="flex items-center gap-2 text-slate-400 py-1">
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                        <span className="text-sm font-medium">
                          {language === 'hi' ? 'उत्तर तैयार हो रहा है...' : 'Synthesizing verified response...'}
                        </span>
                      </div>
                    )}

                    {/* Web Citations if search was active */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <Globe className="w-3 h-3 text-indigo-600" />
                          {language === 'hi' ? 'सत्यापित वेब स्रोत' : 'Verified Web Sources'}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src, sIdx) => (
                            <a
                              key={sIdx}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-md transition-colors truncate max-w-[220px]"
                            >
                              {src.title || src.url}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* AI Response Action Buttons */}
                  {!isUser && msg.text && (
                    <div className="flex items-center gap-2 mt-1.5 px-1">
                      <button
                        onClick={() => handleCopyMessage(msg.id, msg.text)}
                        className="text-slate-400 hover:text-slate-700 p-1 rounded transition-colors text-xs flex items-center gap-1"
                        title="Copy text"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span className="text-[11px]">{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                      </button>

                      <button
                        onClick={() => handleTTS(msg.id, msg.text)}
                        className={`p-1 rounded transition-colors text-xs flex items-center gap-1 ${
                          speakingId === msg.id ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-700'
                        }`}
                        title="Listen"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span className="text-[11px]">{speakingId === msg.id ? 'Speaking' : 'Listen'}</span>
                      </button>

                      <button
                        onClick={() => handleRegenerate(index)}
                        className="text-slate-400 hover:text-slate-700 p-1 rounded transition-colors text-xs flex items-center gap-1"
                        title="Regenerate"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span className="text-[11px]">Retry</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* User Avatar */}
                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-xs mt-1 text-xs font-bold">
                    ME
                  </div>
                )}
              </div>
            );
          })}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Floating Input Dock with Voice-to-Text and Attachments */}
      <div className="flex-none p-3 sm:p-4 bg-white/95 border-t border-slate-200/80 z-20 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto">
          {/* Active File Attachment Chip */}
          {fileName && (
            <div className="flex items-center gap-2 mb-2 p-2 bg-indigo-50/90 border border-indigo-200 rounded-xl max-w-fit animate-in fade-in">
              <span className="text-xs font-bold text-indigo-900 truncate max-w-xs">{fileName}</span>
              <button
                onClick={clearAttachment}
                className="p-1 text-indigo-500 hover:text-indigo-900 hover:bg-indigo-100 rounded-full transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Rounded Input Shell */}
          <div className={`relative flex items-end gap-1.5 bg-white rounded-2xl border transition-all p-2 ${
            isRecording 
              ? 'border-rose-500 ring-2 ring-rose-100' 
              : 'border-slate-300 focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-100 shadow-xs'
          }`}>
            
            {/* Attachment Button */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept="image/*"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
              title={language === 'hi' ? 'चित्र संलग्न करें' : 'Attach image for analysis'}
            >
              <Paperclip className="w-5 h-5" />
            </button>

            {/* Voice To Text Button */}
            <button
              type="button"
              onClick={toggleVoiceRecording}
              className={`p-2 rounded-xl transition-all shrink-0 ${
                isRecording
                  ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-200'
                  : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-100'
              }`}
              title={isRecording ? 'Listening... click to stop' : 'Voice to text input'}
            >
              {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            {/* Auto-expanding Textarea */}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isRecording
                  ? (language === 'hi' ? 'बोलिए, आवाज़ को टेक्स्ट में बदला जा रहा है...' : 'Listening to your voice...')
                  : (language === 'hi'
                    ? `${currentModel.name} से सवाल पूछें (पिछली चैट याद रखेगा)...`
                    : `Message ${currentModel.name} (remembers last chats)...`)
              }
              rows={1}
              className="flex-1 max-h-44 resize-none border-0 bg-transparent py-2.5 px-1 text-slate-900 placeholder:text-slate-400 focus:ring-0 text-[15px] leading-relaxed outline-none"
            />

            {/* Send Button */}
            <button
              type="button"
              disabled={(!input.trim() && !fileBase64) || isLoading}
              onClick={() => handleSend()}
              className={`p-2.5 rounded-xl shrink-0 transition-all ${
                (input.trim() || fileBase64) && !isLoading
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200 hover:bg-indigo-700 active:scale-95'
                  : 'bg-slate-100 text-slate-300 cursor-not-allowed'
              }`}
            >
              {isLoading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <ArrowUp className="w-5 h-5" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400 px-2 mt-1.5">
            <span>
              {language === 'hi' ? 'मॉडल: ' : 'Model: '}
              <strong className="text-slate-600 font-semibold">{currentModel.name}</strong> • 
              <span className="ml-1 text-indigo-600 font-medium">{language === 'hi' ? 'इतिहास सुरक्षित' : 'Context-Aware'}</span>
            </span>
            <span className="hidden sm:inline">
              {language === 'hi' ? 'Enter भेजें • Shift+Enter नई पंक्ति' : 'Enter to send • Shift+Enter for newline'}
            </span>
          </div>
        </div>
      </div>

      {/* Image Generation Modal */}
      {showImageGenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-purple-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  {language === 'hi' ? 'विज़ुअल स्टडी कार्ड जनरेटर (SVG)' : 'Visual Study Card Generator'}
                </h3>
              </div>
              <button
                onClick={() => setShowImageGenModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 uppercase tracking-wider">
                  {language === 'hi' ? 'चित्र का विवरण (Prompt)' : 'Visual Concept Prompt'}
                </label>
                <textarea
                  rows={3}
                  value={imagePrompt}
                  onChange={e => setImagePrompt(e.target.value)}
                  placeholder={
                    language === 'hi'
                      ? 'उदा. "सौर मंडल में ग्रहों की परिक्रमा 3D आरेख" या "मानव हृदय की आंतरिक संरचना"...'
                      : 'e.g. "Detailed scientific 3D schematic of DNA double helix replication", "Structure of Human Heart"...'
                  }
                  className="w-full p-3 text-sm border border-slate-300 rounded-xl focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                />
              </div>

              {/* Visual Style Selection */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  {language === 'hi' ? 'शैलियों का चयन (Visual Style)' : 'Visual Style Archetype'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'diagram', label: language === 'hi' ? '📐 वैज्ञानिक आरेख' : '📐 Scientific Diagram' },
                    { id: '3d-render', label: language === 'hi' ? '🧊 3D डिजिटल मॉडल' : '🧊 3D Digital Model' },
                    { id: 'photorealistic', label: language === 'hi' ? '📸 यथार्थवादी फोटो' : '📸 Realistic Photo' },
                    { id: 'artistic', label: language === 'hi' ? '🎨 कलात्मक चित्रण' : '🎨 Artistic Art' }
                  ].map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setImageStyle(s.id as any)}
                      className={`text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        imageStyle === s.id
                          ? 'border-purple-600 bg-purple-50 text-purple-700 shadow-2xs font-bold'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect Ratio Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                  {language === 'hi' ? 'पहलू अनुपात (Aspect Ratio)' : 'Aspect Ratio'}
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: '1:1', label: '1:1 Square' },
                    { id: '16:9', label: '16:9 Wide' },
                    { id: '4:3', label: '4:3 Standard' }
                  ].map(ar => (
                    <button
                      key={ar.id}
                      type="button"
                      onClick={() => setImageAspectRatio(ar.id as any)}
                      className={`py-1.5 px-2 text-center rounded-lg text-xs font-semibold border transition-all ${
                        imageAspectRatio === ar.id
                          ? 'border-purple-600 bg-purple-50 text-purple-700 font-bold'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {ar.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Instant Prompt Ideas */}
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block mb-1">
                  {language === 'hi' ? 'सुझावित विषय (Quick Tap)' : 'Recommended Concepts'}
                </span>
                <div className="flex flex-wrap gap-1">
                  {[
                    language === 'hi' ? 'मानव डीएनए संरचना' : 'DNA double helix labeled',
                    language === 'hi' ? 'सौर मंडल और उपग्रह' : 'Solar system orbits with planets',
                    language === 'hi' ? 'मानव हृदय आरेख' : 'Human heart 4 chambers anatomy',
                    language === 'hi' ? 'प्रकाश संश्लेषण प्रक्रिया' : 'Photosynthesis chloroplast cycle',
                    language === 'hi' ? 'परमाणु संरचना' : 'Rutherford atomic structure model'
                  ].map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setImagePrompt(chip)}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 hover:bg-purple-100 hover:text-purple-700 transition-colors"
                    >
                      +{chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowImageGenModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!imagePrompt.trim() || isGeneratingImage}
                onClick={() => handleGenerateImage()}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 transition-all ${
                  imagePrompt.trim() && !isGeneratingImage
                    ? 'bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-200'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                {isGeneratingImage ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{language === 'hi' ? 'चित्र बन रहा है...' : 'Generating...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'चित्र बनाएं' : 'Generate & Send'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox Modal */}
      {activeLightboxUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-150">
          <div className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center">
            {/* Top Toolbar */}
            <div className="w-full flex items-center justify-between pb-3 text-white">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                {language === 'hi' ? 'उच्च-रिज़ॉल्यूशन शैक्षणिक दृश्य' : 'High-Resolution Educational Visual'}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={activeLightboxUrl}
                  download="edusphere-study-card.svg"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Download className="w-4 h-4" />
                  <span>{language === 'hi' ? 'डाउनलोड' : 'Save'}</span>
                </a>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(activeLightboxUrl || '');
                    setChatNotice(language === 'hi' ? 'स्टडी कार्ड लिंक कॉपी हो गया!' : 'Study card link copied!');
                  }}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Copy className="w-4 h-4" />
                  <span>{language === 'hi' ? 'लिंक कॉपी करें' : 'Copy URL'}</span>
                </button>
                <button
                  onClick={() => setActiveLightboxUrl(null)}
                  className="p-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Display Image */}
            <div className="relative overflow-hidden rounded-2xl border border-white/20 bg-slate-900 shadow-2xl flex items-center justify-center">
              <img
                src={activeLightboxUrl}
                alt="Enlarged educational visual"
                referrerPolicy="no-referrer"
                className="max-h-[78vh] w-auto max-w-full object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
