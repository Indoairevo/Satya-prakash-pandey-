
import { 
  Language, Subject, EducationLevel, ExamQuestion, Presentation, 
  CloudInsight, GeoResult, NewsItem, Fact, DeepDiveArticle, 
  Question, DocAnalysisResult, CareerRoadmap, MindMapNode, 
  StudyPlan, CodeSnippet, LMSource, LMGuide, CompetitionExam, 
  CompetitionTopic, ModelPaper, GradedPaperResult 
} from "../types";
import { dbService } from "./dbService";
// Fix: Added missing SAVED_PLANS and COMPETITION_DB imports
import { SAVED_ARTICLES, SAVED_NEWS, SAVED_QUIZ, SAVED_FACTS, SAVED_PLANS, COMPETITION_DB } from "../data/permanentDB";
import { enterpriseTxt2Img, enterpriseChat, enterpriseGenerateQuiz, enterpriseGenerateNews } from "./puterService";
import { saveMultipleNewsToFirebase, getNewsFromFirebase } from "./firestoreSync";
import { getRelevantNewsImage } from "./newsImageMatcher";
import { authFetch, getAuthToken } from "./authService";

export const Type = {
  TYPE_UNSPECIFIED: "TYPE_UNSPECIFIED",
  STRING: "STRING",
  NUMBER: "NUMBER",
  INTEGER: "INTEGER",
  BOOLEAN: "BOOLEAN",
  ARRAY: "ARRAY",
  OBJECT: "OBJECT",
  NULL: "NULL",
} as const;

export const Modality = {
  AUDIO: "AUDIO",
  IMAGE: "IMAGE",
  TEXT: "TEXT",
  VIDEO: "VIDEO"
} as const;

export const switchAIKey = () => {
    // Managed on server
};

export const getCurrentKey = () => {
    return "";
};

export class AIServiceError extends Error {
    status: number;
    code: string;
    retryable: boolean;

    constructor(message: string, status: number = 500, code: string = 'AI_REQUEST_FAILED', retryable: boolean = true) {
        super(message);
        this.name = 'AIServiceError';
        this.status = status;
        this.code = code;
        this.retryable = retryable;
    }
}

async function parseErrorResponse(res: Response): Promise<AIServiceError> {
    const errData = await res.json().catch(() => ({} as any));
    if (res.status === 429) {
        if (errData.code === 'DAILY_LIMIT_EXCEEDED' && typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('edusphere:quota-exceeded', { detail: errData }));
        }
        return new AIServiceError(
            errData.error || 'Aaj ki free limit poori ho gayi hai. Upgrade karein ya kal dobara try karein.',
            429,
            errData.code || 'RATE_LIMITED',
            false
        );
    }
    if (res.status === 401) {
        return new AIServiceError(
            errData.error || 'Session expired. Please sign in again to continue.',
            401,
            'UNAUTHORIZED',
            false
        );
    }
    if (res.status === 403) {
        return new AIServiceError(
            errData.error || 'Access restricted for this action or account.',
            403,
            errData.code || 'FORBIDDEN',
            false
        );
    }
    return new AIServiceError(
        errData.error || 'AI service is temporarily unavailable. Please try again in a moment.',
        res.status || 503,
        errData.code || 'SERVER_UNAVAILABLE',
        true
    );
}

export const getAI = (): any => {
    return {
        models: {
            generateContent: async (params: any) => {
                let res: Response;
                try {
                    res = await authFetch('/api/ai/generate', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            model: params.model || 'gemini-3.1-flash-lite',
                            contents: params.contents || params.prompt,
                            config: params.config,
                            tools: params.tools || params.config?.tools
                        })
                    });
                } catch {
                    throw new AIServiceError(
                        'Network error. Please check your internet connection and retry.',
                        0,
                        'NETWORK_ERROR',
                        true
                    );
                }

                if (!res.ok) {
                    throw await parseErrorResponse(res);
                }

                const data = await res.json();
                return {
                    text: data.text || "",
                    candidates: data.candidates || [{ content: { parts: [{ text: data.text || "" }] } }]
                };
            },
            generateContentStream: async function* (params: any) {
                let res: Response;
                try {
                    res = await authFetch('/api/ai/stream', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            model: params.model || 'gemini-3.1-flash-lite',
                            contents: params.contents || params.prompt || params.message,
                            config: params.config,
                            tools: params.tools || params.config?.tools
                        })
                    });
                } catch {
                    throw new AIServiceError(
                        'Network error while streaming response. Please check your connection and retry.',
                        0,
                        'NETWORK_ERROR',
                        true
                    );
                }

                if (!res.ok) {
                    throw await parseErrorResponse(res);
                }

                if (res.body) {
                    const reader = res.body.getReader();
                    const decoder = new TextDecoder();
                    let buffer = "";

                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;

                        buffer += decoder.decode(value, { stream: true });
                        const lines = buffer.split('\n');
                        buffer = lines.pop() || '';

                        for (const line of lines) {
                            const trimmed = line.trim();
                            if (trimmed.startsWith('data: ')) {
                                const payload = trimmed.slice(6).trim();
                                if (payload === '[DONE]') return;
                                try {
                                    const parsed = JSON.parse(payload);
                                    if (parsed.text) {
                                        yield { text: parsed.text };
                                    }
                                } catch {
                                    // skip malformed SSE chunk
                                }
                            }
                        }
                    }
                }
            }
        }
    };
};

export const getLangInstruction = (lang: Language) => {
  return lang === 'hi'
    ? "IMPORTANT: Respond EXCLUSIVELY in Hindi (Devanagari script). Format all math/physics formulas in LaTeX ($...$ or $$...$$)."
    : "Respond in English. Format all math/physics formulas in LaTeX ($...$ or $$...$$).";
};

const robustJSONParse = (text: string) => {
    try {
        const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleaned);
    } catch {
        try {
            const match = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
            if (match) {
                return JSON.parse(match[0]);
            }
        } catch {
            // Suppress fallback JSON errors
        }
        return null;
    }
};

export interface ConversationTurn {
    role: 'user' | 'model';
    text: string;
}

/**
 * Multi-turn NCERT Doubt Solver that sends recent conversation history as structured
 * user/model turns so follow-up questions ("Explain step 2", "Give another example") work accurately.
 */
