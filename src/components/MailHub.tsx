import React, { useState, useEffect } from 'react';
import {
  Mail,
  Send,
  RefreshCw,
  ExternalLink,
  Inbox,
  User,
  Clock,
  ChevronRight,
  FileText,
} from 'lucide-react';
import { EmailMessage } from '../types';
import { fetchRecentEmails, sendEmail } from '../services/gmailApi';
import { googleSignIn, getAccessToken } from '../services/firebaseAuth';
import { ConfirmationModal } from './ConfirmationModal';
import { audioFx } from '../services/audioFx';

interface MailHubProps {
  isAuthenticated: boolean;
  onAuthChange: (authed: boolean) => void;
  onVoiceCommandHint?: (hint: string) => void;
}

export const MailHub: React.FC<MailHubProps> = ({
  isAuthenticated,
  onAuthChange,
  onVoiceCommandHint,
}) => {
  const [emails, setEmails] = useState<EmailMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Selected email reader modal
  const [selectedEmail, setSelectedEmail] = useState<EmailMessage | null>(null);

  // Compose modal state
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  // Confirmation modal state (MANDATORY for Workspace mutating operations)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    details: { label: string; value: string }[];
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    details: [],
    onConfirm: () => {},
  });

  const loadEmails = async () => {
    const token = await getAccessToken();
    if (!token) return;

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchRecentEmails(12);
      setEmails(data);
    } catch (err: any) {
      console.error('Error fetching emails:', err);
      setError(err.message || 'Failed to sync with Gmail.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadEmails();
    }
  }, [isAuthenticated]);

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
      const res = await googleSignIn();
      if (res?.accessToken) {
        onAuthChange(true);
        audioFx.playAcknowledge();
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Sign in failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim()) return;

    // Open Stark Confirmation Modal (Required by Workspace Integration rules)
    setConfirmModal({
      isOpen: true,
      title: 'Send Outgoing Dispatch',
      message: 'Authorize AIGPT to transmit this email from your connected Gmail account?',
      details: [
        { label: 'Recipient', value: composeTo },
        { label: 'Subject', value: composeSubject },
        { label: 'Message Preview', value: composeBody.slice(0, 80) + (composeBody.length > 80 ? '...' : '') },
      ],
      onConfirm: async () => {
        try {
          setIsLoading(true);
          setConfirmModal((m) => ({ ...m, isOpen: false }));
          await sendEmail({
            to: composeTo,
            subject: composeSubject,
            body: composeBody,
          });
          setIsComposeOpen(false);
          setComposeTo('');
          setComposeSubject('');
          setComposeBody('');
          audioFx.playAcknowledge();
          await loadEmails();
        } catch (err: any) {
          setError(err.message || 'Failed to dispatch email');
        } finally {
          setIsLoading(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="p-4 rounded-lg bg-slate-900/90 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-mono-tech text-cyan-400 uppercase tracking-widest">
              GMAIL COMMUNICATIONS RELAY
            </div>
            <div className="font-hud text-lg text-slate-100 uppercase tracking-wider font-semibold">
              Encrypted Inbox & Transmissions
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <button
                onClick={() => {
                  audioFx.playClick();
                  loadEmails();
                }}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tech uppercase bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 rounded transition-all"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
              <button
                onClick={() => {
                  audioFx.playClick();
                  setIsComposeOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-hud uppercase bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold border border-cyan-300 rounded transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Compose Mail</span>
              </button>
              <a
                href="https://mail.google.com"
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded bg-slate-800 text-slate-400 hover:text-cyan-300 border border-slate-700"
                title="Open Gmail in new tab"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </>
          ) : (
            <button
              onClick={handleGoogleLogin}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-state"></div>
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                </div>
                <span className="gsi-material-button-contents">Sign in with Google</span>
              </div>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded bg-red-950/40 border border-red-500/50 text-red-300 text-xs font-mono-tech flex items-center justify-between">
          <span>SYSTEM ERROR: {error}</span>
          <button onClick={() => setError(null)} className="underline hover:text-white">Dismiss</button>
        </div>
      )}

      {/* Main Mail View */}
      {!isAuthenticated ? (
        <div className="p-12 text-center rounded-lg bg-slate-900/60 border border-cyan-500/20 space-y-4">
          <Mail className="w-12 h-12 text-cyan-400 mx-auto opacity-70" />
          <h3 className="font-hud text-lg text-slate-100 uppercase">Gmail Authentication Required</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Authorize AIGPT with your Google account to read incoming communications, summarize priority messages, and draft emails with voice commands.
          </p>
          <button
            onClick={handleGoogleLogin}
            className="gsi-material-button mt-4"
          >
            <div className="gsi-material-button-state"></div>
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  <path fill="none" d="M0 0h48v48H0z"></path>
                </svg>
              </div>
              <span className="gsi-material-button-contents">Sign in with Google</span>
            </div>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {emails.length === 0 && !isLoading ? (
            <div className="p-8 text-center rounded-lg bg-slate-900/60 border border-cyan-500/20 text-slate-400">
              <Inbox className="w-8 h-8 text-cyan-400 mx-auto mb-2 opacity-60" />
              <p className="text-sm">No recent messages retrieved from Gmail.</p>
            </div>
          ) : (
            <div className="divide-y divide-cyan-500/10 rounded-lg bg-slate-900/80 border border-cyan-500/20 overflow-hidden">
              {emails.map((msg) => (
                <div
                  key={msg.id}
                  onClick={() => {
                    audioFx.playClick();
                    setSelectedEmail(msg);
                  }}
                  className="p-4 hover:bg-slate-800/60 cursor-pointer transition-all flex items-center justify-between gap-4 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-2 h-2 rounded-full flex-shrink-0 bg-cyan-400 opacity-90" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-slate-200 truncate max-w-[200px]">
                          {msg.from.replace(/<.*?>/, '')}
                        </span>
                        <span className="text-[10px] font-mono-tech text-slate-500 truncate">
                          {msg.date}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-cyan-100 truncate group-hover:text-cyan-300 transition-colors">
                        {msg.subject}
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5 max-w-xl">
                        {msg.snippet}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 text-slate-500 group-hover:text-cyan-400 transition-colors">
                    <span className="text-[11px] font-mono-tech uppercase hidden md:inline">Open Reader</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Email Reader Modal */}
      {selectedEmail && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-2xl bg-slate-950 border border-cyan-500/50 rounded-lg p-6 shadow-2xl text-slate-100 max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between pb-4 border-b border-cyan-500/20">
              <div>
                <h3 className="font-hud text-lg text-cyan-300">{selectedEmail.subject}</h3>
                <div className="mt-1 flex flex-wrap gap-4 text-xs font-mono-tech text-slate-400">
                  <span>FROM: {selectedEmail.from}</span>
                  <span>DATE: {selectedEmail.date}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedEmail(null)}
                className="text-slate-400 hover:text-cyan-400 text-sm font-mono-tech uppercase px-2 py-1 bg-slate-900 rounded border border-slate-800"
              >
                Close
              </button>
            </div>

            <div className="py-4 overflow-y-auto flex-1 text-sm text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">
              {selectedEmail.bodyText || selectedEmail.snippet || '(Empty body)'}
            </div>

            <div className="pt-3 border-t border-cyan-500/20 flex justify-between items-center text-xs font-mono-tech text-slate-400">
              <span>DISPATCH ID: {selectedEmail.id}</span>
              <button
                onClick={() => {
                  setComposeTo(selectedEmail.from.match(/<([^>]+)>/)?.[1] || selectedEmail.from);
                  setComposeSubject(`Re: ${selectedEmail.subject}`);
                  setSelectedEmail(null);
                  setIsComposeOpen(true);
                }}
                className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-400 rounded uppercase"
              >
                Reply to Sender
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compose Email Modal */}
      {isComposeOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-lg bg-slate-950 border border-cyan-500/50 rounded-lg p-6 shadow-2xl text-slate-100">
            <h3 className="font-hud text-lg text-cyan-300 uppercase mb-4 flex items-center gap-2">
              <Send className="w-5 h-5 text-cyan-400" />
              <span>Compose Outgoing Dispatch</span>
            </h3>

            <form onSubmit={handleRequestSendEmail} className="space-y-4">
              <div>
                <label className="text-xs font-mono-tech text-cyan-400 uppercase block mb-1">
                  Recipient Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="contact@starkindustries.com"
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-cyan-500/30 rounded text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs font-mono-tech text-cyan-400 uppercase block mb-1">
                  Subject Line
                </label>
                <input
                  type="text"
                  required
                  placeholder="Project Extremis Status Brief"
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-cyan-500/30 rounded text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-xs font-mono-tech text-cyan-400 uppercase block mb-1">
                  Message Content
                </label>
                <textarea
                  rows={5}
                  required
                  placeholder="Enter message dispatch..."
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-cyan-500/30 rounded text-sm text-slate-100 focus:outline-none focus:border-cyan-400 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsComposeOpen(false)}
                  className="px-4 py-2 text-xs font-mono-tech uppercase bg-slate-800 text-slate-300 rounded hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-hud uppercase bg-cyan-500 text-slate-950 font-bold rounded hover:bg-cyan-400"
                >
                  Review & Send
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal required for Workspace mutating operations */}
      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        details={confirmModal.details}
        confirmLabel="Transmit Email"
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((m) => ({ ...m, isOpen: false }))}
      />

      {/* Voice Prompt Suggestions */}
      {onVoiceCommandHint && (
        <div className="p-3 bg-slate-950/60 rounded border border-cyan-500/15 flex items-center justify-between text-xs font-mono-tech text-slate-400">
          <span className="text-cyan-400 uppercase">Jarvis Mail Commands:</span>
          <div className="flex flex-wrap gap-2">
            {[
              'Jarvis, check my inbox for new emails',
              'Jarvis, send email to pepper@stark.com about Mark 85 test flight',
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
