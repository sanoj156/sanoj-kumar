import { audioFx } from './audioFx';

export type VoiceMode = 'browser-speech' | 'gemini-tts';
export type SpeechLang = 'en-IN' | 'hi-IN' | 'en-US';

class JarvisVoiceService {
  private recognition: any = null;
  private isListening: boolean = false;
  private isSpeaking: boolean = false;
  private isExplicitlyStopped: boolean = false; // User clicked Stop Mic manually
  private currentAudio: HTMLAudioElement | null = null;
  private voiceMode: VoiceMode = 'browser-speech';
  private selectedBrowserVoice: SpeechSynthesisVoice | null = null;
  private speechLang: SpeechLang = 'en-IN'; // Default to Indian English / Hinglish
  private isBackgroundMode: boolean = true; // Auto-listen in background continuously
  private isAutoConversationMode: boolean = true; // True hands-free continuous loop
  private isQuietMode: boolean = false; // Quiet/Sleep mode (stops vocal output until wake up)
  private onTranscriptCallback: ((transcript: string, isFinal: boolean) => void) | null = null;
  private onStateChangeCallback: ((state: { isListening: boolean; isSpeaking: boolean; isAutoConversation: boolean; isQuietMode: boolean }) => void) | null = null;
  private silenceTimer: any = null;
  private restartTimeout: any = null;
  private backgroundWatchdogTimer: any = null;

  constructor() {
    this.initRecognition();
    this.initBrowserVoices();
    this.startBackgroundWatchdog();
  }

  private startBackgroundWatchdog() {
    if (typeof window === 'undefined') return;

    // Visibility change handler: preserve continuous background voice recognition
    document.addEventListener('visibilitychange', () => {
      if (this.isBackgroundMode && !this.isExplicitlyStopped && !this.isSpeaking) {
        if (!this.isListening) {
          this.startListening();
        }
      }
    });

    // Background Watchdog: every 3.5s, ensure recognition is running if auto-listening is enabled
    if (this.backgroundWatchdogTimer) clearInterval(this.backgroundWatchdogTimer);
    this.backgroundWatchdogTimer = setInterval(() => {
      if (
        this.isBackgroundMode &&
        this.isAutoConversationMode &&
        !this.isExplicitlyStopped &&
        !this.isSpeaking &&
        !this.isListening
      ) {
        try {
          this.startListening();
        } catch {}
      }
    }, 3500);
  }

  private initBrowserVoices() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        // Indian English / Hindi voice for clean natural Hinglish pronunciation
        const hinglishVoice = voices.find(
          (v) =>
            v.lang.toLowerCase().includes('in') ||
            v.lang.toLowerCase().includes('hi') ||
            v.name.toLowerCase().includes('india') ||
            v.name.toLowerCase().includes('hindi') ||
            v.name.toLowerCase().includes('rishi') ||
            v.name.toLowerCase().includes('neerja')
        );

        const britishVoice = voices.find(
          (v) =>
            v.lang.toLowerCase().includes('gb') ||
            v.name.toLowerCase().includes('british') ||
            v.name.toLowerCase().includes('daniel') ||
            v.name.toLowerCase().includes('george')
        );

