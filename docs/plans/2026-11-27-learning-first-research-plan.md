# Research plan: make Sraww better for learning

**Date:** 2026-11-27

**Status:** Plan drafted. A small vendor and platform check is complete. Learner studies and prompt evaluations have not run.

## Goal

Find out which changes help a learner understand, explain, remember, and use a topic. Use that evidence to choose the first Learn and Architecture features.

The first study topic is the owner's upcoming exam topic: object-oriented programming in C++, from beginner to intermediate. This gives us a real reason to study and a clear set of concepts. A few volunteer learners can help us find problems in the experience. We do not need a landing page or paying customers to begin.

## Recommendation to test

Make **Learn** the main path through Sraww. Keep drawings available as a supporting tool. Keep Architecture as a separate map workspace, and add guided lessons that can use a map as their visual source. This links the two jobs without turning every architecture task into a course.

Use visuals to explain one idea at a time. Add step captions, short practice, and useful progress feedback. Treat animation, voice, points, and badges as options to test. A polished diagram alone does not show that a learner learned more.

## What the project already does

| Area                   | Current behavior                                                                                                                                       | Evidence                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Courses                | Courses are saved locally. The current limit is 12 modules, 24 topics total, and 12 topics per module.                                                 | `src/shared/learn.ts`; `context/04-learn-feature.md:20-35`                                            |
| Lessons                | A lesson has a title, explanation, key terms, checked sources, and a diagram.                                                                          | `src/shared/learn.ts:31-54`; `src/server/learn/lesson.ts:14-22`                                       |
| Diagram steps          | The client reveals diagram nodes in dependency order. A step has node ids, groups, and edge indexes. It has no caption field.                          | `src/client/learn/build-steps.ts:4-28`                                                                |
| Practice               | Optional module quizzes are available. Answer drafts stay in the browser; only aggregate self-ratings are stored.                                      | `src/client/learn/ModuleQuiz.tsx`; `src/server/routes/learn-courses.ts`; `context/05-decisions.md:18` |
| Drawings               | The editor can download PNG and SVG files. The Learn lesson page has no matching download controls.                                                    | `src/client/editor/export.ts:66-74`; `src/client/learn/LessonView.tsx:52-70`                          |
| Architecture           | The map describes folders, packages, and imports. The AI review uses metadata and findings, not source file contents.                                  | `src/shared/arch-model.ts:31-48`; `src/server/arch/review.ts:34-52`                                   |
| Privacy and AI         | Sraww is local and single-user. AI uses the existing Claude Code or Codex command line tools. The current decision rejects API keys and provider SDKs. | `context/05-decisions.md:9-11`                                                                        |
| Learn and Architecture | The two areas have separate top-level tabs.                                                                                                            | `context/05-decisions.md:15`; `src/client/nav/PageHeader.tsx:44-55`                                   |

The current Learn prompt asks a model to explain a topic and make a diagram. It checks source links and the response schema. At the start of this build it did not ask for learning objectives or captions tied to diagram steps. There is no speech or AI image-generation code under src/.

## Research questions

1. **Understanding:** Can learners explain a concept and use it in a new C++ example after a lesson?
2. **Visuals:** Which visual form helps most: the current diagram, a captioned step sequence, or a small illustrated code trace?
3. **Practice:** Do prediction, recall, and feedback help more than reading alone? Which progress feedback feels useful without adding pressure?
4. **Notes:** Which export formats do learners use to review or print a lesson?
5. **Voice:** Does narration improve access or understanding for this audience? Which voice is clear for C++ terms?
6. **Architecture:** Should learners open a separate architecture workspace, a course inside Learn, or both connected together?
7. **Prompt quality:** Can versioned teaching instructions produce correct, ordered, clear lessons whose captions match the visible diagram?

## Research method

Use this method for each workstream so that the result is useful and easy to check.

### Evidence search

