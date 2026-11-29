import { useState } from 'react';
import type { Lesson, LessonSource } from '../../shared/learn.ts';
import { errorMessage } from '../lib/errors.ts';

interface LessonPanelProps {
  lesson: Lesson;
}

function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '');
}

/** Lesson files can be hand-edited, so an address may not parse. Returns null instead of throwing. */
function addressOf(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function SourceItem({ source }: { source: LessonSource }) {
  const address = addressOf(source.url);
  const host = address?.hostname ?? '';
  return (
    <li>
      {address?.protocol === 'https:' ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer">
          {source.title}
        </a>
      ) : (
        <span>{source.title}</span>
      )}
      {host !== '' && <span className="source-host">{host}</span>}
      <ul>
        {source.points.map((point, index) => (
          <li key={index}>{point}</li>
        ))}
      </ul>
    </li>
  );
}

export function LessonPanel({ lesson }: LessonPanelProps) {
  const [notesError, setNotesError] = useState('');

  async function downloadNotes(): Promise<void> {
    setNotesError('');
    try {
      // Loaded on demand so the lesson page does not pull in the drawing library before it is needed.
      const { exportLessonNotes } = await import('./lesson-exports.ts');
      await exportLessonNotes(lesson);
    } catch (err) {
      setNotesError(`The notes could not be downloaded. ${errorMessage(err)}`);
    }
  }

  return (
    <div className="lesson-panel">
      <div className="lesson-panel-actions">
        <button type="button" className="button" onClick={() => void downloadNotes()}>
          Download notes
        </button>
      </div>

      {notesError !== '' && (
        <p role="alert" className="banner error">
          {notesError}
        </p>
      )}

      {lesson.version === 2 && (
        <section className="lesson-objectives" aria-labelledby="lesson-objectives-title">
          <h2 id="lesson-objectives-title">Learning objectives</h2>
          <ul>
            {lesson.objectives.map((objective, index) => (
              <li key={index}>{objective}</li>
            ))}
          </ul>
        </section>
      )}

      {paragraphsOf(lesson.explanation).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}

      {lesson.keyTerms.length > 0 && (
        <>
          <h2>Key terms</h2>
          <ul className="key-terms">
            {lesson.keyTerms.map((term, index) => (
              <li key={index}>{term}</li>
            ))}
          </ul>
        </>
      )}

      <section className="lesson-sources" aria-labelledby="lesson-sources-title">
        <h2 id="lesson-sources-title">Sources</h2>
        <ol className="source-list">
          {lesson.sources.map((source, index) => (
            <SourceItem key={index} source={source} />
          ))}
        </ol>
        <p className="muted">Read the sources to check this explanation.</p>
      </section>
    </div>
  );
}
