import React, { useState, useEffect, useRef } from 'react';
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
  Zap,
  Sparkles,
  BookOpen,
  Code2,
  Search,
  PenLine,
} from 'lucide-react';
import { GroundingSource } from '../types';
import { audioFx } from '../services/audioFx';
import { voiceService } from '../services/voiceService';

interface AiChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  sources?: GroundingSource[];
  searchQueries?: string[];
  groundingType?: 'search' | 'none';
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
    title: 'Study & Exam Help',
    subtitle: 'Simple Hinglish explanations',
    prompt: 'Class 10 Science ka Electricity chapter simple Hinglish mein samjhao aur important formulas batao.',
  },
  {
    icon: Search,
    title: 'Live Web Search',
    subtitle: 'Latest news & real-time info',
    prompt: 'Aaj ki top India tech aur science news kya hai?',
    requiresSearch: true,
  },
  {
    icon: Code2,
    title: 'Coding Assistant',
    subtitle: 'Write, fix & explain code',
    prompt: 'Python mein ek simple calculator program likho aur step-by-step explain karo.',
  },
  {
    icon: PenLine,
    title: 'Writing & Ideas',
    subtitle: 'Emails, scripts & brainstorming',
    prompt: 'YouTube channel grow karne ke liye 5 practical content ideas batao.',
  },
];

// Safe Markdown renderer (no raw HTML injection)
const FormattedMessage: React.FC<{ text: string }> = ({ text }) => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopyCode = (code: string, idx: number) => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  // Split by fenced code blocks ```lang ... ```
  const blocks = text.split(/(```[\s\S]*?```)/g);

  const renderInline = (line: string, keyPrefix: string) => {
    // Handle inline code `...` and bold **...**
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

              // Headings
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

              // Bullet list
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

              // Numbered list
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
};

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

