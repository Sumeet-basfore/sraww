// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LessonReply } from '../../src/shared/learn.ts';
import { layoutGraph, type Layout } from '../../src/client/ai/layout.ts';
import { planBuild } from '../../src/client/learn/build-steps.ts';
import { LessonCanvas } from '../../src/client/learn/LessonCanvas.tsx';
import { sceneElements } from '../../src/client/learn/lesson-scene.ts';
import { canvasProps, type FakeCanvasApi } from '../mocks/excalidraw.tsx';

interface DiagramSnapshotForTest {
  elements: readonly unknown[];
  appState: unknown;
  files: unknown;
}

const { exportDiagram } = vi.hoisted(() => ({
  exportDiagram:
    vi.fn<
      (format: string, snapshot: DiagramSnapshotForTest, lesson: { title: string }) => Promise<void>
    >(),
}));

vi.mock('@excalidraw/excalidraw', () => import('../mocks/excalidraw.tsx'));
vi.mock('../../src/client/ai/layout.ts', () => ({ layoutGraph: vi.fn() }));
vi.mock('../../src/client/learn/lesson-exports.ts', () => ({
  exportLessonDiagram: exportDiagram,
}));

const DIAGRAM: LessonReply['diagram'] = {
  direction: 'right',
  nodes: [
    { id: 'client', label: 'Client', shape: 'rounded' },
    { id: 'cache', label: 'Cache', shape: 'rounded' },
  ],
  edges: [{ from: 'client', to: 'cache', label: 'request' }],
};

const LAYOUT: Layout = {
  boxes: new Map([
    ['client', { x: 0, y: 0, width: 160, height: 60 }],
    ['cache', { x: 240, y: 0, width: 160, height: 60 }],
  ]),
  frames: new Map(),
};

interface TestUtterance {
  text: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null;
}

function installSpeech() {
  const spoken: TestUtterance[] = [];
  const synthesis = {
    cancel: vi.fn(),
    speak: vi.fn((utterance: TestUtterance) => spoken.push(utterance)),
  };
  class FakeUtterance {
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
    lang = '';

    constructor(readonly text: string) {}
  }
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: FakeUtterance,
  });
  return { synthesis, spoken };
}

