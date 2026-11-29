import React, { useState, useEffect } from 'react';
import { Volume2, Loader2, AlertCircle, Download } from 'lucide-react';
import { generateSpeech } from '../services/geminiService';

const VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;

export const AudioStudio: React.FC = () => {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [voice, setVoice] = useState<(typeof VOICES)[number]>('Kore');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (audioUrl && audioUrl.startsWith('blob:')) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const handleGenerate = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const dataUrl = await generateSpeech(text, voice);
      if (dataUrl) {
        if (audioUrl && audioUrl.startsWith('blob:')) {
          URL.revokeObjectURL(audioUrl);
        }
        const blob = await fetch(dataUrl).then((res) => res.blob());
        setAudioUrl(URL.createObjectURL(blob));
      } else {
        setError('Could not synthesize speech right now. Please try again.');
      }
    } catch {
      setError('Speech generation failed. Please verify you are signed in and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-20">
      <div className="text-center">
        <div className="bg-amber-100 w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto mb-6 text-amber-700">
          <Volume2 className="w-10 h-10" />
        </div>
        <h2 className="text-4xl font-black text-slate-900">Audio Studio</h2>
        <p className="text-slate-500 font-medium mt-2">
          Turn your study notes into clear spoken WAV lectures
        </p>
      </div>

      <div className="bg-white p-8 sm:p-10 rounded-[3rem] shadow-xl border border-slate-100 space-y-8">
        <div className="flex flex-wrap gap-3 justify-center">
          {VOICES.map((v) => (
            <button
              key={v}
              onClick={() => setVoice(v)}
              className={`px-5 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                voice === v
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {v}
            </button>
          ))}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your study notes here to convert to spoken audio..."
          className="w-full h-64 p-6 sm:p-8 bg-slate-50 border border-slate-200 rounded-[2rem] font-medium text-lg focus:bg-white outline-none transition-all"
        />

        {error && (
          <div className="flex items-center gap-2.5 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          onClick={handleGenerate}
          disabled={loading || !text.trim()}
          className="w-full py-5 bg-slate-900 text-white rounded-[2.5rem] font-black text-lg flex items-center justify-center gap-3 hover:bg-indigo-600 transition-colors disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Synthesizing Audio...</span>
            </>
          ) : (
            <>
              <Volume2 className="w-5 h-5" />
              <span>Generate Audio Lecture</span>
            </>
          )}
        </button>

        {audioUrl && (
          <div className="p-6 bg-amber-50 rounded-[2rem] border border-amber-100 flex flex-col items-center gap-4">
            <p className="text-xs font-black text-amber-700 uppercase tracking-wider">
              Playback Ready ({voice} · WAV)
            </p>
            <audio controls src={audioUrl} className="w-full" />
            <a
              href={audioUrl}
              download={`edusphere-lecture-${voice.toLowerCase()}.wav`}
              className="inline-flex items-center gap-2 text-sm font-bold text-amber-700 hover:text-amber-900 underline"
            >
              <Download className="w-4 h-4" />
              Download WAV Lecture
            </a>
          </div>
        )}
      </div>
    </div>
  );
};