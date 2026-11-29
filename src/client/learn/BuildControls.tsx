import type { KeyboardEvent } from 'react';
import type { PlaybackAction } from './playback.ts';

interface BuildControlsProps {
  shown: number;
  total: number;
  playing: boolean;
  reducedMotion: boolean;
  announceStep?: boolean;
  dispatch: (action: PlaybackAction) => void;
}

const STEP_KEYS: Record<string, PlaybackAction['type']> = {
  ArrowRight: 'next',
  ArrowLeft: 'back',
};

/** The toolbar under the lesson canvas: Replay, Back, Play or Pause, Next, Skip to end. */
export function BuildControls({
  shown,
  total,
  playing,
  reducedMotion,
  announceStep = true,
  dispatch,
}: BuildControlsProps) {
  // Arrow keys step only while focus is on these controls, so page scrolling is left alone.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const type = STEP_KEYS[event.key];
    if (!type || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    dispatch({ type });
  }

  const atStart = shown === 0;
  const atEnd = shown === total;
  return (
    <div
      className="build-controls"
      role="group"
      aria-label="Build-up controls"
      onKeyDown={onKeyDown}
    >
      <button type="button" className="button" onClick={() => dispatch({ type: 'replay' })}>
        Replay
      </button>
      <button
        type="button"
        className="button"
        disabled={atStart}
        onClick={() => dispatch({ type: 'back' })}
      >
        Back
      </button>
      <button
        type="button"
        className="button"
        disabled={reducedMotion}
        onClick={() => dispatch({ type: 'toggle' })}
      >
        {playing ? 'Pause' : 'Play'}
      </button>
      <button
        type="button"
        className="button"
        disabled={atEnd}
        onClick={() => dispatch({ type: 'next' })}
      >
        Next
      </button>
      <button
        type="button"
        className="button"
        disabled={atEnd}
        onClick={() => dispatch({ type: 'skipToEnd' })}
      >
        Skip to end
      </button>
      {/* Caption lessons announce the step and caption together from their persistent live region. */}
      <p className="build-step" aria-live={playing || !announceStep ? 'off' : 'polite'}>
        {`Step ${shown} of ${total}`}
      </p>
      {/* Always in the page, so the message is announced when it appears, not when the region is switched on. */}
      <p role="status" className="visually-hidden">
        {atEnd && announceStep ? 'The build is complete.' : ''}
      </p>
    </div>
  );
}