export const getGeminiConversationResponse = async (
    history: ConversationTurn[],
    lang: Language,
    responseStyle: 'reading' | 'bullets' | 'charts' | 'memory' = 'reading'
): Promise<string> => {
    const trimmedTurns = history
        .filter((turn) => typeof turn.text === 'string' && turn.text.trim().length > 0)
        .slice(-14)
        .map((turn) => ({
            role: turn.role,
            parts: [{ text: turn.text.trim().slice(0, 6000) }],
        }));

    if (trimmedTurns.length === 0) {
        throw new AIServiceError(
            lang === 'hi' ? 'कृपया पहले अपना प्रश्न लिखें।' : 'Please enter a question first.',
            400,
            'EMPTY_PROMPT',
            false
        );
    }

    const styleDirective =
        responseStyle === 'bullets'
            ? lang === 'hi'
                ? ' उत्तर को स्पष्ट बुलेट पॉइंट्स (•) और संक्षिप्त शीर्षकों में व्यवस्थित करें।'
                : ' Format the answer as crisp, scannable bullet points with bold key terms and clear sub-headings.'
            : responseStyle === 'charts'
            ? lang === 'hi'
                ? ' जहाँ संभव हो Markdown तालिका (comparison table) और चरण-दर-चरण फ्लो (Step 1 → Step 2 → Step 3) के रूप में उत्तर दें।'
                : ' Include a clean Markdown comparison table or step-by-step visual flowchart sequence (Step 1 → Step 2 → Step 3) to make the concept immediately visual.'
            : responseStyle === 'memory'
            ? lang === 'hi'
                ? ' उत्तर के अंत में एक आसान याद रखने की ट्रिक (Memory Trick / Mnemonic) और 3 मुख्य परीक्षा सूत्र अवश्य जोड़ें।'
                : ' Include an easy-to-remember Memory Trick / Mnemonic, quick recall hook, and 3 exam-key takeaways at the end.'
            : '';

    const systemInstruction =
        (lang === 'hi'
            ? 'आप EduSphere AI NCERT ट्यूटर हैं (कक्षा 9-12 बोर्ड और JEE/NEET फाउंडेशन)। पिछली बातचीत का संदर्भ याद रखते हुए सरल, सटीक हिंदी में चरण-दर-चरण हल दें। गणित/भौतिकी के सूत्र LaTeX ($...$ या $$...$$) में लिखें और अंत में संबंधित NCERT कक्षा व अध्याय संदर्भ (जैसे "NCERT Class 10 Science, अध्याय 12") अवश्य जोड़ें।'
            : 'You are EduSphere AI NCERT Tutor for Indian Class 9-12 Board and JEE/NEET Foundation students. Maintain full context from prior conversation turns and provide clear, accurate step-by-step explanations. Format math/physics formulas in LaTeX ($...$ or $$...$$) and include the relevant NCERT Class & Chapter reference (e.g., "NCERT Class 10 Science, Chapter 12") at the end.') +
        styleDirective;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: trimmedTurns,
        config: { systemInstruction },
    });

    const result = (response.text || '').trim();
    if (!result) {
        throw new AIServiceError(
            lang === 'hi'
                ? 'AI से उत्तर प्राप्त नहीं हो सका। कृपया पुनः प्रयास करें।'
                : 'AI returned an empty answer. Please retry.',
            502,
            'EMPTY_RESPONSE',
            true
        );
    }
    return result;
};

export const getGeminiResponse = async (prompt: string, lang: Language): Promise<string> => {
    const cached = dbService.getSavedResult('chat_resp', prompt);
    if (cached) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `${prompt} ${getLangInstruction(lang)}`,
    });
    const result = (response.text || '').trim();
    if (!result) {
        throw new AIServiceError(
            lang === 'hi'
                ? 'AI से उत्तर प्राप्त नहीं हो सका। कृपया पुनः प्रयास करें।'
                : 'AI did not return an answer. Please try again.',
            502,
            'EMPTY_RESPONSE',
            true
        );
    }
    dbService.saveResult('chat_resp', prompt, result);
    return result;
};

export const fetchNews = async (lang: Language, refresh: boolean = false): Promise<NewsItem[]> => {
    // Priority 1: Check Firebase Firestore first for persistent news across all users
    try {
        const firebaseNews = await getNewsFromFirebase(50);
        if (firebaseNews && firebaseNews.length > 0 && !refresh) {
            dbService.prependNews(firebaseNews);
            return firebaseNews;
        }
    } catch (fbErr) {
        console.warn("Firebase fetch note, checking local cache:", fbErr);
    }

    if (!refresh) {
        const cached = dbService.getNews();
        if (cached && cached.length > 0) return cached;
    }
    
    // Priority 2: Generate fresh breaking educational & global news with real web sources & bilingual support
    try {
        const generated = await enterpriseGenerateNews(lang);
        if (generated && generated.length > 0) {
            dbService.prependNews(generated);
            saveMultipleNewsToFirebase(generated).catch(() => {});
            return dbService.getNews();
        }
    } catch (genErr) {
        console.warn("Enterprise news generator fallback to Gemini Search:", genErr);
    }

    // Priority 3: Fallback using Gemini with Google Search tool
    try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: `List 8 of the latest educational, scientific, national, and global news items relevant for students today.
Provide both English and Hindi versions.
Include title, titleHi, summary, summaryHi, category, sourceName, and official URL for each item.`,
            config: {
                tools: [{googleSearch: {}}],
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            title: { type: Type.STRING },
                            titleHi: { type: Type.STRING },
                            summary: { type: Type.STRING },
                            summaryHi: { type: Type.STRING },
                            category: { type: Type.STRING },
                            sourceName: { type: Type.STRING },
                            url: { type: Type.STRING }
                        }
                    }
                }
            },
        });
        const raw = robustJSONParse(response.text || "[]");
        
        // Extract URLs from grounding chunks if possible
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const chunkUrls = chunks.map((c: any) => c.web?.uri).filter(Boolean);

        const processed: NewsItem[] = raw.map((item: any, idx: number) => ({
            ...item,
            id: `news-live-${Date.now()}-${idx}`,
            date: new Date().toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            timestamp: Date.now(),
            imageUrl: getRelevantNewsImage(item.title || '', item.category || 'Technology', item.summary || '', idx),
            sourceName: item.sourceName || 'Global Wire / Press',
            url: item.url && item.url.startsWith('http') ? item.url : (chunkUrls[idx] || 'https://pib.gov.in')
        }));
        
        dbService.prependNews(processed);
        saveMultipleNewsToFirebase(processed).catch(() => {});
        return dbService.getNews();
    } catch (e) {
        return dbService.getNews();
    }
};

export const fetchFullNewsStory = async (title: string, lang: Language): Promise<string> => {
    try {
        const res = await authFetch('/api/ai/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: 'gemini-4-hydrogen',
                contents: `Provide a detailed 500-word educational report on: "${title}". Include executive summary, background, syllabus importance, and competitive exam relevance. Format with clear Markdown headings and bullet points. ${getLangInstruction(lang)}`
            })
        });
        if (res.ok) {
            const data = await res.json();
            if (data.text) return data.text;
        }
    } catch (e) {
        console.error("News story generation failed:", e);
    }

    return lang === 'hi'
        ? `## 📋 कार्यपालक सारांश\n\n**${title}** पर समसामयिक शैक्षिक एवं राष्ट्रीय विश्लेषण। प्रतियोगी परीक्षाओं (UPSC, State PSC, SSC) के लिए यह एक महत्वपूर्ण समसामयिक विषय है। विस्तृत आधिकारिक जानकारी के लिए कृपया दिए गए स्रोत लिंक पर जाएँ।`
        : `## 📋 Executive Summary\n\nComprehensive academic briefing on **${title}**. Highly relevant for general studies, science & technology, and contemporary affairs. Please consult the official source link for further documentation.`;
};

