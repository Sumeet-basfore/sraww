import { useCallback, useEffect, useRef, useState } from 'react';

export interface CaptionSpeech {
  /** Whether this browser exposes both speech synthesis and an utterance constructor. */
  supported: boolean;
  /** The id passed to `speak` for the caption currently being read, if any. */
  speakingId: string | null;
  /** A readable failure message, or null when there is nothing to report. */
  error: string | null;
  /** Reads one caption. Call it only from a learner action; nothing starts on its own. */
  speak: (id: string, text: string) => void;
  /** Cancels narration started by this hook. Safe to call without browser speech support. */
  stop: () => void;
}

const SPEECH_UNAVAILABLE = 'Speech is unavailable in this browser.';
const SPEECH_FAILED = 'Speech could not play this caption.';
const SPEECH_BLOCKED = 'The browser blocked speech. Allow audio for this page and try again.';
const SPEECH_NO_VOICE = 'No installed voice matches the lesson language.';
const SPEECH_NOT_STOPPED = 'Speech could not be stopped.';
const SPEECH_START_TIMEOUT_MS = 10_000;

function speechSynthesisApi(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  return window.speechSynthesis ?? null;
}

function utteranceConstructor(): typeof SpeechSynthesisUtterance | null {
  if (typeof window === 'undefined') return null;
  const Utterance = window.SpeechSynthesisUtterance;
  return typeof Utterance === 'function' ? Utterance : null;
}

function speechIsSupported(): boolean {
  return speechSynthesisApi() !== null && utteranceConstructor() !== null;
}

/** Uses the page language, with English as the fallback for an unset or blank lang attribute. */
function lessonLanguage(): string {
  if (typeof document === 'undefined') return 'en';
  return document.documentElement.lang.trim() || 'en';
}

function messageForError(event: SpeechSynthesisErrorEvent): string | null {
  switch (event.error) {
    case 'canceled':
    case 'interrupted':
      // The learner or a newer caption ended this one; that is not a failure to report.
      return null;
    case 'not-allowed':
      return SPEECH_BLOCKED;
    case 'language-unavailable':
    case 'voice-unavailable':
      return SPEECH_NO_VOICE;
    default:
      return SPEECH_FAILED;
  }
}

function cancelSpeech(synthesis: SpeechSynthesis): boolean {
  try {
    synthesis.cancel();
    return true;
  } catch {
    return false;
  }
}

function clearTimer(timer: { current: number | null }): void {
  if (timer.current === null) return;
  window.clearTimeout(timer.current);
  timer.current = null;
}

export function useCaptionSpeech(): CaptionSpeech {
  const [supported] = useState(speechIsSupported);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Identity, not just the id: a repeated id must not let an old event clear the new utterance.
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const startTimer = useRef<number | null>(null);

  const release = useCallback((): void => {
    clearTimer(startTimer);
    const current = active.current;
    active.current = null;
    if (!current) return;
    current.onstart = null;
    current.onend = null;
    current.onerror = null;
  }, []);

  const stop = useCallback((): void => {
    const ownsSpeech = active.current !== null;
    const synthesis = speechSynthesisApi();
    if (ownsSpeech && synthesis && !cancelSpeech(synthesis)) {
      setError(SPEECH_NOT_STOPPED);
      return;
    }
    release();
    setSpeakingId(null);
    setError(null);
  }, [release]);

  const speak = useCallback(
    (id: string, text: string): void => {
      const synthesis = speechSynthesisApi();
      const Utterance = utteranceConstructor();
      if (!synthesis || !Utterance) {
        release();
        setSpeakingId(null);
        setError(SPEECH_UNAVAILABLE);
        return;
      }

      const spoken = text.trim();
      if (spoken === '') {
        stop();
        return;
      }

      const ownsSpeech = active.current !== null;
      if (ownsSpeech && !cancelSpeech(synthesis)) {
        // Keep ownership so autoplay stays paused and Stop can retry.
        setError(SPEECH_NOT_STOPPED);
        return;
      }
      release();

      let utterance: SpeechSynthesisUtterance;
      try {
        utterance = new Utterance(spoken);
      } catch {
        setSpeakingId(null);
        setError(SPEECH_FAILED);
        return;
      }

      utterance.lang = lessonLanguage();
      let started = false;
      utterance.onstart = (): void => {
        if (active.current !== utterance) return;
        started = true;
        clearTimer(startTimer);
      };
      utterance.onend = (): void => {
        if (active.current !== utterance) return;
        release();
        setSpeakingId(null);
      };
      utterance.onerror = (event): void => {
        if (active.current !== utterance) return;
        const message = messageForError(event);
        release();
        setSpeakingId(null);
        if (message !== null) setError(message);
      };

      active.current = utterance;
      setSpeakingId(id);
      setError(null);
      startTimer.current = window.setTimeout(() => {
        startTimer.current = null;
        if (active.current !== utterance || started) return;
        if (!cancelSpeech(synthesis)) {
          setError(SPEECH_NOT_STOPPED);
          return;
        }
        release();
        setSpeakingId(null);
        setError(SPEECH_FAILED);
      }, SPEECH_START_TIMEOUT_MS);
      try {
        // Call speak in the user's click task; some browsers require the user gesture for speech.
        synthesis.speak(utterance);
      } catch {
        if (active.current !== utterance) return;
        release();
        setSpeakingId(null);
        setError(SPEECH_FAILED);
      }
    },
    [release, stop],
  );

  useEffect(
    () => () => {
      // Leaving the lesson must release the handlers and cancel any voice in progress.
      const ownsSpeech = active.current !== null;
      release();
      const synthesis = speechSynthesisApi();
      if (synthesis && ownsSpeech) cancelSpeech(synthesis);
    },
    [release],
  );

  return { supported, speakingId, error, speak, stop };
}
