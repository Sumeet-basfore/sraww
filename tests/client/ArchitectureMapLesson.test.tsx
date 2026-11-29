// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArchModel, ArchNode } from '../../src/shared/arch-model.ts';
import {
  ArchitectureMapLessonView,
  buildMapLesson,
} from '../../src/client/learn/ArchitectureMapLessonView.tsx';
import {
  architectureHash,
  mapLessonHash,
  mapsHash,
  parseRoute,
} from '../../src/client/lib/route.ts';

const { canvasProps } = vi.hoisted(() => ({
  canvasProps: {
    current: null as {
      title?: string;
      diagram?: { nodes: { id: string; label: string }[] };
      stepCaptions?: Record<string, string>;
    } | null,
  },
}));

vi.mock('../../src/client/learn/LessonCanvas.tsx', () => ({
  LessonCanvas: (props: {
    title?: string;
    diagram?: { nodes: { id: string; label: string }[] };
    stepCaptions?: Record<string, string>;
  }) => {
    canvasProps.current = props;
    return null;
  },
}));

function node(
  id: string,
  label: string,
  files = 1,
  kind: 'component' | 'external' = 'component',
): ArchNode {
  return {
    id,
    label,
    kind,
    group: 'SECRET group',
    files,
    members: ['/Users/secret/member.ts'],
    description: 'SECRET description',
  };
}

function model(nodes: ArchNode[], edges: ArchModel['edges']): ArchModel {
  return {
    version: 1,
    projectId: 'SECRET-project',
    sourceLabel: 'SECRET source',
    generatedAt: '2026-11-29T00:00:00.000Z',
    nodes,
    edges,
    groups: [{ id: 'secret-group', label: 'SECRET group', members: [] }],
  };
}

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const fetchMock = vi.fn();