export const fetchFacts = async (subject: Subject, level: EducationLevel, lang: Language, count: number = 6): Promise<Fact[]> => {
    // Check Permanent DB first to avoid API call
    const cached = dbService.getFacts(subject, level);
    if (cached.length >= count) return cached.slice(0, count);

    try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `List ${count} interesting, high-yield academic facts about ${subject} for ${level}. ${getLangInstruction(lang)}`,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            content: { type: Type.STRING }
                        }
                    }
                }
            }
        });
        const raw = robustJSONParse(response.text || "[]");
        const newFacts = raw.map((f: any, i: number) => ({
            id: `fact-ai-${Date.now()}-${i}`,
            subject,
            level,
            content: f.content
        }));
        
        // Save to DB
        dbService.saveFacts(subject, level, newFacts);
        
        return newFacts;
    } catch (e) {
        return cached;
    }
};

export const fetchDeepDiveArticle = async (topic: string, subject: Subject, level: EducationLevel, lang: Language): Promise<DeepDiveArticle | null> => {
    // Check Permanent DB
    const existing = dbService.getArticle(topic, subject);
    if (existing) return existing;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: `Write a detailed scholarly article on "${topic}" within the field of ${subject} for a ${level} level. Use HTML for structure (<h3>, <p>, <li>). Include an introduction, deep analysis, and future outlook. ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    content: { type: Type.STRING },
                    tags: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
            }
        }
    });
    const data = robustJSONParse(response.text || "{}");
    if (data.title) {
        const article = {
            ...data,
            id: `dd-ai-${Date.now()}`,
            subject,
            level,
            imageUrl: `https://picsum.photos/800/400?random=${Date.now()}`
        };
        dbService.saveArticle(article);
        return article;
    }
    return null;
};

export const fetchQuizQuestions = async (level: EducationLevel, subject: Subject, lang: Language): Promise<Question[]> => {
    // Check Permanent DB
    const cached = dbService.getLastQuiz(subject, level);
    if (cached.length > 0) return cached;

    // 1. Primary: Enterprise AI Quiz Generation with Firebase save
    try {
        const liveQuestions = await enterpriseGenerateQuiz(subject, level, lang);
        if (liveQuestions && liveQuestions.length > 0) {
            dbService.saveLastQuiz(subject, level, liveQuestions);
            return liveQuestions;
        }
    } catch (err) {
        console.warn("Quiz generation fallback to Gemini:", err);
    }

    // 2. Fallback: Server Gemini
    try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Generate 5 challenging multiple-choice questions for ${subject} at ${level} level. Include rationale. ${getLangInstruction(lang)}`,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            question: { type: Type.STRING },
                            options: { type: Type.ARRAY, items: { type: Type.STRING } },
                            correctAnswer: { type: Type.NUMBER, description: "0-based index of correct option" },
                            rationale: { type: Type.STRING }
                        }
                    }
                }
            }
        });
        const raw = robustJSONParse(response.text || "[]");
        const questions = raw.map((q: any, i: number) => ({
            ...q,
            id: `q-ai-${Date.now()}-${i}`,
            level
        }));
        
        if (questions.length > 0) {
            dbService.saveLastQuiz(subject, level, questions);
            return questions;
        }
    } catch (geminiErr) {
        console.warn("Server Gemini quiz generation fallback failed:", geminiErr);
    }

    return [
        {
            id: `static-q-${Date.now()}-1`,
            question: `Which fundamental principle is crucial in ${subject}?`,
            options: ['Conservation principle', 'Equilibrium state', 'Variable optimization', 'Direct derivation'],
            correctAnswer: 0,
            rationale: 'Core theoretical conservation models underpin modern syllabus objectives.',
            level
        }
    ];
};

export const getQuizHint = async (question: string, lang: Language): Promise<string> => {
    // 1. Primary: Enterprise AI Chat
    try {
        const hint = await enterpriseChat(`Provide a small, helpful hint (not the answer) for this question: "${question}". ${getLangInstruction(lang)}`);
        if (hint && hint.trim().length > 0) return hint;
    } catch (e) {
        console.warn("Hint fallback to Gemini:", e);
    }

    // 2. Fallback: Server Gemini
    try {
        const ai = getAI();
        const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `Provide a small, helpful hint (not the answer) for this question: "${question}". ${getLangInstruction(lang)}`,
        });
        if (response.text && response.text.trim().length > 0) {
            return response.text;
        }
    } catch (err) {
        console.warn("Server Gemini hint fallback failed:", err);
    }

    return "Focus on the core definitions and eliminate obvious outlier options first.";
};

export const generateVideo = async (prompt: string): Promise<string | null> => {
    const cached = dbService.getVideo(prompt);
    if (cached) return cached;

    try {
        const ai = getAI();
        const res = await ai.models.generateVideos({
            prompt: prompt,
            config: {
                numberOfVideos: 1,
                resolution: '720p',
                aspectRatio: '16:9'
            }
        });
        if (res && res.url) {
            dbService.saveVideo(prompt, res.url);
            return res.url;
        }
        return null;
    } catch (e) {
        console.error("Video generation failed:", e);
        return null;
    }
};

export const generateImage = async (prompt: string): Promise<string | null> => {
    try {
        const img = await enterpriseTxt2Img(prompt, { style: 'diagram', aspectRatio: '1:1' });
        if (img) return img;
    } catch (imgErr) {
        console.warn("enterpriseTxt2Img note:", imgErr);
    }
    return null;
};

export const analyzeDocument = async (text: string, imageBase64: string | null, url: string, lang: Language): Promise<DocAnalysisResult | null> => {
    const ai = getAI();
    const parts: any[] = [{ text: `Analyze this material. Provide summary, 5 key points, and a 3-question quiz. ${getLangInstruction(lang)}` }];
    if (text) parts.push({ text: `Source Text: ${text}` });
    if (url) parts.push({ text: `Source URL: ${url}` });
    if (imageBase64) parts.push({ inlineData: { data: imageBase64.split(',')[1], mimeType: 'image/jpeg' } });

    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    summary: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    quiz: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                question: { type: Type.STRING },
                                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                                correctAnswer: { type: Type.NUMBER },
                                rationale: { type: Type.STRING }
                            }
                        }
                    }
                }
            }
        }
    });
    const data = robustJSONParse(response.text || "{}");
    if (data.summary) {
        const result = {
            ...data,
            id: `doc-${Date.now()}`,
            title: text?.slice(0, 30) || url?.slice(0, 30) || "Image Analysis",
            timestamp: Date.now()
        };
        dbService.saveDocAnalysis(result);
        return result;
    }
    return null;
};

export const getGroundedChatResponse = async (query: string, sources: LMSource[], lang: Language): Promise<string> => {
    const ai = getAI();
    const sourceContext = sources.map(s => `SOURCE: ${s.title}\nCONTENT: ${s.content}`).join('\n\n');
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Use ONLY the following sources to answer the query: "${query}".\n\n${sourceContext}\n\n${getLangInstruction(lang)}`,
    });
    return response.text || "I cannot find an answer based on the provided sources.";
};

