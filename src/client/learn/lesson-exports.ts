import type { Lesson, LessonSource } from '../../shared/learn.ts';
import { downloadBlob, exportFileName, exportScene, type SceneSnapshot } from '../editor/export.ts';
import { planBuild } from './build-steps.ts';

export type LessonDiagramFormat = 'png' | 'svg';

/** Lesson text on one line, so a stray newline cannot break a heading or a list item. */
function inline(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Link labels are lesson text, so escape the characters that would end the label early. */
function escapeLinkText(text: string): string {
  return inline(text).replace(/([\\[\]])/g, '\\$1');
}

/** Keep a plain source title from turning into a link through Markdown syntax. */
function escapePlainText(text: string): string {
  return inline(text).replace(/([\\[\]<>])/g, '\\$1');
}

/** A source is only linked when its address is a real https URL; anything else stays plain text. */
function httpsUrlOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function section(heading: string, body: string): string {
  return `## ${heading}\n\n${body}`;
}

/** Captions in the same build order the lesson canvas uses, looked up by diagram node id. */
function guidedStepCaptions(lesson: Extract<Lesson, { version: 2 }>): string[] {
  return planBuild(lesson.diagram).flatMap((step) => {
    const seen = new Set<string>();
    const caption = step.nodeIds
      .flatMap((id) => {
        const text = Object.hasOwn(lesson.stepCaptions, id)
          ? lesson.stepCaptions[id]?.trim()
          : undefined;
        if (!text || seen.has(text)) return [];
        seen.add(text);
        return [text];
      })
      .join(' ');
    return caption ? [caption] : [];
  });
}

function sourceMarkdown(source: LessonSource, index: number): string {
  const address = httpsUrlOf(source.url);
  const label =
    address === null
      ? escapePlainText(source.title)
      : `[${escapeLinkText(source.title)}](${address})`;
  const points = source.points.map((point) => `   - ${inline(point)}`);
  return [`${index + 1}. ${label}`, ...points].join('\n');
}

/**
 * The lesson as Markdown notes. It uses only fields the learner can already see: no provider,
 * file paths, or other saved metadata. Older lessons simply omit the guided sections.
 */
export function lessonNotesMarkdown(lesson: Lesson): string {
  const blocks: string[] = [`# ${inline(lesson.title)}`];

  if (lesson.version === 2) {
    blocks.push(
      section(
        'Learning objectives',
        lesson.objectives.map((objective) => `- ${inline(objective)}`).join('\n'),
      ),
    );

    const captions = guidedStepCaptions(lesson);
    if (captions.length > 0) {
      blocks.push(
        section(
          'Guided steps',
          captions.map((caption, index) => `${index + 1}. ${inline(caption)}`).join('\n'),
        ),
      );
    }
  }

  blocks.push(section('Explanation', lesson.explanation.trim()));

  if (lesson.keyTerms.length > 0) {
    blocks.push(
      section('Key terms', lesson.keyTerms.map((term) => `- ${inline(term)}`).join('\n')),
    );
  }

  blocks.push(section('Sources', lesson.sources.map(sourceMarkdown).join('\n')));

  return `${blocks.join('\n\n')}\n`;
}

/** The notes file name follows the editor's safe naming rules, with a Markdown extension. */
export function lessonNotesFileName(title: string): string {
  return exportFileName(title, 'svg').replace(/\.svg$/, '.md');
}

/** Downloads the lesson notes as a Markdown file. The markdown is built locally from the lesson. */
export async function exportLessonNotes(lesson: Lesson): Promise<void> {
  const blob = new Blob([lessonNotesMarkdown(lesson)], {
    type: 'text/markdown;charset=utf-8',
  });
  downloadBlob(blob, lessonNotesFileName(lesson.title));
}

/**
 * Downloads the full diagram through the editor's exporters. The caller supplies the complete
 * scene snapshot, so this adds no hidden elements and asks the model for nothing.
 */
export async function exportLessonDiagram(
  format: LessonDiagramFormat,
  snapshot: SceneSnapshot,
  lesson: Pick<Lesson, 'title'>,
): Promise<void> {
  await exportScene(format, snapshot, lesson.title);
}
