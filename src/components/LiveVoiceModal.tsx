import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Radio,
  X,
  Volume2,
  VolumeX,
  Activity,
  Sparkles,
  Zap,
  Cpu,
  Layers,
  AlertCircle,
  Wifi,
} from 'lucide-react';
import { audioFx } from '../services/audioFx';

interface LiveVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTranscriptAction?: (text: string) => void;
}

export const LiveVoiceModal: React.FC<LiveVoiceModalProps> = ({
  isOpen,
  onClose,
  onTranscriptAction,
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isTalking, setIsTalking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Initializing Gemini 3.8 Live session...');
  const [volumeLevel, setVolumeLevel] = useState(0);

  // Audio Context and WebSocket references
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);

  // Convert Float32Array PCM to 16-bit PCM ArrayBuffer (Little Endian)
  const floatTo16BitPCM = (input: Float32Array): ArrayBuffer => {
    const output = new DataView(new ArrayBuffer(input.length * 2));
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return output.buffer;
  };

  // Convert ArrayBuffer to base64
  const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  // Stop queued and active audio sources on interruption
  const stopModelPlayback = () => {
    scheduledSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch (_) {}
    });
    scheduledSourcesRef.current = [];
    nextStartTimeRef.current = 0;
    setIsTalking(false);
  };

  // Play incoming 24kHz raw PCM little-endian audio chunk
  const playAudioChunk = (base64Data: string) => {
    if (isMuted || !outputAudioCtxRef.current) return;
    const ctx = outputAudioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(console.warn);
    }

    try {
      const binary = atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const dataView = new DataView(bytes.buffer);
      const numSamples = bytes.length / 2;
      const float32Data = new Float32Array(numSamples);

      for (let i = 0; i < numSamples; i++) {
        const int16 = dataView.getInt16(i * 2, true);
        float32Data[i] = int16 < 0 ? int16 / 32768 : int16 / 32767;
      }

      const audioBuffer = ctx.createBuffer(1, numSamples, 24000);
      audioBuffer.copyToChannel(float32Data, 0);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const currentTime = ctx.currentTime;
      if (nextStartTimeRef.current < currentTime) {
        nextStartTimeRef.current = currentTime + 0.05;
      }

      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;
      scheduledSourcesRef.current.push(source);

      setIsTalking(true);

      source.onended = () => {
        const idx = scheduledSourcesRef.current.indexOf(source);
        if (idx > -1) {
          scheduledSourcesRef.current.splice(idx, 1);
        }
        if (scheduledSourcesRef.current.length === 0) {
          setIsTalking(false);
        }
      };
    } catch (err) {
      console.error('Failed to decode/play audio chunk:', err);
    }
  };

  const startLiveSession = async () => {
    try {
      setStatusMessage('Requesting audio sensors...');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      mediaStreamRef.current = stream;

      // Input: 16kHz for mic capture required by Gemini Live
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      inputAudioCtxRef.current = inputCtx;

      // Output: 24kHz for Gemini Live audio playback
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      outputAudioCtxRef.current = outputCtx;

      setStatusMessage('Connecting to Gemini 3.8 Live neural bridge...');
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/live`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        setStatusMessage('Bi-directional neural audio link active (gemini-3.8-live)');
        audioFx.playAcknowledge();

        // Setup microphone processor
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(2048, 1, 1);
        processorRef.current = processor;

        source.connect(processor);
        processor.connect(inputCtx.destination);

        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const inputData = e.inputBuffer.getChannelData(0);

          // Calculate volume for HUD meter
          let sum = 0;
          for (let i = 0; i < inputData.length; i++) {
            sum += Math.abs(inputData[i]);
          }
          const avg = sum / inputData.length;
          setVolumeLevel(Math.min(100, Math.round(avg * 500)));
          setIsUserSpeaking(avg > 0.015);

          // Convert to 16-bit PCM and send to server
          const pcmBuffer = floatTo16BitPCM(inputData);
          const base64 = arrayBufferToBase64(pcmBuffer);
          ws.send(JSON.stringify({ audio: base64 }));
        };
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.audio) {
            playAudioChunk(msg.audio);
          }
          if (msg.interrupted) {
            stopModelPlayback();
            setStatusMessage('Interrupted. Listening to your voice, Sir...');
          }
          if (msg.error) {
            console.warn('Gemini Live server warning:', msg.error);
            setStatusMessage(`Live Core: ${msg.error}`);
          }
        } catch (e) {
          console.error('Error handling live message:', e);
        }
      };

      ws.onerror = (err) => {
        console.error('Gemini Live WS error:', err);
        setStatusMessage('Neural bridge connection error. Retrying...');
      };

      ws.onclose = () => {
        setIsConnected(false);
        setStatusMessage('Neural connection closed.');
      };
    } catch (err: any) {
      console.error('Error starting live voice session:', err);
      setStatusMessage('Microphone access denied or connection failed: ' + err.message);
    }
  };

  const cleanupSession = () => {
    stopModelPlayback();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(console.warn);
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(console.warn);
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    setIsConnected(false);
    setIsTalking(false);
    setIsUserSpeaking(false);
    setVolumeLevel(0);
  };

  useEffect(() => {
    if (isOpen) {
      startLiveSession();
    } else {
      cleanupSession();
    }
    return () => {
      cleanupSession();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="relative w-full max-w-2xl bg-slate-950 border-2 border-cyan-500/50 rounded-2xl p-6 shadow-2xl shadow-cyan-500/20 text-slate-100 flex flex-col items-center overflow-hidden">
        {/* Holographic background grid lines */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(6,182,212,0.15),transparent_60%)] pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-cyan-400 bg-slate-900 border border-slate-700 rounded-lg transition-colors z-10"
          title="Close Live Session"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header telemetry */}
        <div className="w-full flex items-center justify-between border-b border-cyan-500/20 pb-3 mb-6">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Radio className="w-4 h-4 animate-pulse" />
            </span>
            <div>
              <div className="text-[10px] font-mono-tech uppercase tracking-widest text-cyan-400">
                REAL-TIME VOICE STREAM // ZERO-LATENCY
              </div>
              <h2 className="font-hud text-lg font-bold uppercase tracking-wider text-slate-100 flex items-center gap-2">
                Gemini 3.8 Live API Core
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono-tech">
            <span
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded border ${
                isConnected
                  ? 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30'
                  : 'text-amber-400 bg-amber-950/40 border-amber-500/30'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              {isConnected ? 'LIVE WEBSOCKET' : 'CONNECTING'}
            </span>
          </div>
        </div>

        {/* Visualizer & Arc Reactor Sphere */}
        <div className="relative my-6 flex items-center justify-center">
          {/* Animated concentric rings */}
          <div
            className={`absolute w-64 h-64 rounded-full border border-cyan-500/20 transition-all duration-300 ${
              isTalking ? 'scale-125 border-cyan-400/50 animate-ping' : ''
            }`}
          />
          <div
            className={`absolute w-52 h-52 rounded-full border border-dashed border-cyan-500/40 transition-transform duration-700 ${
              isTalking ? 'animate-spin' : isUserSpeaking ? 'rotate-45' : ''
            }`}
          />
          <div
            className={`absolute w-40 h-40 rounded-full bg-cyan-500/10 blur-xl transition-all duration-200 ${
              isTalking
                ? 'scale-150 bg-cyan-400/30'
                : isUserSpeaking
                ? 'scale-125 bg-emerald-400/30'
                : 'scale-100'
            }`}
          />

          {/* Central Reactor Orb */}
          <div
            className={`relative w-32 h-32 rounded-full bg-slate-900 border-2 flex flex-col items-center justify-center shadow-inner transition-all duration-200 ${
              isTalking
                ? 'border-cyan-400 shadow-cyan-500/50 scale-105'
                : isUserSpeaking
                ? 'border-emerald-400 shadow-emerald-500/50 scale-105'
                : 'border-cyan-500/30 shadow-cyan-900/30'
            }`}
          >
            {isTalking ? (
              <Volume2 className="w-12 h-12 text-cyan-400 animate-pulse" />
            ) : isUserSpeaking ? (
              <Mic className="w-12 h-12 text-emerald-400 animate-bounce" />
            ) : (
              <Activity className="w-12 h-12 text-cyan-500/60" />
            )}

            <span className="text-[10px] font-mono-tech mt-1 text-slate-300 uppercase tracking-wider">
              {isTalking ? 'AIGPT SPEAKING' : isUserSpeaking ? 'LISTENING' : 'STANDING BY'}
            </span>
          </div>
        </div>

        {/* Live Audio Level Equalizer Bar */}
        <div className="w-full max-w-md my-2 flex items-center gap-1.5 justify-center h-8">
          {Array.from({ length: 24 }).map((_, i) => {
            const activeHeight = Math.max(
              4,
              Math.min(
                32,
                isTalking
                  ? Math.sin(Date.now() / 150 + i) * 16 + 14
                  : isUserSpeaking
                  ? (volumeLevel / 100) * 32 * Math.sin((i / 24) * Math.PI)
                  : 4
              )
            );
            return (
              <div
                key={i}
                className={`w-1 rounded-full transition-all duration-100 ${
                  isTalking
                    ? 'bg-cyan-400'
                    : isUserSpeaking
                    ? 'bg-emerald-400'
                    : 'bg-slate-700'
                }`}
                style={{ height: `${activeHeight}px` }}
              />
            );
          })}
        </div>

        {/* Status Display Message */}
        <div className="my-3 px-4 py-2 rounded bg-slate-900/80 border border-cyan-500/30 text-xs font-mono-tech text-cyan-300 text-center max-w-lg">
          {statusMessage}
        </div>

        {/* Specs and Telemetry Cards */}
        <div className="w-full grid grid-cols-3 gap-2 my-4 text-xs font-mono-tech">
          <div className="p-2.5 rounded bg-slate-900/70 border border-slate-800 flex flex-col items-center">
            <span className="text-slate-500 uppercase text-[10px]">Model</span>
            <span className="text-cyan-400 font-bold">gemini-3.8-live</span>
          </div>
          <div className="p-2.5 rounded bg-slate-900/70 border border-slate-800 flex flex-col items-center">
            <span className="text-slate-500 uppercase text-[10px]">Audio Stream</span>
            <span className="text-emerald-400 font-bold">16kHz In / 24kHz Out</span>
          </div>
          <div className="p-2.5 rounded bg-slate-900/70 border border-slate-800 flex flex-col items-center">
            <span className="text-slate-500 uppercase text-[10px]">Voice Persona</span>
            <span className="text-amber-400 font-bold">Zephyr (Hinglish)</span>
          </div>
        </div>

        {/* Control Action Buttons */}
        <div className="flex items-center gap-4 mt-2">
          <button
            onClick={() => {
              const nextMuted = !isMuted;
              setIsMuted(nextMuted);
              if (nextMuted) stopModelPlayback();
            }}
            className={`px-4 py-2 rounded-lg font-hud text-xs uppercase font-semibold flex items-center gap-2 border transition-all ${
              isMuted
                ? 'bg-amber-950/60 text-amber-400 border-amber-500/40'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-cyan-400'
            }`}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{isMuted ? 'Muted' : 'Mute Speaker'}</span>
          </button>

          <button
            onClick={stopModelPlayback}
            className="px-4 py-2 rounded-lg font-hud text-xs uppercase font-semibold bg-cyan-950/60 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-900/60 transition-all flex items-center gap-2"
          >
            <Zap className="w-4 h-4" />
            <span>Interrupt / Cut Model</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg font-hud text-xs uppercase font-bold bg-rose-600/80 hover:bg-rose-500 text-white transition-all"
          >
            End Live Voice
          </button>
        </div>

        <div className="text-[11px] font-mono-tech text-slate-500 mt-4 text-center">
          Speak naturally in Hindi or English (Hinglish). No wake word or clicking required.
        </div>
      </div>
    </div>
  );
};