beforeEach(() => {
  canvasProps.current = null;
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe('map lesson route', () => {
  it('round-trips the map and component and leaves the older routes alone', () => {
    const hash = mapLessonHash('Core & map', 'src/client');
    expect(parseRoute(hash)).toEqual({
      view: 'mapLesson',
      mapName: 'Core & map',
      componentId: 'src/client',
    });
    expect(parseRoute('#/learn/Lesson_2026-01')).toEqual({
      view: 'lesson',
      id: 'Lesson_2026-01',
    });
    expect(parseRoute(architectureHash('Core & map'))).toEqual({
      view: 'architecture',
      name: 'Core & map',
    });
  });
});

describe('buildMapLesson', () => {
  it('keeps the selected node plus a bounded set of neighbours, highest edge counts first', () => {
    const selected = node('src/selected', 'Selected');
    const neighbours = Array.from({ length: 17 }, (_, index) =>
      node(
        `src/n${String(index + 1).padStart(2, '0')}`,
        `Neighbour ${String(index + 1).padStart(2, '0')}`,
      ),
    );
    const edges = neighbours.map((neighbour, index) => ({
      from: selected.id,
      to: neighbour.id,
      // The last neighbour wins on count; the rest tie and fall back to label order.
      count: index === neighbours.length - 1 ? 99 : 1,
    }));

    const lesson = buildMapLesson(model([selected, ...neighbours], edges), selected.id);
    expect(lesson).not.toBeNull();
    expect(lesson?.diagram.nodes).toHaveLength(11);
    expect(Object.keys(lesson?.stepCaptions ?? {})).toHaveLength(11);
    expect(lesson?.diagram.edges.length).toBeLessThanOrEqual(20);

    const labels = lesson?.diagram.nodes.map((item) => item.label) ?? [];
    expect(labels).toContain('Neighbour 17');
    expect(labels).toContain('Neighbour 01');
    expect(labels).not.toContain('Neighbour 14');

    const included = new Set(lesson?.diagram.nodes.map((item) => item.id));
    expect(
      lesson?.diagram.edges.every((edge) => included.has(edge.from) && included.has(edge.to)),
    ).toBe(true);
  });

  it('points arrows from importers to dependencies and leaves out links between neighbours', () => {
    const alpha = node('src/alpha', 'Alpha');
    const beta = node('src/beta', 'Beta');
    const gamma = node('src/gamma', 'Gamma');
    const lesson = buildMapLesson(
      model(
        [alpha, beta, gamma],
        [
          { from: alpha.id, to: beta.id, count: 2 },
          { from: gamma.id, to: alpha.id, count: 1 },
          { from: beta.id, to: gamma.id, count: 4 },
        ],
      ),
      alpha.id,
    );

    expect(lesson).not.toBeNull();
    const idOf = (label: string): string | undefined =>
      lesson?.diagram.nodes.find((item) => item.label === label)?.id;
    const [alphaId, betaId, gammaId] = ['Alpha', 'Beta', 'Gamma'].map(idOf);
    expect(alphaId).toBeDefined();
    expect(betaId).toBeDefined();
    expect(gammaId).toBeDefined();

    expect(lesson?.diagram.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ from: alphaId, to: betaId }),
        expect.objectContaining({ from: gammaId, to: alphaId }),
      ]),
    );
    expect(lesson?.diagram.edges).not.toContainEqual(
      expect.objectContaining({ from: betaId, to: gammaId }),
    );
    expect(
      lesson?.diagram.edges.every((edge) => edge.from === alphaId || edge.to === alphaId),
    ).toBe(true);
    expect(lesson?.stepCaptions[betaId ?? '']).toContain('The selected Alpha imports it');
    expect(lesson?.stepCaptions[gammaId ?? '']).toContain('It imports the selected Alpha');
    expect(lesson?.explanation.join(' ')).toContain(
      'the box an arrow starts at imports the box it points to',
    );
  });

  it('uses only ids, labels, kinds, file counts and edge counts, never private map fields', () => {
    const selected = node('src/alpha', 'Alpha', 3);
    const dependency = node('ext:zod', 'zod', 0, 'external');
    const lesson = buildMapLesson(
      model([selected, dependency], [{ from: selected.id, to: dependency.id, count: 2 }]),
      selected.id,
    );

    const serialized = JSON.stringify(lesson);
    expect(serialized).not.toContain('SECRET');
    expect(serialized).not.toContain('/Users/secret');
    expect(serialized).not.toContain('secret-project');
    expect(lesson?.stepCaptions[lesson.selectedId]).toContain('has 3 files');
    expect(lesson?.stepCaptions[lesson.selectedId]).toContain('2 imports');
  });
});

describe('ArchitectureMapLessonView', () => {
  it('fetches only the selected map model and shows the guide under the Learn header', async () => {
    const selected = node('src/alpha', 'Alpha');
    fetchMock.mockResolvedValueOnce(reply(200, { model: model([selected], []), layout: null }));

    render(
      <ArchitectureMapLessonView
        mapName="Core map"
        componentId={selected.id}
        onShowTour={() => undefined}
      />,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'How Alpha connects' }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/arch/models/Core%20map');
    expect(screen.getByRole('link', { name: '← Architecture map' })).toHaveAttribute(
      'href',
      architectureHash('Core map'),
    );
    expect(screen.getByRole('link', { name: 'Learn' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText(/^This is only an import map\./)).toBeInTheDocument();
    await waitFor(() => expect(canvasProps.current).not.toBeNull());
    expect(canvasProps.current?.stepCaptions).toEqual({
      selected: expect.stringContaining('Alpha is the component you selected'),
    });
  });

  it('returns to the map list when the saved map no longer exists', async () => {
    fetchMock.mockResolvedValueOnce(reply(404, { error: 'Not found' }));

    render(
      <ArchitectureMapLessonView
        mapName="Removed map"
        componentId="src/alpha"
        onShowTour={() => undefined}
      />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This architecture map could not be found.',
    );
    expect(screen.getByRole('link', { name: 'Back to Architecture' })).toHaveAttribute(
      'href',
      mapsHash(),
    );
  });
});
