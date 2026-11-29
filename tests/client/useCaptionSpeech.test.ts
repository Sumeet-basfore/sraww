// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCaptionSpeech } from '../../src/client/learn/useCaptionSpeech.ts';

class FakeUtterance {
  readonly text: string;
  lang = '';
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

interface FakeSynthesis {
  cancel: ReturnType<typeof vi.fn>;
  speak: ReturnType<typeof vi.fn>;
  spoken: FakeUtterance[];
}

function installSpeech(): FakeSynthesis {
  const spoken: FakeUtterance[] = [];
  const synthesis = {
    cancel: vi.fn(),
    speak: vi.fn((utterance: FakeUtterance) => {
      spoken.push(utterance);
    }),
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: FakeUtterance,
  });
  return { ...synthesis, spoken };
}

function removeSpeech(): void {
  delete (window as { speechSynthesis?: unknown }).speechSynthesis;
  delete (window as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
}

function fireError(utterance: FakeUtterance, error: SpeechSynthesisErrorEvent['error']): void {
  utterance.onerror?.({ error } as SpeechSynthesisErrorEvent);
}

const initialLang = document.documentElement.lang;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  removeSpeech();
  document.documentElement.lang = initialLang;
});

describe('useCaptionSpeech', () => {
  it('is idle until speak is called, then reads the caption in the page language', async () => {
    const synthesis = installSpeech();
    document.documentElement.lang = 'fr-CA';

    const { result } = renderHook(() => useCaptionSpeech());
    expect(result.current).toMatchObject({ supported: true, speakingId: null, error: null });
    expect(synthesis.speak).not.toHaveBeenCalled();

    act(() => result.current.speak('step-1', '  Bonjour le monde  '));

    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    expect(synthesis.spoken[0]).toMatchObject({ text: 'Bonjour le monde', lang: 'fr-CA' });
    expect(result.current).toMatchObject({ speakingId: 'step-1', error: null });

    const utterance = synthesis.spoken[0]!;
    act(() => utterance.onstart?.());
    act(() => utterance.onend?.());
    expect(result.current.speakingId).toBeNull();
  });

  it('falls back to English when the page has no language', async () => {
    const synthesis = installSpeech();
    document.documentElement.lang = '   ';

    const { result } = renderHook(() => useCaptionSpeech());
    act(() => result.current.speak('step-1', 'Hello'));

    await waitFor(() => expect(synthesis.speak).toHaveBeenCalledTimes(1));
    expect(synthesis.spoken[0]?.lang).toBe('en');
  });

  it('reports an unavailable API without throwing', () => {
    removeSpeech();

    const { result } = renderHook(() => useCaptionSpeech());
    expect(result.current.supported).toBe(false);

    expect(() => act(() => result.current.speak('step-1', 'Hello'))).not.toThrow();
    expect(result.current.speakingId).toBeNull();
    expect(result.current.error).toMatch(/unavailable/i);

    expect(() => act(() => result.current.stop())).not.toThrow();
  });

  it('cancels the prior caption when a new one starts, and stop cancels the current one', async () => {
    const synthesis = installSpeech();
    const { result } = renderHook(() => useCaptionSpeech());

    act(() => result.current.speak('step-1', 'First'));
    expect(synthesis.spoken).toHaveLength(1);
    const first = synthesis.spoken[0]!;
    act(() => result.current.speak('step-2', 'Second'));
    expect(synthesis.spoken).toHaveLength(2);
    const second = synthesis.spoken[1]!;

    expect(synthesis.cancel).toHaveBeenCalledTimes(1);
    expect(result.current.speakingId).toBe('step-2');
    // The replaced utterance no longer has handlers that could clear the new caption.
    expect(first.onend).toBeNull();
    expect(first.onerror).toBeNull();
    expect(first.onstart).toBeNull();

    act(() => result.current.stop());

    expect(synthesis.cancel).toHaveBeenCalledTimes(2);
    expect(result.current.speakingId).toBeNull();
    expect(second.onend).toBeNull();
    expect(second.onerror).toBeNull();
    expect(second.onstart).toBeNull();
  });

  it('keeps narration active when the browser rejects a cancel request', () => {
    const synthesis = installSpeech();
    const { result } = renderHook(() => useCaptionSpeech());
    act(() => result.current.speak('step-1', 'Hello'));
    synthesis.cancel.mockImplementationOnce(() => {
      throw new Error('cancel failed');
    });

    act(() => result.current.stop());

    expect(result.current.speakingId).toBe('step-1');
    expect(result.current.error).toMatch(/could not be stopped/i);
    expect(synthesis.spoken[0]?.onend).not.toBeNull();
  });

  it('turns a synthesis error into a readable error and clears the active caption', async () => {
    const synthesis = installSpeech();
    const { result } = renderHook(() => useCaptionSpeech());

    act(() => result.current.speak('step-1', 'Hello'));
    await waitFor(() => expect(synthesis.spoken).toHaveLength(1));
    const utterance = synthesis.spoken[0]!;
    act(() => fireError(utterance, 'synthesis-failed'));

    expect(result.current.speakingId).toBeNull();
    expect(result.current.error).toMatch(/could not play this caption/i);
  });

  it('ignores a cancel notice from the utterance the learner stopped', async () => {
    const synthesis = installSpeech();
    const { result } = renderHook(() => useCaptionSpeech());

    act(() => result.current.speak('step-1', 'Hello'));
    await waitFor(() => expect(synthesis.spoken).toHaveLength(1));
    const utterance = synthesis.spoken[0]!;
    act(() => fireError(utterance, 'canceled'));

    expect(result.current.speakingId).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('cancels speech and releases handlers on unmount', async () => {
    const synthesis = installSpeech();
    const { result, unmount } = renderHook(() => useCaptionSpeech());

    act(() => result.current.speak('step-1', 'Hello'));
    await waitFor(() => expect(synthesis.spoken).toHaveLength(1));
    const utterance = synthesis.spoken[0]!;
    unmount();

    expect(synthesis.cancel).toHaveBeenCalledTimes(1);
    expect(utterance.onend).toBeNull();
    expect(utterance.onerror).toBeNull();
    expect(utterance.onstart).toBeNull();
  });

  it('reports speech that never starts instead of leaving Stop active', () => {
    const synthesis = installSpeech();
    vi.useFakeTimers();
    const { result } = renderHook(() => useCaptionSpeech());

    act(() => result.current.speak('step-1', 'Hello'));
    expect(synthesis.speak).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(10_000));

    expect(result.current.speakingId).toBeNull();
    expect(result.current.error).toMatch(/could not play this caption/i);
    expect(synthesis.cancel).toHaveBeenCalledTimes(1);
  });
});
