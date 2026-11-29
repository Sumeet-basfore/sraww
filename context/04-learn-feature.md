# 4. The Learn feature

## What the learner does

1. On the **Learn** tab, type a topic and press **Build course**. The AI drafts an outline of modules and topics, with no web search. A course can take a minute or more. The tab says so.
2. The course page lists the modules, each topic with a one-line summary, **Ready** or **Not built yet**, and a **Last opened** tag. **Continue** resumes the last topic opened.
3. **Open lesson** on a topic builds its lesson once. A lesson uses web research, so it can take longer. Later opens reuse the saved lesson.
4. The lesson page has the diagram on the left and the learning objectives, explanation, key terms and sources on the right. Phones stack the diagram above the explanation. The diagram starts paused at step 0; the learner presses **Play** or **Next** to advance. Each step shows one short caption for what just appeared. With reduced motion the full diagram is shown at once and every caption is listed in build order.
5. On a caption the learner can press **Listen**. It reads that caption with the browser or device's SpeechSynthesis voice. Nothing starts on its own. Speech stops when the step changes, a playback control is used, the learner presses **Stop**, or the page is left. The app makes no offline or privacy promise for this voice; both depend on the browser and device.
6. **Download notes** saves the lesson as a Markdown file. **Download diagram SVG** and **Download diagram PNG** save the whole diagram, not just the current step.
7. If a build fails, a plain alert appears with **Try again**. A failed topic can be opened again without reloading.
8. When every lesson in a module is built, **Practice module** offers up to five short-answer questions. The learner writes an answer, reveals a sample answer and explanation, then self-rates. The typed draft stays in the page and is cleared on reveal or exit. Aggregate attempt, best and last counts are saved, with up to 256 opaque attempt ids for retry deduplication. Practice never gates lesson navigation or progress. A retry older than the window is treated as a new attempt.

## Status

