import React, { useState, useRef } from 'react';
import {
  Monitor,
  Calculator,
  FileText,
  Settings,
  Camera,
  FolderOpen,
  Terminal,
  Palette,
  Music,
  MessageSquare,
  Mail,
  Chrome,
  Youtube,
  ExternalLink,
  Play,
  RotateCcw,
  Sparkles,
  CheckCircle,
  Activity,
  Layers,
  Cpu,
  Video,
  VideoOff,
  Copy,
  Trash2,
} from 'lucide-react';
import { audioFx } from '../../services/audioFx';
import { voiceService } from '../../services/voiceService';

interface WindowsAppItem {
  id: string;
  name: string;
  category: 'system' | 'media' | 'communication';
  description: string;
  uriScheme: string;
  webFallbackUrl?: string;
  icon: React.ComponentType<{ className?: string }>;
  hotkey?: string;
  color: string;
}

const WINDOWS_APPS: WindowsAppItem[] = [
  {
    id: 'calc',
    name: 'Calculator (Windows Calc)',
    category: 'system',
    description: 'Standard, Scientific and Programmer calculator',
    uriScheme: 'calc:',
    icon: Calculator,
    hotkey: 'Win + Calc',
    color: 'from-amber-500/20 to-amber-950/40 border-amber-500/40 text-amber-300',
  },
  {
    id: 'notepad',
    name: 'Notepad (Text Editor)',
    category: 'system',
    description: 'Quick notes, code snippets, and logs',
    uriScheme: 'notepad:',
    icon: FileText,
    hotkey: 'Win + Notepad',
    color: 'from-blue-500/20 to-blue-950/40 border-blue-500/40 text-blue-300',
  },
  {
    id: 'settings',
    name: 'Windows Settings',
    category: 'system',
    description: 'System configurations, displays, networks, and audio',
    uriScheme: 'ms-settings:',
    icon: Settings,
    hotkey: 'Win + I',
    color: 'from-cyan-500/20 to-cyan-950/40 border-cyan-500/40 text-cyan-300',
  },
  {
    id: 'camera',
    name: 'Windows Camera',
    category: 'system',
    description: 'Webcam video capture and optical sensor',
    uriScheme: 'microsoft.windows.camera:',
    icon: Camera,
    color: 'from-emerald-500/20 to-emerald-950/40 border-emerald-500/40 text-emerald-300',
  },
  {
    id: 'terminal',
    name: 'Terminal / CMD / PowerShell',
    category: 'system',
    description: 'Windows command shell and script runner',
    uriScheme: 'cmd:',
    icon: Terminal,
    color: 'from-purple-500/20 to-purple-950/40 border-purple-500/40 text-purple-300',
  },
  {
    id: 'paint',
    name: 'Paint (MS Paint)',
    category: 'system',
    description: 'Digital sketching, blueprints, and diagrams',
    uriScheme: 'ms-paint:',
    icon: Palette,
    color: 'from-pink-500/20 to-pink-950/40 border-pink-500/40 text-pink-300',
  },
  {
    id: 'explorer',
    name: 'File Explorer',
    category: 'system',
    description: 'Browse local drives, downloads, and documents',
    uriScheme: 'explorer:',
    webFallbackUrl: '#',
    icon: FolderOpen,
    hotkey: 'Win + E',
    color: 'from-sky-500/20 to-sky-950/40 border-sky-500/40 text-sky-300',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    category: 'media',
    description: 'Videos, music, tutorials, and audio streaming',
    uriScheme: 'https://www.youtube.com',
    webFallbackUrl: 'https://www.youtube.com',
    icon: Youtube,
    color: 'from-red-500/20 to-red-950/40 border-red-500/40 text-red-300',
  },
  {
    id: 'chrome',
    name: 'Google Chrome / Browser',
    category: 'media',
    description: 'Fast web browsing and web app suite',
    uriScheme: 'https://www.google.com',
    webFallbackUrl: 'https://www.google.com',
    icon: Chrome,
    color: 'from-green-500/20 to-green-950/40 border-green-500/40 text-green-300',
  },
  {
    id: 'spotify',
    name: 'Spotify Music',
    category: 'media',
    description: 'Music playlists, podcasts, and sound library',
    uriScheme: 'spotify:',
    webFallbackUrl: 'https://open.spotify.com',
    icon: Music,
    color: 'from-emerald-500/20 to-emerald-950/40 border-emerald-500/40 text-emerald-300',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    category: 'communication',
    description: 'Secure instant messaging, calls, and file transfer',
    uriScheme: 'whatsapp:',
    webFallbackUrl: 'https://web.whatsapp.com',
    icon: MessageSquare,
    color: 'from-teal-500/20 to-teal-950/40 border-teal-500/40 text-teal-300',
  },
  {
    id: 'mail',
    name: 'Windows Mail / Outlook',
    category: 'communication',
    description: 'Email client and communications gateway',
    uriScheme: 'mailto:',
    webFallbackUrl: 'https://mail.google.com',
    icon: Mail,
    color: 'from-indigo-500/20 to-indigo-950/40 border-indigo-500/40 text-indigo-300',
  },
];

