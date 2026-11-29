import { describe, expect, it } from 'vitest';
import { MAIN_TABS } from '../../src/client/nav/PageHeader.tsx';
import {
  architectureHash,
  courseHash,
  drawingsHash,
  editorHash,
  homeHash,
  learnHash,
  lessonHash,
  mapsHash,
  parseRoute,
} from '../../src/client/lib/route.ts';

describe('parseRoute', () => {
  it('opens Learn for an empty hash or the home route', () => {
    expect(parseRoute('')).toEqual({ view: 'learn' });
    expect(parseRoute('#/')).toEqual({ view: 'learn' });
    expect(parseRoute(homeHash())).toEqual({ view: 'learn' });
  });

  it('opens the drawings list for the explicit drawings hash', () => {
    expect(parseRoute('#/drawings')).toEqual({ view: 'drawings' });
    expect(parseRoute(drawingsHash())).toEqual({ view: 'drawings' });
    expect(drawingsHash()).toBe('#/drawings');
  });

  it('opens the top-level pages for their tab hashes', () => {
    expect(parseRoute('#/learn')).toEqual({ view: 'learn' });
    expect(parseRoute('#/architecture')).toEqual({ view: 'maps' });
    expect(parseRoute('#/ai')).toEqual({ view: 'ai' });
    expect(parseRoute(learnHash())).toEqual({ view: 'learn' });
    expect(parseRoute(mapsHash())).toEqual({ view: 'maps' });
  });

  it('links the Drawings tab to its own route and the Learn tab to home', () => {
    expect(MAIN_TABS.map((tab) => [tab.id, tab.href])).toEqual([
      ['learn', '#/'],
      ['architecture', '#/architecture'],
      ['drawings', '#/drawings'],
      ['ai', '#/ai'],
    ]);
  });

  it('opens the editor for a diagram hash', () => {
    expect(parseRoute('#/diagram/My%20system')).toEqual({ view: 'editor', name: 'My system' });
  });

  it('opens the architecture view for an architecture hash', () => {
    expect(parseRoute('#/arch/Core%20map')).toEqual({ view: 'architecture', name: 'Core map' });
  });

  it('falls back to the drawings list for a malformed encoding', () => {
    expect(parseRoute('#/diagram/%E0%A4%A')).toEqual({ view: 'drawings' });
    expect(parseRoute('#/arch/%E0%A4%A')).toEqual({ view: 'drawings' });
  });

  it('round-trips with the hash builders', () => {
    const name = 'Auth & billing v2';
    expect(parseRoute(editorHash(name))).toEqual({ view: 'editor', name });
    expect(parseRoute(architectureHash(name))).toEqual({ view: 'architecture', name });
  });

  it('opens a lesson for a learn hash with a valid id', () => {
    expect(parseRoute('#/learn/Lesson_2026-01')).toEqual({ view: 'lesson', id: 'Lesson_2026-01' });
  });

  it('accepts an id of the longest allowed length', () => {
    const id = 'a'.repeat(64);
    expect(parseRoute(`#/learn/${id}`)).toEqual({ view: 'lesson', id });
  });

  it('falls back to the Learn tab for an empty or invalid lesson id', () => {
    expect(parseRoute('#/learn/')).toEqual({ view: 'learn' });
    expect(parseRoute('#/learn/bad.id')).toEqual({ view: 'learn' });
    expect(parseRoute('#/learn/a/b')).toEqual({ view: 'learn' });
    expect(parseRoute(`#/learn/${'a'.repeat(65)}`)).toEqual({ view: 'learn' });
  });

  it('round-trips a lesson id with the hash builder', () => {
    expect(parseRoute(lessonHash('lesson-1'))).toEqual({ view: 'lesson', id: 'lesson-1' });
    expect(lessonHash('lesson-1')).toBe('#/learn/lesson-1');
  });

  it('opens a course for a course hash with a valid id', () => {
    expect(parseRoute('#/course/course-7f2_a')).toEqual({ view: 'course', id: 'course-7f2_a' });
  });

  it('falls back to the Learn tab for an empty or invalid course id', () => {
    expect(parseRoute('#/course/')).toEqual({ view: 'learn' });
    expect(parseRoute('#/course/bad.id')).toEqual({ view: 'learn' });
    expect(parseRoute('#/course/a/b')).toEqual({ view: 'learn' });
    expect(parseRoute(`#/course/${'a'.repeat(65)}`)).toEqual({ view: 'learn' });
  });

  it('round-trips a course id with the hash builder', () => {
    expect(courseHash('course-1')).toBe('#/course/course-1');
    expect(parseRoute(courseHash('course-1'))).toEqual({ view: 'course', id: 'course-1' });
  });
});
