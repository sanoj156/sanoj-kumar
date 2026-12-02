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

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;
    audioFx.playAcknowledge();
    const url = `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const trendingTopics = [
    'Quantum computing fault tolerance breakthroughs',
    'Arc reactor clean fusion prototypes 2026',
    'Next-gen titanium alloy metallurgy aerospace',
    'Autonomous neural mesh networks',
    'Exoskeleton flight stabilization algorithms',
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
              Google Intelligence & Search Terminal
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
            placeholder="Search Google global index or enter query..."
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
          { label: 'Google Search', path: 'https://www.google.com/search?q=', icon: Search },
          { label: 'Google Images', path: 'https://www.google.com/imghp', icon: Compass },
          { label: 'Google News', path: 'https://news.google.com', icon: TrendingUp },
          { label: 'Google Maps', path: 'https://maps.google.com', icon: Globe },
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

      {/* Stark Tech Trending Feeds */}
      <div className="p-4 rounded-lg bg-slate-900/80 border border-cyan-500/20 space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono-tech text-cyan-400 uppercase">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span>Curated Stark Intelligence Topics</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {trendingTopics.map((topic, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setQuery(topic);
                audioFx.playAcknowledge();
                window.open(`https://www.google.com/search?q=${encodeURIComponent(topic)}`, '_blank', 'noopener,noreferrer');
              }}
              className="text-left p-2.5 rounded bg-slate-950/60 hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/40 text-xs text-slate-300 font-sans transition-all flex items-center justify-between cursor-pointer group"
              title="Click to search on Google"
            >
              <span className="group-hover:text-cyan-300 transition-colors">{topic}</span>
              <Search className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400" />
            </button>
          ))}
        </div>
      </div>

      {/* Voice Prompt Suggestions */}
      {onVoiceCommandHint && (
        <div className="p-3 bg-slate-950/60 rounded border border-cyan-500/15 flex items-center justify-between text-xs font-mono-tech text-slate-400">
          <span className="text-cyan-400 uppercase">Jarvis Search Commands:</span>
          <div className="flex flex-wrap gap-2">
            {[
              'Jarvis, search Google for quantum processors',
              'Jarvis, open Google maps for Malibu',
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
