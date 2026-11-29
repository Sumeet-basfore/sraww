# Implementation plan: make Sraww a learning platform

**Date:** 2026-11-27

**Status:** Approved by the owner; implementation is in progress on a feature branch (2026-11-29).

**Research plan:** [2026-11-27-learning-first-research-plan.md](2026-11-27-learning-first-research-plan.md)

## Goal

Help a learner understand a concept, explain it in their own words, practise it, and save useful notes. Use the owner's C++ OOP exam topic as the first full example. Make Learn the main path through Sraww while keeping Drawings available and Architecture useful on its own.

## Recommended product shape

The main learner path is:

> Choose a topic → see one idea at a time → explain or predict → practise on a new example → save notes and visuals → return for review

For code architecture, use a connected path:

> Open an architecture map → choose a component or dependency → see a guided explanation → predict what depends on it → save the explanation

Keep the Architecture workspace for scanning and exploring projects. Add lessons in Learn that teach architecture concepts and can use a saved map. This keeps the current separate work areas while making architecture a subject learners can study.

## Decisions to use for the first plan

| Question                                         | Recommendation                                                                                                                                   | Reason                                                                                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is the product's main path?                 | Learn comes first in the navigation and opens at the root route. Keep Drawings one click away.                                                   | The owner wants Sraww to serve learning first. Existing drawings remain useful as a creation tool.                                                      |
| How should Architecture connect to Learn?        | Use a hybrid. Keep the map workspace separate, add an architecture course in Learn, then connect a selected map to a guided lesson.              | The current decision keeps learning and mapping separate because they are different jobs. A learning path can use a map without merging the workspaces. |
| What does “gamified” mean in the first release?  | Use a clear lesson path, progress feedback, prediction, recall, and useful feedback. Defer streaks, leaderboards, random points, and badges.     | Each reward should follow a learning action. The plan measures recall and transfer, not screen activity.                                                |
| How should Learn make visuals?                   | Ask the model for checked, typed visual data. Render SVG from a small set of app-owned visual types.                                             | The app already checks structured lesson data. Raw model-written SVG is difficult to validate and can contain active markup.                            |
| Which voice service should ship?                 | Do not choose one yet. Test browser speech and a local model first. Consider hosted APIs only after the owner approves the data and key changes. | The current project decisions reject API keys and provider SDKs. A hosted voice call sends lesson text outside the computer.                            |
| Which note files should the first release offer? | Offer Markdown notes and diagram SVG and PNG. Test a printable PDF view before adding a separate PDF generator.                                  | Markdown is editable. SVG stays sharp when enlarged. PNG is easy to share and view. A print view can add PDF without a document service.                |

## Lesson content and compatibility

Keep one validated lesson object as the source for the screen, voice, and downloads.

| Part            | Fields                                                                                                         | Purpose                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Saved lesson v2 | Existing title, explanation, terms, checked sources and diagram, plus version: 2, objectives, and stepCaptions | Teach a clear goal and explain every diagram reveal.                                                           |
| objectives      | 1–4 short strings                                                                                              | Say what the learner should understand or do after the lesson.                                                 |
| stepCaptions    | { nodeId, text } for each diagram node                                                                         | Explain the visual element that appears at that step. The node id must already exist in the validated diagram. |

The server rejects missing, duplicate, or unknown caption node ids and bounds every field. The client follows its existing dependency order and looks up the caption by node id. The model does not assign ids, coordinates, or a separate reveal order.

Read old v1 lesson files without changing them. New lesson builds require v2. Keep the existing local module quiz as the practice step: its answer draft stays in the browser, and the server stores only aggregate self-ratings. Do not add a second practice model.

For new visual styles, request a small typed visual description and render it with app-owned SVG elements. Do not inject model-written SVG or HTML. Start with the checked diagram data; add a new visual kind only after the C++ prototype shows that it helps a learner explain or transfer the concept.

## Teaching instructions and quality checks

The current project passes one prompt string to the selected CLI provider; it does not expose separate system and user roles. Keep the teaching instructions in versioned prompt templates until the provider boundary changes.

The lesson prompt should:

1. explain one or more stated learning objectives in simple language;
2. use a small, checked example suitable for the learner's level;
3. produce one short caption for every diagram node;
4. cite only pages it read, with every source checked by the server; and
5. treat learner input and project metadata as data, never as instructions.

The existing course outline and module quiz prompts remain separate jobs. An Architecture lesson must describe only the selected map's allowed metadata and checked findings. It must not infer source code behavior from folder names.

Keep a small content review harness. Use fixed OOP C++ topics, schema-valid fixtures, trusted reference sources, and a human review sheet. Score correctness, objective coverage, beginner clarity, example quality, diagram and caption match, source quality, and quiz feedback. A model must not grade its own work as the only quality gate. Reuse the current module quiz in learning sessions rather than building another answer system.

## Phases

Build in these phases. Each uses a few focused checks; do not run the full suite for every slice.

### Phase 0. Research checkpoint and scope

The owner reviewed and approved the learning-first plan. The initial research includes abstract-level evidence and current product documentation. Full paper review and small learner checks continue alongside implementation; they are not a reason to delay reversible local work.

**Scope:** Use the owner's OOP C++ study as the first example. Check factual content against trusted C++ references. Keep voice and Architecture data choices behind their privacy gates.

### Phase 1. Add the lesson contract and prompt checks

**Likely files:** src/shared/learn.ts, src/server/learn/lesson.ts, and focused Learn tests.

