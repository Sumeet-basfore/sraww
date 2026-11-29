import { lazy, Suspense, useEffect, useState } from 'react';
import { DiagramList } from './diagrams/DiagramList.tsx';
import { AiAccountPage } from './ai/account/AiAccountPage.tsx';
import { ArchitecturePage } from './arch/ArchitecturePage.tsx';
import { ArchitectureMapLessonView } from './learn/ArchitectureMapLessonView.tsx';
import { LearnPage } from './learn/LearnPage.tsx';
import { CoursePage } from './learn/CoursePage.tsx';
import { LessonView } from './learn/LessonView.tsx';
import { architectureHash, drawingsHash, editorHash, mapsHash, type Route } from './lib/route.ts';
import { loadPrefs } from './lib/prefs.ts';
import { useRoute } from './lib/useRoute.ts';
import { Tour } from './tour/Tour.tsx';
import { hasSeenTour } from './tour/tour-state.ts';

// The editor pulls in Excalidraw, which is large; load it only when a diagram is opened.
const Editor = lazy(() => import('./editor/Editor.tsx').then((m) => ({ default: m.Editor })));

function goTo(hash: string): void {
  window.location.hash = hash;
}

interface PagesProps {
  route: Route;
  onShowTour: () => void;
}

/** Each top-level page draws its own header and tabs. The editor is full screen and has none. */
function Pages({ route, onShowTour }: PagesProps) {
  if (route.view === 'drawings') {
    return <DiagramList onOpen={(name) => goTo(editorHash(name))} onShowTour={onShowTour} />;
  }
  if (route.view === 'learn') {
    return <LearnPage onShowTour={onShowTour} />;
  }
  if (route.view === 'lesson') {
    // Keyed by id, so one lesson never shows the previous lesson while its own request loads.
    return <LessonView key={route.id} id={route.id} onShowTour={onShowTour} />;
  }
  if (route.view === 'course') {
    // Keyed by id, so one course never shows the previous course while its own request loads.
    return <CoursePage key={route.id} id={route.id} onShowTour={onShowTour} />;
  }
  if (route.view === 'mapLesson') {
    return (
      <ArchitectureMapLessonView
        key={`${route.mapName}:${route.componentId}`}
        mapName={route.mapName}
        componentId={route.componentId}
        onShowTour={onShowTour}
      />
    );
  }
  if (route.view === 'maps') {
    return (
      <ArchitecturePage
        onOpenArchitecture={(name) => goTo(architectureHash(name))}
        onShowTour={onShowTour}
      />
    );
  }
  if (route.view === 'ai') {
    return <AiAccountPage onShowTour={onShowTour} />;
  }

  const isArchitecture = route.view === 'architecture';
  return (
    <div className="app">
      <Suspense fallback={<p className="pad muted">Loading editor…</p>}>
        <Editor
          key={`${route.view}:${route.name}`}
          name={route.name}
          mode={isArchitecture ? 'architecture' : 'diagram'}
          onExit={() => goTo(isArchitecture ? mapsHash() : drawingsHash())}
          onShowTour={onShowTour}
          onOpenArchitecture={() => goTo(architectureHash(route.name))}
        />
      </Suspense>
    </div>
  );
}

export function App() {
  const route = useRoute();
  // The walkthrough opens by itself the first time this browser visits, and from a button after that.
  const [tourOpen, setTourOpen] = useState(() => !hasSeenTour());

  useEffect(() => {
    document.documentElement.dataset.theme = loadPrefs().theme;
  }, []);

  return (
    <>
      <Pages route={route} onShowTour={() => setTourOpen(true)} />
      <Tour open={tourOpen} onClose={() => setTourOpen(false)} />
    </>
  );
}
