import { lazy, Suspense, useEffect, useState } from 'react';
import type { ArchEdge, ArchModel, ArchNode } from '../../shared/arch-model.ts';
import { LEARN_LIMITS, type LessonReply } from '../../shared/learn.ts';
import { ApiError, archApi } from '../lib/api.ts';
import { errorMessage } from '../lib/errors.ts';
import { architectureHash, mapsHash } from '../lib/route.ts';
import { PageHeader } from '../nav/PageHeader.tsx';
import { describeDiagram } from './describe-diagram.ts';
import './learn.css';

// The canvas pulls in Excalidraw, which is large; load it only when a map lesson is opened.
const LessonCanvas = lazy(() =>
  import('./LessonCanvas.tsx').then((m) => ({ default: m.LessonCanvas })),
);

type Diagram = LessonReply['diagram'];
type DiagramNode = Diagram['nodes'][number];
type DiagramEdge = Diagram['edges'][number];

export interface MapLesson {
  title: string;
  /** Plain-language paragraphs, built only from allowed map fields. */
  explanation: string[];
  diagram: Diagram;
  stepCaptions: Record<string, string>;
  /** The id of the highlighted selected node in the diagram. */
  selectedId: string;
}

interface Neighbor {
  node: ArchNode;
  /** How many imports go from the selected component to this neighbor. */
  selectedImports: number;
  /** How many imports go from this neighbor to the selected component. */
  neighborImports: number;
  total: number;
}

const SELECTED_ID = 'selected';
const MAX_NEIGHBORS = Math.min(
  LEARN_LIMITS.maxLessonNodes - 1,
  Math.floor(LEARN_LIMITS.maxLessonEdges / 2),
);

/** A stable text order, used when two neighbors have the same edge count. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

function importCount(count: number): string {
  return `${count} import${count === 1 ? '' : 's'}`;
}

function filesPhrase(node: ArchNode): string {
  if (node.kind === 'external') return 'is an external package';
  return `has ${node.files} file${node.files === 1 ? '' : 's'}`;
}

function directNeighbors(model: ArchModel, selected: ArchNode): Neighbor[] {
  const byId = new Map(model.nodes.map((node) => [node.id, node]));
  const connections = new Map<string, Neighbor>();

  function connection(otherId: string): Neighbor | null {
    const node = byId.get(otherId);
    if (!node || node.id === selected.id) return null;
    const existing = connections.get(otherId);
    if (existing) return existing;
    const next: Neighbor = { node, selectedImports: 0, neighborImports: 0, total: 0 };
    connections.set(otherId, next);
    return next;
  }

  for (const edge of model.edges) {
    if (edge.from === selected.id && edge.to !== selected.id) {
      const next = connection(edge.to);
      if (next) next.selectedImports += edge.count;
    } else if (edge.to === selected.id && edge.from !== selected.id) {
      const next = connection(edge.from);
      if (next) next.neighborImports += edge.count;
    }
  }

  for (const next of connections.values()) {
    next.total = next.selectedImports + next.neighborImports;
  }

  return [...connections.values()].sort(
    (a, b) =>
      b.total - a.total ||
      compareText(a.node.label, b.node.label) ||
      compareText(a.node.id, b.node.id),
  );
}

function edgeCounts(model: ArchModel, selectedId: string): { outgoing: number; incoming: number } {
  let outgoing = 0;
  let incoming = 0;
  for (const edge of model.edges) {
    if (edge.from === selectedId && edge.to !== selectedId) outgoing += edge.count;
    if (edge.to === selectedId && edge.from !== selectedId) incoming += edge.count;
  }
  return { outgoing, incoming };
}

function edgeLabel(edge: ArchEdge): string {
  return edge.count === 1 ? 'imports' : `imports ×${edge.count}`;
}

function selectedCaption(model: ArchModel, selected: ArchNode): string {
  const { outgoing, incoming } = edgeCounts(model, selected.id);
  const label = clip(selected.label, 80);
  const kind = selected.kind === 'external' ? 'package' : 'component';
  const text = `${label} is the ${kind} you selected. It ${filesPhrase(selected)}. Arrows leaving it (${importCount(
    outgoing,
  )}) point to what it depends on. Arrows arriving (${importCount(incoming)}) come from code that imports it.`;
  return clip(text, LEARN_LIMITS.maxStepCaption);
}

function neighborCaption(selected: ArchNode, neighbor: Neighbor): string {
  const selectedLabel = clip(selected.label, 60);
  const neighborLabel = clip(neighbor.node.label, 60);
  const parts = [`${neighborLabel} ${filesPhrase(neighbor.node)}.`];
  if (neighbor.selectedImports > 0) {
    parts.push(
      `The selected ${selectedLabel} imports it (${importCount(neighbor.selectedImports)}).`,
    );
  }
  if (neighbor.neighborImports > 0) {
    parts.push(
      `It imports the selected ${selectedLabel} (${importCount(neighbor.neighborImports)}).`,
    );
  }
  parts.push('The arrow points from the importer to the dependency.');
  return clip(parts.join(' '), LEARN_LIMITS.maxStepCaption);
}

function nodeFor(node: ArchNode, id: string, selected: boolean): DiagramNode {
  return {
    id,
    label: clip(node.label, 60),
    shape: 'rounded',
    color: selected ? 'blue' : node.kind === 'external' ? 'violet' : 'neutral',
  };
}

/**
 * Builds a small guided lesson around one architecture map component. It reads only ids, labels,
 * kinds, file counts and edge counts/directions, so descriptions, members and project ids never
 * reach the lesson. Returns null when the component is not on the map.
 */
