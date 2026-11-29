import { authFetch } from './authService';

export interface GroundingSource {
  title: string;
  url: string;
}

export interface NewsStreamResult {
  fullText: string;
  sources: GroundingSource[];
}

/**
 * Streams live educational & current-affairs news updates via authenticated /api/ai/stream
 */
export async function streamGoogleNews(
  topic: string,
  lang: 'en' | 'hi' = 'en',
  onUpdate: (accumulatedText: string, sources: GroundingSource[]) => void
): Promise<NewsStreamResult> {
  let fullText = '';
  const isHi = lang === 'hi';
  const prompt = `Provide a live, structured educational and scientific news briefing regarding "${topic}" formatted in clear Markdown. Include syllabus and competitive exam relevance. ${
    isHi ? 'Respond strictly in authentic Devanagari Hindi.' : 'Respond in clear English.'
  }`;

  try {
    const response = await authFetch('/api/ai/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-4-hydrogen',
        contents: prompt,
      }),
    });

    if (response.ok && response.body) {
      const reader = response.body.getReader();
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
              fullText += parsed.text;
              onUpdate(fullText, []);
            }
          } catch {
            // ignore partial JSON
          }
        }
      }

      if (fullText.trim().length > 0) {
        return { fullText, sources: [] };
      }
    }
  } catch (err) {
    console.warn('[News Streaming] Falling back to generate endpoint:', err);
  }

  try {
    const fallbackRes = await authFetch('/api/ai/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
      }),
    });
    if (fallbackRes.ok) {
      const data = await fallbackRes.json();
      fullText = data.text || '';
      onUpdate(fullText, []);
      return { fullText, sources: [] };
    }
  } catch (genErr) {
    console.error('News streaming fallback error:', genErr);
  }

  const defaultMsg = isHi
    ? `### लाइव शैक्षिक समाचार: ${topic}\n\nअभी लाइव फ़ीड उपलब्ध नहीं है। कृपया कुछ क्षण बाद पुनः प्रयास करें।`
    : `### Live Educational Wire: ${topic}\n\nLive news synthesis is temporarily unavailable. Please try again shortly.`;

  onUpdate(defaultMsg, []);
  return { fullText: defaultMsg, sources: [] };
}
