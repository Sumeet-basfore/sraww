import { z } from 'zod';
import {
  GRAPH_LIMITS,
  diagramGraphSchema,
  graphEdgeSchema,
  graphNodeSchema,
} from './ai-schemas.ts';

/** Limits for lessons and courses. A lesson is shorter than a free-form diagram on purpose. */
export const LEARN_LIMITS = {
  maxTopic: 300,
  maxTitle: 120,
  maxExplanation: 1500,
  maxKeyTerms: 8,
  maxKeyTerm: 60,
  maxSources: 5,
  maxSourceTitle: 160,
  maxUrl: 200,
  maxPoints: 6,
  maxPoint: 300,
  maxObjectives: 4,
  maxObjective: 160,
  maxStepCaption: 200,
  maxLessonNodes: 14,
  maxLessonEdges: 20,
  maxCourseTitle: 120,
  maxModuleTitle: 120,
  maxTopicTitle: 160,
  maxSummary: 240,
  maxModules: 12,
  maxCourseTopics: 24,
  maxModuleTopics: 12,
  maxQuizQuestions: 5,
  maxQuizPrompt: 500,
  maxQuizSampleAnswer: 1200,
  maxQuizExplanation: 1000,
  maxQuizAttemptIds: 256,
} as const;

/** Ids name files and URL segments, so they use the same safe alphabet everywhere. */
export const LEARN_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const idSchema = z.string().regex(LEARN_ID_PATTERN);

/** A lesson's diagram uses the same node and arrow shapes as the rest of the app, with smaller caps. */
export const lessonDiagramSchema = diagramGraphSchema.extend({
  nodes: z.array(graphNodeSchema).min(1).max(LEARN_LIMITS.maxLessonNodes),
  edges: z.array(graphEdgeSchema).max(LEARN_LIMITS.maxLessonEdges),
});

/** One web source the lesson used. `points` are what the lesson took from it, in the app's own words. */
export const lessonSourceSchema = z.object({
  title: z.string().min(1).max(LEARN_LIMITS.maxSourceTitle),
  url: z.string().min(1).max(LEARN_LIMITS.maxUrl),
  points: z.array(z.string().min(1).max(LEARN_LIMITS.maxPoint)).min(1).max(LEARN_LIMITS.maxPoints),
});

/** What the learner should be able to explain once the lesson is done. */
const objectivesSchema = z
  .array(z.string().trim().min(1).max(LEARN_LIMITS.maxObjective))
  .min(1)
  .max(LEARN_LIMITS.maxObjectives);

/**
 * One plain-language caption per diagram node, keyed by that node's id. Object keys are unique by
 * construction; the coverage check below also requires the diagram's own node ids to be unique, so
 * every caption names exactly one box.
 */
const stepCaptionsSchema = z.record(
  z.string().min(1).max(GRAPH_LIMITS.maxId),
  z.string().trim().min(1).max(LEARN_LIMITS.maxStepCaption),
);

interface GuidedLessonFields {
  diagram: { nodes: readonly { id: string }[] };
  stepCaptions: Record<string, string>;
}

/** Captions must cover exactly the diagram's nodes: no missing caption and no unknown id. */
function checkStepCaptionCoverage(lesson: GuidedLessonFields, context: z.RefinementCtx): void {
  const nodeIds = lesson.diagram.nodes.map((node) => node.id);
  if (new Set(nodeIds).size !== nodeIds.length) {
    context.addIssue({
      code: 'custom',
      path: ['diagram', 'nodes'],
      message: 'Diagram node ids must be unique so each step can be named.',
    });
    return;
  }
  const captionIds = Object.keys(lesson.stepCaptions);
  if (captionIds.length !== nodeIds.length || captionIds.some((id) => !nodeIds.includes(id))) {
    context.addIssue({
      code: 'custom',
      path: ['stepCaptions'],
      message: 'Step captions must cover every diagram node exactly once.',
    });
  }
}

/** Content fields shared by every lesson version. */
const lessonContentShape = {
  title: z.string().min(1).max(LEARN_LIMITS.maxTitle),
  explanation: z.string().min(1).max(LEARN_LIMITS.maxExplanation),
  keyTerms: z.array(z.string().min(1).max(LEARN_LIMITS.maxKeyTerm)).max(LEARN_LIMITS.maxKeyTerms),
  sources: z.array(lessonSourceSchema).min(1).max(LEARN_LIMITS.maxSources),
  diagram: lessonDiagramSchema,
};