export function buildMapLesson(model: ArchModel, componentId: string): MapLesson | null {
  const selected = model.nodes.find((node) => node.id === componentId);
  if (!selected) return null;

  const neighbors = directNeighbors(model, selected);
  const includedNeighbors = neighbors.slice(0, MAX_NEIGHBORS);
  const includedIds = new Set([selected.id, ...includedNeighbors.map((n) => n.node.id)]);
  const safeIds = new Map<string, string>([[selected.id, SELECTED_ID]]);
  includedNeighbors.forEach((neighbor, index) => {
    safeIds.set(neighbor.node.id, `neighbor-${index + 1}`);
  });

  const nodes: DiagramNode[] = [
    nodeFor(selected, SELECTED_ID, true),
    ...includedNeighbors.map((neighbor, index) =>
      nodeFor(neighbor.node, `neighbor-${index + 1}`, false),
    ),
  ];
  const edges: DiagramEdge[] = model.edges
    .filter(
      (edge) =>
        includedIds.has(edge.from) &&
        includedIds.has(edge.to) &&
        (edge.from === selected.id || edge.to === selected.id),
    )
    .sort((a, b) => b.count - a.count || compareText(a.from, b.from) || compareText(a.to, b.to))
    .slice(0, LEARN_LIMITS.maxLessonEdges)
    .flatMap((edge) => {
      const from = safeIds.get(edge.from);
      const to = safeIds.get(edge.to);
      if (!from || !to) return [];
      return [{ from, to, label: edgeLabel(edge), arrow: 'end' as const }];
    });

  const captions: Record<string, string> = {
    [SELECTED_ID]: selectedCaption(model, selected),
  };
  includedNeighbors.forEach((neighbor, index) => {
    captions[`neighbor-${index + 1}`] = neighborCaption(selected, neighbor);
  });

  const label = clip(selected.label, LEARN_LIMITS.maxTitle - 'How  connects'.length);
  const shown = includedNeighbors.length;
  const shownPhrase =
    shown === 0
      ? 'The diagram shows it alone, because no import connects it to another part of this map.'
      : shown === 1
        ? 'The diagram shows it with the one other part it is directly connected to by an import.'
        : `The diagram shows it with ${shown} of its ${neighbors.length} directly connected parts, chosen by how many imports they share.`;

  return {
    title: clip(`How ${selected.label} connects`, LEARN_LIMITS.maxTitle),
    explanation: [
      `${label} is the selected ${selected.kind === 'external' ? 'package' : 'component'}. ${shownPhrase}`,
      'Arrows follow imports: the box an arrow starts at imports the box it points to. So an arrow from A to B means A imports B, and B is a dependency of A.',
      'The diagram shows links to and from this selected part. It leaves out links between the neighboring boxes.',
      'This is only an import map. It shows which parts refer to each other, not what the code does, how it behaves at run time, or whether every import is actually used.',
    ],
    diagram: { direction: 'right', nodes, edges },
    stepCaptions: captions,
    selectedId: SELECTED_ID,
  };
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; lesson: MapLesson }
  | { status: 'missing-map' }
  | { status: 'missing-component' }
  | { status: 'failed'; message: string };

