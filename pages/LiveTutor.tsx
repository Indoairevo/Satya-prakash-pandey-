import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, PhoneOff, Bot, Volume2, AlertCircle } from 'lucide-react';
import { connectLiveTutor, LiveTutorConnection } from '../services/geminiService';
import { useAppContext } from '../App';

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export const LiveTutor: React.FC = () => {
  const { language } = useAppContext();
  const [isCalling, setIsCalling] = useState(false);
  const [status, setStatus] = useState('Ready to connect');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const isMutedRef = useRef(false);
  const sessionRef = useRef<LiveTutorConnection | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const stopPlaybackQueue = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const endCall = useCallback(() => {
    setIsCalling(false);
    setStatus('Ready to connect');

    stopPlaybackQueue();

    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    sessionRef.current?.close();
    sessionRef.current = null;

    inputCtxRef.current?.close().catch(() => {});
    inputCtxRef.current = null;

    outputCtxRef.current?.close().catch(() => {});
    outputCtxRef.current = null;
  }, [stopPlaybackQueue]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    return () => {
      endCall();
    };
  }, [endCall]);

  const playPcm24k = useCallback((base64Data: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const binary = atob(base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
    if (int16.length === 0) return;

    const buffer = ctx.createBuffer(1, int16.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < int16.length; i++) {
      channel[i] = int16[i] / 32768.0;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startTime = Math.max(nextStartTimeRef.current, ctx.currentTime + 0.02);
    source.start(startTime);
    nextStartTimeRef.current = startTime + buffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const startCall = async () => {
    setErrorMsg(null);
    setIsCalling(true);
    setStatus('Connecting to Live Tutor...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = 0;

      const connection = await connectLiveTutor(language, {
        onopen: () => {
          setStatus('Voice Linked — Speak Now');
        },
        onaudio: (base64Pcm24k) => {
          playPcm24k(base64Pcm24k);
        },
        oninterrupted: () => {
          stopPlaybackQueue();
        },
        onerror: (msg) => {
          setErrorMsg(msg);
          endCall();
        },
        onclose: () => {
          endCall();
        },
      });

      sessionRef.current = connection;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (isMutedRef.current || !sessionRef.current) return;
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        sessionRef.current.sendAudio(int16ToBase64(pcm));
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not start live voice session. Check microphone permissions.');
      endCall();
    }
  };

  return (
    <div className="h-[calc(100vh-140px)] flex flex-col items-center justify-center bg-slate-900 rounded-[3rem] relative overflow-hidden px-6">
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/10 to-transparent pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center text-center space-y-10 max-w-lg">
        <div
          className={`w-44 h-44 rounded-full bg-indigo-600 flex items-center justify-center shadow-[0_0_50px_rgba(79,70,229,0.4)] ${
            isCalling ? 'animate-pulse' : ''
          }`}
        >
          <Bot className="w-20 h-20 text-white" />
        </div>

        <div className="space-y-3">
          <h2 className="text-4xl font-black text-white tracking-tight">Live Academic Tutor</h2>
          <p className="text-indigo-300 font-bold uppercase tracking-[0.25em] text-xs flex items-center justify-center gap-3">
            {isCalling && <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />}
            {status}
          </p>
          {errorMsg && (
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-rose-500/20 border border-rose-400/30 text-rose-200 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {!isCalling ? (
          <button
            onClick={startCall}
            className="px-10 py-4 bg-white text-slate-900 rounded-[2rem] font-black text-lg shadow-2xl hover:bg-indigo-50 transition-all active:scale-95 flex items-center gap-3"
          >
            <Volume2 className="w-6 h-6 text-indigo-600" /> Start Speaking
          </button>
        ) : (
          <div className="flex gap-6">
            <button
              onClick={() => setIsMuted((m) => !m)}
              className={`p-5 rounded-full transition-all ${
                isMuted ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
              title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {isMuted ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
            </button>
            <button
              onClick={endCall}
              className="p-5 bg-rose-600 text-white rounded-full shadow-2xl hover:bg-rose-700 transition-all active:scale-95"
              title="End voice session"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
          </div>
        )}
      </div>

      {isCalling && (
        <div className="absolute bottom-14 flex gap-1.5 items-end h-10">
          {[0.5, 0.8, 1, 0.6, 0.9, 0.4, 0.7].map((h, i) => (
            <div
              key={i}
              className="w-1.5 bg-indigo-400 rounded-full animate-bounce"
              style={{ height: `${h * 100}%`, animationDelay: `${i * 100}ms` }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
