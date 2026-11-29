import { describe, expect, it, vi } from 'vitest';
import { lessonNotesFileName, lessonNotesMarkdown } from '../../src/client/learn/lesson-exports.ts';
import type { Lesson } from '../../src/shared/learn.ts';

vi.mock('@excalidraw/excalidraw', () => import('../mocks/excalidraw.tsx'));

const lessonV2: Lesson = {
  version: 2,
  id: 'lesson-1',
  topic: 'HTTP caching',
  title: 'HTTP caching: keep a copy, check it is fresh',
  objectives: ['Explain what makes a cached copy fresh.', 'Name the Cache-Control header.'],
  explanation:
    'A cache keeps a copy of a response.\n\nCache-Control says how long the copy stays fresh.',
  keyTerms: ['Cache-Control', 'max-age'],
  sources: [
    {
      title: 'HTTP caching guide',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching',
      points: ['Freshness is set by max-age.'],
    },
  ],
  diagram: {
    direction: 'right',
    nodes: [
      { id: 'browser', label: 'Browser', shape: 'rounded' },
      { id: 'cache', label: 'Cache', shape: 'rectangle' },
    ],
    edges: [{ from: 'browser', to: 'cache' }],
  },
  stepCaptions: {
    browser: 'The browser asks the server for the page.',
    cache: 'The cache answers from its saved copy.',
  },
  createdAt: '2026-11-24T10:00:00.000Z',
  provider: 'claude',
};

const lessonV1: Lesson = {
  id: 'lesson-old',
  topic: 'Old caching lesson',
  title: 'Old caching lesson',
  explanation: 'A lesson saved before objectives existed.',
  keyTerms: ['Cache-Control'],
  sources: [
    {
      title: 'Old guide',
      url: 'https://example.com/old',
      points: ['An older source point.'],
    },
  ],
  diagram: {
    direction: 'right',
    nodes: [{ id: 'browser', label: 'Browser', shape: 'rounded' }],
    edges: [],
  },
  createdAt: '2026-11-20T10:00:00.000Z',
  provider: 'codex',
};

describe('lessonNotesMarkdown', () => {
  it('writes the title, objectives, steps, explanation, terms and sources', () => {
    const markdown = lessonNotesMarkdown(lessonV2);

    expect(markdown).toContain('# HTTP caching: keep a copy, check it is fresh');
    expect(markdown).toContain('## Learning objectives');
    expect(markdown).toContain('- Explain what makes a cached copy fresh.');
    expect(markdown).toContain('- Name the Cache-Control header.');
    expect(markdown).toContain('## Guided steps');
    expect(markdown).toContain('1. The browser asks the server for the page.');
    expect(markdown).toContain('2. The cache answers from its saved copy.');
    expect(markdown).toContain('A cache keeps a copy of a response.');
    expect(markdown).toContain('Cache-Control says how long the copy stays fresh.');
    expect(markdown).toContain('## Key terms');
    expect(markdown).toContain('- Cache-Control');
    expect(markdown).toContain('- max-age');
    expect(markdown).toContain('## Sources');
    expect(markdown).toContain(
      '1. [HTTP caching guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching)',
    );
    expect(markdown).toContain('   - Freshness is set by max-age.');
  });

  it('links only https sources and keeps other titles as plain text', () => {
    const markdown = lessonNotesMarkdown({
      ...lessonV2,
      sources: [
        { title: 'Relative source', url: 'mozilla.org/x', points: ['No link.'] },
        { title: 'Script [source]', url: 'javascript:alert(1)', points: ['Also no link.'] },
      ],
    });

    expect(markdown).toContain('1. Relative source');
    expect(markdown).toContain('2. Script \\[source\\]');
    expect(markdown).not.toContain('mozilla.org/x');
    expect(markdown).not.toContain('javascript:');
    expect(markdown).not.toContain('](mozilla');
    expect(markdown).not.toContain('](javascript');
  });

  it('writes an older lesson without the version 2 sections', () => {
    const markdown = lessonNotesMarkdown(lessonV1);

    expect(markdown).toContain('# Old caching lesson');
    expect(markdown).toContain('A lesson saved before objectives existed.');
    expect(markdown).toContain('## Key terms');
    expect(markdown).toContain('- Cache-Control');
    expect(markdown).toContain('## Sources');
    expect(markdown).toContain('1. [Old guide](https://example.com/old)');
    expect(markdown).not.toContain('Learning objectives');
    expect(markdown).not.toContain('Guided steps');
  });
});

describe('lessonNotesFileName', () => {
  it('uses the editor naming rules with a markdown extension', () => {
    expect(lessonNotesFileName('Auth / billing')).toBe('Auth - billing.md');
    expect(lessonNotesFileName('')).toBe('diagram.md');
  });

  it('removes path separators from the name', () => {
    const name = lessonNotesFileName('../Auth / billing');

    expect(name).toBe('-Auth - billing.md');
    expect(name.endsWith('.md')).toBe(true);
    expect(name).not.toContain('/');
    expect(name).not.toContain('\\');
  });
});