        this.selectedBrowserVoice =
          hinglishVoice || britishVoice || voices.find((v) => v.lang.startsWith('en')) || null;
      };

      loadVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }

  private initRecognition() {
    if (typeof window === 'undefined') return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    try {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = this.speechLang;

      this.recognition.onstart = () => {
        this.isListening = true;
        this.isExplicitlyStopped = false;
        this.notifyState();
      };

      this.recognition.onend = () => {
        // If explicitly stopped by user, DO NOT resurrect
        if (this.isExplicitlyStopped) {
          this.isListening = false;
          this.notifyState();
          return;
        }

        // Continuous background listening mode: auto-restart smoothly unless speaking
        if ((this.isBackgroundMode || this.isAutoConversationMode) && !this.isSpeaking) {
          if (this.restartTimeout) clearTimeout(this.restartTimeout);
          this.restartTimeout = setTimeout(() => {
            try {
              if (!this.isExplicitlyStopped && (this.isBackgroundMode || this.isAutoConversationMode) && !this.isSpeaking) {
                this.recognition.start();
                this.isListening = true;
                this.notifyState();
              }
            } catch {
              // Ignore if already active
            }
          }, 200);
        } else {
          this.isListening = false;
          this.notifyState();
        }
      };

      this.recognition.onerror = (event: any) => {
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          // If error is network or transient, recover automatically
          if (this.isBackgroundMode && !this.isExplicitlyStopped && !this.isSpeaking) {
            setTimeout(() => {
              try {
                this.startListening();
              } catch {}
            }, 500);
          } else {
            this.isListening = false;
            this.notifyState();
          }
        }
      };

      this.recognition.onresult = (event: any) => {
        // Ignore mic results if Jarvis is currently speaking (prevents echoing / self-transcribing)
        if (this.isSpeaking || this.isExplicitlyStopped) return;

        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += piece;
          } else {
            interimTranscript += piece;
          }
        }

        if (this.onTranscriptCallback) {
          if (finalTranscript.trim()) {
            if (this.silenceTimer) {
              clearTimeout(this.silenceTimer);
              this.silenceTimer = null;
            }
            const trimmed = finalTranscript.trim();
            if (trimmed.length >= 2) {
              this.onTranscriptCallback(trimmed, true);
            }
          } else if (interimTranscript.trim()) {
            const trimmedInterim = interimTranscript.trim();
            this.onTranscriptCallback(trimmedInterim, false);

            // Fast adaptive 1200ms silence debounce: rapid execution without waiting forever!
            if (this.silenceTimer) clearTimeout(this.silenceTimer);
            this.silenceTimer = setTimeout(() => {
              if (
                this.onTranscriptCallback &&
                trimmedInterim.length >= 2 &&
                !this.isSpeaking &&
                !this.isExplicitlyStopped
              ) {
                this.onTranscriptCallback(trimmedInterim, true);
              }
            }, 1200);
          }
        }
      };
    } catch {
      // Ignore initialization errors gracefully
    }
  }

  public registerCallbacks(
    onTranscript: (transcript: string, isFinal: boolean) => void,
    onStateChange: (state: { isListening: boolean; isSpeaking: boolean; isAutoConversation: boolean; isQuietMode: boolean }) => void
  ) {
    this.onTranscriptCallback = onTranscript;
    this.onStateChangeCallback = onStateChange;
  }

  private notifyState() {
    if (this.onStateChangeCallback) {
      this.onStateChangeCallback({
        isListening: this.isListening,
        isSpeaking: this.isSpeaking,
        isAutoConversation: this.isAutoConversationMode,
        isQuietMode: this.isQuietMode,
      });
    }
  }

  public setQuietMode(quiet: boolean) {
    this.isQuietMode = quiet;
    if (quiet) {
      this.stopSpeaking();
    }
    this.notifyState();
  }

  public getQuietMode(): boolean {
    return this.isQuietMode;
  }

  public setAutoConversationMode(enabled: boolean) {
    this.isAutoConversationMode = enabled;
    this.isBackgroundMode = enabled;
    if (enabled) {
      this.isExplicitlyStopped = false;
      if (!this.isListening) {
        this.startListening();
      }
    }
    this.notifyState();
  }

  public getAutoConversationMode(): boolean {
    return this.isAutoConversationMode;
  }

  public setBackgroundMode(enabled: boolean) {
    this.isBackgroundMode = enabled;
    if (enabled && !this.isListening) {
      this.startListening();
    } else if (!enabled && this.isListening) {
      this.stopListening();
    }
  }

  public getBackgroundMode(): boolean {
    return this.isBackgroundMode;
  }

  public setSpeechLang(lang: SpeechLang) {
    this.speechLang = lang;
    if (this.recognition) {
      this.recognition.lang = lang;
    }
  }

  public getSpeechLang(): SpeechLang {
    return this.speechLang;
  }

  public startListening() {
    this.isExplicitlyStopped = false;
    if (!this.recognition) {
      this.initRecognition();
    }
    if (this.recognition && !this.isListening) {
      try {
        audioFx.playActivation();
        this.recognition.lang = this.speechLang;
        this.recognition.start();
        this.isListening = true;
        this.notifyState();
      } catch {
        // Safe catch if already started
      }
    }
  }

  public stopListening() {
    this.isExplicitlyStopped = true;
    this.isBackgroundMode = false;
    this.isAutoConversationMode = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.restartTimeout) {
      clearTimeout(this.restartTimeout);
      this.restartTimeout = null;
    }
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Safe catch
      }
    }
    this.isListening = false;
    this.notifyState();
  }

  public toggleListening(): boolean {
    if (this.isListening) {
      this.stopListening();
      return false;
    } else {
      this.isBackgroundMode = true;
      this.isAutoConversationMode = true;
      this.startListening();
      return true;
    }
  }

  public stopSpeaking() {
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
    this.notifyState();
  }

  // Speak aloud via voice guaranteed
  public async speak(text: string, voiceName: string = 'Puck'): Promise<void> {
    if (!text || !text.trim() || this.isQuietMode) return;

    this.stopSpeaking();
    this.isSpeaking = true;
    this.notifyState();

    // Temporarily pause mic so Jarvis doesn't hear his own vocal response
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch {}
    }

    // Clean text: strip markdown characters (*, #, _, `, URLs)
    const cleanSpeech = text
      .replace(/[*#_`]/g, '')
      .replace(/https?:\/\/\S+/g, 'link')
      .trim();

    const onSpeechFinished = () => {
      this.isSpeaking = false;
      this.notifyState();
      // Rapid hands-free loop: Resume mic listening in 350ms so conversation continues seamlessly!
      if ((this.isBackgroundMode || this.isAutoConversationMode) && !this.isExplicitlyStopped) {
        setTimeout(() => {
          try {
            if ((this.isBackgroundMode || this.isAutoConversationMode) && !this.isSpeaking && !this.isExplicitlyStopped) {
              this.recognition?.start();
              this.isListening = true;
              this.notifyState();
            }
          } catch {}
        }, 350);
      }
    };

    // If Gemini TTS is explicitly chosen, try it with timeout
    if (this.voiceMode === 'gemini-tts') {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);

        const response = await fetch('/api/gemini/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: cleanSpeech, voice: voiceName }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          if (data.audio) {
            const audioUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audio}`;
            const audio = new Audio(audioUrl);
            this.currentAudio = audio;

            return new Promise((resolve) => {
              audio.onended = () => {
                this.currentAudio = null;
                onSpeechFinished();
                resolve();
              };
              audio.onerror = () => {
                this.fallbackBrowserSpeak(cleanSpeech, onSpeechFinished).then(resolve);
              };
              audio.play().catch(() => {
                this.fallbackBrowserSpeak(cleanSpeech, onSpeechFinished).then(resolve);
              });
            });
          }
        }
      } catch {
        // Fall through to instant browser speech
      }
    }

    // Default fast speech synthesis
    await this.fallbackBrowserSpeak(cleanSpeech, onSpeechFinished);
  }

  private fallbackBrowserSpeak(text: string, onDone?: () => void): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        this.isSpeaking = false;
        this.notifyState();
        if (onDone) onDone();
        resolve();
      }

      try {
        // Fix Chromium speech synthesis pause bug
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        if (this.selectedBrowserVoice) {
          utterance.voice = this.selectedBrowserVoice;
        }
        utterance.lang = this.speechLang === 'hi-IN' ? 'hi-IN' : 'en-IN';
        utterance.pitch = 1.0;
        utterance.rate = 1.05;

        utterance.onend = () => {
          if (onDone) onDone();
          resolve();
        };

        utterance.onerror = () => {
          if (onDone) onDone();
          resolve();
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        if (onDone) onDone();
        resolve();
      }
    });
  }

  public setVoiceMode(mode: VoiceMode) {
    this.voiceMode = mode;
  }

  public getVoiceMode(): VoiceMode {
    return this.voiceMode;
  }
}

export const voiceService = new JarvisVoiceService();