export const generateNotebookGuide = async (sources: LMSource[], lang: Language): Promise<LMGuide | null> => {
    const ai = getAI();
    const sourceContext = sources.map(s => `SOURCE: ${s.title}\nCONTENT: ${s.content}`).join('\n\n');
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Synthesize a notebook guide from these sources. ${getLangInstruction(lang)}\n\n${sourceContext}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    summary: { type: Type.STRING },
                    suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                    topics: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
            }
        }
    });
    return robustJSONParse(response.text || "null");
};

export const translateText = async (text: string, targetLang: string): Promise<string> => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Translate the following text to ${targetLang}. Keep scholarly nuances.\n\n${text}`,
    });
    return response.text || text;
};

export const startVideoGeneration = async (_prompt: string) => {
    throw new Error("AI video rendering is gated for the Pro Studio tier.");
};

export const pollVideoStatus = async (_operation: any) => {
    throw new Error("AI video rendering is gated for the Pro Studio tier.");
};

export const analyzeScholarLens = async (imageBase64: string, query: string, lang: Language): Promise<string> => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
            parts: [
                { text: `${query}. ${getLangInstruction(lang)}` },
                { inlineData: { data: imageBase64, mimeType: 'image/jpeg' } }
            ]
        }
    });
    return response.text || "Unable to analyze image.";
};

export const generateScholarSlides = async (topic: string, lang: Language): Promise<Presentation | null> => {
    const cached = dbService.getSavedResult('slides', topic);
    if (cached) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create an educational 5-slide presentation deck for "${topic}". Include title, bullet points, and speaker notes for each slide. ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    topic: { type: Type.STRING },
                    slides: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                title: { type: Type.STRING },
                                content: { type: Type.ARRAY, items: { type: Type.STRING } },
                                speakerNotes: { type: Type.STRING }
                            }
                        }
                    }
                }
            }
        }
    });
    const data = robustJSONParse(response.text || "{}");
    if (data.slides) {
        const deck = { ...data, id: `deck-${Date.now()}` };
        dbService.saveResult('slides', topic, deck);
        return deck;
    }
    return null;
};

export const analyzeCloudStorage = async (context: string, lang: Language): Promise<CloudInsight[]> => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze this student study metadata and provide 3 strategic insights. ${getLangInstruction(lang)}\n\n${context}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        category: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        recommendation: { type: Type.STRING }
                    }
                }
            }
        }
    });
    return robustJSONParse(response.text || "[]");
};

export const textToTable = async (text: string, lang: Language): Promise<any[]> => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Convert this descriptive data into a structured JSON array of objects suitable for a spreadsheet. ${getLangInstruction(lang)}\n\n${text}`,
        config: { responseMimeType: "application/json" }
    });
    return robustJSONParse(response.text || "[]");
};

export const generateExamQuestions = async (subject: Subject, level: string, board: string, category: string, lang: Language): Promise<ExamQuestion[]> => {
    try {
        const res = await authFetch('/api/ai/exam-questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                subject,
                level: `${level} (${board} - ${category})`,
                language: lang,
                count: 5
            })
        });
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.questions) && data.questions.length > 0) {
                return data.questions.map((q: any, i: number) => ({
                    ...q,
                    id: q.id || `eq-${Date.now()}-${i}`
                }));
            }
        }
    } catch (error) {
        console.warn("Server exam-questions endpoint failed, falling back to generateContent:", error);
    }

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate 5 exam questions for ${subject} (${level}, ${board}, ${category}). ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        type: { type: Type.STRING, description: "MCQ, 2-Mark, or 5-Mark" },
                        question: { type: Type.STRING },
                        answer: { type: Type.STRING }
                    },
                    required: ["type", "question", "answer"]
                }
            }
        }
    });
    const raw = robustJSONParse(response.text || "[]");
    return raw.map((q: any, i: number) => ({ ...q, id: `eq-${Date.now()}-${i}` }));
};

