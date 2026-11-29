// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LessonPanel } from '../../src/client/learn/LessonPanel.tsx';
import type { Lesson } from '../../src/shared/learn.ts';

const { exportNotes } = vi.hoisted(() => ({
  exportNotes: vi.fn<(lesson: Lesson) => Promise<void>>(),
}));

vi.mock('../../src/client/learn/lesson-exports.ts', () => ({ exportLessonNotes: exportNotes }));

const lesson: Lesson = {
  version: 2,
  id: 'lesson-1',
  topic: 'HTTP caching',
  title: 'HTTP caching: keep a copy, check it is fresh',
  objectives: ['Explain what makes a cached copy fresh.'],
  explanation: 'A cache keeps a copy of a response.',
  keyTerms: ['Cache-Control'],
  sources: [
    {
      title: 'HTTP caching guide',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching',
      points: ['Freshness is set by max-age.'],
    },
  ],
  diagram: {
    direction: 'right',
    nodes: [{ id: 'browser', label: 'Browser', shape: 'rounded' }],
    edges: [],
  },
  stepCaptions: { browser: 'The browser asks for the page.' },
  createdAt: '2026-11-24T10:00:00.000Z',
  provider: 'claude',
};

const legacyLesson: Lesson = {
  id: 'lesson-old',
  topic: 'Old caching lesson',
  title: 'Old caching lesson',
  explanation: 'A lesson saved before objectives existed.',
  keyTerms: ['Cache-Control'],
  sources: [
    { title: 'Old guide', url: 'https://example.com/old', points: ['An older source point.'] },
  ],
  diagram: {
    direction: 'right',
    nodes: [{ id: 'browser', label: 'Browser', shape: 'rounded' }],
    edges: [],
  },
  createdAt: '2026-11-20T10:00:00.000Z',
  provider: 'codex',
};

beforeEach(() => {
  exportNotes.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('LessonPanel', () => {
  it('downloads this lesson as notes from a clear button', async () => {
    exportNotes.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<LessonPanel lesson={lesson} />);

    await user.click(screen.getByRole('button', { name: 'Download notes' }));

    await waitFor(() => expect(exportNotes).toHaveBeenCalledWith(lesson));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an accessible message when the notes download fails', async () => {
    exportNotes.mockRejectedValue(new Error('The disk is full.'));
    const user = userEvent.setup();
    render(<LessonPanel lesson={lesson} />);

    await user.click(screen.getByRole('button', { name: 'Download notes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The notes could not be downloaded. The disk is full.',
    );
  });

  it('keeps an older lesson readable with the notes button and no objectives', () => {
    render(<LessonPanel lesson={legacyLesson} />);

    expect(screen.getByRole('button', { name: 'Download notes' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Learning objectives' })).not.toBeInTheDocument();
    expect(screen.getByText('A lesson saved before objectives existed.')).toBeInTheDocument();
  });
});