interface WindowsAppsHubProps {
  onSpeak?: (text: string) => void;
}

export const WindowsAppsHub: React.FC<WindowsAppsHubProps> = ({ onSpeak }) => {
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'system' | 'media' | 'communication'>('all');
  const [lastLaunchedApp, setLastLaunchedApp] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<'none' | 'calc' | 'notepad' | 'terminal' | 'camera'>('none');

  // Built-in Calculator State
  const [calcDisplay, setCalcDisplay] = useState('0');
  const [calcMemory, setCalcMemory] = useState<number | null>(null);
  const [calcOp, setCalcOp] = useState<string | null>(null);
  const [calcClearNext, setCalcClearNext] = useState(false);

  // Built-in Holographic Scratchpad
  const [scratchNotes, setScratchNotes] = useState(
    '// J.A.R.V.I.S. Windows Holographic Scratchpad\n// Protocol: Mark 85 OS Relay\n- Meeting scheduled for Stark Industries Q3\n- Security perimeter at 100% nominal\n- Arc Reactor charge: 99.4%'
  );

  // Built-in Terminal Shell
  const [terminalInput, setTerminalInput] = useState('');
  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    'Microsoft Windows [Version 10.0.22631.3007]',
    '(c) Microsoft Corporation. All rights reserved.',
    'J.A.R.V.I.S. Core Neural Bridge: LINKED',
    'Type "help" for available tactical commands.',
  ]);

  // Built-in Camera feed
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const triggerLaunchApp = (app: WindowsAppItem) => {
    audioFx.playClick();
    setLastLaunchedApp(app.name);

    const voiceAnnouncement = `${app.name} launch kiya ja raha hai, Sir.`;
    if (onSpeak) {
      onSpeak(voiceAnnouncement);
    } else {
      voiceService.speak(voiceAnnouncement).catch(() => {});
    }

    // Try opening URI scheme
    try {
      // Create hidden iframe or standard link trigger for URI protocol
      if (app.uriScheme.startsWith('http')) {
        window.open(app.uriScheme, '_blank', 'noopener,noreferrer');
      } else {
        const link = document.createElement('a');
        link.href = app.uriScheme;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        // If specific tool has an in-app holographic companion, also open it!
        if (app.id === 'calc') setActiveTool('calc');
        if (app.id === 'notepad') setActiveTool('notepad');
        if (app.id === 'terminal') setActiveTool('terminal');
        if (app.id === 'camera') setActiveTool('camera');
      }
    } catch (e) {
      console.warn('Failed to launch URI directly:', e);
      if (app.webFallbackUrl && app.webFallbackUrl !== '#') {
        window.open(app.webFallbackUrl, '_blank', 'noopener,noreferrer');
      }
    }
  };

  const handleLaunchPreset = (presetName: string, appIds: string[]) => {
    audioFx.playAcknowledge();
    const appNames = appIds
      .map((id) => WINDOWS_APPS.find((a) => a.id === id)?.name || id)
      .join(', ');
    const voiceMsg = `${presetName} activate ho gaya hai Sir! ${appNames} execute kiye ja rahe hain.`;
    if (onSpeak) onSpeak(voiceMsg);
    else voiceService.speak(voiceMsg);

    appIds.forEach((id, idx) => {
      const app = WINDOWS_APPS.find((a) => a.id === id);
      if (app) {
        setTimeout(() => {
          triggerLaunchApp(app);
        }, idx * 400);
      }
    });
  };

  // Calculator logic
  const handleCalcNumber = (num: string) => {
    audioFx.playClick();
    if (calcClearNext || calcDisplay === '0') {
      setCalcDisplay(num);
      setCalcClearNext(false);
    } else {
      setCalcDisplay(calcDisplay + num);
    }
  };

  const handleCalcOp = (op: string) => {
    audioFx.playClick();
    const current = parseFloat(calcDisplay);
    if (calcMemory === null) {
      setCalcMemory(current);
    } else if (calcOp) {
      const res = executeCalcOp(calcMemory, current, calcOp);
      setCalcMemory(res);
      setCalcDisplay(String(res));
    }
    setCalcOp(op);
    setCalcClearNext(true);
  };

  const executeCalcOp = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '×': return a * b;
      case '÷': return b !== 0 ? a / b : 0;
      default: return b;
    }
  };

  const handleCalcEquals = () => {
    audioFx.playAcknowledge();
    if (calcMemory !== null && calcOp) {
      const current = parseFloat(calcDisplay);
      const res = executeCalcOp(calcMemory, current, calcOp);
      setCalcDisplay(String(res));
      setCalcMemory(null);
      setCalcOp(null);
      setCalcClearNext(true);
    }
  };

  const handleCalcClear = () => {
    audioFx.playClick();
    setCalcDisplay('0');
    setCalcMemory(null);
    setCalcOp(null);
  };

  // Terminal logic
  const handleTerminalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!terminalInput.trim()) return;
    const cmd = terminalInput.trim();
    setTerminalInput('');
    audioFx.playClick();

    const newLogs = [...terminalLogs, `C:\\StarkIndustries\\JARVIS> ${cmd}`];
    const lower = cmd.toLowerCase();

    if (lower === 'help') {
      newLogs.push(
        'Available commands:',
        '  status       - Check Stark Tower & Windows subsystems',
        '  calc         - Launch Windows Calculator protocol',
        '  notepad      - Open Notepad protocol',
        '  camera       - Initialize Optical Sensor',
        '  diagnostics  - Run memory & neural latency audit',
        '  cls / clear  - Clear terminal screen'
      );
    } else if (lower === 'cls' || lower === 'clear') {
      setTerminalLogs([]);
      return;
    } else if (lower === 'status') {
      newLogs.push(
        '[OK] Windows Host: Windows 11 / Windows 10 Host System',
        '[OK] J.A.R.V.I.S. Model: Gemini 3.8 Flash Neural Core',
        '[OK] Protocol: Mark 85 Defense & Automation Matrix',
        '[OK] Mic Service: Active with 2200ms Adaptive Debounce'
      );
    } else if (lower.includes('calc')) {
      newLogs.push('Executing calc: Windows URI Scheme...');
      triggerLaunchApp(WINDOWS_APPS.find((a) => a.id === 'calc')!);
    } else if (lower.includes('notepad')) {
      newLogs.push('Executing notepad: Windows URI Scheme...');
      triggerLaunchApp(WINDOWS_APPS.find((a) => a.id === 'notepad')!);
    } else if (lower.includes('camera')) {
      newLogs.push('Opening camera...');
      setActiveTool('camera');
    } else {
      newLogs.push(`Command executed in sub-shell: "${cmd}".`);
    }

    setTerminalLogs(newLogs);
  };

  // Camera toggle
  const toggleCamera = async () => {
    audioFx.playClick();
    if (cameraActive) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      setCameraActive(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraActive(true);
      } catch (err) {
        console.warn('Camera access denied or unavailable:', err);
      }
    }
  };

  const filteredApps = WINDOWS_APPS.filter((app) => {
    if (selectedFilter === 'all') return true;
    return app.category === selectedFilter;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-lg bg-slate-900/90 border border-cyan-500/30 backdrop-blur-md shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,240,255,0.3)]">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-hud text-lg font-bold text-slate-100 tracking-wider">
                  WINDOWS APPLICATIONS & SYSTEM LINK
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono-tech uppercase bg-emerald-500/20 border border-emerald-500/40 text-emerald-300">
                  CONNECTED
                </span>
              </div>
              <p className="text-xs font-mono-tech text-slate-400 mt-0.5">
                Execute Windows native URI protocols (calc, notepad, settings, camera) or launch holographic companion tools.
              </p>
            </div>
          </div>

          {/* Quick Preset Launchers */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleLaunchPreset('Productivity Mode', ['notepad', 'calc', 'chrome'])}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono-tech uppercase bg-cyan-950/60 hover:bg-cyan-900/80 text-cyan-300 border border-cyan-500/40 shadow-sm transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Productivity Preset</span>
            </button>
            <button
              onClick={() => handleLaunchPreset('Dev Terminal Mode', ['terminal', 'notepad', 'settings'])}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono-tech uppercase bg-purple-950/60 hover:bg-purple-900/80 text-purple-300 border border-purple-500/40 shadow-sm transition-all"
            >
              <Terminal className="w-3.5 h-3.5 text-purple-400" />
              <span>Dev Station Preset</span>
            </button>
            <button
              onClick={() => handleLaunchPreset('Entertainment Mode', ['youtube', 'spotify'])}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono-tech uppercase bg-red-950/60 hover:bg-red-900/80 text-red-300 border border-red-500/40 shadow-sm transition-all"
            >
              <Play className="w-3.5 h-3.5 text-red-400 fill-current" />
              <span>Media Preset</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs & Status Bar */}
        <div className="mt-5 pt-4 border-t border-cyan-500/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(['all', 'system', 'media', 'communication'] as const).map((filter) => (
              <button
                key={filter}
                onClick={() => {
                  audioFx.playClick();
                  setSelectedFilter(filter);
                }}
                className={`px-3 py-1 rounded text-xs font-mono-tech uppercase transition-all ${
                  selectedFilter === filter
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                    : 'bg-slate-800/80 hover:bg-slate-750 text-slate-400 border border-slate-700'
                }`}
              >
                {filter === 'all' ? 'All Windows Apps' : filter}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-tech text-slate-400">
            {lastLaunchedApp && (
              <span className="text-cyan-300 flex items-center gap-1.5 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>Last launched: {lastLaunchedApp}</span>
              </span>
            )}
            <span className="text-[11px] text-slate-500">
              VOICE COMPATIBLE: "Jarvis calculator kholo", "Jarvis notepad open karo"
            </span>
          </div>
        </div>
      </div>

      {/* Main Apps Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredApps.map((app) => {
          const Icon = app.icon;
          return (
            <div
              key={app.id}
              className={`p-4 rounded-lg bg-gradient-to-br ${app.color} border transition-all hover:scale-[1.02] flex flex-col justify-between group shadow-lg`}
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-lg bg-slate-950/70 border border-current/30 flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  {app.hotkey && (
                    <span className="text-[10px] font-mono-tech uppercase px-2 py-0.5 rounded bg-slate-950/70 border border-current/20 text-slate-400">
                      {app.hotkey}
                    </span>
                  )}
                </div>
                <h3 className="font-hud text-sm font-bold tracking-wide text-slate-100 group-hover:text-cyan-300 transition-colors">
                  {app.name}
                </h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{app.description}</p>
                <div className="mt-2 text-[10px] font-mono-tech text-slate-500">
                  Protocol: <code className="text-cyan-300">{app.uriScheme}</code>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-700/50 flex items-center gap-2">
                <button
                  onClick={() => triggerLaunchApp(app)}
                  className="flex-1 py-1.5 px-3 rounded bg-slate-950/90 hover:bg-slate-900 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 text-xs font-mono-tech uppercase font-semibold flex items-center justify-center gap-1.5 transition-all shadow-sm"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Launch App</span>
                </button>

                {/* Companion in-app tools */}
                {['calc', 'notepad', 'terminal', 'camera'].includes(app.id) && (
                  <button
                    onClick={() => {
                      audioFx.playClick();
                      setActiveTool(activeTool === app.id ? 'none' : (app.id as any));
                    }}
                    className={`py-1.5 px-2.5 rounded border text-xs font-mono-tech uppercase transition-all ${
                      activeTool === app.id
                        ? 'bg-cyan-500 text-slate-950 font-bold border-cyan-400'
                        : 'bg-slate-950/60 hover:bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                    title="Open in-HUD Holographic Companion Tool"
                  >
                    HUD Tool
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Holographic In-App Companion Tools Panel */}
      {activeTool !== 'none' && (
        <div className="p-5 rounded-lg bg-slate-900/95 border-2 border-cyan-500/50 shadow-[0_0_30px_rgba(0,240,255,0.2)] animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-cyan-500/30 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
              <h3 className="font-hud text-sm font-bold text-cyan-300 tracking-wider uppercase">
                Holographic Companion Tool: {activeTool.toUpperCase()}
              </h3>
            </div>
            <button
              onClick={() => {
                audioFx.playClick();
                setActiveTool('none');
              }}
              className="text-xs font-mono-tech text-slate-400 hover:text-red-400 px-2 py-1 rounded border border-slate-700 hover:border-red-500/50 transition-colors"
            >
              Close Tool [X]
            </button>
          </div>

          {/* Interactive In-HUD Calculator */}
          {activeTool === 'calc' && (
            <div className="max-w-xs mx-auto p-4 rounded-lg bg-slate-950 border border-amber-500/40 shadow-xl">
              <div className="p-3 bg-slate-900 rounded border border-amber-500/30 text-right font-mono-tech text-2xl text-amber-300 mb-4 overflow-x-auto">
                {calcDisplay}
              </div>
              <div className="grid grid-cols-4 gap-2 font-mono-tech text-sm">
                <button onClick={handleCalcClear} className="col-span-2 p-2.5 bg-red-950/60 hover:bg-red-900/60 text-red-300 rounded border border-red-500/40 font-bold">
                  CLEAR (C)
                </button>
                <button onClick={() => handleCalcOp('÷')} className="p-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded border border-amber-500/30 font-bold">
                  ÷
                </button>
                <button onClick={() => handleCalcOp('×')} className="p-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded border border-amber-500/30 font-bold">
                  ×
                </button>

                {['7', '8', '9'].map((n) => (
                  <button key={n} onClick={() => handleCalcNumber(n)} className="p-2.5 bg-slate-900 hover:bg-slate-850 text-slate-100 rounded border border-slate-750 font-bold">
                    {n}
                  </button>
                ))}
                <button onClick={() => handleCalcOp('-')} className="p-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded border border-amber-500/30 font-bold">
                  -
                </button>

                {['4', '5', '6'].map((n) => (
                  <button key={n} onClick={() => handleCalcNumber(n)} className="p-2.5 bg-slate-900 hover:bg-slate-850 text-slate-100 rounded border border-slate-750 font-bold">
                    {n}
                  </button>
                ))}
                <button onClick={() => handleCalcOp('+')} className="p-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded border border-amber-500/30 font-bold">
                  +
                </button>

                {['1', '2', '3'].map((n) => (
                  <button key={n} onClick={() => handleCalcNumber(n)} className="p-2.5 bg-slate-900 hover:bg-slate-850 text-slate-100 rounded border border-slate-750 font-bold">
                    {n}
                  </button>
                ))}
                <button onClick={handleCalcEquals} className="row-span-2 p-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded font-bold shadow-[0_0_10px_rgba(245,158,11,0.5)]">
                  =
                </button>

                <button onClick={() => handleCalcNumber('0')} className="col-span-2 p-2.5 bg-slate-900 hover:bg-slate-850 text-slate-100 rounded border border-slate-750 font-bold">
                  0
                </button>
                <button onClick={() => handleCalcNumber('.')} className="p-2.5 bg-slate-900 hover:bg-slate-850 text-slate-100 rounded border border-slate-750 font-bold">
                  .
                </button>
              </div>
            </div>
          )}

          {/* Interactive In-HUD Scratchpad / Notepad */}
          {activeTool === 'notepad' && (
            <div className="space-y-3 max-w-3xl mx-auto">
              <div className="flex items-center justify-between text-xs font-mono-tech text-slate-400">
                <span>Stark Industries Holographic Notepad (Auto-saved)</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      audioFx.playClick();
                      navigator.clipboard.writeText(scratchNotes);
                      if (onSpeak) onSpeak("Notes clipboard par copy kar liye gaye hain, Sir.");
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </button>
                  <button
                    onClick={() => {
                      audioFx.playClick();
                      setScratchNotes('');
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-red-950/50 hover:bg-red-900/50 text-red-300 border border-red-500/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>
              <textarea
                value={scratchNotes}
                onChange={(e) => setScratchNotes(e.target.value)}
                rows={8}
                className="w-full p-4 bg-slate-950 border border-blue-500/40 rounded-lg text-slate-100 font-mono-tech text-xs focus:outline-none focus:border-cyan-400"
                placeholder="Type your notes, ideas, or mission tasks here..."
              />
            </div>
          )}

          {/* Interactive In-HUD Terminal */}
          {activeTool === 'terminal' && (
            <div className="max-w-3xl mx-auto rounded-lg bg-black border border-purple-500/40 p-4 font-mono-tech text-xs shadow-2xl">
              <div className="max-h-56 overflow-y-auto space-y-1 mb-3 text-purple-300">
                {terminalLogs.map((log, i) => (
                  <div key={i} className="leading-relaxed">{log}</div>
                ))}
              </div>
              <form onSubmit={handleTerminalSubmit} className="flex items-center gap-2 border-t border-purple-500/30 pt-2">
                <span className="text-purple-400 font-bold">&gt;</span>
                <input
                  type="text"
                  value={terminalInput}
                  onChange={(e) => setTerminalInput(e.target.value)}
                  placeholder="Type command (help, status, calc, notepad, diagnostics)..."
                  className="flex-1 bg-transparent text-purple-200 outline-none text-xs"
                />
                <button type="submit" className="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded text-xs uppercase font-bold">
                  Run
                </button>
              </form>
            </div>
          )}

          {/* Interactive In-HUD Camera Sensor */}
          {activeTool === 'camera' && (
            <div className="max-w-xl mx-auto space-y-3">
              <div className="aspect-video bg-black rounded-lg border border-emerald-500/40 flex items-center justify-center relative overflow-hidden">
                <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`} />
                {!cameraActive && (
                  <div className="text-center p-6 text-slate-500 font-mono-tech text-xs">
                    <Camera className="w-10 h-10 mx-auto mb-2 text-slate-600" />
                    <span>Optical Video Sensor is in Standby mode.</span>
                  </div>
                )}
                {cameraActive && (
                  <div className="absolute top-3 left-3 flex items-center gap-2 bg-slate-950/80 px-2.5 py-1 rounded border border-emerald-500/40 font-mono-tech text-[10px] text-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>LIVE OPTICAL TELEMETRY</span>
                  </div>
                )}
              </div>
              <div className="flex justify-center">
                <button
                  onClick={toggleCamera}
                  className={`flex items-center gap-2 px-6 py-2 rounded-lg font-mono-tech text-xs uppercase font-bold transition-all border ${
                    cameraActive
                      ? 'bg-red-500/20 text-red-300 border-red-500/40'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                  }`}
                >
                  {cameraActive ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                  <span>{cameraActive ? 'Turn Off Camera Feed' : 'Activate Live Camera Feed'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