export const evaluatePaper = async (
  paper: ModelPaper,
  answers: Record<string, string>,
  lang: Language
): Promise<GradedPaperResult | null> => {
  const ai = getAI();
  const prompt = `You are a supportive, experienced Indian Board Examiner (CBSE / UP Board / NCERT).
Grade the student's exam paper fairly using BOARD-STYLE LENIENT STEP-MARKING:
1. SPELLING & GRAMMAR TOLERANCE: Do NOT deduct marks for minor spelling mistakes, typos, Hindi/English phonetic spelling errors, or Hinglish phrasing if the scientific/mathematical concept, formula, or core meaning is right. Explicitly set spellingIgnored: true when you forgave minor spelling errors.
2. GENEROUS STEP-MARKING: Even if the final answer is partially incomplete, award fair partial step marks (e.g., 1/3 or 2/4 or 3/5) for correct formula, given values, diagram description, or relevant concept keywords. Explain exactly what step credit was awarded in "stepCredits".
3. ANSWER FORMATTING & PRESENTATION COACH: Evaluate how well the student presented their answers (use of headings, bullet points, underlined key terms, step-by-step formula derivation, boxed final answer, unit mentions, diagram cues). Give a formattingScore (0-10) and 4-6 actionable "formattingSuggestions" so the student can score 10–15% higher in actual board exams!

PAPER: ${JSON.stringify(paper)}
STUDENT ANSWERS: ${JSON.stringify(answers)}

Return strict JSON matching the schema. ${getLangInstruction(lang)}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      maxOutputTokens: 12000,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          totalScore: { type: Type.NUMBER },
          maxScore: { type: Type.NUMBER },
          percentage: { type: Type.NUMBER },
          grade: { type: Type.STRING },
          overallFeedback: { type: Type.STRING },
          spellingToleranceNote: { type: Type.STRING },
          formattingScore: { type: Type.NUMBER },
          formattingSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          questionResults: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                questionId: { type: Type.STRING },
                questionText: { type: Type.STRING },
                userAnswer: { type: Type.STRING },
                obtainedMarks: { type: Type.NUMBER },
                maxMarks: { type: Type.NUMBER },
                status: { type: Type.STRING },
                stepCredits: { type: Type.STRING },
                spellingIgnored: { type: Type.BOOLEAN },
                feedback: { type: Type.STRING },
                idealAnswer: { type: Type.STRING },
              },
              required: [
                'questionId',
                'questionText',
                'userAnswer',
                'obtainedMarks',
                'maxMarks',
                'status',
                'feedback',
                'idealAnswer',
              ],
            },
          },
        },
        required: [
          'totalScore',
          'maxScore',
          'percentage',
          'overallFeedback',
          'spellingToleranceNote',
          'formattingScore',
          'formattingSuggestions',
          'questionResults',
        ],
      },
    },
  });
  return robustJSONParse(response.text || 'null');
};

export interface RichNotesPromptOptions {
  topic: string;
  classLevel?: string;
  subject?: string;
  chapter?: string;
  specificTopic?: string;
  depth: 'short' | 'medium' | 'long';
  lang: Language;
}

export function buildRichNotesRequest(opts: RichNotesPromptOptions) {
  const depthSpecs = {
    short:
      'SHORT CRISP REVISION SHEET: 3–4 focused sections, 1 visual chart/comparison table, 6 key terms, 8 crisp bullet points, 2 easy memory tricks/mnemonics, 1 solved example.',
    medium:
      'MEDIUM STANDARD NCERT MASTER NOTES: 5–6 detailed sections with clear explanations + formulas, 2 visual charts (1 flowchart/cycle + 1 comparison table), 10 key terms, 12 high-yield bullet points, 3 memorable Hindi/English mnemonics, 2 board solved examples, 3 common mistakes to avoid.',
    long:
      'LONG COMPREHENSIVE TOPPER BOOK CHAPTER GUIDE: 7–9 deep textbook-grade sections with thorough explanations, derivations, LaTeX formulas, and real-life analogies; 3 rich visual charts (at least 1 flowchart, 1 comparison table, 1 process/hierarchy diagram); 14+ key definitions; 18+ structured exam bullet points; 4–5 super easy-to-remember memory tricks/acronyms/stories; 4 fully worked board numericals/long answers; 5 common exam mistakes; plus a board scoring strategy.',
  }[opts.depth];

  const scopeLine = [
    opts.classLevel ? `Class/Exam: ${opts.classLevel}` : '',
    opts.subject ? `Subject: ${opts.subject}` : '',
    opts.chapter ? `Chapter: ${opts.chapter}` : '',
    opts.specificTopic ? `Specific Focus Topic: ${opts.specificTopic}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const prompt = `Create extraordinary, deeply structured, visually organized, exam-winning study notes.
TOPIC: "${opts.topic}"
${scopeLine ? `CURRICULUM SCOPE: ${scopeLine}` : ''}
DEPTH REQUIREMENT: ${depthSpecs}

IMPORTANT QUALITY RULES:
- DO NOT write short generic filler. Write thorough, accurate NCERT / Indian Board exam quality content.
- Include clear LaTeX math/physics/chemistry formulas wrapped in $...$ or $$...$$.
- For "visualCharts": include BOTH flowcharts/cycles/hierarchies (with 4–6 clear step nodes) AND comparison tables (with columns and rows) so students see structured visual charts.
- For "memoryTricks": craft genuinely clever, easy-to-recall acronyms, rhymes, or visual stories.
- ${getLangInstruction(opts.lang)}`;

  const config = {
    maxOutputTokens: opts.depth === 'long' ? 14000 : opts.depth === 'medium' ? 10000 : 6000,
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        summary: { type: Type.STRING },
        sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              heading: { type: Type.STRING },
              explanation: { type: Type.STRING },
              bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
              formula: { type: Type.STRING },
              highlightBox: { type: Type.STRING },
            },
            required: ['heading', 'explanation', 'bullets'],
          },
        },
        visualCharts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: 'flowchart | comparison | cycle | hierarchy' },
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                },
              },
              columns: { type: Type.ARRAY, items: { type: Type.STRING } },
              rows: {
                type: Type.ARRAY,
                items: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
            required: ['type', 'title'],
          },
        },
        keyTerms: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              term: { type: Type.STRING },
              definition: { type: Type.STRING },
            },
            required: ['term', 'definition'],
          },
        },
        bulletPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
        memoryTricks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              mnemonic: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ['title', 'mnemonic', 'explanation'],
          },
        },
        solvedExamples: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              solution: { type: Type.STRING },
            },
            required: ['question', 'solution'],
          },
        },
        commonMistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
        examTips: { type: Type.STRING },
      },
      required: [
        'title',
        'summary',
        'sections',
        'visualCharts',
        'keyTerms',
        'bulletPoints',
        'memoryTricks',
        'examTips',
      ],
    },
  };

  return { prompt, config };
}

export const generateExamNotes = async (
  topic: string,
  lang: Language,
  opts?: Partial<Omit<RichNotesPromptOptions, 'topic' | 'lang'>>
) => {
  const { prompt, config } = buildRichNotesRequest({
    topic,
    lang,
    depth: opts?.depth || 'medium',
    classLevel: opts?.classLevel,
    subject: opts?.subject,
    chapter: opts?.chapter,
    specificTopic: opts?.specificTopic,
  });

  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config,
  });
  return robustJSONParse(response.text || 'null');
};

export interface ModelPaperPromptOptions {
  track: 'board' | 'competitive';
  boardOrExam: string;
  classLevel: string;
  stream?: string;
  subject: string;
  chapterFocus?: string;
  paperMode: 'auto' | 'full' | 'short' | 'medium' | 'long' | 'mcq_only' | 'long_only';
  questionCount?: number;
  lang: Language;
}

