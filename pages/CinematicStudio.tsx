import React, { useState } from 'react';
import { Film, Sparkles, Lock, Loader2, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getGeminiResponse } from '../services/geminiService';
import { useAppContext } from '../App';

export const CinematicStudio: React.FC = () => {
  const { language } = useAppContext();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [storyboard, setStoryboard] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGenerateStoryboard = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    try {
      const script = await getGeminiResponse(
        `Create a concise 4-scene educational video storyboard (Scene title, Visual description, Voiceover narration) for: "${prompt}".`,
        language
      );
      setStoryboard(script);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-20">
      <div className="text-center space-y-4">
        <div className="bg-slate-900 text-white w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto shadow-xl">
          <Film className="w-9 h-9" />
        </div>
        <h2 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tighter">
          Cinematic Studio
        </h2>
        <p className="text-slate-500 text-lg">
          Plan educational animations with AI storyboards — direct video rendering is gated for the Pro Studio tier
        </p>
      </div>

      <div className="bg-white rounded-[2.5rem] p-8 sm:p-10 shadow-xl border border-slate-100 space-y-6">
        <div className="bg-amber-50 p-5 rounded-2xl border border-amber-200 flex items-start gap-3.5 text-amber-900">
          <Lock className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
          <div className="space-y-1">
            <p className="text-xs font-black uppercase tracking-wider">
              Pro Studio Tier — Video Rendering Preview
            </p>
            <p className="text-sm text-amber-800 leading-relaxed">
              Cloud video synthesis is currently gated while this workspace runs on the standard Gemini tier. You can draft complete multi-scene scripts below or listen to narrated lectures in Audio Studio.
            </p>
          </div>
        </div>

        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe an educational animation concept (e.g. Blood cells traveling through an artery with clear biological labels)..."
          className="w-full h-40 bg-slate-50 p-6 rounded-3xl focus:outline-none focus:ring-4 focus:ring-indigo-100 focus:bg-white transition-all text-base font-medium resize-none border border-slate-200"
        />

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleGenerateStoryboard}
            disabled={loading || !prompt.trim()}
            className="flex-1 py-4 px-6 bg-slate-900 text-white rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 hover:bg-indigo-600 transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
            <span>{loading ? 'Drafting Storyboard...' : 'Generate AI Storyboard Script'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/dashboard/audiostudio')}
            className="py-4 px-6 bg-paper border border-black/10 text-ink rounded-2xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-slate-100 transition-colors"
          >
            <span>Open Audio Studio</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {storyboard && (
        <div className="bg-slate-900 text-slate-100 rounded-[2.5rem] p-8 sm:p-10 shadow-2xl space-y-4">
          <div className="text-xs font-black uppercase tracking-widest text-indigo-300">
            Generated Educational Storyboard
          </div>
          <div className="whitespace-pre-wrap leading-relaxed text-slate-200 text-sm sm:text-base">
            {storyboard}
          </div>
        </div>
      )}
    </div>
  );
};
