import { LEARN_ID_PATTERN } from '../../shared/learn.ts';

export type Route =
  | { view: 'drawings' }
  | { view: 'learn' }
  | { view: 'course'; id: string }
  | { view: 'lesson'; id: string }
  | { view: 'mapLesson'; mapName: string; componentId: string }
  | { view: 'maps' }
  | { view: 'ai' }
  | { view: 'editor'; name: string }
  | { view: 'architecture'; name: string };

const HOME_HASH = '#/';
const DRAWINGS_HASH = '#/drawings';
// Learn is the home route; #/learn stays as a backwards-compatible alias and for lesson back links.
const LEARN_HASH = '#/learn';
const LESSON_HASH = /^#\/learn\/(.*)$/;
const MAP_LESSON_HASH = /^#\/learn\/map\/([^/]+)\/(.+)$/;
const COURSE_HASH = /^#\/course\/(.*)$/;
const MAPS_HASH = '#/architecture';
const AI_HASH = '#/ai';
const EDITOR_HASH = /^#\/diagram\/(.+)$/;
const ARCH_HASH = /^#\/arch\/(.+)$/;

function decodeName(encoded: string | undefined): string | null {
  if (!encoded) return null;
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

/** Parses the URL hash so that reloading the page reopens the same page, drawing or architecture map. */
export function parseRoute(hash: string): Route {
  if (hash === '' || hash === HOME_HASH || hash === LEARN_HASH) return { view: 'learn' };
  if (hash === DRAWINGS_HASH) return { view: 'drawings' };
  // A map lesson is more specific than a saved lesson, so it is checked first.
  const mapLesson = MAP_LESSON_HASH.exec(hash);
  if (mapLesson) {
    const mapName = decodeName(mapLesson[1]);
    const componentId = decodeName(mapLesson[2]);
    return mapName && componentId ? { view: 'mapLesson', mapName, componentId } : { view: 'learn' };
  }
  const lesson = LESSON_HASH.exec(hash);
  if (lesson) {
    const id = lesson[1] ?? '';
    return LEARN_ID_PATTERN.test(id) ? { view: 'lesson', id } : { view: 'learn' };
  }
  const course = COURSE_HASH.exec(hash);
  if (course) {
    const id = course[1] ?? '';
    return LEARN_ID_PATTERN.test(id) ? { view: 'course', id } : { view: 'learn' };
  }
  if (hash === MAPS_HASH) return { view: 'maps' };
  if (hash === AI_HASH) return { view: 'ai' };
  const arch = ARCH_HASH.exec(hash);
  if (arch) {
    const name = decodeName(arch[1]);
    return name ? { view: 'architecture', name } : { view: 'drawings' };
  }
  const editor = EDITOR_HASH.exec(hash);
  const name = decodeName(editor?.[1]);
  return name ? { view: 'editor', name } : { view: 'drawings' };
}

export function editorHash(name: string): string {
  return `#/diagram/${encodeURIComponent(name)}`;
}

export function architectureHash(name: string): string {
  return `#/arch/${encodeURIComponent(name)}`;
}

export function homeHash(): string {
  return HOME_HASH;
}

export function drawingsHash(): string {
  return DRAWINGS_HASH;
}

export function mapsHash(): string {
  return MAPS_HASH;
}

export function learnHash(): string {
  return LEARN_HASH;
}

export function lessonHash(id: string): string {
  return `${LEARN_HASH}/${encodeURIComponent(id)}`;
}

/** A guided lesson about one component on a named architecture map. */
export function mapLessonHash(mapName: string, componentId: string): string {
  return `${LEARN_HASH}/map/${encodeURIComponent(mapName)}/${encodeURIComponent(componentId)}`;
}

export function courseHash(id: string): string {
  return `#/course/${encodeURIComponent(id)}`;
}

export function aiSettingsHash(): string {
  return AI_HASH;
}