export function buildFullModelPaperRequest(opts: ModelPaperPromptOptions) {
  const isCompetitive = opts.track === 'competitive';
  const countHint = opts.questionCount && opts.questionCount >= 5 ? opts.questionCount : undefined;

  let blueprint = '';
  let expectedMarks = isCompetitive ? 180 : 70;
  let durationMinutes = 180;

  if (opts.paperMode === 'auto' || opts.paperMode === 'full') {
    if (isCompetitive) {
      const qTotal = countHint || 30;
      expectedMarks = qTotal * 4;
      blueprint = `AUTHENTIC FULL-LENGTH ${opts.boardOrExam} MOCK PAPER (${qTotal} high-standard MCQs with 4 options each, +4/-1 NTA style, organized into 3 balanced difficulty sections: Foundation, Application, and Rank-Booster).`;
    } else {
      expectedMarks = opts.boardOrExam === 'CBSE' ? 80 : 70;
      blueprint = `AUTHENTIC FULL-LENGTH OFFICIAL ${opts.boardOrExam} ${opts.classLevel} BOARD MODEL PAPER (${expectedMarks} Marks, 3 Hours, MINIMUM 26–30 TOTAL QUESTIONS across 5 real board sections):
- Section A: 12 Objective MCQs (1 mark each, MUST include 4 options array)
- Section B: 6 Very Short Answer Questions (2 marks each)
- Section C: 5 Short Answer / Numerical Questions (3 marks each)
- Section D: 3 Long Answer / Derivation Questions with internal OR choice noted in text (5 marks each)
- Section E: 2 Case-Study / Source-Based Questions (4 marks each)`;
    }
  } else if (opts.paperMode === 'short') {
    const qTotal = countHint || 10;
    expectedMarks = qTotal * 2;
    durationMinutes = 45;
    blueprint = `SHORT PRACTICE TEST (${qTotal} total questions: 5 MCQs of 1 mark + 5 Short Answer questions of 3 marks).`;
  } else if (opts.paperMode === 'medium') {
    const qTotal = countHint || 16;
    expectedMarks = 40;
    durationMinutes = 90;
    blueprint = `MEDIUM UNIT TEST (${qTotal} total questions: 6 MCQs of 1 mark + 6 Short Answers of 3 marks + 4 Long/Numerical questions of 4 marks).`;
  } else if (opts.paperMode === 'long') {
    const qTotal = countHint || 28;
    expectedMarks = 80;
    durationMinutes = 180;
    blueprint = `EXTENDED FULL-LENGTH PRACTICE PAPER (MINIMUM ${qTotal} comprehensive questions across Sections A, B, C, D covering MCQs, Numericals, Derivations, Diagrams, and Case Studies).`;
  } else if (opts.paperMode === 'mcq_only') {
    const qTotal = countHint || 25;
    expectedMarks = isCompetitive ? qTotal * 4 : qTotal;
    durationMinutes = 60;
    blueprint = `MCQ-ONLY TEST PAPER: Generate EXACTLY ${qTotal} high-quality Multiple Choice Questions (type: "MCQ", EVERY question MUST have 4 distinct options in "options" array) grouped into 2–3 logical sections.`;
  } else if (opts.paperMode === 'long_only') {
    const qTotal = countHint || 10;
    expectedMarks = qTotal * 5;
    durationMinutes = 120;
    blueprint = `LONG-ANSWER DESCRIPTIVE PAPER: Generate EXACTLY ${qTotal} comprehensive 5-mark / 6-mark Long Answer, Derivation, and Numerical questions (type: "Long") matching official board standards.`;
  }

  const chapterLine = opts.chapterFocus?.trim()
    ? `CHAPTER / UNIT FOCUS (STRICTLY restrict ALL questions to this chapter/topic): "${opts.chapterFocus.trim()}"`
    : 'SYLLABUS SCOPE: Balanced full-syllabus coverage across all key NCERT chapters.';

  const prompt = `Generate a COMPLETE, FULL-LENGTH, exam-authentic question paper. DO NOT generate a short or incomplete paper.
TRACK: ${isCompetitive ? `Competitive Exam (${opts.boardOrExam})` : `School Board (${opts.boardOrExam} · ${opts.classLevel}${opts.stream ? ` · ${opts.stream}` : ''})`}
SUBJECT: ${opts.subject}
${chapterLine}
PAPER BLUEPRINT:
${blueprint}

STRICT RULES:
- Include EVERY question requested in the blueprint (never stop at 5 questions for a full/auto/long paper!).
- Format all mathematical, physics, and chemistry expressions cleanly in LaTeX ($...$).
- Include concise "answerKey" for every question so students can verify after submission.
- Use clear unique question IDs like "q1", "q2", ...
- ${getLangInstruction(opts.lang)}`;

  const config = {
    maxOutputTokens: 15500,
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        subject: { type: Type.STRING },
        totalMarks: { type: Type.NUMBER },
        durationMinutes: { type: Type.NUMBER },
        sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              instruction: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    type: { type: Type.STRING },
                    question: { type: Type.STRING },
                    marks: { type: Type.NUMBER },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    answerKey: { type: Type.STRING },
                  },
                  required: ['id', 'type', 'question', 'marks'],
                },
              },
            },
            required: ['title', 'instruction', 'questions'],
          },
        },
      },
      required: ['title', 'subject', 'totalMarks', 'sections'],
    },
  };

  return { prompt, config, expectedMarks, durationMinutes };
}

export const generateModelPaperStream = async function* (
  subject: string,
  level: string,
  board: string,
  lang: Language,
  imageBase64?: string
): AsyncGenerator<{ text: string; questionsFound: number }, ModelPaper | null, unknown> {
  const { prompt, config } = buildFullModelPaperRequest({
    track: /neet|jee|cuet|nda/i.test(board) || /neet|jee|cuet|nda/i.test(level) ? 'competitive' : 'board',
    boardOrExam: board,
    classLevel: level,
    subject,
    paperMode: 'auto',
    lang,
  });

  const ai = getAI();
  const response = await ai.models.generateContentStream({
    model: 'gemini-4-hydrogen',
    contents: imageBase64
      ? {
          parts: [
            { text: prompt },
            { inlineData: { data: imageBase64.split(',')[1], mimeType: 'image/jpeg' } },
          ],
        }
      : prompt,
    config,
  });

  let accumulatedText = '';
  for await (const chunk of response) {
    accumulatedText += chunk.text;
    const matches = accumulatedText.match(/"question"\s*:\s*"/g);
    const questionsFound = matches ? matches.length : 0;
    yield { text: accumulatedText, questionsFound };
  }

  const data = robustJSONParse(accumulatedText || '{}');
  if (data && data.sections) {
    data.id = data.id || `paper_${Date.now()}`;
    data.board = board;
    data.level = level;
    data.createdAt = Date.now();
    return data;
  }
  return null;
};

export const generateCompetitiveQuizStream = async function* (exam: string, subject: string, lang: Language, level: number = 1): AsyncGenerator<{ text: string, progress: number, questions: Question[] }, Question[] | null, unknown> {
    const ai = getAI();
    const prompt = `Generate a high-quality competitive exam quiz for ${exam} ${subject} at difficulty Level ${level}/4. 
    Level 1 is basic, Level 4 is extremely challenging/advanced.
    Return a JSON object containing a "questions" array with 10 challenging multiple-choice questions. 
    Each question must have: question text, 4 options, correctAnswer (0-3), and a detailed rationale/explanation.
    ${getLangInstruction(lang)}`;

    const response = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
            maxOutputTokens: 8192,
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    questions: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                question: { type: Type.STRING },
                                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                                correctAnswer: { type: Type.NUMBER },
                                rationale: { type: Type.STRING }
                            },
                            required: ["question", "options", "correctAnswer", "rationale"]
                        }
                    }
                },
                required: ["questions"]
            }
        }
    });

    let accumulatedText = '';
    let questions: Question[] = [];
    for await (const chunk of response) {
        accumulatedText += chunk.text;
        const matches = accumulatedText.match(/"question"\s*:\s*"/g);
        const count = matches ? matches.length : 0;
        const progress = Math.min(Math.round((count / 10) * 100), 99);
        
        yield { text: accumulatedText, progress, questions: [] };
    }

    const raw = robustJSONParse(accumulatedText || "{}");
    let batchRaw = [];
    if (raw && Array.isArray(raw.questions)) {
        batchRaw = raw.questions;
    } else if (raw && Array.isArray(raw)) {
        batchRaw = raw;
    } else if (raw && raw.data && Array.isArray(raw.data.questions)) {
        batchRaw = raw.data.questions;
    }

    if (batchRaw.length > 0) {
        questions = batchRaw.map((q: any, i: number) => ({
            ...q,
            id: `ai-quiz-${Date.now()}-${i}`,
            level: "Competitive"
        }));
        yield { text: accumulatedText, progress: 100, questions };
        return questions;
    }
    console.error("Failed to parse quiz questions", accumulatedText);
    return null;
};