Phases 0 to 4 are done and merged (PRs #11 to #16, see [06-history.md](06-history.md)). Phase 5 (optional quizzes) merged in PR #18. Phase 6 (larger local courses) merged in PR #19. Phase 7 (hosted subscriptions) remains future work. See [07-open-items-and-roadmap.md](07-open-items-and-roadmap.md).

The learning-first work described here (lesson version 2, guided captions, browser speech, downloads, the Learn home route, and architecture map lessons) is in progress on a feature branch. It is not merged yet.

## Data shapes

All in `src/shared/learn.ts`. Diagrams reuse the app's graph schema from `src/shared/ai-schemas.ts`, with smaller limits.

**Limits (`LEARN_LIMITS`)**

| Limit                      | Value                                                                      |
| -------------------------- | -------------------------------------------------------------------------- |
| Topic text                 | 300 characters                                                             |
| Lesson title               | 120                                                                        |
| Lesson objectives          | 1 to 4, 160 characters each                                                |
| Lesson explanation         | 1,500                                                                      |
| Step caption               | 200 characters, one for every diagram node                                 |
| Key terms                  | up to 8, 60 characters each                                                |
| Sources                    | up to 5; each has a title (160), a URL (200) and up to 6 points (300 each) |
| Lesson diagram             | up to 14 nodes and 20 edges                                                |
| Course title, module title | 120                                                                        |
| Topic title                | 160                                                                        |
| Topic summary              | 240                                                                        |
| Modules per course         | up to 12                                                                   |
| Topics per course          | up to 24 in total                                                          |
| Topics per module          | up to 12                                                                   |
| Quiz questions per module  | up to 5                                                                    |
| Quiz prompt                | up to 500 characters                                                       |
| Sample answer              | up to 1,200 characters                                                     |
| Quiz explanation           | up to 1,000 characters                                                     |

**Lesson reply** (`lessonReplySchema`, what the model returns): `version` (the literal `2`), `objectives`, `title`, `explanation`, `keyTerms`, `sources`, `diagram` and `stepCaptions`. `stepCaptions` is a record keyed by diagram node id. The schema rejects missing, duplicate or unknown node ids, so every node has exactly one caption.

**Saved lesson** (`lessonSchema`): a union of two versions. Only sources whose URLs passed the check are kept. Both carry `id`, `topic`, `createdAt`, `provider` (`claude` or `codex`), and optional `courseId` and `topicId`.

- **Version 2** (`lessonV2Schema`): `version: 2` plus `objectives` and `stepCaptions`. New lessons are always saved this way.
- **Version 1** (`lessonV1Schema`): the fields before guided steps, with no version and no objectives or captions. The version field is optional because those files never wrote one, and the shape is strict so a damaged version 2 file cannot drop its guided fields and load as version 1.

The reader tries version 2 first, then version 1. Old files load unchanged and show no objectives or step captions; their lesson page and downloads simply omit those sections.

**Outline reply** (`outlineReplySchema`): `title` and modules with topics. Model-supplied ids are ignored. The server checks module and topic counts before assigning random ids. A second invalid reply returns `INVALID_OUTPUT`.

**Saved course** (`courseSchema`, checked on save and load): id, the prompt it came from, `createdAt`, modules and topics with ids, and `progress.topicId` (the topic last opened, or null).

**Saved module quiz** (`moduleQuizSchema`): course and module ids, the source topic ids, creation time, up to five questions with server-assigned ids, prompts, sample answers and explanations, aggregate `attempts`, `bestSelfRated` and `lastSelfRated` counts, and a bounded window of up to 256 unique opaque `attemptIds` for idempotent retries. A retry older than the window is treated as a new attempt. No typed answers are part of the schema.

**Stored where:** one JSON file per lesson under `DIAGRAMS_DIR/lessons`, one per course under `DIAGRAMS_DIR/courses`, and one separate sidecar per module under `DIAGRAMS_DIR/learn-quizzes/<courseId>/<moduleId>.json`. Both path ids match `^[a-zA-Z0-9_-]{1,64}$`.

## Server

**Routes** (`src/server/routes/learn-courses.ts`, `learn.ts`):

| Method and path                                             | Result                                                                                                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /api/learn/courses`                                   | Builds an outline with no web search. 201 with the course.                                                                                                                                 |
| `GET /api/learn/courses`                                    | Summaries, newest first (with a topic count).                                                                                                                                              |
| `GET /api/learn/courses/:id`                                | The course, `builtLessons` (topic id to lesson id) and saved `quizResults` summaries. 404 if missing.                                                                                      |
| `POST /api/learn/courses/:id/topics/:topicId/lesson`        | Returns the saved lesson, or builds one. 201 for the request that built it, 200 for the others. 404 for unknown course or topic.                                                           |
| `PUT /api/learn/courses/:id/progress`                       | Saves the last topic opened. 400 for a topic not in the course.                                                                                                                            |
| `POST /api/learn/courses/:id/modules/:moduleId/quiz`        | Reuses a saved quiz or generates after all module lessons exist. The selected CLI receives course/module titles and lesson explanations and key terms, with tools and web search disabled. |
| `PUT /api/learn/courses/:id/modules/:moduleId/quiz/results` | Accepts a self-rated count only; the sidecar records attempts, best and last counts.                                                                                                       |
| `GET /api/learn/lessons/:id`                                | One lesson. 404 if missing.                                                                                                                                                                |
| `POST /api/learn/lessons`                                   | Builds a standalone lesson for a topic. No UI calls it yet.                                                                                                                                |

**Lesson builder** (`src/server/learn/lesson.ts`): `buildLesson` asks the provider with `{ webSearch: true }` for a version 2 lesson, parses the reply, runs the source checks, drops failing sources, and throws `INVALID_OUTPUT` when no source remains. The prompt puts the topic inside tags and asks for web research, short objectives, and one caption per diagram node.

**Outline builder** (`src/server/learn/outline.ts`): no web search. Its prompt includes only the topic.

**Source checks** (`src/server/learn/sources.ts`), for every source URL in a lesson:

- The URL must be `https`, at most 200 characters, with no username or password.
- The server resolves the host name and requires every address to be public. Private, loopback, link-local, multicast and reserved ranges are refused, IPv4 and IPv6, including the `2001:db8::/32` documentation range and the `fe80::/10`, `fec0::/10`, `fc00::/7` and `ff00::/8` prefixes.
- The request connects to the address that was checked (pinned through `node:https` with a lookup override), so a second DNS answer cannot redirect it (DNS rebinding).
- Timeout 8 seconds. At most 3 redirects, and every redirect target is checked again.
- The host-name lookup is bounded at 5 seconds, so a stalled name server cannot hold a lesson build open.
- The response must be 200 with content type `text/html` or `text/plain`. The page body is not kept.
- The request carries only the address and two headers: a fixed `accept` header and the HTTP library's standard headers.
- A failed source is dropped. The reply says how many were dropped; the saved lesson does not keep that count.

**Codex refusal.** A lesson build needs web search, which Claude offers as `WebSearch,WebFetch`. Codex cannot be limited to web search alone, because its shell tool stays available. A lesson request made while Codex is the default tool is refused with the message "Lessons need Claude Code. Codex cannot be limited to web search alone yet." and nothing is sent.

**Concurrency.** Two requests that open the same topic at the same time share one build. A map of in-flight builds, keyed by course and topic, holds the running promise. A second request waits for it. The temporary file name for each JSON write is random, so two writes to one record cannot rename each other's file. Two progress saves at the same moment both succeed and leave one of the saved topics.

Quiz generation requests for the same module share one in-flight provider call. Result updates queue per course/module while other modules use independent sidecar files. The quiz call sets `disableTools: true` and `webSearch: false`; Claude runs with `--tools ''`. Codex cannot guarantee its command tool is off, so it refuses that call before starting the CLI.

## Client

- `src/client/learn/LearnPage.tsx`: the topic form, the time note ("Building a course outline can take a minute or more. Building a lesson uses web research, which can take longer."), the course list with **Try again** on failure.
- `src/client/learn/CoursePage.tsx` and `CourseOutline.tsx`: modules, topics, **Continue**, **Open lesson**, **Try again** per topic, **Practice module** when every lesson in a module is built, and saved result summaries after reload. A failed course load has **Try again**; focus moves to the page heading on retry.
- `src/client/learn/ModuleQuiz.tsx`: local answer draft, sample answer reveal, self-rating, result retry and keyboard focus on the active question or saved result. The API receives only the aggregate count.
- `src/client/learn/LessonView.tsx`: loading, ready, missing (404) and failed states. A failed load shows **Try again**, which asks the server again and moves focus to the lesson heading. Back link goes to the course when the lesson belongs to one, otherwise to the Learn tab. The diagram is described in plain words for screen readers (`describe-diagram.ts`).
- `src/client/learn/LessonPanel.tsx`: **Download notes**, the version 2 learning objectives, explanation paragraphs, key terms and sources. Only `https` links are made clickable; a malformed or unsafe address is shown as plain text. Links open in a new tab with `noopener noreferrer`.
- `src/client/learn/LessonCanvas.tsx`: a read-only Excalidraw canvas (`viewModeEnabled`), lazy-loaded. Uses the editor's menu and drawing options. The initial view fits the full drawing so later playback steps stay in frame. Zoom, playback and download controls sit below the canvas. **Fit step** frames the currently visible playback step. Zoom buttons and Ctrl+wheel announce zoom changes to screen readers; a plain wheel scrolls the page, and dragging pans the drawing. The current step's caption and a **Listen** button appear below the canvas; with reduced motion every caption is listed in build order instead.
- `src/client/learn/useCaptionSpeech.ts`: browser/device speech through `window.speechSynthesis`. It supports one caption at a time, reports unavailable, blocked and no-voice errors, and cancels speech when the page unmounts. It does not choose or download a voice.
- `src/client/learn/lesson-exports.ts`: builds Markdown notes from the saved lesson (objectives, captions in build order, explanation, key terms, sources) and downloads the full diagram as SVG or PNG through the editor's exporters. No new AI request is made.
- `src/client/learn/ArchitectureMapLessonView.tsx`: a local guided lesson for one selected map component or package. The **Learn this component** or **Learn this package** button on the map opens it. It reads only node ids, labels, kinds, file counts and import edge counts and directions, and it names its selected and neighbor boxes locally. It makes no AI or provider call.
- `src/client/lib/learn-api.ts`: the calls the pages use.
- `src/client/lib/route.ts`: Learn is the home route. `#/` and `#/learn` open Learn; `#/drawings` opens the drawing list; `#/learn/<id>` and `#/course/<id>` validate ids. The map lesson route `#/learn/map/<map>/<component>` decodes its segments. Drawings and architecture maps keep their own routes (`#/diagram/<name>`, `#/arch/<name>`) and saved ids.

## Build-up (the step-by-step drawing)

Implemented in `build-steps.ts` (planner), `playback.ts` (reducer), `usePlayback.ts` (timer), `lesson-scene.ts` (scene elements), `BuildControls.tsx` (controls).

- **Order.** Nodes come in topological order. Ties go to the earlier declaration. A cycle takes its earliest unplaced node. One node per step by default.
- **Groups.** A group's frame appears with its first node.
- **Edges.** An arrow appears once both of its ends are shown.
- **Scene.** Each step writes the whole visible scene with `updateScene`, so the scene is a pure function of the step count.
- **Start and timing.** A normal lesson starts at step 0, paused. The learner presses Play or steps with Next. While playing, one step appears every 1.2 seconds. The timer waits until the drawing is ready and pauses while the selected caption is being spoken.
- **Controls.** Replay, Back, Play or Pause, Next, Skip to end, and "Step n of N." For a lesson with captions, one persistent live region announces the step and caption together; it stays quiet during autoplay. Without captions, the step counter is announced while paused, with a separate status message when the last step appears. Left and Right arrow keys step only while focus is on the controls.
- **Reduced motion.** The full diagram appears at once, nothing auto-plays, and Play is disabled. Every caption is listed in build order below the diagram, each with its own **Listen** button. Next and Back still step through the diagram; the selected step and caption are announced together.
- **Captions.** A step's caption is looked up by the ids of the nodes it reveals. Current playback shows one node per step; the caption helper can combine several nodes if a later lesson batches them. Only version 2 lessons have captions.
- **Voice.** **Listen** reads the selected caption with the browser or device's SpeechSynthesis voice. It is optional and never starts on its own. Speech stops on any step or playback-control change and when the page is left. The app does not claim this voice is offline or private; that depends on the browser and device.
- **Downloads.** Markdown notes come from the lesson object. SVG and PNG come from the full diagram scene, so a paused step never cuts the image short. All three are generated locally and make no AI request.
- **Architecture map lesson.** A selected map component or package opens the same canvas and captions but uses a locally built lesson. It shows the selected box, its direct neighbors, and only the import edges touching the selection. It says in the panel that links between neighboring boxes are omitted. No source files, descriptions, members, absolute paths, or provider calls are used.
- **Privacy.** Diagram playback and local map-lesson building make no network request and store nothing. Browser/device speech may use a network voice as described above. The position is not kept between visits.

## Known limits (from review rounds, not yet fixed)

- **Codex cannot build lessons or module quizzes.** Lesson calls need limited web tools; quiz calls require all tools off. Codex's command tool cannot currently be disabled for either request.
- **Lesson build time is unmeasured.** A build can take 80 seconds or more at high effort, which is close to the 120-second `AI_TIMEOUT_MS` default. No real build has been timed.
- **Two tabs saving progress**: the last save wins.
- **Orphan temporary files** from a crashed write are not swept. They are unreadable, so they do not affect results.
- **The course page scans lesson files for each topic** until it finds a match. With 24 saved lessons, median p95 was 9.914 ms on a warm memory-backed filesystem. See the [measurement and limits](../docs/plans/2026-11-24-visual-learning.md#phase-6--larger-local-courses).
- **Per-step scene rebuilds.** Every build-up step gives every element a new id (`regenerateIds`), which may flicker and adds one history entry per step in a real browser. Not verified in a browser.
- **Version 1 lessons stay plain.** A lesson saved before this branch has no objectives, step captions or voice controls, and its Markdown download omits the guided sections. It is read, not upgraded, in place.
- **C++ lesson quality has not been checked.** This branch adds the lesson tools, but it does not include a fact-checked classes, objects and constructors example or a manual review against trusted C++ sources.
- **Voice depends on the browser and device.** It is offered only when both `speechSynthesis` and `SpeechSynthesisUtterance` exist. The installed voices, their language coverage, iOS/WebKit user-gesture behavior, and whether speech stays on the device are outside the app's control and have not been checked on the owner's device. The app does not claim the voice works offline or keeps text private, and it has no saved voice choice or speaking rate.
- **The map lesson is narrow and local.** It includes the selected box and only its direct import neighbors, within the normal 14-node and 20-edge lesson caps. It leaves out links between neighboring boxes, as the panel says. Import edges show references, not behavior or whether an import is used. It is built from the saved map file, so a later map edit is reflected only when the map is reloaded.
- **Downloads are text and images only.** Notes are Markdown without embedded images; diagrams are full-scene SVG or PNG. There is no PDF export, and browser print readability has not been checked.
- **No error boundary** around lazy chunks, the same as the editor.
- **No way to delete a lesson or course** from the app. Delete the JSON file in `DIAGRAMS_DIR` by hand (PRIVACY.md says so).
- **Tests.** A progress-save test would still pass if the temporary-name fix were reverted. The lesson-switch remount has no test. The learn e2e spec runs the layout checks at 390px (light and dark) and 1440px (light) only. Speech is covered with test doubles, not a real browser voice, because installed voices vary by machine.
- **Excalidraw view-mode behaviour** is covered by test doubles in unit tests. Real-browser behaviour was checked only by screenshots and e2e.