/**
 * What the model returns. Version 2 is required: it adds learning objectives and one caption per
 * diagram node, so the lesson can be followed as a guided sequence. Every source URL is checked by
 * the server before the lesson is saved.
 */
export const lessonReplySchema = z
  .object({
    version: z.literal(2),
    objectives: objectivesSchema,
    ...lessonContentShape,
    stepCaptions: stepCaptionsSchema,
  })
  .superRefine(checkStepCaptionCoverage);

export type LessonSource = z.infer<typeof lessonSourceSchema>;
export type LessonReply = z.infer<typeof lessonReplySchema>;

const savedLessonShape = {
  id: idSchema,
  topic: z.string().min(1).max(LEARN_LIMITS.maxTopic),
  createdAt: z.string(),
  provider: z.enum(['claude', 'codex']),
  courseId: idSchema.nullish(),
  topicId: idSchema.nullish(),
};

/**
 * A lesson saved before guided steps existed: no guided fields. `version` is optional because those
 * files never wrote one. The shape is strict so a damaged v2 record cannot shed its version,
 * objectives and captions and quietly load as v1.
 */
export const lessonV1Schema = z
  .object({
    version: z.literal(1).optional(),
    ...lessonContentShape,
    ...savedLessonShape,
  })
  .strict();

/** A lesson saved with guided steps. New lessons are always this version. */
export const lessonV2Schema = z
  .object({
    version: z.literal(2),
    objectives: objectivesSchema,
    ...lessonContentShape,
    stepCaptions: stepCaptionsSchema,
    ...savedLessonShape,
  })
  .superRefine(checkStepCaptionCoverage);

/**
 * The stored lesson reader accepts both versions, so old files keep loading untouched. Version 2 is
 * tried first; a v1 file fails it because its version is not 2 (v1 files normally have no version
 * field), and a v2 file that fails its own
 * checks cannot fall through to v1 because v1 rejects the v2 fields.
 */
export const lessonSchema = z.union([lessonV2Schema, lessonV1Schema]);

type SavedLessonV1 = z.infer<typeof lessonV1Schema>;
type SavedLessonV2 = z.infer<typeof lessonV2Schema>;

/**
 * A saved lesson is either a v1 file, with no version field (or version 1) and no guided fields, or
 * a v2 file, with
 * `version: 2`, objectives and one caption per diagram node. This is a discriminated union on
 * `version`: check `lesson.version === 2` before reading `objectives` or `stepCaptions`.
 */
export type Lesson = SavedLessonV1 | SavedLessonV2;

const outlineTopicSchema = z.object({
  title: z.string().min(1).max(LEARN_LIMITS.maxTopicTitle),
  summary: z.string().min(1).max(LEARN_LIMITS.maxSummary),
});

const outlineModuleSchema = z.object({
  title: z.string().min(1).max(LEARN_LIMITS.maxModuleTitle),
  topics: z.array(outlineTopicSchema).min(1).max(LEARN_LIMITS.maxModuleTopics),
});

function hasValidCourseTopicCount(course: { modules: { topics: readonly unknown[] }[] }): boolean {
  return (
    course.modules.reduce((total, module) => total + module.topics.length, 0) <=
    LEARN_LIMITS.maxCourseTopics
  );
}

/** What the model returns for a course. Model-supplied ids are ignored; the server assigns ids after validation. */
export const outlineReplySchema = z.object({
  title: z.string().min(1).max(LEARN_LIMITS.maxCourseTitle),
  modules: z.array(outlineModuleSchema).min(1).max(LEARN_LIMITS.maxModules),
});

export type OutlineReply = z.infer<typeof outlineReplySchema>;

const courseTopicSchema = outlineTopicSchema.extend({ id: idSchema });