1. Search peer-reviewed papers, systematic reviews, and official product documentation first. Use Google Scholar, ERIC, ACM Digital Library, Crossref, and the paper reference lists as starting points.
2. Search each topic with terms such as `instructional animation learning`, `learner paced multimedia`, `retrieval practice feedback`, `spacing review education`, `gamification learning outcomes`, `text to speech learning accessibility`, and `educational diagram captions`.
3. Keep older landmark work when it directly tests the question. Add recent reviews and follow-up studies through 2026. Record the search date and the exact query.
4. Include studies with a clear learner group, task, comparison, and measured result. Mark opinion pieces, product claims, and studies with a weak match to Sraww as context only.
5. For every included source, record the learners, sample size, topic, lesson format, comparison, result, limits, and whether the study resembles self-guided C++ learning.
6. Record null, mixed, and negative results. Do not turn a result from one topic or learner group into a promise for all users.

### Product study

- Write the question and the result that would change the product decision before each comparison begins.
- Use the same learning objective and similar difficulty across versions. Rotate the order so one version does not always come first.
- Start with the owner, then use a few volunteer learners who are studying similar C++ topics. Treat this as a way to find confusing parts, not as a statistically conclusive experiment.
- Ask before recording a learner's comments. Save only the answer notes needed for this review. Do not collect names, exam identifiers, or unrelated personal details.
- Keep separate notes for learning outcomes, accessibility problems, usability friction, and learner preference. A favorite design is not automatically the best learning design.

### Measures and decision rule

Use these measures across the pilot:

| Measure        | How to check it                                                               | What it can show                                          |
| -------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------- |
| Explain        | Ask the learner to describe the concept without copying a sentence.           | Whether they can state the idea in their own words.       |
| Transfer       | Give a new but related C++ example.                                           | Whether they can use the idea outside the lesson example. |
| Delayed recall | Ask a similar question after one or two days without the notes.               | Whether they still remember the core idea later.          |
| Confusion      | Record wrong turns, skipped steps, and learner comments.                      | Where the teaching or controls need work.                 |
| Access         | Check keyboard use, reduced motion, contrast, labels, and voice availability. | Whether a feature blocks or excludes a learner.           |

Keep a change when it improves explain, transfer, or delayed recall without causing a factual, privacy, or accessibility failure. If the evidence is mixed, keep the simpler option and run a narrower follow-up check.

## Work plan

Complete these workstreams in order. Each one ends with a decision and a file the next step can use.

| Step                           | Work                                                                                                                                                                                                                              | Evidence to collect                                                                                   | Decision it supports                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| R1. Learning evidence          | Review peer-reviewed studies and reviews on instructional animation, multimedia pacing, retrieval practice, feedback, spaced review, and gamification. Record the sample, task, outcome, limit, and source for each claim.        | A short evidence table that includes positive, mixed, and null results.                               | Which teaching methods deserve a prototype.                               |
| R2. C++ lesson baseline        | Pick 4 to 6 OOP concepts from the owner's syllabus. Build a short baseline course with the current Learn flow. Review facts against current C++ documentation and trusted teaching sources.                                       | Baseline quiz, lesson quality rubric, and known misconceptions.                                       | What the current lesson gets right and where it fails.                    |
| R3. Visual comparison          | Prototype the same kind of concept in three forms: current diagram, diagram with one caption per reveal step, and one safe SVG illustration such as an object or call sequence. Use matched topics and rotate the order.          | Correct explanations, transfer answers, completion time, confusion notes, and accessibility findings. | Whether to add captions, a new visual type, or both.                      |
| R4. Practice and progress      | Evaluate the existing module quiz after a guided lesson. Check whether learners use its sample answers and self-rating to solve a new example, then review the concept later.                                                     | Immediate and delayed answers, skipped questions, learner comments, and pressure signals.             | Whether the existing quiz is enough or needs a focused improvement.       |
| R5. Notes and downloads        | Ask learners to review a lesson from Markdown, a printable PDF, and exported diagram images. Include one short and one long lesson.                                                                                               | Whether each file opens, prints, remains readable, and is used during review.                         | Which formats to support first.                                           |
| R6. Voice comparison           | Use the same short lesson captions in browser speech, one local model, and hosted options. Use public C++ lesson text only. Compare pronunciation, clarity, pacing, startup delay, language coverage, setup, cost, and data flow. | Blind ratings from the owner and volunteers, device details, and a current price and terms record.    | Whether voice helps, and whether a local or hosted provider is justified. |
| R7. Architecture path          | Compare a separate Architecture workspace, a course-only architecture area, and a hybrid. Ask a learner to trace one dependency and explain what depends on a selected folder.                                                    | Task completion, correct explanations, confusion points, and privacy review.                          | Whether and how to connect a map to a lesson.                             |
| R8. Prompt and content harness | Run a fixed set of OOP prompts through the current provider tools. Score factual accuracy, level, order, example quality, diagram alignment, source quality, and schema validity.                                                 | Saved, non-personal fixtures, machine checks, and human review notes.                                 | Which prompt and schema changes are ready to implement.                   |