interface ArchitectureMapLessonViewProps {
  mapName: string;
  componentId: string;
  onShowTour: () => void;
}

/** One guided lesson about a component on a saved architecture map. */
export function ArchitectureMapLessonView({
  mapName,
  componentId,
  onShowTour,
}: ArchitectureMapLessonViewProps) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: 'loading' });
    archApi
      .model(mapName)
      .then(({ model }) => {
        if (cancelled) return;
        const lesson = buildMapLesson(model, componentId);
        setLoad(lesson ? { status: 'ready', lesson } : { status: 'missing-component' });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          setLoad({ status: 'missing-map' });
        } else {
          setLoad({ status: 'failed', message: errorMessage(err) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [mapName, componentId, attempt]);

  function retryLoad(): void {
    setLoad({ status: 'loading' });
    setAttempt((count) => count + 1);
    document.getElementById('map-lesson-title')?.focus();
  }

  const title = load.status === 'ready' ? load.lesson.title : 'Component lesson';
  const backHref = architectureHash(mapName);
  const mapsHref = mapsHash();

  return (
    <div className="app">
      <main className="page start-page-container">
        <section className="diagram-list start-page lesson-page" aria-labelledby="map-lesson-title">
          <PageHeader current="learn">
            <button type="button" className="link-button" onClick={onShowTour}>
              Take the tour
            </button>
          </PageHeader>

          <div className="lesson-head">
            <a className="lesson-back" href={backHref}>
              ← Architecture map
            </a>
            <h1 id="map-lesson-title" tabIndex={-1}>
              {title}
            </h1>
          </div>

          <MapLessonBody load={load} onRetry={retryLoad} backHref={backHref} mapsHref={mapsHref} />
        </section>
      </main>
    </div>
  );
}

function MapLessonBody({
  load,
  onRetry,
  backHref,
  mapsHref,
}: {
  load: LoadState;
  onRetry: () => void;
  backHref: string;
  mapsHref: string;
}) {
  if (load.status === 'loading') {
    return (
      <p className="muted" role="status">
        Loading this component…
      </p>
    );
  }
  if (load.status === 'missing-map') {
    return (
      <>
        <p role="alert" className="banner error">
          This architecture map could not be found. It may have been removed. Choose another map on
          the Architecture tab.
        </p>
        <a className="button" href={mapsHref}>
          Back to Architecture
        </a>
      </>
    );
  }
  if (load.status === 'missing-component') {
    return (
      <>
        <p role="alert" className="banner error">
          This component is not on the architecture map. It may have been removed since the map was
          made.
        </p>
        <a className="button" href={backHref}>
          Back to the map
        </a>
      </>
    );
  }
  if (load.status === 'failed') {
    return (
      <>
        <p role="alert" className="banner error">
          {load.message}
        </p>
        <button
          type="button"
          className="button"
          aria-label="Try again: load this component"
          onClick={onRetry}
        >
          Try again
        </button>
      </>
    );
  }

  return (
    <div className="lesson-grid">
      <div className="lesson-canvas-column">
        <p className="visually-hidden">{describeDiagram(load.lesson.diagram)}</p>
        <Suspense
          fallback={
            <p className="muted" role="status">
              Drawing the lesson…
            </p>
          }
        >
          <LessonCanvas
            diagram={load.lesson.diagram}
            title={load.lesson.title}
            stepCaptions={load.lesson.stepCaptions}
          />
        </Suspense>
      </div>
      <div className="lesson-panel architecture-map-lesson-panel">
        {load.lesson.explanation.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p className="map-lesson-note">
          Built in your browser from this saved map. This walkthrough makes no AI call.
        </p>
      </div>
    </div>
  );
}