/** A saved course. Every module and topic has a server-assigned id. `progress` is the topic opened last. */
export const courseSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1).max(LEARN_LIMITS.maxCourseTitle),
    prompt: z.string().min(1).max(LEARN_LIMITS.maxTopic),
    createdAt: z.string(),
    modules: z
      .array(
        outlineModuleSchema.extend({
          id: idSchema,
          topics: z.array(courseTopicSchema).min(1).max(LEARN_LIMITS.maxModuleTopics),
        }),
      )
      .min(1)
      .max(LEARN_LIMITS.maxModules),
    progress: z.object({ topicId: idSchema.nullable() }),
  })
  .refine(hasValidCourseTopicCount, {
    path: ['modules'],
    message: `A course can have at most ${LEARN_LIMITS.maxCourseTopics} topics.`,
  });

export type Course = z.infer<typeof courseSchema>;
export type CourseModule = Course['modules'][number];
export type CourseTopic = CourseModule['topics'][number];

export type CourseSummary = Pick<Course, 'id' | 'title' | 'createdAt'> & { topicCount: number };

/** Text generated for one quiz question. The server assigns each saved question its id. */
export const moduleQuizQuestionReplySchema = z.object({
  prompt: z.string().trim().min(1).max(LEARN_LIMITS.maxQuizPrompt),
  sampleAnswer: z.string().trim().min(1).max(LEARN_LIMITS.maxQuizSampleAnswer),
  explanation: z.string().trim().min(1).max(LEARN_LIMITS.maxQuizExplanation),
});

/** The provider's response does not include ids or results. */
export const moduleQuizReplySchema = z.object({
  questions: z.array(moduleQuizQuestionReplySchema).min(1).max(LEARN_LIMITS.maxQuizQuestions),
});

const resultCountSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

/** A saved module quiz, kept beside but separate from the course's progress record. */
export const moduleQuizSchema = z
  .object({
    courseId: idSchema,
    moduleId: idSchema,
    sourceTopicIds: z.array(idSchema).min(1).max(LEARN_LIMITS.maxModuleTopics),
    createdAt: z.string().datetime(),
    questions: z
      .array(
        moduleQuizQuestionReplySchema.extend({
          id: idSchema,
        }),
      )
      .min(1)
      .max(LEARN_LIMITS.maxQuizQuestions),
    attempts: resultCountSchema,
    bestSelfRated: resultCountSchema,
    lastSelfRated: resultCountSchema,
    attemptIds: z.array(idSchema).max(LEARN_LIMITS.maxQuizAttemptIds),
  })
  .superRefine((quiz, context) => {
    if (new Set(quiz.sourceTopicIds).size !== quiz.sourceTopicIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['sourceTopicIds'],
        message: 'Topic ids must be unique.',
      });
    }
    if (new Set(quiz.attemptIds).size !== quiz.attemptIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['attemptIds'],
        message: 'Attempt ids must be unique.',
      });
    }
    if (quiz.attemptIds.length !== Math.min(quiz.attempts, LEARN_LIMITS.maxQuizAttemptIds)) {
      context.addIssue({
        code: 'custom',
        path: ['attemptIds'],
        message: 'Saved attempt ids must match the bounded retry window.',
      });
    }
    for (const field of ['bestSelfRated', 'lastSelfRated'] as const) {
      if (quiz[field] > quiz.questions.length) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'Self-rated counts cannot exceed the number of questions.',
        });
      }
    }
    if (quiz.bestSelfRated < quiz.lastSelfRated) {
      context.addIssue({
        code: 'custom',
        path: ['bestSelfRated'],
        message: 'Best self-rated count cannot be lower than the last count.',
      });
    }
    if (quiz.attempts === 0 && (quiz.bestSelfRated !== 0 || quiz.lastSelfRated !== 0)) {
      context.addIssue({
        code: 'custom',
        path: ['attempts'],
        message: 'A quiz without attempts cannot have saved self-ratings.',
      });
    }
  });

export type ModuleQuizReply = z.infer<typeof moduleQuizReplySchema>;
export type ModuleQuizQuestion = z.infer<typeof moduleQuizSchema>['questions'][number];
export type ModuleQuiz = z.infer<typeof moduleQuizSchema>;
export type ModuleQuizClient = Omit<ModuleQuiz, 'attemptIds'>;

/** Small result summary shown on the course outline without loading quiz questions. */
export type ModuleQuizResultSummary = Pick<
  ModuleQuiz,
  'attempts' | 'bestSelfRated' | 'lastSelfRated'
> & { questionCount: number };