export const generateCompetitiveMockPaperStream = async function* (exam: string, subject: string, lang: Language, level: number = 1, totalQuestions: number = 125): AsyncGenerator<{ text: string, progress: number, questions: Question[] }, Question[] | null, unknown> {
    const ai = getAI();
    let allQuestions: Question[] = [];
    let completedQuestions = 0;
    const batchSize = 25;
    const numBatches = Math.ceil(totalQuestions / batchSize);

    for (let b = 0; b < numBatches; b++) {
        const qsToGenerate = Math.min(batchSize, totalQuestions - completedQuestions);
        if (qsToGenerate <= 0) break;

        const prompt = `Generate batch ${b+1} of ${numBatches} for a full-length competitive mock paper for ${exam} ${subject} at difficulty Level ${level}/4.
        Level 1 is standard, Level 4 is extremely advanced/tough.
        Return a JSON object containing a "questions" array with exactly ${qsToGenerate} high-difficulty multiple-choice questions covering new syllabus topics (do not repeat).
        Each question must have: question text, 4 options, correctAnswer (0-3), and a detailed rationale/explanation.
        ${getLangInstruction(lang)}`;

        try {
            const response = await ai.models.generateContentStream({
                model: 'gemini-4-hydrogen',
                contents: prompt,
                config: {
                    maxOutputTokens: 8192,
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                            questions: {
                                type: Type.ARRAY,
                                items: {
                                    type: Type.OBJECT,
                                    properties: {
                                        question: { type: Type.STRING },
                                        options: { type: Type.ARRAY, items: { type: Type.STRING } },
                                        correctAnswer: { type: Type.NUMBER },
                                        rationale: { type: Type.STRING }
                                    },
                                    required: ["question", "options", "correctAnswer", "rationale"]
                                }
                            }
                        },
                        required: ["questions"]
                    }
                }
            });

            let accumulatedText = '';
            for await (const chunk of response) {
                accumulatedText += chunk.text;
                const matches = accumulatedText.match(/"question"\s*:\s*"/g);
                const currentBatchCount = matches ? matches.length : 0;
                const progress = Math.min(Math.round(((completedQuestions + currentBatchCount) / totalQuestions) * 100), 99);
                
                yield { text: accumulatedText, progress, questions: allQuestions };
            }

            const raw = robustJSONParse(accumulatedText || "{}");
            let batchRaw = [];
            if (raw && Array.isArray(raw.questions)) {
                batchRaw = raw.questions;
            } else if (raw && Array.isArray(raw)) {
                batchRaw = raw;
            } else if (raw && raw.data && Array.isArray(raw.data.questions)) {
                batchRaw = raw.data.questions;
            }
            
            if (batchRaw.length > 0) {
                const batchQuestions = batchRaw.map((q: any, i: number) => ({
                    ...q,
                    id: `ai-mock-${Date.now()}-${b}-${i}`,
                    level: "Competitive"
                }));
                allQuestions = allQuestions.concat(batchQuestions);
                completedQuestions += batchQuestions.length;
            } else {
                 console.error("No questions found in this batch. accumulation:", accumulatedText);
            }
        } catch (error) {
            console.error("Error generating batch", b, error);
            break;
        }
    }

    if (allQuestions.length > 0) {
        yield { text: 'completed', progress: 100, questions: allQuestions };
        return allQuestions;
    }
    
    console.error("Failed to parse mock questions");
    return null;
};

export const generateModelPaper = async (subject: string, level: string, board: string, lang: Language, imageBase64?: string): Promise<ModelPaper | null> => {
    const aiKey = `${subject}_${level}_${board}`;
    const cached = dbService.getSavedResult('paper', aiKey);
    if (cached) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: imageBase64 ? 
            { parts: [{ text: `Generate a 100-mark ${board} exam paper for ${subject} based on this image source. ${getLangInstruction(lang)}` }, { inlineData: { data: imageBase64.split(',')[1], mimeType: 'image/jpeg' } }] } :
            `Generate a 100-mark ${board} exam paper for ${subject} (${level}). ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    subject: { type: Type.STRING },
                    totalMarks: { type: Type.NUMBER },
                    sections: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                title: { type: Type.STRING },
                                instruction: { type: Type.STRING },
                                questions: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            id: { type: Type.STRING },
                                            type: { type: Type.STRING },
                                            question: { type: Type.STRING },
                                            marks: { type: Type.NUMBER },
                                            options: { type: Type.ARRAY, items: { type: Type.STRING } }
                                        },
                                        required: ["id", "type", "question", "marks"]
                                    }
                                }
                            },
                            required: ["title", "instruction", "questions"]
                        }
                    }
                },
                required: ["subject", "totalMarks", "sections"]
            }
        }
    });
    const data = robustJSONParse(response.text || '{}');
    if (data.sections) {
        data.board = board;
        data.level = level;
        data.createdAt = Date.now();
        dbService.saveResult('paper', aiKey, data);
    }
    return data;
};

export const searchPlaces = async (query: string, lang: Language): Promise<GeoResult> => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Provide educational facts about historical places in: ${query}. ${getLangInstruction(lang)}`,
        config: { tools: [{ googleMaps: {} }] }
    });
    const places = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => ({
        title: chunk.maps?.title || "Educational Site",
        uri: chunk.maps?.uri || "#"
    })) || [];
    return { text: response.text || "", places };
};

export const performGlobalSearch = async (query: string, lang: Language) => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `${query}. ${getLangInstruction(lang)}`,
        config: { tools: [{ googleSearch: {} }] }
    });
    const citations = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => ({
        title: chunk.web?.title || "Search Result",
        uri: chunk.web?.uri || "#"
    })) || [];
    return { text: response.text || "", citations };
};

export type GeminiModel = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export async function* streamGeminiResponse(prompt: string, model: GeminiModel = 'gemini-4-hydrogen', useSearch: boolean = false) {
    try {
        const ai = getAI();
        const response = await ai.models.generateContentStream({
            model: model || 'gemini-4-hydrogen',
            contents: prompt,
            config: {
                tools: useSearch ? [{ googleSearch: {} }] : undefined
            }
        });

        let hasYielded = false;
        for await (const chunk of response) {
            const text = chunk.text || "";
            if (text) {
                hasYielded = true;
                const chunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
                const sources = chunks.map((c: any) => ({
                    title: c.web?.title || c.maps?.title || "Source",
                    url: c.web?.uri || c.maps?.uri || "#"
                })).filter((s: any) => s.url !== "#");

                yield { text, sources };
            }
        }
        if (hasYielded) return;
    } catch (err: any) {
        console.warn("Server Gemini stream failed:", err?.message || err);
    }

    yield {
        text: "Unable to connect to the AI tutor right now. Please try again in a moment.",
        sources: []
    };
}

const VALID_TTS_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

/**
 * Generates playable WAV audio via server-side Gemini TTS (gemini-3.8-flash-lite-tts).
 * Returns a ready-to-play data:audio/wav;base64,... URI.
 */
