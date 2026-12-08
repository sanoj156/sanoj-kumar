import React, { useState, useEffect } from 'react';
import { Search, ExternalLink, Globe, Compass, TrendingUp, Sparkles } from 'lucide-react';
import { audioFx } from '../../services/audioFx';

interface GoogleHubProps {
  initialQuery?: string;
  onVoiceCommandHint?: (hint: string) => void;
}

export const GoogleHub: React.FC<GoogleHubProps> = ({ initialQuery = '', onVoiceCommandHint }) => {
  const [query, setQuery] = useState(initialQuery);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  const openUrlSafely = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;
    audioFx.playAcknowledge();
    const url = `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`;
    openUrlSafely(url);
  };

  const trendingTopics = [
    'Quantum computing fault tolerance breakthroughs',
    'Clean fusion energy prototypes 2026',
    'Next-gen titanium alloy aerospace engineering',
    'Autonomous neural mesh networks',
    'AI flight stabilization algorithms',
  ];

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-slate-900/90 border border-cyan-500/30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded bg-blue-500/10 border border-blue-500/30 text-blue-400">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-mono-tech text-blue-400 uppercase tracking-widest">
              SATELLITE DATA LINK // GLOBAL WEB MATRIX
            </div>
            <div className="font-hud text-lg text-slate-100 uppercase tracking-wider font-semibold">
              Web Intelligence & Search Terminal
            </div>
          </div>
        </div>
      </div>

      {/* Main Search Bar */}
      <form onSubmit={handleSearch} className="relative">
        <div className="relative flex items-center">
          <Search className="absolute left-4 w-5 h-5 text-cyan-400" />
          <input
            type="text"
            placeholder="Search global web index or enter your query..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-12 pr-32 py-3.5 bg-slate-900/90 border border-cyan-500/40 rounded-lg text-slate-100 placeholder-slate-500 font-sans focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_20px_rgba(0,240,255,0.25)] text-base"
          />
          <button
            type="submit"
            className="absolute right-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs uppercase font-bold rounded transition-all flex items-center gap-1.5"
          >
            <span>Search</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>

      {/* Quick Category Engines */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Web Search', path: 'https://www.google.com/search?q=', icon: Search },
          { label: 'Web Images', path: 'https://www.google.com/imghp', icon: Compass },
          { label: 'Live News', path: 'https://news.google.com', icon: TrendingUp },
          { label: 'World Maps', path: 'https://maps.google.com', icon: Globe },
        ].map((eng, idx) => {
          const Icon = eng.icon;
          return (
            <a
              key={idx}
              href={query ? `${eng.path}${encodeURIComponent(query)}` : eng.path}
              target="_blank"
              rel="noreferrer"
              onClick={() => audioFx.playClick()}
              className="p-3 rounded-lg bg-slate-900/60 border border-cyan-500/20 hover:border-cyan-500/50 hover:bg-cyan-950/20 transition-all flex items-center justify-between group"
            >
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                <span className="text-xs font-mono-tech text-slate-200 uppercase">{eng.label}</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400" />
            </a>
          );
        })}
      </div>

      {/* Curated Intelligence Feeds */}
      <div className="p-4 rounded-lg bg-slate-900/80 border border-cyan-500/20 space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono-tech text-cyan-400 uppercase">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span>Curated Intelligence Topics</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {trendingTopics.map((topic, i) => (
            <a
              key={i}
              href={`https://www.google.com/search?q=${encodeURIComponent(topic)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                setQuery(topic);
                audioFx.playAcknowledge();
              }}
              className="text-left p-2.5 rounded bg-slate-950/60 hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/40 text-xs text-slate-300 font-sans transition-all flex items-center justify-between cursor-pointer group"
              title="Click to search live web"
            >
              <span className="group-hover:text-cyan-300 transition-colors">{topic}</span>
              <Search className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400" />
            </a>
          ))}
        </div>
      </div>

      {/* Voice Prompt Suggestions */}
      {onVoiceCommandHint && (
        <div className="p-3 bg-slate-950/60 rounded border border-cyan-500/15 flex items-center justify-between text-xs font-mono-tech text-slate-400">
          <span className="text-cyan-400 uppercase">Vayonex Search Commands:</span>
          <div className="flex flex-wrap gap-2">
            {[
              'Vayonex, search the web for quantum processors',
              'Vayonex, find directions to Malibu',
            ].map((cmd, i) => (
              <button
                key={i}
                onClick={() => onVoiceCommandHint(cmd)}
                className="px-2 py-0.5 rounded bg-cyan-950/50 hover:bg-cyan-900/50 text-cyan-300 border border-cyan-500/30 transition-colors"
              >
                "{cmd}"
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