function fakeCanvasApi(overrides: Partial<FakeCanvasApi> = {}): FakeCanvasApi {
  return {
    getAppState: () =>
      ({ zoom: { value: 1 }, width: 800, height: 600, scrollX: 0, scrollY: 0 }) as ReturnType<
        FakeCanvasApi['getAppState']
      >,
    getSceneElements: () => [],
    onScrollChange: () => () => undefined,
    scrollToContent: vi.fn<FakeCanvasApi['scrollToContent']>(),
    updateScene: vi.fn<FakeCanvasApi['updateScene']>(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(layoutGraph).mockReset();
  exportDiagram.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete (window as { matchMedia?: unknown }).matchMedia;
  delete (window as { speechSynthesis?: unknown }).speechSynthesis;
  delete (window as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
});

describe('LessonCanvas', () => {
  it('says the drawing could not be made when the layout fails', async () => {
    vi.mocked(layoutGraph).mockRejectedValue(new Error('layout engine crashed'));
    render(<LessonCanvas diagram={DIAGRAM} title="Lesson" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('The drawing could not be made.');
    expect(screen.queryByTestId('excalidraw-canvas')).not.toBeInTheDocument();
  });

  it('draws the lesson on a read-only canvas once the layout succeeds', async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(<LessonCanvas diagram={DIAGRAM} title="Lesson" />);
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    expect(canvasProps.current?.viewModeEnabled).toBe(true);
  });

  it("turns AI off and keeps the editor's canvas options", async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(<LessonCanvas diagram={DIAGRAM} title="Lesson" />);
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    expect(canvasProps.current?.aiEnabled).toBe(false);
    expect(canvasProps.current?.UIOptions).toEqual({ canvasActions: { loadScene: false } });
  });

  it("offers sraww's own links in its menu, as the editor does", async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(<LessonCanvas diagram={DIAGRAM} title="Lesson" />);
    const menu = within(await screen.findByTestId('main-menu'));
    // Matched by text, as e2e/project-links.spec.ts does. The menu item is rendered by ProjectMenuLinks as an ItemLink, not a button.
    expect(menu.getByText('sraww on GitHub')).toBeInTheDocument();
    expect(menu.getByText('Report an issue')).toBeInTheDocument();
  });

  it('does not fit the drawing when the page is left before the fit timer fires', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    const scrollToContent = vi.fn();
    const { unmount } = render(<LessonCanvas diagram={DIAGRAM} title="Lesson" />);
    await act(async () => undefined);
    await act(async () => {
      canvasProps.current?.excalidrawAPI?.(fakeCanvasApi({ scrollToContent }));
    });

    unmount();
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(scrollToContent).not.toHaveBeenCalled();
  });

  it('draws one more step on Next, and Skip to end draws the whole lesson', async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(<LessonCanvas diagram={DIAGRAM} title="Lesson" />);
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    expect(screen.getByText('Step 0 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
    const updateScene = vi.fn<FakeCanvasApi['updateScene']>();
    act(() =>
      canvasProps.current?.excalidrawAPI?.(
        fakeCanvasApi({ scrollToContent: vi.fn(), updateScene }),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(updateScene).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Skip to end' }));
    expect(updateScene).toHaveBeenCalledTimes(2);
    const [partial = 0, whole = 0] = updateScene.mock.calls.map(
      ([scene]) => scene.elements?.length ?? 0,
    );

    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(whole);
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
  });

  it('shows the caption of the node each step reveals, matched by node id', async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(
      <LessonCanvas
        diagram={DIAGRAM}
        title="Lesson"
        stepCaptions={{
          cache: 'The cache answers with the copy it kept.',
          client: 'The client asks for the page.',
        }}
      />,
    );
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    const announcement = screen.getByTestId('step-caption-announcement');
    expect(announcement).toBeEmptyDOMElement();
    expect(screen.getByText('Step 0 of 2')).toHaveAttribute('aria-live', 'polite');
    expect(screen.queryByText('The client asks for the page.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByTestId('step-caption-announcement')).toBe(announcement);
    expect(announcement).toHaveTextContent('Step 1 of 2. The client asks for the page.');
    expect(screen.getByText('Step 1 of 2')).toHaveAttribute('aria-live', 'off');
    expect(screen.getByText('The client asks for the page.')).toBeInTheDocument();
    expect(screen.queryByText('The cache answers with the copy it kept.')).not.toBeInTheDocument();
    expect(announcement).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('The client asks for the page.')).toHaveAttribute(
      'aria-hidden',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(announcement).toBeEmptyDOMElement();
    expect(announcement).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('The client asks for the page.')).toHaveAttribute(
      'aria-hidden',
      'false',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(announcement).toHaveTextContent('Step 1 of 2. The client asks for the page.');
    expect(announcement).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('The client asks for the page.')).toHaveAttribute(
      'aria-hidden',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(announcement).toHaveTextContent('Step 2 of 2. The cache answers with the copy it kept.');
    expect(screen.getByText('The cache answers with the copy it kept.')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 2')).toHaveAttribute('aria-live', 'off');
    expect(screen.queryByText('The build is complete.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(announcement).toBeEmptyDOMElement();
    expect(screen.getByText('Step 0 of 2')).toHaveAttribute('aria-live', 'off');
  });

  it('ignores inherited object keys when a diagram node has no caption', async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(
      <LessonCanvas
        diagram={{
          direction: 'right',
          nodes: [{ id: 'toString', label: 'Special node', shape: 'rounded' }],
          edges: [],
        }}
        title="Lesson"
      />,
    );
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    expect(screen.queryByTestId('step-caption-announcement')).not.toBeInTheDocument();
  });

  it('lists every caption and announces the selected step with reduced motion', async () => {
    installSpeech();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }),
    });
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(
      <LessonCanvas
        diagram={DIAGRAM}
        title="Lesson"
        stepCaptions={{
          cache: 'The cache answers with the copy it kept.',
          client: 'The client asks for the page.',
        }}
      />,
    );
    const list = within(await screen.findByRole('list', { name: 'Step captions' }));
    expect(
      list
        .getAllByRole('listitem')
        .map((item) => item.querySelector('.lesson-step-caption-text')?.textContent),
    ).toEqual(['The client asks for the page.', 'The cache answers with the copy it kept.']);
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
    expect(screen.getByTestId('step-caption-announcement')).toHaveTextContent(
      'Step 2 of 2. The cache answers with the copy it kept.',
    );
    expect(screen.getByText('Step 2 of 2')).toHaveAttribute('aria-live', 'off');
    expect(list.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
    expect(list.getByRole('button', { name: 'Listen to step 1' })).toHaveAttribute(
      'aria-describedby',
      'lesson-voice-disclosure',
    );
    expect(screen.getByTestId('caption-speech-status')).toBeEmptyDOMElement();
  });

  it('speaks only on request and stops the old caption when the learner advances', async () => {
    const speech = installSpeech();
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(
      <LessonCanvas
        diagram={DIAGRAM}
        title="Lesson"
        stepCaptions={{
          client: 'A component answers the request.',
          cache: 'A component answers the request.',
        }}
      />,
    );
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    expect(speech.synthesis.speak).not.toHaveBeenCalled();
    expect(speech.synthesis.cancel).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        /listen may send this caption to a voice service chosen by your browser or device/i,
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const disclosure = screen.getByTestId('lesson-voice-disclosure');
    const listenButton = screen.getByRole('button', { name: 'Listen to step 1' });
    expect(
      disclosure.compareDocumentPosition(listenButton) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(listenButton).toHaveAttribute('aria-describedby', 'lesson-voice-disclosure');
    fireEvent.click(listenButton);
    await waitFor(() => expect(speech.spoken).toHaveLength(1));
    expect(speech.spoken[0]?.text).toBe('A component answers the request.');

    const cancelsBeforeAdvance = speech.synthesis.cancel.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(speech.synthesis.cancel.mock.calls.length).toBeGreaterThan(cancelsBeforeAdvance);
    expect(speech.spoken[0]?.onend).toBeNull();
    expect(speech.spoken[0]?.onerror).toBeNull();
    expect(speech.spoken[0]?.onstart).toBeNull();
    expect(screen.getByRole('button', { name: 'Listen to step 2' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stop voice for step 2' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Listen to step 2' }));
    await waitFor(() => expect(speech.spoken).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Stop voice for step 2' }));
    expect(speech.spoken).toHaveLength(2);
    expect(speech.spoken[1]?.onend).toBeNull();
  });

  it('announces a speech error from its persistent status region', async () => {
    const speech = installSpeech();
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    render(
      <LessonCanvas
        diagram={DIAGRAM}
        title="Lesson"
        stepCaptions={{ client: 'The client asks for the page.', cache: 'The cache replies.' }}
      />,
    );
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    const status = screen.getByTestId('caption-speech-status');
    expect(status).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Listen to step 1' }));
    await waitFor(() => expect(speech.spoken).toHaveLength(1));

    act(() =>
      speech.spoken[0]?.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent),
    );

    expect(screen.getByTestId('caption-speech-status')).toBe(status);
    expect(status).toHaveTextContent('Speech could not play this caption.');
  });

  it('downloads the whole diagram, not just the step playback shows', async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    exportDiagram.mockResolvedValue(undefined);
    render(<LessonCanvas diagram={DIAGRAM} title="HTTP caching" />);
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    const files = { 'file-1': { id: 'file-1' } };
    act(() =>
      canvasProps.current?.excalidrawAPI?.({
        ...fakeCanvasApi(),
        getFiles: () => files,
      } as FakeCanvasApi),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Download diagram PNG' }));
    await waitFor(() => expect(exportDiagram).toHaveBeenCalledTimes(1));

    const steps = planBuild(DIAGRAM);
    const [format, snapshot, lesson] = exportDiagram.mock.calls[0]!;
    expect(format).toBe('png');
    expect(snapshot.elements).toHaveLength(
      sceneElements(DIAGRAM, LAYOUT, steps, steps.length).length,
    );
    expect(snapshot.elements.length).toBeGreaterThan(
      sceneElements(DIAGRAM, LAYOUT, steps, 1).length,
    );
    expect(snapshot.appState).toMatchObject({ width: 800, height: 600 });
    expect(snapshot.files).toBe(files);
    expect(lesson).toEqual({ title: 'HTTP caching' });
  });

  it('shows an accessible error when a diagram download fails', async () => {
    vi.mocked(layoutGraph).mockResolvedValue(LAYOUT);
    exportDiagram.mockRejectedValue(new Error('The disk is full.'));
    render(<LessonCanvas diagram={DIAGRAM} title="HTTP caching" />);
    await waitFor(() => expect(screen.getByTestId('excalidraw-canvas')).toBeInTheDocument());
    act(() =>
      canvasProps.current?.excalidrawAPI?.({
        ...fakeCanvasApi(),
        getFiles: () => ({}),
      } as FakeCanvasApi),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Download diagram SVG' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The diagram could not be downloaded. The disk is full.',
    );
  });
});