## Preliminary evidence checked on 2026-11-29

This is a first-pass review of accessible abstracts and bibliographic records, not a full review of the papers. Some publisher full text was unavailable during the search. These findings are useful for choosing prototypes, but they do not prove that a feature will help Sraww's C++ learners.

| Source                                                                                                                           | Abstract-level finding                                                                                                                                                                 | Limit                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Höffler and Leutner (2007), [instructional animation versus static pictures](https://doi.org/10.1016/j.learninstruc.2007.09.013) | The record confirms this is a review/meta-analysis about instructional animation and static pictures.                                                                                  | The abstract was not available in the checked record, so this plan does not claim a specific effect size or result. Review full text before using it to justify an animation choice. |
| Mayer and Chandler (2001), [when learning is just a click away](https://doi.org/10.1037/0022-0663.93.2.390)                      | The abstract reports that learner-controlled pacing before a second animation improved retention and transfer in one ordering condition, but not when the material order was reversed. | This is a specific multimedia experiment. It supports testing learner control, not a claim that every animation should be manually stepped.                                          |
| Karpicke and Blunt (2011), [retrieval practice and concept mapping](https://doi.org/10.1126/science.1199327)                     | The abstract reports stronger meaningful comprehension and inference after retrieval practice than after elaborative concept mapping for the science text used in the study.           | Transfer to short C++ lessons and the app's existing self-rated module quiz is untested.                                                                                             |
| Sailer and Homner (2019), [gamification in education](https://doi.org/10.1007/s10648-019-09498-w)                                | The abstract reports positive average effects across cognitive, motivational, and behavioral outcomes, with variation between studies and design factors affecting results.            | This does not justify adding points, streaks, or leaderboards. Test useful feedback and learning outcomes first.                                                                     |

The database abstracts were checked through OpenAlex/Semantic Scholar records and linked back to the paper DOI pages. The next research pass should read full texts where available, record study samples and measures, and include null or mixed findings. The current product build therefore favors reversible features: learner-controlled steps, plain-language captions, the existing private quiz, and downloadable notes.

## Learner study

Use the owner as the first learner. Then invite a small group of people who are learning C++ at a similar level. A small study can find confusing steps and show direction. It cannot prove a result for every learner.

For each matched lesson:

1. Ask the learner a short question before the lesson.
2. Let the learner use one version of the lesson without help.
3. Ask the learner to explain the idea and solve a new example.
4. Ask the same kind of question again after one or two days, without the notes.
5. Record wrong answers, time, skipped controls, and what the learner says was confusing.

Rotate the order of lesson versions. Do not teach the exact same answer before testing a second version. Decide what difference would matter before reading the results. Do not call a small volunteer study statistically conclusive.

Score each lesson on six checks:

| Check        | Pass condition                                                     |
| ------------ | ------------------------------------------------------------------ |
| Correctness  | A knowledgeable reviewer finds no serious factual error.           |
| Sources      | Each claim that needs a source points to a page that was checked.  |
| Level        | A beginner can explain the main terms after reading them.          |
| Order        | Each step uses ideas already introduced or defines them first.     |
| Visual match | Each caption describes what the diagram shows at that step.        |
| Practice     | The learner gets a clear reason for a correct or incorrect answer. |

## Voice options checked on 2026-11-27

These facts are an initial check. Recheck price, terms, and model access before a provider decision.

| Option             | What the public source says                                                                                                                                                                                                                                                       | What remains to test                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Browser speech     | The browser SpeechSynthesis interface can list available device voices, speak, pause, resume, and cancel. The available voice depends on the browser and device.                                                                                                                  | Quality, C++ pronunciation, offline behavior, language, and the supported device set.                                                   |
| ElevenLabs         | The pricing page shows a $1 first-month offer for Starter, then $6 per month. The separate API pricing page lists free TTS character allowances and prices of $0.04 to $0.08 per 1,000 characters for listed models. API keys must stay out of browser code.                      | Whether the free API voice meets the quality bar, current plan eligibility, voice rights, usage terms, and total cost for real lessons. |
| Fish Audio         | The website Free plan lists 8,000 credits per month and limits generated content to personal, non-commercial use. The separate API pricing page lists pay-as-you-go access with no monthly minimum and `s2.1-pro-free` at $0 per million UTF-8 bytes. API access uses an API key. | Terms for the free API model, pronunciation, latency, rate limits, data handling, and production suitability.                           |
| Kokoro local model | Its model card lists Apache-2.0 weights, 82 million parameters, 8 languages, and 54 voices.                                                                                                                                                                                       | Install path, device speed, memory use, supported runtime, voice quality, and packaging for this Node app.                              |

An API free tier still sends lesson text to another service and needs a secret key. The app's current no-key decision still applies. This plan does not choose a provider or add a secret.

## Evidence sources

### Current product and platform sources

- [ElevenLabs plans](https://elevenlabs.io/pricing) and [ElevenLabs API pricing](https://elevenlabs.io/pricing/api), checked 2026-11-27.
- [ElevenLabs API authentication](https://elevenlabs.io/docs/api-reference/authentication), checked 2026-11-27.
- [Fish Audio plans](https://fish.audio/plan/) and [Fish Audio API pricing and rate limits](https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits), checked 2026-11-27.
- [Fish Audio API introduction](https://docs.fish.audio/api-reference/introduction), checked 2026-11-27.
- [Kokoro-82M model card](https://huggingface.co/hexgrad/Kokoro-82M), checked 2026-11-27.
- [MDN SpeechSynthesis documentation](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis), checked 2026-11-27.

### Learning research to review

Read these papers and current follow-up reviews during R1. This plan does not claim an effect from a paper before the study and outcome have been reviewed.

- Höffler and Leutner, 2007, [Instructional animation versus static pictures](https://doi.org/10.1016/j.learninstruc.2007.09.013).
- Mayer and Chandler, 2001, [When learning is just a click away](https://doi.org/10.1037/0022-0663.93.2.390).
- Karpicke and Blunt, 2011, [Retrieval practice produces more learning than elaborative studying with concept mapping](https://doi.org/10.1126/science.1199327).
- Add current studies on spacing, learner control, educational gamification, captions, and text-to-speech after the database search. Record papers that find no benefit as well as papers that find one.

## Decision gate

The owner has approved implementation. Build the local lesson contract, guided C++ lesson, and downloads in small reviewable slices while the full-text literature review and volunteer learner checks continue. Existing module quizzes already provide local practice, so do not create a duplicate loop. Keep hosted voice behind a separate owner decision because the current product rules reject API keys and provider SDKs.

Keep a feature when it improves understanding or transfer without harming accuracy, accessibility, or privacy. Defer a visual feature when its only measured benefit is a busier screen.