export const AiChatHub: React.FC = () => {
  const [sessions, setSessions] = useState<ChatSession[]>(() => loadSavedSessions());
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const initial = loadSavedSessions();
    return initial[0].id;
  });
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [useSearch, setUseSearch] = useState(true);
  const [speedMode, setSpeedMode] = useState<'balanced' | 'fast'>('balanced');
  const [showSidebar, setShowSidebar] = useState(true);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isDictating, setIsDictating] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const dictationRef = useRef<any>(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];

  // Persist chat sessions
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
    } catch {
      // ignore quota errors
    }
  }, [sessions]);

  // Smooth internal scroll to bottom on new content
  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  }, [activeSession?.messages, isStreaming]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [inputText]);

  const handleNewChat = () => {
    audioFx.playClick();
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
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
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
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
    setIsStreaming(false);
  };

  const handleToggleDictation = () => {
    audioFx.playClick();
    if (isDictating) {
      try {
        dictationRef.current?.stop();
      } catch {}
      setIsDictating(false);
      return;
    }

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) return;

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      if (transcript.trim()) {
        setInputText((prev) => {
          const isFinal = event.results[event.results.length - 1].isFinal;
          if (!isFinal) return prev;
          return prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim();
        });
      }
    };

    recognition.onend = () => {
      setIsDictating(false);
    };

    recognition.onerror = () => {
      setIsDictating(false);
    };

    dictationRef.current = recognition;
    setIsDictating(true);
    recognition.start();
  };

  const sendMessage = async (promptOverride?: string, forceSearch?: boolean) => {
    const text = (promptOverride ?? inputText).trim();
    if (!text || isStreaming) return;

    audioFx.playClick();
    setInputText('');

    const sessionId = activeSession.id;
    const effectiveSearch = forceSearch ?? useSearch;
    if (forceSearch) setUseSearch(true);

    const userMsg: AiChatMessage = {
      id: 'usr_' + Date.now(),
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    const assistantMsgId = 'ai_' + (Date.now() + 1);
    const placeholderAiMsg: AiChatMessage = {
      id: assistantMsgId,
      role: 'model',
      text: '',
      timestamp: new Date().toISOString(),
      groundingType: effectiveSearch ? 'search' : 'none',
      sources: [],
    };

    const historyPayload = activeSession.messages
      .filter((m) => !m.isError && m.text.trim().length > 0)
      .slice(-20)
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

    setIsStreaming(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/gemini/chat-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
          useSearch: effectiveSearch,
          speedMode,
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`Server error (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedText = '';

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
              accumulatedText += payload.text;
              const snapshot = accumulatedText;
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === sessionId
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantMsgId ? { ...m, text: snapshot } : m
                        ),
                      }
                    : s
                )
              );
            } else if (payload.type === 'done') {
              setSessions((prev) =>
                prev.map((s) =>
                  s.id === sessionId
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantMsgId
                            ? {
                                ...m,
                                sources: payload.sources || [],
                                searchQueries: payload.searchQueries || [],
                                groundingType: payload.groundingType || (effectiveSearch ? 'search' : 'none'),
                              }
                            : m
                        ),
                      }
                    : s
                )
              );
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

      if (!accumulatedText.trim()) {
        throw new Error('No response received. Please try again.');
      }
      audioFx.playAcknowledge();
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantMsgId && !m.text.trim()
                      ? { ...m, text: 'Response stopped.' }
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
                            m.text.trim() ||
                            'Unable to reach the AI right now. Please try sending your message again.',
                          isError: !m.text.trim(),
                        }
                      : m
                  ),
                }
              : s
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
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
                        {session.messages.length} msgs · {formatTime(session.updatedAt)}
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
                {activeSession.title === 'New Chat' ? 'AIGPT Live Google Chat' : activeSession.title}
              </h2>
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>Auto Language (Hinglish, Hindi, English)</span>
                <span aria-hidden="true">·</span>
                <span className={useSearch ? 'text-blue-300 font-medium' : ''}>
                  {useSearch ? 'Live Google Search Connected' : 'Direct AI Mode'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Speed Segmented Control */}
            <div className="flex items-center p-0.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => {
                  audioFx.playClick();
                  setSpeedMode('balanced');
                }}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  speedMode === 'balanced'
                    ? 'bg-cyan-500/20 text-cyan-200 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Smart
              </button>
              <button
                type="button"
                onClick={() => {
                  audioFx.playClick();
                  setSpeedMode('fast');
                }}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                  speedMode === 'fast'
                    ? 'bg-cyan-500/20 text-cyan-200 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>Fast</span>
              </button>
            </div>

            {/* Live Web Search Toggle */}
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
              title="Live Google Search runs automatically on every question"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Live Google: {useSearch ? 'ON' : 'OFF'}</span>
            </button>

            {/* Clear Chat */}
            {activeSession.messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearCurrentChat}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Clear messages"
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
                  Namaste Sir, kya baat karni hai?
                </h1>
                <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                  Type anything in Hinglish, Hindi, or English. Ask questions, write code, study topics, or turn on Web Search for live answers.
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
                const isEmptyStreaming =
                  !isUser && isStreaming && msg.text.length === 0;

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
                        <span className="font-medium text-slate-300">
                          {isUser ? 'You' : 'AIGPT'}
                        </span>
                        <span className="tabular-nums text-[11px] text-slate-500">
                          {formatTime(msg.timestamp)}
                        </span>
                      </div>

                      {isEmptyStreaming ? (
                        <div className="flex items-center gap-2 py-1 text-sm text-cyan-300">
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce [animation-delay:120ms]" />
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce [animation-delay:240ms]" />
                          <span className="text-xs text-blue-300 ml-1">
                            {useSearch ? 'Live Google par search kar raha hai...' : 'Thinking...'}
                          </span>
                        </div>
                      ) : isUser ? (
                        <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-slate-100">
                          {msg.text}
                        </p>
                      ) : (
                        <div className={msg.isError ? 'text-rose-300 text-sm' : ''}>
                          <FormattedMessage text={msg.text} />
                        </div>
                      )}

                      {/* Live Google Search Queries & Sources */}
                      {!isUser &&
                        ((msg.sources && msg.sources.length > 0) ||
                          (msg.searchQueries && msg.searchQueries.length > 0)) && (
                          <div className="pt-3 mt-2 border-t border-slate-800/80 space-y-2">
                            {msg.searchQueries && msg.searchQueries.length > 0 && (
                              <div className="text-xs text-blue-300/90 flex flex-wrap items-center gap-1.5">
                                <Search className="w-3.5 h-3.5 shrink-0" />
                                <span>Searched Google: {msg.searchQueries.join(' · ')}</span>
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
                                      {src.title || 'Google Source'}
                                    </span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                      {/* Action Footer for AI Messages */}
                      {!isUser && msg.text.trim().length > 0 && !isEmptyStreaming && (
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
              <button
                type="button"
                onClick={handleToggleDictation}
                disabled={isStreaming}
                className={`p-2.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                  isDictating
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80'
                }`}
                title={isDictating ? 'Stop voice typing' : 'Voice type into chat'}
              >
                {isDictating ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isStreaming}
                placeholder="Ask AIGPT anything — every question searches Live Google..."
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
              {isDictating && (
                <span className="text-rose-400">Listening to your voice...</span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