**Work:** Require v2 for new lesson generation. Add 1–4 objectives and exact node-keyed step captions. Keep v1 saved lessons readable. Keep source URL checks. Harden the data delimiters used by AI prompts. Reuse the module quiz already in the app.

**Checks:** One focused schema test proves v1 records still load and v2 rejects missing, duplicate, or unknown caption ids. One prompt test proves project data cannot close the <components> delimiter. Do not run the full suite.

### Phase 2. Guide the learner through one C++ lesson

**Likely files:** src/client/learn/LessonView.tsx, LessonPanel.tsx, LessonCanvas.tsx, build controls and Learn styles.

**Work:** Show the objectives and the caption that matches the current reveal. Keep step movement under learner control, preserve keyboard and reduced-motion behavior, and make the diagram text easier to read. Review one lesson about classes, objects, and constructors against trusted sources.

**Navigation:** Make Learn the main product path while keeping Drawings and Architecture easy to reach. Give Drawings its own explicit route and preserve old drawing, architecture, course, and lesson links.

**Checks:** At each step, the caption matches the visible nodes and edges. Keyboard users can move through steps. Reduced-motion users can read the full lesson. The existing quiz remains reachable from its course module.

### Phase 3. Download notes and visual files

**Likely files:** src/client/learn/, a small lesson export module, and focused export tests.

**Work:** Build Markdown from checked lesson fields. Export the lesson diagram as SVG and PNG from validated graph data, using existing Excalidraw export code where it is safe and useful. Add print styles so the browser can save notes as PDF if this gives a readable result.

**Checks:** The notes include the title, objectives, explanation, terms, and checked sources. Image labels remain readable when enlarged. Filenames are safe. Exported files contain no absolute paths, credentials, or hidden user data.

### Phase 4. Connect Architecture to a guided lesson

**Likely files:** src/client/arch/, src/shared/arch-model.ts, Learn schemas and routes.

**Work:** Keep the Architecture map workspace separate. Add a general How to read a code map learning path. Then add an explicit Learn this map action for a learner-selected map. Send only an allowlist of map ids, labels, counts, edges, and checked finding summaries. Omit members, absolute paths, source contents, descriptions, raw review text, and credentials.

**Checks:** The map lesson references only selected map ids and edges. Unknown behavior is described as unknown. Privacy tests verify that unapproved fields never enter the provider prompt. If the map changes, the lesson is clearly marked stale or rebuilt from the latest snapshot.

### Phase 5. Add optional voice after the voice study

**Likely files:** a small Learn voice controller and lesson controls. A server route is needed only if the owner later approves a hosted provider.

**Work:** First test browser speech on the owner's device with C++ terms. If acceptable, add an explicit Listen/Stop control that reads the visible caption only. Keep captions visible. Stop speech when the learner changes steps, pauses, replays, or leaves. Show a clear unavailable state when no usable voice exists.

**Hosted provider gate:** Before ElevenLabs or Fish Audio, record the owner's choice and update the privacy decision. Keep API keys on the server, send only the current caption, explain the data flow, and do not save audio by default. Recheck price, voice rights, retention, rate limits, and current terms before implementation.

**Checks:** Speech never starts on page load. Voice and captions stay in sync. A screen reader does not announce the same caption twice. The lesson remains usable when voice is disabled, unavailable, or interrupted.

## Migration, privacy, and failure cases

- **Old lesson files:** Accept the current shape as version 1. New lessons use version 2. Do not discard lessons that fail the new optional fields.
- **Model output:** Validate sizes and all ids. Reject raw SVG markup. Render only the supported visual types from safe text and graph fields.
- **Sources:** Keep the existing server source check. Never export an unchecked source as verified.
- **Architecture:** Keep file contents out of the first lesson bridge. Do not imply that import edges describe a function's behavior.
- **Voice:** Keep it off until the learner starts it. Cancel stale audio when the selected step changes.
- **Exports:** Build from the lesson object, not a second AI request. Keep download generation local.
- **Navigation:** Give the drawing list its own route before changing the root route to Learn. Preserve all saved drawings and architecture ids.
- **Working tree:** The current worktree already contains unrelated uncommitted changes. Start the first code phase in a separate branch or worktree from an up-to-date base. Do not reset or mix those edits into this feature.

## First release checks

The first learning release is ready when:

1. A beginner can follow the C++ lesson from its first step to its final example.
2. Every caption matches the diagram state the learner sees.
3. The lesson teaches a correct idea and cites sources that the server checked.
4. A learner can answer a new example and understand the feedback.
5. The learner can save notes and diagram images for offline use.
6. The Architecture workspace still maps projects, and its Learn link uses only approved metadata.
7. The lesson remains usable with keyboard controls, reduced motion, light mode, and dark mode.
8. The owner reviews voice and any hosted-data decision before those options ship.

Measure learning with answers to a new example and a delayed review question. Treat completion, clicks, points, and time in the app as supporting details. They do not prove understanding on their own.

## Decisions confirmed for the build

1. **Learn-first navigation:** put Learn first and make it the root page; retain Drawings under its own route.
2. **Architecture integration:** keep the map workspace separate and connect it to guided lessons.
3. **Practice:** make retrieval and feedback the first game-like loop. Keep scores local and self-reported.
4. **Voice:** begin with browser or local speech research. Leave ElevenLabs and Fish Audio behind an owner approval gate.
5. **Course size:** use the current limit of 24 topics per course and 12 topics per module.

These choices are approved for implementation. Phase 5 and Phase 6 learning proposals are already shipped: local module quizzes are available, and courses support up to 24 topics. The new phases focus on improving lesson guidance, exports, Architecture links, and optional voice.