export const generateSpeech = async (text: string, voiceOrLang: string = 'Kore'): Promise<string | null> => {
    const cleanText = String(text || '').trim().slice(0, 2500);
    if (!cleanText) return null;

    const voiceName = VALID_TTS_VOICES.has(voiceOrLang)
        ? voiceOrLang
        : voiceOrLang === 'hi'
        ? 'Zephyr'
        : 'Kore';

    const key = `speech_wav_${voiceName}_${cleanText.slice(0, 60)}`;
    const cached = dbService.getSavedResult('speech', key);
    if (typeof cached === 'string' && cached.startsWith('data:audio/')) {
        return cached;
    }

    try {
        const res = await authFetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: cleanText, voice: voiceName })
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data.audioBase64) {
            const mime = data.mimeType || 'audio/wav';
            const dataUrl = `data:${mime};base64,${data.audioBase64}`;
            dbService.saveResult('speech', key, dataUrl);
            return dataUrl;
        }
        return null;
    } catch (e) {
        console.warn("Speech generation error:", e);
        return null;
    }
};

export interface LiveTutorConnection {
    sendAudio: (base64Pcm16k: string) => void;
    close: () => void;
}

/**
 * Opens an authenticated WebSocket bridge to /api/live backed by Gemini Live (gemini-3.8-live).
 */
export const connectLiveTutor = async (
    lang: Language,
    callbacks: {
        onopen?: () => void;
        onaudio?: (base64Pcm24k: string) => void;
        oninterrupted?: () => void;
        onerror?: (err: string) => void;
        onclose?: () => void;
    }
): Promise<LiveTutorConnection> => {
    const token = await getAuthToken();
    if (!token) {
        throw new Error("Please sign in to start a Live Voice Tutor session.");
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const voice = lang === 'hi' ? 'Zephyr' : 'Kore';
    const wsUrl = `${protocol}//${window.location.host}/api/live?token=${encodeURIComponent(token)}&lang=${encodeURIComponent(lang)}&voice=${encodeURIComponent(voice)}`;

    return new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        let settled = false;

        ws.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                if (msg.type === 'ready') {
                    if (!settled) {
                        settled = true;
                        callbacks.onopen?.();
                        resolve({
                            sendAudio: (base64Pcm16k: string) => {
                                if (ws.readyState === WebSocket.OPEN) {
                                    ws.send(JSON.stringify({ type: 'audio', data: base64Pcm16k }));
                                }
                            },
                            close: () => {
                                try {
                                    ws.close(1000, 'Session ended by user');
                                } catch {
                                    // ignore
                                }
                            }
                        });
                    }
                } else if (msg.type === 'audio' && msg.data) {
                    callbacks.onaudio?.(msg.data);
                } else if (msg.type === 'interrupted') {
                    callbacks.oninterrupted?.();
                } else if (msg.type === 'error') {
                    const errMsg = msg.message || 'Live voice session error.';
                    callbacks.onerror?.(errMsg);
                    if (!settled) {
                        settled = true;
                        reject(new Error(errMsg));
                    }
                }
            } catch {
                // ignore malformed frames
            }
        };

        ws.onerror = () => {
            const errMsg = 'Unable to connect to live voice server.';
            callbacks.onerror?.(errMsg);
            if (!settled) {
                settled = true;
                reject(new Error(errMsg));
            }
        };

        ws.onclose = () => {
            callbacks.onclose?.();
            if (!settled) {
                settled = true;
                reject(new Error('Voice session closed before becoming ready.'));
            }
        };
    });
};

export const generateStudyBuddyLesson = async (topic: string, level: string, lang: Language) => {
    const cached = dbService.getSavedResult('buddy_lesson', topic);
    if (cached) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Masterclass tutor on "${topic}" for ${level}. ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    parts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    followUps: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
            }
        }
    });
    const data = robustJSONParse(response.text || "{}");
    if (data.title) dbService.saveResult('buddy_lesson', topic, data);
    return data;
};

export const analyzeCode = async (code: string, lang: string, mode: string, targetLang?: string): Promise<CodeSnippet | null> => {
    const cacheKey = `code_${mode}_${code.slice(0, 30)}`;
    const cached = dbService.getSavedResult('code_analysis', cacheKey);
    if (cached) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Code ${mode}: ${code}. ${targetLang ? 'Target: ' + targetLang : ''}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    code: { type: Type.STRING },
                    language: { type: Type.STRING },
                    explanation: { type: Type.STRING }
                }
            }
        }
    });
    const data = robustJSONParse(response.text || "{}");
    const snippet = { ...data, id: `code-${Date.now()}`, timestamp: Date.now() };
    
    if (snippet.title) {
        dbService.saveResult('code_analysis', cacheKey, snippet);
        dbService.saveCodeSnippet(snippet); // Also save to history
    }
    
    return snippet;
};

export const generateMindMapData = async (topic: string, lang: Language): Promise<MindMapNode | null> => {
    const cached = dbService.getMindMap(topic);
    if (cached) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Mind map tree for ${topic}. ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    label: { type: Type.STRING },
                    children: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                label: { type: Type.STRING },
                                children: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { label: { type: Type.STRING } } } }
                            }
                        }
                    }
                }
            }
        }
    });
    const data = robustJSONParse(response.text || "null");
    if (data) dbService.saveMindMap(topic, data);
    return data;
};

export const generateCareerRoadmap = async (interests: string, strengths: string, subjects: string, lang: Language): Promise<CareerRoadmap[]> => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Career roadmap for interests: ${interests}, strengths: ${strengths}. ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        careerTitle: { type: Type.STRING },
                        matchScore: { type: Type.NUMBER },
                        description: { type: Type.STRING },
                        skillsRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
                        educationPath: { type: Type.ARRAY, items: { type: Type.STRING } },
                        potentialRoles: { type: Type.ARRAY, items: { type: Type.STRING } }
                    }
                }
            }
        }
    });
    return robustJSONParse(response.text || "[]");
};

export const generateStudyPlan = async (exam: string, days: number, subjects: string, lang: Language): Promise<StudyPlan | null> => {
    // Check Permanent DB
    const cached = dbService.getPlan(exam);
    if (cached) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Study plan for ${exam} (${days} days). ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    examName: { type: Type.STRING },
                    totalDays: { type: Type.NUMBER },
                    schedule: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                day: { type: Type.NUMBER },
                                topics: { type: Type.ARRAY, items: { type: Type.STRING } },
                                tasks: { type: Type.ARRAY, items: { type: Type.STRING } }
                            }
                        }
                    }
                }
            }
        }
    });
    const plan = robustJSONParse(response.text || "null");
    if (plan) dbService.savePlan(exam, plan);
    return plan;
};

export const fetchCompetitionTopics = async (exam: string, subject: string, lang: Language): Promise<CompetitionTopic[]> => {
    // Check Permanent DB
    const cached = dbService.getCompetitionTopics(exam, subject);
    if (cached.length > 0) return cached;

    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Priority topics for ${exam} in ${subject}. ${getLangInstruction(lang)}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                        importance: { type: Type.STRING }
                    }
                }
            }
        }
    });
    const raw = robustJSONParse(response.text || "[]");
    const topics = raw.map((t: any, i: number) => ({ ...t, id: `ct-ai-${Date.now()}-${i}` }));
    
    if (topics.length > 0) {
        dbService.saveCompetitionTopics(exam, subject, topics);
    }
    
    return topics;
};
