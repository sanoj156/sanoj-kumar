import React, { useState, useEffect, useRef, memo } from 'react';
import {
  Send,
  Plus,
  Trash2,
  MessageSquare,
  Globe,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Mic,
  MicOff,
  Square,
  ExternalLink,
  PanelLeft,
  Sparkles,
  BookOpen,
  Code2,
  Search,
  PenLine,
  Radio,
  ShieldCheck,
  Languages,
  Zap,
} from 'lucide-react';
import { GroundingSource } from '../types';
import { audioFx } from '../services/audioFx';
import { voiceService } from '../services/voiceService';

type ChatLanguageMode = 'auto' | 'english' | 'hinglish';

interface AiChatHubProps {
  onOpenLiveVoice?: () => void;
}

interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  sources?: GroundingSource[];
  searchQueries?: string[];
  groundingType?: 'search' | 'none';
  deepResearched?: boolean;
  liveFast?: boolean;
  latencyMs?: number;
  isError?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: AiChatMessage[];
}

const STORAGE_KEY = 'jarvis_ai_chat_sessions_v1';

const STARTER_PROMPTS = [
  {
    icon: BookOpen,
    title: 'Study & Exam Prep',
    subtitle: 'Clear step-by-step explanations',
    prompt: 'Explain Ohm\'s Law and key Electricity formulas with a quick practice example.',
  },
  {
    icon: Search,
    title: 'Live Web Research',
    subtitle: 'Latest news and real-time facts',
    prompt: 'What are the top technology and science headlines today?',
    requiresSearch: true,
  },
  {
    icon: Code2,
    title: 'Coding Assistant',
    subtitle: 'Write, debug, and explain code',
    prompt: 'Write a clean Python calculator script and explain how each function works.',
  },
  {
    icon: PenLine,
    title: 'Writing & Strategy',
    subtitle: 'Emails, scripts, and content ideas',
    prompt: 'Give me 5 high-retention content ideas to grow a technology channel.',
  },
];

