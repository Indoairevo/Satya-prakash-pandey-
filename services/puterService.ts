import { Question, NewsItem, Subject, EducationLevel, Language } from '../types';
import { authFetch } from './authService';
import { getRelevantNewsImage } from './newsImageMatcher';
import { trackEvent } from './telemetryService';

export interface AIModelDefinition {
  id: string;
  name: string;
  provider: 'Google Gemini';
  geminiModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  requiresPaidPlan?: boolean;
  badge: string;
  descEn: string;
  descHi: string;
  systemInstruction: string;
  isMultimodal?: boolean;
  color: string;
  iconName?: string;
}

const MATH_FORMAT_RULE =
  ' Format all mathematical, physics, and chemistry equations using LaTeX ($...$ for inline formulas and $$...$$ for display equations).';

export const AVAILABLE_AI_MODELS: AIModelDefinition[] = [
  {
    id: 'gemini-quick-lite',
    name: 'Gemini 3.1 Flash Lite',
    provider: 'Google Gemini',
    geminiModel: 'gemini-3.1-flash-lite',
    requiresPaidPlan: false,
    badge: 'Free Default · Fast',
    descEn: 'Fast, clear NCERT step-by-step explanations and formula revision (included in Free plan).',
    descHi: 'तेज़ और स्पष्ट NCERT चरणबद्ध समाधान और सूत्र रिवीजन (Free प्लान में शामिल)।',
    systemInstruction:
      'You are EduSphere AI Tutor for Indian Class 9-12 Board & JEE/NEET Foundation students. Give clear, concise, step-by-step NCERT-aligned explanations.' +
      MATH_FORMAT_RULE,
    isMultimodal: true,
    color: 'teal',
  },
  {
    id: 'gemini-bilingual',
    name: 'Gemini Bilingual Guru',
    provider: 'Google Gemini',
    geminiModel: 'gemini-3.1-flash-lite',
    requiresPaidPlan: false,
    badge: 'Hindi + English',
    descEn: 'Explains complex NCERT topics in simple Hindi + English terminology.',
    descHi: 'कठिन NCERT विषयों की सरल हिंदी और अंग्रेज़ी पारिभाषिक शब्दों के साथ व्याख्या।',
    systemInstruction:
      'You are a bilingual Indian academic tutor. Explain clearly in natural Hindi/English while preserving accurate NCERT technical terms.' +
      MATH_FORMAT_RULE,
    isMultimodal: true,
    color: 'cyan',
  },
  {
    id: 'gemini-scholar',
    name: 'Gemini 4 Scholar',
    provider: 'Google Gemini',
    geminiModel: 'gemini-4-hydrogen',
    requiresPaidPlan: true,
    badge: 'Plus / Pro · Deep Tutor',
    descEn: 'Flagship academic reasoning with thorough derivations and board examples (Plus/Pro).',
    descHi: 'गहन अकादमिक व्याख्या, उदाहरण और बोर्ड पैटर्न समाधान (Plus/Pro प्लान)।',
    systemInstruction:
      'You are EduSphere AI Scholar Tutor. Give clear, structured, curriculum-aligned academic explanations with concrete examples and concise summaries.' +
      MATH_FORMAT_RULE,
    isMultimodal: true,
    color: 'blue',
  },
  {
    id: 'gemini-deep-reasoner',
    name: 'Gemini 4 Deep Reasoner',
    provider: 'Google Gemini',
    geminiModel: 'gemini-4-hydrogen',
    requiresPaidPlan: true,
    badge: 'Plus / Pro · Proofs',
    descEn: 'Detailed multi-step mathematical derivations, physics proofs, and rigorous logic (Plus/Pro).',
    descHi: 'गणितीय उपपत्ति, भौतिकी डेरिवेशन और गहन चरणबद्ध तार्किक विश्लेषण (Plus/Pro प्लान)।',
    systemInstruction:
      'You are EduSphere Deep Reasoner. Solve problems step-by-step showing every intermediate derivation, formula, unit check, and edge case clearly.' +
      MATH_FORMAT_RULE,
    isMultimodal: true,
    color: 'indigo',
  },
  {
    id: 'gemini-exam-coach',
    name: 'Gemini Exam Strategist',
    provider: 'Google Gemini',
    geminiModel: 'gemini-4-hydrogen',
    requiresPaidPlan: true,
    badge: 'Plus / Pro · JEE/NEET',
    descEn: 'High-yield board and JEE/NEET foundation takeaways, traps, and mnemonics (Plus/Pro).',
    descHi: 'बोर्ड व JEE/NEET फाउंडेशन के लिए उच्च-उपयोगी बिंदु और स्मरण सूत्र (Plus/Pro प्लान)।',
    systemInstruction:
      'You are an Indian Board & JEE/NEET Foundation mentor. Focus on high-yield NCERT exam points, common traps, structured bullet takeaways, and memory aids.' +
      MATH_FORMAT_RULE,
    isMultimodal: true,
    color: 'purple',
  },
];

