import React, { useState, useRef, useEffect } from 'react';
import {
  Cpu,
  Send,
  Sparkles,
  Terminal,
  Activity,
  Layers,
  CheckCircle,
  Search,
  MapPin,
  ExternalLink,
  Mic,
  Square,
  Copy,
  Radio,
  Volume2,
  Zap,
  Globe,
  Compass,
  FileAudio,
  ChevronDown,
  Trash2,
} from 'lucide-react';
import { audioFx } from '../../services/audioFx';
import { LiveVoiceModal } from '../LiveVoiceModal';
import { GroundingMode, GeminiModelTier, GroundingSource } from '../../types';

interface ChatMessage {
  id: string;
  sender: 'user' | 'model';
  text: string;
  timestamp: Date;
  modelUsed?: string;
  groundingType?: 'search' | 'maps' | 'none';
  sources?: GroundingSource[];
  searchQueries?: string[];
}

interface GeminiHubProps {
  onVoiceCommandHint?: (hint: string) => void;
  onOpenLiveVoice?: () => void;
}

export const GeminiHub: React.FC<GeminiHubProps> = ({
  onVoiceCommandHint,
  onOpenLiveVoice,
}) => {
  // Navigation tabs within Gemini Hub: 'chat' | 'transcribe' | 'specs'
  const [activeSubTab, setActiveSubTab] = useState<'chat' | 'transcribe' | 'specs'>('chat');

  // Multi-Turn Chatbot State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init_1',
      sender: 'model',
      text: 'Good day Sir! Main AIGPT hoon. Live Google Search active hai — aapka har sawaal real-time Google par check hoga! Kuch bhi poochiye.',
      timestamp: new Date(),
      modelUsed: 'gemini-4-hydrogen',
      groundingType: 'search',
      sources: [],
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [selectedMode, setSelectedMode] = useState<GroundingMode>('search');
  const [selectedModel, setSelectedModel] = useState<GeminiModelTier>('gemini-3.8-flash');
  const [isLoading, setIsLoading] = useState(false);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<string>('Location: Default (San Francisco)');
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(420);

  // Live Voice Modal trigger
  const [showLiveVoiceModal, setShowLiveVoiceModal] = useState(false);

  // Audio Transcription Studio State (gemini-3.5-transcribe)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribedText, setTranscribedText] = useState<string | null>(null);
  const [transcriptionError, setTranscriptionError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Request user geolocation for accurate Google Maps Grounding
  const handleDetectLocation = () => {
    if ('geolocation' in navigator) {
      setLocationStatus('Acquiring GPS coordinates...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          setUserLocation(coords);
          setLocationStatus(
            `GPS Active: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
          );
          audioFx.playAcknowledge();
        },
        (err) => {
          console.warn('Geolocation error:', err);
          setLocationStatus('GPS Access denied. Using standard spatial indexing.');
        }
      );
    } else {
      setLocationStatus('Geolocation API not supported in this browser.');
    }
  };

  // Send message in Multi-turn Chat
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isLoading) return;

    const userMsgText = inputText.trim();
    setInputText('');
    audioFx.playClick();

    const userMessage: ChatMessage = {
      id: 'usr_' + Date.now(),
      sender: 'user',
      text: userMsgText,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    const startTime = performance.now();

    try {
      // Map history for multi-turn conversation
      const historyPayload = messages.map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        text: m.text,
      }));

      const res = await fetch('/api/gemini/grounded-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsgText,
          history: historyPayload,
          mode: selectedMode,
          modelPreference: selectedModel,
          userLocation: userLocation,
        }),
      });

      const elapsed = Math.round(performance.now() - startTime);
      setLastLatencyMs(elapsed);

      if (res.ok) {
        const data = await res.json();
        const modelMessage: ChatMessage = {
          id: 'model_' + Date.now(),
          sender: 'model',
          text: data.text || 'Neural response empty.',
          timestamp: new Date(),
          modelUsed: data.modelUsed || selectedModel,
          groundingType: data.groundingType || 'none',
          sources: data.sources || [],
          searchQueries: data.searchQueries || [],
        };
        setMessages((prev) => [...prev, modelMessage]);
        audioFx.playAcknowledge();
      } else {
        const errorMsg: ChatMessage = {
          id: 'err_' + Date.now(),
          sender: 'model',
          text: 'Communications relay error. Status ' + res.status,
          timestamp: new Date(),
          groundingType: 'none',
        };
        setMessages((prev) => [...prev, errorMsg]);
      }
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: 'err_' + Date.now(),
        sender: 'model',
        text: 'Failed to connect to Gemini backend: ' + err.message,
        timestamp: new Date(),
        groundingType: 'none',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  // Play assistant response using TTS
  const handleSpeakText = async (text: string) => {
    try {
      audioFx.playClick();
      const res = await fetch('/api/gemini/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: 'Puck' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.audio) {
          const snd = new Audio(`data:audio/wav;base64,${data.audio}`);
          snd.play().catch(console.warn);
        }
      }
    } catch (err) {
      console.warn('TTS playback error:', err);
    }
  };

  // Audio Recording with MediaRecorder for gemini-3.5-transcribe
  const handleStartRecording = async () => {
    try {
      audioFx.playClick();
      setTranscriptionError(null);
      setTranscribedText(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      setRecordingDuration(0);

      timerIntervalRef.current = setInterval(() => {
        setRecordingDuration((d) => d + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Microphone access denied:', err);
      setTranscriptionError('Microphone permission required: ' + err.message);
    }
  };

  const handleStopAndTranscribe = async () => {
    if (!mediaRecorderRef.current || !isRecording) return;
    audioFx.playClick();
    clearInterval(timerIntervalRef.current);
    setIsRecording(false);

    mediaRecorderRef.current.onstop = async () => {
      try {
        setIsTranscribing(true);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

        // Convert blob to base64
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(',')[1];
          if (!base64Audio) {
            setTranscriptionError('Failed to encode audio file.');
            setIsTranscribing(false);
            return;
          }

          try {
            const res = await fetch('/api/gemini/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64Audio,
                mimeType: 'audio/webm',
                prompt:
                  'Transcribe this voice recording accurately in original language and Hinglish words. Output only the clean text transcript.',
              }),
            });

            if (res.ok) {
              const data = await res.json();
              setTranscribedText(data.transcript || 'No speech detected in audio.');
              audioFx.playAcknowledge();
            } else {
              setTranscriptionError('Gemini 3.5 Transcribe failed. Status: ' + res.status);
            }
          } catch (e: any) {
            setTranscriptionError('Transcription request failed: ' + e.message);
          } finally {
            setIsTranscribing(false);
          }
        };
      } catch (err: any) {
        setTranscriptionError('Failed processing audio: ' + err.message);
        setIsTranscribing(false);
      }
    };

    mediaRecorderRef.current.stop();
    mediaRecorderRef.current.stream.getTracks().forEach((track) => track.stop());
  };

  return (
    <div className="space-y-6">
      {/* Live Voice Modal */}
      <LiveVoiceModal
        isOpen={showLiveVoiceModal}
        onClose={() => setShowLiveVoiceModal(false)}
      />

      {/* Main Header with Capabilities Overview */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
            <Cpu className="w-7 h-7" />
          </div>
          <div>
            <div className="text-[11px] font-mono-tech text-emerald-400 uppercase tracking-widest flex items-center gap-2">
              <span>GEMINI MULTI-CORE NEURAL MATRIX</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="font-hud text-xl text-slate-100 uppercase tracking-wider font-bold">
              Gemini 3.8 Flash & Live Architecture
            </div>
          </div>
        </div>

        {/* Live Voice Launch Button & Latency */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowLiveVoiceModal(true)}
            className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-slate-950 font-hud text-xs uppercase font-extrabold rounded-lg shadow-lg shadow-cyan-500/20 transition-all flex items-center gap-2"
          >
            <Radio className="w-4 h-4 animate-pulse" />
            <span>Launch Live Voice (gemini-3.8-live)</span>
          </button>

          <div className="flex items-center gap-2 text-xs font-mono-tech">
            <span className="flex items-center gap-1.5 text-emerald-400 bg-emerald-950/40 px-2.5 py-1 rounded border border-emerald-500/30">
              <CheckCircle className="w-3.5 h-3.5" />
              ONLINE
            </span>
            {lastLatencyMs && (
              <span className="text-cyan-400 bg-slate-800 px-2.5 py-1 rounded border border-slate-700">
                {lastLatencyMs}ms
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-cyan-500/20 pb-2">
        <button
          onClick={() => setActiveSubTab('chat')}
          className={`px-4 py-2 rounded-lg font-hud text-xs uppercase tracking-wider font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'chat'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Grounded Multi-Turn Chat</span>
        </button>

        <button
          onClick={() => setActiveSubTab('transcribe')}
          className={`px-4 py-2 rounded-lg font-hud text-xs uppercase tracking-wider font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'transcribe'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileAudio className="w-4 h-4" />
          <span>Gemini 3.5 Transcribe Studio</span>
        </button>

        <button
          onClick={() => setActiveSubTab('specs')}
          className={`px-4 py-2 rounded-lg font-hud text-xs uppercase tracking-wider font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'specs'
              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Model Architecture & Grounding Specs</span>
        </button>
      </div>

      {/* TAB 1: Grounded Multi-Turn Chat */}
      {activeSubTab === 'chat' && (
        <div className="space-y-4">
          {/* Grounding Mode & Model Controls Bar */}
          <div className="p-3 rounded-lg bg-slate-900/80 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-3 text-xs font-mono-tech">
            {/* Grounding Mode Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400 uppercase text-[10px]">Grounding Mode:</span>
              {(['auto', 'search', 'maps', 'fast', 'complex'] as GroundingMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setSelectedMode(mode)}
                  className={`px-2.5 py-1 rounded border text-[11px] uppercase transition-all flex items-center gap-1.5 ${
                    selectedMode === mode
                      ? mode === 'search'
                        ? 'bg-blue-600/30 text-blue-300 border-blue-500'
                        : mode === 'maps'
                        ? 'bg-emerald-600/30 text-emerald-300 border-emerald-500'
                        : mode === 'complex'
                        ? 'bg-purple-600/30 text-purple-300 border-purple-500'
                        : 'bg-cyan-600/30 text-cyan-300 border-cyan-500'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {mode === 'search' && <Search className="w-3 h-3 text-blue-400" />}
                  {mode === 'maps' && <MapPin className="w-3 h-3 text-emerald-400" />}
                  {mode === 'auto' && <Sparkles className="w-3 h-3 text-cyan-400" />}
                  {mode === 'complex' && <Zap className="w-3 h-3 text-purple-400" />}
                  {mode === 'fast' && <Activity className="w-3 h-3 text-amber-400" />}
                  <span>{mode}</span>
                </button>
              ))}
            </div>

            {/* Model Selector & Location detector */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleDetectLocation}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 flex items-center gap-1 text-[11px]"
                title="Detect GPS for local Maps grounding"
              >
                <Compass className="w-3 h-3 text-emerald-400" />
                <span>{userLocation ? 'GPS Calibrated' : 'Calibrate GPS'}</span>
              </button>

              <button
                onClick={() => setMessages([])}
                className="p-1.5 rounded bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 border border-slate-700 transition-colors"
                title="Clear Chat History"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Location status pill if active */}
          {userLocation && (
            <div className="px-3 py-1.5 bg-emerald-950/30 rounded border border-emerald-500/20 text-[11px] font-mono-tech text-emerald-400 flex items-center justify-between">
              <span>{locationStatus}</span>
              <span className="text-[10px] text-slate-400">
                Maps grounding will prioritize local places
              </span>
            </div>
          )}

          {/* Scrollable Conversation Thread */}
          <div className="h-[460px] overflow-y-auto p-4 rounded-xl bg-slate-950 border border-cyan-500/20 space-y-4 font-mono-tech text-xs">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl p-3.5 space-y-2 border ${
                    msg.sender === 'user'
                      ? 'bg-cyan-950/40 text-cyan-100 border-cyan-500/30 shadow-md shadow-cyan-900/10'
                      : 'bg-slate-900/90 text-slate-200 border-slate-800 shadow-md'
                  }`}
                >
                  {/* Sender header & Grounding Badges */}
                  <div className="flex items-center justify-between gap-3 text-[10px] border-b border-slate-800/80 pb-1">
                    <span className="font-bold uppercase text-slate-400 flex items-center gap-1.5">
                      {msg.sender === 'user' ? (
                        <span className="text-cyan-400">USER // YOU</span>
                      ) : (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <Cpu className="w-3 h-3" />
                          AIGPT ({msg.modelUsed || 'gemini-4-hydrogen'})
                        </span>
                      )}
                    </span>

                    <div className="flex items-center gap-2">
                      {/* Grounding Badges */}
                      {msg.groundingType === 'search' && (
                        <span className="px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-500/40 flex items-center gap-1 font-semibold">
                          <Search className="w-2.5 h-2.5" />
                          GOOGLE SEARCH GROUNDED
                        </span>
                      )}
                      {msg.groundingType === 'maps' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 flex items-center gap-1 font-semibold">
                          <MapPin className="w-2.5 h-2.5" />
                          GOOGLE MAPS GROUNDED
                        </span>
                      )}

                      {/* Text-To-Speech Button */}
                      {msg.sender === 'model' && (
                        <button
                          onClick={() => handleSpeakText(msg.text)}
                          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-cyan-300 transition-colors"
                          title="Listen with TTS"
                        >
                          <Volume2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Message Body */}
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-100 text-[13px]">
                    {msg.text}
                  </p>

                  {/* Grounding Sources & Places URLs (Required by Maps / Search Skill) */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <ExternalLink className="w-2.5 h-2.5 text-cyan-400" />
                        <span>Verified Grounding Sources:</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.sources.map((src, i) => (
                          <a
                            key={i}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-cyan-950 text-cyan-300 hover:text-cyan-200 border border-cyan-500/20 text-[11px] transition-colors"
                          >
                            <span>{src.title || 'Source Link'}</span>
                            <ExternalLink className="w-2.5 h-2.5 text-cyan-400" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Search Queries List */}
                  {msg.searchQueries && msg.searchQueries.length > 0 && (
                    <div className="text-[10px] text-slate-500 flex items-center gap-1">
                      <span>Search queries executed:</span>
                      <span className="text-slate-400">
                        {msg.searchQueries.join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-3 p-3 bg-slate-900/60 rounded-xl border border-cyan-500/20 text-cyan-400">
                <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                <span className="animate-pulse">
                  {selectedMode === 'search'
                    ? 'Executing Google Search grounding...'
                    : selectedMode === 'maps'
                    ? 'Querying Google Maps spatial database...'
                    : selectedMode === 'complex'
                    ? 'Reasoning with Gemini 4 Argon...'
                    : 'Querying neural core...'}
                </span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar */}
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              placeholder="Ask anything (e.g. 'Best Italian food nearby', 'Latest world news', 'Explain quantum computing in Hinglish')..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isLoading}
              className="flex-1 p-3 bg-slate-950 border border-cyan-500/30 rounded-xl text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400 font-mono-tech"
            />

            <button
              type="submit"
              disabled={isLoading || !inputText.trim()}
              className="px-6 py-3 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-hud text-xs uppercase font-extrabold rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-cyan-500/20"
            >
              <Send className="w-4 h-4" />
              <span>Send Pulse</span>
            </button>
          </form>

          {/* Quick Query Suggestions */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tech text-slate-400">
            <span className="text-[11px] text-slate-500 uppercase">Try asking:</span>
            {[
              'Nearest coffee shops and bakery near me',
              'What is the latest score in Cricket World Cup?',
              'Who won the Nobel prize recently?',
              'What are top attractions in Tokyo?',
            ].map((hint, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setInputText(hint);
                }}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-cyan-950/60 text-slate-300 hover:text-cyan-300 border border-slate-800 transition-colors text-[11px]"
              >
                "{hint}"
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Audio Transcription Studio (gemini-3.5-transcribe) */}
      {activeSubTab === 'transcribe' && (
        <div className="p-6 rounded-xl bg-slate-900/80 border border-emerald-500/30 space-y-6">
          <div className="flex items-center justify-between border-b border-emerald-500/20 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <FileAudio className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-hud text-lg text-slate-100 font-bold uppercase tracking-wider">
                  Gemini 3.5 Transcribe Studio
                </h3>
                <p className="text-xs text-slate-400 font-mono-tech">
                  High-precision audio speech-to-text model supporting fluid Hinglish, Hindi, and English accents.
                </p>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded bg-emerald-950 text-emerald-400 border border-emerald-500/30 font-mono-tech text-xs">
              MODEL: gemini-3.5-transcribe
            </span>
          </div>

          {/* Recording Console */}
          <div className="flex flex-col items-center justify-center p-8 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="relative">
              {isRecording && (
                <div className="absolute inset-0 rounded-full bg-rose-500/20 animate-ping" />
              )}
              <button
                onClick={isRecording ? handleStopAndTranscribe : handleStartRecording}
                disabled={isTranscribing}
                className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-xl ${
                  isRecording
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30 scale-105'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/30'
                }`}
              >
                {isRecording ? (
                  <Square className="w-8 h-8 fill-current" />
                ) : (
                  <Mic className="w-8 h-8" />
                )}
              </button>
            </div>

            <div className="text-center font-mono-tech">
              <div className="text-sm font-bold text-slate-200">
                {isRecording
                  ? `RECORDING ACTIVE // 00:${recordingDuration < 10 ? '0' : ''}${recordingDuration}`
                  : isTranscribing
                  ? 'TRANSCRIBING AUDIO VIA GEMINI 3.5...'
                  : 'Click to start recording voice snippet'}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {isRecording
                  ? 'Speak freely in Hinglish or English. Click button when finished.'
                  : 'Capture conversations, meeting notes, or long commands.'}
              </p>
            </div>
          </div>

          {/* Error notice if any */}
          {transcriptionError && (
            <div className="p-3 rounded bg-rose-950/60 border border-rose-500/30 text-rose-300 text-xs font-mono-tech">
              {transcriptionError}
            </div>
          )}

          {/* Transcribed Output Display */}
          {transcribedText && (
            <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-3 font-mono-tech">
              <div className="flex items-center justify-between text-xs text-emerald-400 border-b border-emerald-500/20 pb-2">
                <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4" />
                  Transcribed Text Output
                </span>
                <span className="text-slate-400">gemini-3.5-transcribe verified</span>
              </div>

              <p className="text-sm text-slate-100 whitespace-pre-wrap leading-relaxed p-3 bg-slate-900 rounded-lg border border-slate-800">
                {transcribedText}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(transcribedText);
                    audioFx.playClick();
                  }}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 text-xs flex items-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy to Clipboard</span>
                </button>

                <button
                  onClick={() => {
                    setInputText(transcribedText);
                    setActiveSubTab('chat');
                    audioFx.playClick();
                  }}
                  className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded text-xs flex items-center gap-1.5 transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send to AIGPT Chat</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Model Architecture & Grounding Specs */}
      {activeSubTab === 'specs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-slate-900/70 border border-cyan-500/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono-tech text-cyan-400 uppercase">
              <Radio className="w-4 h-4" />
              <span>Real-Time Voice Stream</span>
            </div>
            <div className="font-hud text-lg text-slate-100 font-bold">gemini-3.8-live</div>
            <p className="text-xs text-slate-400">
              Low-latency bi-directional voice streaming over WebSocket. Operates with 16kHz PCM audio capture and 24kHz audio synthesis.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-900/70 border border-blue-500/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono-tech text-blue-400 uppercase">
              <Search className="w-4 h-4" />
              <span>Google Search Grounding</span>
            </div>
            <div className="font-hud text-lg text-slate-100 font-bold">
              gemini-3.8-flash + googleSearch
            </div>
            <p className="text-xs text-slate-400">
              Connects to Google Search index in real-time. Grounding chunks extract web URLs, source citations, and current facts.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-900/70 border border-emerald-500/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono-tech text-emerald-400 uppercase">
              <MapPin className="w-4 h-4" />
              <span>Google Maps Grounding</span>
            </div>
            <div className="font-hud text-lg text-slate-100 font-bold">
              gemini-3.8-flash + googleMaps
            </div>
            <p className="text-xs text-slate-400">
              Accesses real-time Google Maps places, reviews, directions, and locations with lat/lng geolocation retrieval.
            </p>
          </div>

          <div className="p-4 rounded-lg bg-slate-900/70 border border-purple-500/20 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono-tech text-purple-400 uppercase">
              <Cpu className="w-4 h-4" />
              <span>Complex STEM Reasoning</span>
            </div>
            <div className="font-hud text-lg text-slate-100 font-bold">gemini-4-argon</div>
            <p className="text-xs text-slate-400">
              Advanced reasoning and STEM problem solving with high thinking levels.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