// Memoized safe Markdown renderer (prevents re-rendering older messages during streaming)
const FormattedMessage = memo<{ text: string }>(({ text }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopyCode = (code: string, idx: number) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  const blocks = text.split(/(```[\s\S]*?```)/g);

  const renderInline = (line: string, keyPrefix: string) => {
    const tokens = line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
    return tokens.map((token, idx) => {
      if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
        return (
          <code
            key={`${keyPrefix}-${idx}`}
            className="px-1.5 py-0.5 rounded bg-slate-800/90 text-cyan-200 font-mono text-[13px] border border-slate-700/80"
          >
            {token.slice(1, -1)}
          </code>
        );
      }
      if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
        return (
          <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-white">
            {token.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{token}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2.5 text-[15px] leading-relaxed text-slate-100">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;

          return (
            <div
              key={bIdx}
              className="rounded-lg overflow-hidden border border-slate-700/80 bg-[#080d1a]"
            >
              <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-400">
                <span className="font-mono">{lang || 'code'}</span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(code.trim(), bIdx)}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {copiedIdx === bIdx ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 overflow-x-auto text-[13px] font-mono text-cyan-100 leading-relaxed">
                <code>{code.trim()}</code>
              </pre>
            </div>
          );
        }

        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;

              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="text-base font-semibold text-cyan-200 pt-1">
                    {renderInline(trimmed.slice(4), `${bIdx}-${lIdx}`)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lIdx} className="text-lg font-semibold text-white pt-1.5">
                    {renderInline(trimmed.slice(3), `${bIdx}-${lIdx}`)}
                  </h3>
                );
              }

              if (/^[-*•]\s+/.test(trimmed)) {
                return (
                  <div key={lIdx} className="flex items-start gap-2.5 pl-1">
                    <span className="text-cyan-400 mt-1.5 text-xs select-none">•</span>
                    <span className="flex-1">
                      {renderInline(trimmed.replace(/^[-*•]\s+/, ''), `${bIdx}-${lIdx}`)}
                    </span>
                  </div>
                );
              }

              const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
              if (numMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2.5 pl-1">
                    <span className="text-cyan-400 font-mono text-xs mt-1 tabular-nums select-none">
                      {numMatch[1]}.
                    </span>
                    <span className="flex-1">
                      {renderInline(numMatch[2], `${bIdx}-${lIdx}`)}
                    </span>
                  </div>
                );
              }

              return (
                <p key={lIdx} className="whitespace-pre-wrap">
                  {renderInline(line, `${bIdx}-${lIdx}`)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
});

FormattedMessage.displayName = 'FormattedMessage';

function createEmptySession(): ChatSession {
  return {
    id: 'chat_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    title: 'New Chat',
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

function loadSavedSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage parse error
  }
  return [createEmptySession()];
}

export const AiChatHub: React.FC<AiChatHubProps> = ({ onOpenLiveVoice }) => {
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSavedSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const initial = loadSavedSessions();
    return initial[0].id;
  });
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMsg, setStreamingMsg] = useState<{
    sessionId: string;
    msgId: string;
    text: string;
  } | null>(null);
  const [useSearch, setUseSearch] = useState(true);
  const [liveFastMode, setLiveFastMode] = useState(true);
  const [liveWsConnected, setLiveWsConnected] = useState(false);
  const [deepResearch, setDeepResearch] = useState(false);
  const [languageMode, setLanguageMode] = useState<ChatLanguageMode>('auto');
  const [showSidebar, setShowSidebar] = useState(true);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionsRef = useRef<ChatSession[]>(sessions);
  const isStreamingRef = useRef<boolean>(false);

  // Persistent Live Neural WebSocket (text-only streaming in normal chat — completely silent)
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveTurnHandlerRef = useRef<{
    onTranscript: (delta: string) => void;
    onComplete: () => void;
    onError: (msg: string) => void;
  } | null>(null);

  sessionsRef.current = sessions;

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];

  // Debounced localStorage persistence (NEVER runs during active token streaming -> eliminates lag/freeze)
  useEffect(() => {
    if (isStreaming) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 25)));
      } catch {
        // ignore quota errors
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [sessions, isStreaming]);

  // Smooth throttled scroll to bottom on new messages or streamed chunks
  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const frameId = requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(frameId);
  }, [activeSession?.messages.length, streamingMsg?.text]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [inputText]);

  // Manage persistent Live Neural WebSocket when Live Fast Mode is enabled (text-only, silent in normal chat)
  useEffect(() => {
    if (!liveFastMode) {
      if (liveWsRef.current) {
        liveWsRef.current.close();
        liveWsRef.current = null;
      }
      setLiveWsConnected(false);
      return;
    }

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connectLive = () => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/live?lang=${encodeURIComponent(languageMode)}&mode=chat`);
      liveWsRef.current = ws;

      ws.onopen = () => {
        if (!cancelled) setLiveWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.ready && !cancelled) {
            setLiveWsConnected(true);
          }
          if (msg.outputTranscript && liveTurnHandlerRef.current) {
            liveTurnHandlerRef.current.onTranscript(msg.outputTranscript);
          }
          if (msg.turnComplete && liveTurnHandlerRef.current) {
            liveTurnHandlerRef.current.onComplete();
          }
          if (msg.error && liveTurnHandlerRef.current) {
            liveTurnHandlerRef.current.onError(msg.error);
          }
        } catch {
          // ignore malformed WS frames
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setLiveWsConnected(false);
        if (liveTurnHandlerRef.current) {
          liveTurnHandlerRef.current.onError('Live connection reset');
        }
        reconnectTimer = window.setTimeout(connectLive, 2500);
      };

      ws.onerror = () => {
        if (!cancelled) setLiveWsConnected(false);
      };
    };

    connectLive();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (liveWsRef.current) {
        liveWsRef.current.close();
        liveWsRef.current = null;
      }
      setLiveWsConnected(false);
    };
  }, [liveFastMode, languageMode]);

  // Cleanup active streams on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleNewChat = () => {
    audioFx.playClick();
    if (isStreamingRef.current) {
      abortControllerRef.current?.abort();
      isStreamingRef.current = false;
      setIsStreaming(false);
      setStreamingMsg(null);
    }
    const fresh = createEmptySession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    textareaRef.current?.focus();
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    audioFx.playClick();
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptySession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleClearCurrentChat = () => {
    audioFx.playClick();
    if (isStreamingRef.current) {
      abortControllerRef.current?.abort();
      isStreamingRef.current = false;
      setIsStreaming(false);
      setStreamingMsg(null);
    }
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, title: 'New Chat', messages: [], updatedAt: new Date().toISOString() }
          : s
      )
    );
  };

  const handleStopGenerating = () => {
    audioFx.playClick();
    abortControllerRef.current?.abort();
    if (liveTurnHandlerRef.current) {
      liveTurnHandlerRef.current.onComplete();
    }
  };

  const sendMessage = async (promptOverride?: string, forceSearch?: boolean) => {
    const text = (promptOverride ?? inputText).trim();
    if (!text || isStreamingRef.current) return;

    audioFx.playClick();
    setInputText('');

    const currentSession =
      sessionsRef.current.find((s) => s.id === activeSessionId) || sessionsRef.current[0];
    const sessionId = currentSession.id;
    const effectiveSearch = forceSearch ?? useSearch;
    if (forceSearch) setUseSearch(true);

    const userMsg: AiChatMessage = {
      id: 'usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    const assistantMsgId = 'ai_' + (Date.now() + 1) + '_' + Math.random().toString(36).slice(2, 5);
    const placeholderAiMsg: AiChatMessage = {
      id: assistantMsgId,
      role: 'model',
      text: '',
      timestamp: new Date().toISOString(),
      groundingType: effectiveSearch ? 'search' : 'none',
      sources: [],
    };

    // Build clean history strictly from valid prior messages (ensures unlimited multi-question chats work reliably)
    const historyPayload = currentSession.messages
      .filter((m) => !m.isError && m.text.trim().length > 0 && m.text !== 'Response stopped.')
      .slice(-16)
      .map((m) => ({ role: m.role, text: m.text }));

    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sessionId) return s;
        const nextTitle =
          s.messages.length === 0
            ? text.length > 42
              ? text.slice(0, 42) + '...'
              : text
            : s.title;
        return {
          ...s,
          title: nextTitle,
          updatedAt: new Date().toISOString(),
          messages: [...s.messages, userMsg, placeholderAiMsg],
        };
      })
    );

    isStreamingRef.current = true;
    setIsStreaming(true);
    setStreamingMsg({ sessionId, msgId: assistantMsgId, text: '' });

    const controller = new AbortController();
    abortControllerRef.current = controller;
    // Safety timeout so a slow network request can never permanently freeze multi-turn chat
    const safetyTimeout = window.setTimeout(() => controller.abort(), 50000);

    const requestStart = performance.now();
    let firstTokenMs: number | null = null;
    let accumulatedText = '';
    let finalSources: GroundingSource[] = [];
    let finalQueries: string[] = [];
    let finalDeepResearched = Boolean(deepResearch);
    let finalGroundingType: 'search' | 'none' = effectiveSearch ? 'search' : 'none';
    let answeredViaLive = false;

    let lastPaintTime = 0;
    let pendingPaintTimer: number | null = null;

    const scheduleStreamPaint = () => {
      const now = performance.now();
      if (now - lastPaintTime >= 40) {
        lastPaintTime = now;
        setStreamingMsg({ sessionId, msgId: assistantMsgId, text: accumulatedText });
      } else if (pendingPaintTimer === null) {
        pendingPaintTimer = window.setTimeout(() => {
          pendingPaintTimer = null;
          lastPaintTime = performance.now();
          setStreamingMsg({ sessionId, msgId: assistantMsgId, text: accumulatedText });
        }, 40);
      }
    };

    try {
      // FAST PATH: Real-Time Live Neural WebSocket (instant low-latency silent text answers)
      const ws = liveWsRef.current;
      if (liveFastMode && !deepResearch && ws && ws.readyState === WebSocket.OPEN) {
        const liveSucceeded = await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(liveTimeout);
            liveTurnHandlerRef.current = null;
            resolve(ok);
          };

          const liveTimeout = window.setTimeout(() => {
            finish(accumulatedText.trim().length > 0);
          }, 16000);

          liveTurnHandlerRef.current = {
            onTranscript: (delta: string) => {
              if (firstTokenMs === null) {
                firstTokenMs = Math.max(40, Math.round(performance.now() - requestStart));
              }
              accumulatedText += delta;
              scheduleStreamPaint();
            },
            onComplete: () => {
              finish(accumulatedText.trim().length > 0);
            },
            onError: () => {
              finish(accumulatedText.trim().length > 0);
            },
          };

          try {
            ws.send(JSON.stringify({ text }));
          } catch {
            finish(false);
          }
        });

        if (liveSucceeded && accumulatedText.trim()) {
          answeredViaLive = true;
        }
      }

      // HTTP SSE STREAM PATH (Deep Research or automatic fallback if Live WS unavailable)
      if (!answeredViaLive) {
        try {
          const response = await fetch('/api/gemini/chat-stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: text,
              history: historyPayload,
              useSearch: effectiveSearch,
              deepResearch,
              languageMode,
              speedMode: liveFastMode || !deepResearch ? 'fast' : 'balanced',
            }),
            signal: controller.signal,
          });

          if (!response.ok || !response.body) {
            throw new Error(`Server error (${response.status})`);
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split('\n\n');
            buffer = events.pop() || '';

            for (const rawEvent of events) {
              const dataLine = rawEvent
                .split('\n')
                .find((l) => l.startsWith('data: '));
              if (!dataLine) continue;

              try {
                const payload = JSON.parse(dataLine.slice(6));
                if (payload.type === 'chunk' && payload.text) {
                  if (firstTokenMs === null) {
                    firstTokenMs = Math.max(40, Math.round(performance.now() - requestStart));
                  }
                  accumulatedText += payload.text;
                  scheduleStreamPaint();
                } else if (payload.type === 'done') {
                  finalSources = payload.sources || [];
                  finalQueries = payload.searchQueries || [];
                  finalDeepResearched = Boolean(payload.deepResearched ?? deepResearch);
                  finalGroundingType = payload.groundingType || (effectiveSearch ? 'search' : 'none');
                } else if (payload.type === 'error') {
                  throw new Error(payload.error || 'AI response error');
                }
              } catch (parseErr: any) {
                if (parseErr?.message && parseErr.message !== 'Unexpected end of JSON input') {
                  throw parseErr;
                }
              }
            }
          }
        } catch (streamErr: any) {
          if (streamErr?.name === 'AbortError') {
            throw streamErr;
          }
          // Seamless fallback to /api/gemini/chat if SSE stream failed before producing text
          if (!accumulatedText.trim()) {
            const fallbackRes = await fetch('/api/gemini/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                message: text,
                history: historyPayload,
              }),
              signal: controller.signal,
            });
            const fallbackData: any = await fallbackRes.json().catch(() => ({}));
            if (fallbackRes.ok && fallbackData?.text) {
              if (firstTokenMs === null) {
                firstTokenMs = Math.max(40, Math.round(performance.now() - requestStart));
              }
              accumulatedText = fallbackData.text;
              scheduleStreamPaint();
            } else {
              throw streamErr;
            }
          }
        }
      }

      if (!accumulatedText.trim()) {
        throw new Error('No response received. Please try again.');
      }

      const finalLatencyMs = firstTokenMs ?? Math.round(performance.now() - requestStart);

      // Commit the finished message to session state ONCE (zero per-token array copying)
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                updatedAt: new Date().toISOString(),
                messages: s.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        text: accumulatedText.trim(),
                        sources: finalSources,
                        searchQueries: finalQueries,
                        deepResearched: answeredViaLive ? false : finalDeepResearched,
                        liveFast: answeredViaLive,
                        latencyMs: finalLatencyMs,
                        groundingType: answeredViaLive ? 'none' : finalGroundingType,
                      }
                    : m
                ),
              }
            : s
        )
      );

      // Normal text chat stays completely silent — voice replies happen in Live Voice mode.
    } catch (err: any) {
      const partialText = accumulatedText.trim();
      if (err?.name === 'AbortError') {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, text: partialText || 'Response stopped.' }
                      : m
                  ),
                }
              : s
          )
        );
      } else {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text:
                            partialText ||
                            'Unable to complete your request right now. Please send your question again.',
                          isError: !partialText,
                        }
                      : m
                  ),
                }
              : s
          )
        );
      }
    } finally {
      window.clearTimeout(safetyTimeout);
      if (pendingPaintTimer !== null) {
        window.clearTimeout(pendingPaintTimer);
      }
      liveTurnHandlerRef.current = null;
      isStreamingRef.current = false;
      setIsStreaming(false);
      setStreamingMsg(null);
      abortControllerRef.current = null;
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleCopyMessage = (msg: AiChatMessage) => {
    navigator.clipboard.writeText(msg.text).catch(() => {});
    setCopiedMsgId(msg.id);
    setTimeout(() => setCopiedMsgId(null), 1800);
  };

  const handleSpeakMessage = (msg: AiChatMessage) => {
    if (speakingMsgId === msg.id) {
      voiceService.stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(msg.id);
    const cleanSpeech = msg.text
      .replace(/```[\s\S]*?```/g, ' Code block shown on screen. ')
      .replace(/[*#`_]/g, '')
      .trim();
    voiceService
      .speak(cleanSpeech)
      .catch(() => {})
      .finally(() => setSpeakingMsgId(null));
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="flex h-[calc(100vh-195px)] min-h-[560px] rounded-xl border border-cyan-500/25 bg-[#0a1020]/95 overflow-hidden">
      {/* Left Sidebar: Saved Conversations */}
      {showSidebar && (
        <aside className="w-64 shrink-0 border-r border-slate-800/90 bg-[#070c18] flex flex-col">
          <div className="p-3.5 border-b border-slate-800/80">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>New Chat</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
            <div className="px-2.5 py-1.5 text-xs font-medium text-slate-400">
              Recent Chats
            </div>
            {sessions.map((session) => {
              const isSelected = session.id === activeSession.id;
              return (
                <div
                  key={session.id}
                  onClick={() => {
                    audioFx.playClick();
                    setActiveSessionId(session.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      setActiveSessionId(session.id);
                    }
                  }}
                  className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500/15 text-cyan-100 border border-cyan-500/30'
                      : 'text-slate-300 hover:bg-slate-900/90 hover:text-white border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MessageSquare
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-cyan-400' : 'text-slate-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">
                        {session.title}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {session.messages.length} messages · {formatTime(session.updatedAt)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSession(session.id, e)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-950/50 transition-all cursor-pointer shrink-0"
                    title="Delete chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* Right Workspace: Active Conversation */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#0a1020]">
        {/* Top Workspace Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800/90 bg-[#080e1d]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                audioFx.playClick();
                setShowSidebar((v) => !v);
              }}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
              title="Toggle chat history"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                {activeSession.title === 'New Chat' ? 'Vayonex Research & Chat Workspace' : activeSession.title}
              </h2>
              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                <span>
                  {languageMode === 'english'
                    ? 'Language: English'
                    : languageMode === 'hinglish'
                    ? 'Language: Hinglish'
                    : 'Language: Auto-Detect'}
                </span>
                <span aria-hidden="true">·</span>
                <span className={liveFastMode ? 'text-cyan-300 font-medium' : deepResearch ? 'text-emerald-300 font-medium' : ''}>
                  {liveFastMode
                    ? liveWsConnected
                      ? 'Live Neural Active (Instant)'
                      : 'Connecting Live Neural...'
                    : deepResearch
                    ? 'Deep Research Active'
                    : 'Fast Mode'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Mode Selector */}
            <div className="flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-800 text-xs" title="Select response language">
              <span className="px-2 text-slate-500 flex items-center">
                <Languages className="w-3.5 h-3.5" />
              </span>
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'english', label: 'English' },
                  { id: 'hinglish', label: 'Hinglish' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    audioFx.playClick();
                    setLanguageMode(opt.id);
                    if (opt.id === 'english') {
                      voiceService.setSpeechLang('en-US');
                    } else if (opt.id === 'hinglish') {
                      voiceService.setSpeechLang('en-IN');
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    languageMode === opt.id
                      ? 'bg-cyan-500/20 text-cyan-200 font-medium'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Live Neural Instant Speed Toggle */}
            <button
              type="button"
              onClick={() => {
                audioFx.playClick();
                setLiveFastMode((v) => {
                  const next = !v;
                  if (next) setDeepResearch(false);
                  return next;
                });
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                liveFastMode
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
              title="Real-time Live Neural connection for ultra-fast answers"
            >
              <Zap className={`w-3.5 h-3.5 ${liveFastMode && liveWsConnected ? 'text-cyan-300 animate-pulse' : ''}`} />
              <span>Live Fast: {liveFastMode ? 'ON' : 'OFF'}</span>
            </button>

            {/* Deep Research & Accuracy Toggle */}
            <button
              type="button"
              onClick={() => {
                audioFx.playClick();
                setDeepResearch((v) => {
                  const next = !v;
                  if (next) {
                    setUseSearch(true);
                    setLiveFastMode(false);
                  }
                  return next;
                });
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                deepResearch
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
              title="Perform thorough multi-step verification with clickable web sources"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Deep Research: {deepResearch ? 'ON' : 'OFF'}</span>
            </button>

            {/* Live Web Research Toggle (hidden brand name) */}
            <button
              type="button"
              onClick={() => {
                audioFx.playClick();
                setUseSearch((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                useSearch
                  ? 'bg-blue-500/20 text-blue-200 border-blue-400/50'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
              }`}
              title="Verify real-time information from live web sources"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Web Research: {useSearch ? 'ON' : 'OFF'}</span>
            </button>

            {/* Live Voice Assistant Launch */}
            {onOpenLiveVoice && (
              <button
                type="button"
                onClick={() => {
                  audioFx.playClick();
                  onOpenLiveVoice();
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_12px_rgba(6,182,212,0.3)]"
                title="Start real-time Live Voice Assistant"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Live Voice</span>
              </button>
            )}

            {/* Clear Chat */}
            {activeSession.messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearCurrentChat}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Messages Feed */}
        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-6"
        >
          {activeSession.messages.length === 0 ? (
            <div className="max-w-2xl mx-auto h-full flex flex-col items-center justify-center text-center py-8 space-y-8">
              <div className="space-y-2.5">
                <div className="w-12 h-12 mx-auto rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h1 className="text-2xl font-semibold text-white tracking-tight">
                  How can I help you today?
                </h1>
                <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                  Ask unlimited follow-up questions in one conversation. Deep Research, live web verification, and multilingual replies are ready.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
                {STARTER_PROMPTS.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendMessage(item.prompt, item.requiresSearch)}
                      className="p-4 rounded-xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/40 transition-all text-left space-y-1.5 cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 group-hover:text-cyan-200">
                        <Icon className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span>{item.title}</span>
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2">
                        {item.prompt}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {activeSession.messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isActiveStreamTarget =
                  !isUser &&
                  streamingMsg !== null &&
                  streamingMsg.sessionId === activeSession.id &&
                  streamingMsg.msgId === msg.id;
                const displayText = isActiveStreamTarget ? streamingMsg.text : msg.text;
                const isEmptyStreaming = isActiveStreamTarget && displayText.length === 0;

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] md:max-w-[82%] space-y-2 ${
                        isUser
                          ? 'bg-cyan-500/15 border border-cyan-500/30 rounded-2xl rounded-br-sm px-4 py-3 text-cyan-50'
                          : 'w-full bg-slate-900/65 border border-slate-800/90 rounded-2xl rounded-bl-sm px-5 py-4'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-xs text-slate-400">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-300">
                            {isUser ? 'You' : 'Vayonex'}
                          </span>
                          {!isUser && msg.liveFast && displayText.trim().length > 0 && !isActiveStreamTarget && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-cyan-300">
                              <Zap className="w-3 h-3" />
                              <span>Live Neural{msg.latencyMs ? ` · ${msg.latencyMs}ms` : ''}</span>
                            </span>
                          )}
                          {!isUser && msg.deepResearched && displayText.trim().length > 0 && !isActiveStreamTarget && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                              <ShieldCheck className="w-3 h-3" />
                              <span>Deep Researched</span>
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums text-[11px] text-slate-500">
                          {formatTime(msg.timestamp)}
                        </span>
                      </div>

                      {isEmptyStreaming ? (
                        <div className="flex items-center gap-2 py-1 text-sm text-cyan-300">
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce [animation-delay:120ms]" />
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce [animation-delay:240ms]" />
                          <span className="text-xs text-cyan-300 ml-1">
                            {liveFastMode
                              ? 'Live Neural answering in real time...'
                              : deepResearch
                              ? 'Researching and verifying live sources...'
                              : useSearch
                              ? 'Searching live sources...'
                              : 'Answering...'}
                          </span>
                        </div>
                      ) : isUser ? (
                        <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-slate-100">
                          {displayText}
                        </p>
                      ) : (
                        <div className={msg.isError ? 'text-rose-300 text-sm' : ''}>
                          <FormattedMessage text={displayText} />
                        </div>
                      )}

                      {/* Verified Web Sources (Neutral labels — no Google branding) */}
                      {!isUser &&
                        !isActiveStreamTarget &&
                        ((msg.sources && msg.sources.length > 0) ||
                          (msg.searchQueries && msg.searchQueries.length > 0)) && (
                          <div className="pt-3 mt-2 border-t border-slate-800/80 space-y-2">
                            {msg.searchQueries && msg.searchQueries.length > 0 && (
                              <div className="text-xs text-blue-300/90 flex flex-wrap items-center gap-1.5">
                                <Search className="w-3.5 h-3.5 shrink-0" />
                                <span>Researched: {msg.searchQueries.join(' · ')}</span>
                              </div>
                            )}
                            {msg.sources && msg.sources.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {msg.sources.slice(0, 6).map((src, idx) => (
                                  <a
                                    key={idx}
                                    href={src.uri}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/90 hover:bg-slate-700 text-xs text-cyan-300 hover:text-cyan-200 border border-slate-700/80 transition-colors"
                                  >
                                    <span className="truncate max-w-[200px]">
                                      {src.title || 'Web Source'}
                                    </span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                      {/* Action Footer for AI Messages */}
                      {!isUser && displayText.trim().length > 0 && !isActiveStreamTarget && (
                        <div className="flex items-center gap-3 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg)}
                            className="flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span className="text-emerald-400">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSpeakMessage(msg)}
                            className="flex items-center gap-1.5 hover:text-cyan-300 transition-colors cursor-pointer"
                          >
                            {speakingMsgId === msg.id ? (
                              <>
                                <VolumeX className="w-3.5 h-3.5 text-amber-400" />
                                <span className="text-amber-300">Stop</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Composer */}
        <div className="p-4 border-t border-slate-800/90 bg-[#080e1d]">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2 p-2 rounded-xl bg-slate-950 border border-slate-700/90 focus-within:border-cyan-400/80 transition-colors">
              {onOpenLiveVoice && (
                <button
                  type="button"
                  onClick={() => {
                    audioFx.playClick();
                    onOpenLiveVoice();
                  }}
                  className="px-3 py-2.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/40 transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
                  title="Open Live Voice Assistant to talk directly with Vayonex"
                >
                  <Mic className="w-4 h-4" />
                  <span className="hidden sm:inline">Live Voice</span>
                </button>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  languageMode === 'english'
                    ? 'Ask Vayonex anything in English...'
                    : 'Ask Vayonex anything — silent text chat (click Live Voice to talk)...'
                }
                className="flex-1 bg-transparent text-slate-100 placeholder-slate-500 text-sm py-2.5 px-1 resize-none focus:outline-none max-h-40 leading-relaxed"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopGenerating}
                  className="px-4 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sendMessage()}
                  disabled={!inputText.trim()}
                  className="px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              )}
            </div>
            <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-slate-500">
              <span>Press Enter to send · Shift + Enter for new line</span>
              <span>Text chat is silent · Click Live Voice for voice assistant</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