function getPresetById(presetId: string): AIModelDefinition {
  return AVAILABLE_AI_MODELS.find((m) => m.id === presetId) || AVAILABLE_AI_MODELS[0];
}

function cleanAndParseJSON<T = any>(raw: string): T | null {
  try {
    const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
  } catch {
    try {
      const match = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
      if (match) {
        return JSON.parse(match[0]);
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export const isSilentEngineAvailable = (): boolean => true;

/**
 * Gemini Study Mode Streaming Chat with conversation context memory.
 * Authenticates via Firebase ID token and streams from server-side /api/ai/stream.
 * Server enforces daily quota & paid-plan flagship model gate.
 */
export const multiModelStreamChat = async (
  prompt: string,
  modeId: string = 'gemini-quick-lite',
  onChunk: (accumulatedText: string) => void,
  imageBase64?: string | null,
  conversationHistory?: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>
): Promise<string> => {
  let accumulated = '';
  const preset = getPresetById(modeId);
  trackEvent('ai_doubt_asked', { modeId: preset.id, requestedModel: preset.geminiModel });

  let fullPromptWithHistory = prompt;
  if (conversationHistory && conversationHistory.length > 0) {
    const historyBlock = conversationHistory
      .slice(-8)
      .map((m) => `${m.role === 'assistant' ? 'EduSphere AI' : 'Student'}: ${m.content}`)
      .join('\n');
    fullPromptWithHistory = `[PRIOR CONVERSATION CONTEXT]:\n${historyBlock}\n\n[CURRENT STUDENT QUERY]:\n${prompt}`;
  }

  const contentsPayload = imageBase64
    ? [
        {
          parts: [
            { text: fullPromptWithHistory },
            {
              inlineData: {
                mimeType: imageBase64.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
                data: imageBase64.replace(/^data:image\/[a-z+]+;base64,/, ''),
              },
            },
          ],
        },
      ]
    : fullPromptWithHistory;

  // 1. Primary: SSE Streaming (/api/ai/stream)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    const streamResponse = await authFetch('/api/ai/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: preset.geminiModel,
        contents: contentsPayload,
        config: { systemInstruction: preset.systemInstruction },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (streamResponse.status === 429) {
      const errData = await streamResponse.json().catch(() => ({}));
      if (errData.code === 'DAILY_LIMIT_EXCEEDED' && typeof window !== 'undefined') {
        trackEvent('daily_quota_exceeded', { plan: errData.plan, used: errData.used });
        window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: errData }));
      }
      const msg =
        errData.error ||
        'Aaj ki free limit poori ho gayi hai. Plus (₹199/mo) ya Pro (₹499/mo) par upgrade karein.';
      onChunk(msg);
      return msg;
    }

    if (streamResponse.ok && streamResponse.body) {
      const reader = streamResponse.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const dataStr = trimmed.slice(5).trim();
          if (dataStr === '[DONE]') break;

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.text) {
              accumulated += parsed.text;
              onChunk(accumulated);
            }
          } catch {
            // continue parsing
          }
        }
      }

      if (accumulated.trim().length > 0) {
        return accumulated;
      }
    }
  } catch (streamErr) {
    console.warn('[Gemini Stream] Falling back to unary generate:', streamErr);
  }

  // 2. Unary Fallback (/api/ai/generate)
  try {
    const res = await authFetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: preset.geminiModel,
        contents: contentsPayload,
        config: { systemInstruction: preset.systemInstruction },
      }),
    });

    if (res.status === 429) {
      const errData = await res.json().catch(() => ({}));
      if (errData.code === 'DAILY_LIMIT_EXCEEDED' && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: errData }));
      }
      const msg =
        errData.error ||
        'Aaj ki free limit poori ho gayi hai. Plus (₹199/mo) ya Pro (₹499/mo) par upgrade karein.';
      onChunk(msg);
      return msg;
    }

    if (res.ok) {
      const data = await res.json();
      const text = data.text || '';
      if (text.trim().length > 0) {
        accumulated = text;
        onChunk(accumulated);
        return accumulated;
      }
    }
  } catch (serverErr) {
    console.warn('[Gemini Generate] Error:', serverErr);
  }

  const fallback =
    'I could not reach the AI tutor right now. Please check your connection or sign in again and retry your question.';
  onChunk(fallback);
  return fallback;
};

/**
 * Non-streaming server Gemini call (economical gemini-3.1-flash-lite default)
 */
export const enterpriseChat = async (
  prompt: string,
  options: { model?: string } = {}
): Promise<string> => {
  const targetModel =
    options.model === 'gemini-4-hydrogen' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
  try {
    const res = await authFetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: targetModel,
        contents: prompt,
      }),
    });

    if (res.status === 429) {
      const errData = await res.json().catch(() => ({}));
      if (errData.code === 'DAILY_LIMIT_EXCEEDED' && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: errData }));
      }
      throw new Error(errData.error || 'Daily free limit reached.');
    }

    if (res.ok) {
      const data = await res.json();
      if (data.text && data.text.trim().length > 0) {
        return data.text.trim();
      }
    }
  } catch (err: any) {
    if (err?.message?.includes('limit')) throw err;
    console.warn('[Gemini Chat] Error:', err);
  }
  return '';
};

