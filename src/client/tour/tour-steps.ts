export interface TourStep {
  title: string;
  body: string;
  /** Where on the site the thing is, so a first-time visitor knows where to look. */
  where?: string;
}

/** The walkthrough, in the order a new person meets the parts of the app. */
export const TOUR_STEPS: readonly TourStep[] = [
  {
    title: 'Welcome to sraww',
    body: 'sraww helps you learn a topic, and it can also draw diagrams and map the structure of code. Everything is stored on this computer. This tour takes about a minute, and you can open it again from the top of the main pages.',
  },
  {
    title: 'Learn',
    body: 'Learn is the home page. Type a topic, for example “How HTTP caching works”, and press Build course. sraww drafts a course of modules and topics, which can take a minute or more. Open a topic to build its lesson.',
    where: 'Learn tab, at the top of the page',
  },
  {
    title: 'Lessons',
    body: 'A lesson shows a diagram next to an explanation, key terms and the sources it used. Read the learning objectives first. The diagram builds up one step at a time: use Back, Next and Play under it, and the caption explains the step on screen.',
    where: 'Open a topic in a course',
  },
  {
    title: 'Practice',
    body: 'When every lesson in a module is built, a “Practice module” button appears. Answer a short question in your own words, reveal a sample answer, then mark whether you got it. Your draft stays on the screen and is not sent or saved. Only your self-rating is saved with the course.',
    where: 'Course page, after all lessons in a module are built',
  },
  {
    title: 'Notes and diagram images',
    body: 'In a lesson, “Download notes” saves the lesson as a Markdown file. Under the diagram, “Download diagram SVG” and “Download diagram PNG” save a picture of the whole diagram. All three downloads are made on this computer from what you can already see.',
    where: 'Open a lesson',
  },
  {
    title: 'Drawings',
    body: 'The Drawings tab is still there for whiteboards. Type a name and press Create to start a drawing, or import an .excalidraw file. Click a name to open it. Rename, duplicate and delete are beside each name. In an open drawing, the assistant can change it or propose a new diagram.',
    where: 'Drawings tab, at the top of the list',
  },
  {
    title: 'Architecture',
    body: 'The Architecture tab maps a project. Upload a folder or a zip file under “Code projects”, then choose it under “Map a project” and press “Map project”. Dependency folders and build output are skipped. Credential files and binaries are left out, and the list shows each one with its reason.',
    where: 'Architecture tab, under “Code projects”',
  },
  {
    title: 'You are set',
    body: 'Your courses, lessons, drawings and uploaded code stay in the data folder on this computer. AI tools use the Claude Code or Codex command-line tool you are already signed in to, so no API keys are needed; choose the default under “AI tools”. Start with a topic on Learn. You can open this tour again from “Take the tour” at the top of the main pages.',
  },
];