/**
 * Educational Visual Card / Diagram Generator via Admin-Only server route
 */
export const enterpriseTxt2Img = async (
  prompt: string,
  options: {
    style?: 'diagram' | 'photorealistic' | '3d-render' | 'artistic' | 'academic';
    aspectRatio?: '1:1' | '16:9' | '4:3';
  } = {}
): Promise<string | null> => {
  const { style = 'diagram', aspectRatio = '1:1' } = options;
  try {
    const res = await authFetch('/api/ai/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, style, aspectRatio }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.imageUrl && typeof data.imageUrl === 'string') {
        return data.imageUrl;
      }
    }
  } catch (serverErr) {
    console.warn('[Visual Generator] Error:', serverErr);
  }
  return null;
};

/**
 * Authenticated Quiz Generator (uses economical gemini-3.1-flash-lite)
 */
export const enterpriseGenerateQuiz = async (
  subject: Subject | string,
  level: EducationLevel | string,
  lang: Language = 'en'
): Promise<Question[]> => {
  const langPrompt =
    lang === 'hi'
      ? 'Generate questions, options, and rationale strictly in authentic Hindi (Devanagari script). Format formulas in LaTeX ($...$).'
      : 'Generate in English. Format formulas in LaTeX ($...$).';
  const prompt = `Generate exactly 5 challenging, exam-relevant multiple-choice questions for ${subject} at ${level} level. ${langPrompt}
Respond ONLY with a valid JSON array of objects:
[{ "question": "...", "options": ["A", "B", "C", "D"], "correctAnswer": 0, "rationale": "..." }]`;

  const rawText = await enterpriseChat(prompt, { model: 'gemini-3.1-flash-lite' });
  const parsed = cleanAndParseJSON<any[]>(rawText);

  if (Array.isArray(parsed) && parsed.length > 0) {
    return parsed.map((item, index) => ({
      id: `live-quiz-${Date.now()}-${index}`,
      question: item.question || `Question on ${subject}`,
      options:
        Array.isArray(item.options) && item.options.length >= 2
          ? item.options
          : ['A', 'B', 'C', 'D'],
      correctAnswer: typeof item.correctAnswer === 'number' ? item.correctAnswer : 0,
      rationale: item.rationale || 'Correct application of core syllabus concept.',
      level: level as EducationLevel,
    }));
  }

  return [];
};

/**
 * Authenticated Educational News Generator
 */
export const enterpriseGenerateNews = async (targetLang: Language = 'en'): Promise<NewsItem[]> => {
  const prompt = `Act as an authoritative educational journalist.
Generate 4 concise educational, science, and technology news briefings for today (${new Date().toLocaleDateString()}).
Respond ONLY with a valid JSON array of objects with keys: title, titleHi, summary, summaryHi, category ("National"|"International"|"Technology"|"Economy"|"Health"|"Sports"|"Politics"), sourceName, url, takeaways (array of 3), takeawaysHi (array of 3).`;

  const raw = await enterpriseChat(prompt, { model: 'gemini-3.1-flash-lite' });
  const parsed = cleanAndParseJSON<any[]>(raw);
  const categories = [
    'National',
    'International',
    'Sports',
    'Politics',
    'Economy',
    'Technology',
    'Health',
  ];

  if (Array.isArray(parsed) && parsed.length > 0) {
    return parsed.map((item, idx) => {
      const cat = categories.includes(item.category) ? item.category : 'Technology';
      return {
        id: `news-${Date.now()}-${idx}`,
        title: item.title || 'Global Educational & Scientific Development',
        titleHi: item.titleHi || item.title || 'वैश्विक शैक्षिक एवं वैज्ञानिक समाचार',
        summary: item.summary || 'Comprehensive briefing on cutting-edge research and syllabus relevance.',
        summaryHi: item.summaryHi || item.summary || 'नवीनतम शोध एवं प्रतियोगी परीक्षा विश्लेषण।',
        category: cat as any,
        sourceName: item.sourceName || 'Global Press',
        url: item.url && String(item.url).startsWith('https://') ? item.url : 'https://pib.gov.in',
        takeaways: Array.isArray(item.takeaways) ? item.takeaways : [],
        takeawaysHi: Array.isArray(item.takeawaysHi) ? item.takeawaysHi : [],
        readingTimeMinutes: 3,
        date: new Date().toLocaleDateString(targetLang === 'hi' ? 'hi-IN' : 'en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        timestamp: Date.now(),
        imageUrl: getRelevantNewsImage(item.title || '', cat, item.summary || '', idx),
      };
    });
  }

  return [];
};

// Compatibility aliases
export const isPuterAvailable = isSilentEngineAvailable;
export const puterChat = enterpriseChat;
export const puterTxt2Img = enterpriseTxt2Img;
export const puterGenerateQuiz = enterpriseGenerateQuiz;
export const puterGenerateNews = enterpriseGenerateNews;
