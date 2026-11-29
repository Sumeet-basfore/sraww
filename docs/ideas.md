# Ideas

Running idea file. Each idea the owner raises is checked against the code in this repository and the
decisions in `context/05-decisions.md`, given a verdict, and written up here. A verdict is a judgment,
not a courtesy: **take**, **defer**, **cut**, or **already exists**.

## How this file works

- One ledger row per idea, added when the idea is raised. The detail section can follow the same day.
- Evidence means a file path with a line, or a measured number. "Feels right" is not evidence.
- An idea that breaks a stated decision (local-only free path, no new dependencies, no accounts) says
  so plainly and asks for a decision. It does not quietly redefine the promise.
- The verdict says what would have to be true, and the smallest slice that would prove it.
- A cut idea stays in this file with the reason, so it is not argued again from scratch later.
- Status: `proposed` → `approved` → `planned` → `shipped`, or `cut` / `superseded` with the reason.

## Idea ledger

| #   | Date       | Idea                                                   | Verdict        | Status   | Note                                                                                              |
| --- | ---------- | ------------------------------------------------------ | -------------- | -------- | ------------------------------------------------------------------------------------------------- |
| 1   | 2026-11-25 | Step captions with optional spoken narration           | Take           | planned  | Captions and optional browser speech are in the branch; voice handling still needs a device check |
| 2   | 2026-11-26 | More useful visuals for complex lessons                | Take           | planned  | No C++ sample or visual quality review yet                                                        |
| 3   | 2026-11-26 | Reduce empty space while reading a lesson              | Take           | proposed | Find the blank area in a real lesson before changing the layout                                   |
| 4   | 2026-11-27 | Make Learn the main product path                       | Take           | planned  | Learn is the home route in the branch; Drawings has its own route                                 |
| 5   | 2026-11-27 | Download lesson notes and diagram images               | Take           | planned  | Feature branch adds local Markdown, SVG, and PNG downloads                                        |
| 6   | 2026-11-27 | Add a practice and progress loop                       | Already exists | shipped  | Reuse the local module quiz; do not add a duplicate practice loop                                 |
| 7   | 2026-11-27 | Connect architecture maps to guided lessons            | Take           | planned  | Branch adds a local selected-map guide; the AI lesson and general map lesson are deferred         |
| 8   | 2026-11-27 | Version teaching instructions and evaluate lesson work | Take           | planned  | Add checks for accuracy, order, captions, and sources                                             |

---

## Idea 1 — Step-by-step captions with optional spoken narration

Status: **planned.** The owner approved the learning-first build. Captions and an optional browser/device speech prototype are in the feature branch. A hosted voice provider remains undecided, and browser voice quality, privacy and offline behavior have not been checked on the owner's device.

### 1. The idea

The Learn lesson should guide the learner through the diagram from the first step to the last:

1. Each step shows one short explanation for what just appeared.
2. The learner can play, pause, go back, or move forward.
3. Optional voice reads the same explanation. Captions stay visible, and voice starts only after the
   learner asks for it.

The diagram build and its controls already exist. This branch adds **words attached to each step**
and optional narration. Normal playback previously started on its own; it now begins paused so the
learner can advance or choose Play.

---

### 2. What already exists (checked in this repository)

| Claim                                                                                          | Evidence                                                                    |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| The diagram reveals nodes in dependency order, one per step                                    | `src/client/learn/build-steps.ts:15-27`                                     |
| On the base branch, playback started automatically; this branch starts paused at step 0        | `src/client/learn/playback.ts`; `src/client/learn/BuildControls.tsx`        |
| Reduced motion shows the whole diagram and lists all captions in build order                   | `src/client/learn/LessonCanvas.tsx`                                         |
| Lessons allow 1,500 characters of explanation, 8 key terms, and 5 sources                      | `src/shared/learn.ts:8-11`                                                  |
| Lesson diagrams are limited to 14 nodes and 20 edges                                           | `src/shared/learn.ts:16-17`                                                 |
| **A build step carries no explanation**                                                        | `BuildStep` in `src/client/learn/build-steps.ts:5-9`                        |
| The base lesson reply had no per-step caption field; this branch requires one caption per node | `src/shared/learn.ts`; `src/server/learn/lesson.ts`                         |
| Before this branch there was no audio code; the branch adds explicit browser/device speech     | `src/client/learn/useCaptionSpeech.ts`; `src/client/learn/LessonCanvas.tsx` |
| Optional module quizzes are already implemented and keep typed answers local                   | `src/client/learn/ModuleQuiz.tsx`, `context/05-decisions.md:18`             |
| Lessons are saved locally and can be reopened                                                  | `src/server/storage/lesson-store.ts:12-18`                                  |

The animation, lesson explanation, and controls already exist. Step captions and browser/device speech are implemented on the feature branch. A checked C++ sample lesson and a voice/device check remain pending; the voice is not accepted for release until it is tried on the owner's device. The existing module quiz remains the practice step; this idea will not create a second quiz.

---

### 3. The hard part is not audio. It is aligning words to steps.

A step reveals nodes, groups, and edges. Its sentence must describe what the learner sees at that
point. Three ways to test this:

| Option                                  | How                                                       | Cost                                           | Quality                                        |
| --------------------------------------- | --------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| **A. Reviewed captions for one lesson** | Write one short sentence for each step in a sample lesson | Small; no schema change                        | Good for testing; requires manual work         |
| **B. Template from labels**             | Build sentences from node and edge labels                 | Small; no schema change                        | May sound repetitive or miss a step's purpose  |
| **C. Model-written captions**           | Add short captions to the saved lesson and its prompt     | Schema and prompt change; more output to check | Could fit, but must match the exact step order |

**Build choice:** use **C** with server validation. The model returns one short caption keyed to each existing diagram node id; the server rejects missing, duplicate, or unknown ids. The client follows its real `planBuild` order and looks up each caption by node id. Review the C++ example manually because schema validity cannot prove that a caption teaches the right thing.

Do not ask the model to invent ids, coordinates, or a separate step order. Do not create captions by splitting the general explanation.

---

### 4. Audio: three options, and the one that fits this project

| Option                | Cost                                       | Privacy                                                | Voice quality                       | Call                               |
| --------------------- | ------------------------------------------ | ------------------------------------------------------ | ----------------------------------- | ---------------------------------- |
| **Browser speech**    | No app dependency or provider integration  | Browser and operating system voice handling may differ | Depends on installed voice/language | Test before choosing               |
| **Hosted TTS**        | Provider integration and usage cost        | Sends lesson text to another service                   | Depends on provider                 | Requires a new product decision    |
| **Saved audio files** | Audio generation, storage, and update work | Files can stay local if generated and stored locally   | Consistent for each saved file      | Consider only for selected lessons |

The project is a local, single-user app with no cloud or provider SDKs
(`context/05-decisions.md:9-11`). Browser speech avoids adding a provider integration, but do not
claim every installed voice is local. Check the chosen browser and voice before making a privacy
promise. Hosted TTS needs a product decision first.

Before coding voice support, check whether the owner's browser has a usable voice for the lesson
language. This check has not been done.

Design rules:

- Start voice only after an explicit learner action. Keep it off by default.
- Keep the caption visible when voice is on or unavailable.
- Stop speech when the learner pauses, changes steps, replays, or leaves the lesson.
- Avoid announcing the same caption twice to screen readers.
- Check voice availability, language, and privacy on the supported browser and operating system.

---

### 5. What the smallest useful session looks like

- **Start:** the learner presses **Start guided lesson**. The diagram does not begin speaking or
  advancing on page load.
- **Each step:** the diagram reveals content, a short caption explains it, and optional voice reads
  that caption.
- **Controls:** Pause, Back, Next and Skip keep working; audio follows the same state machine.
- **End:** show a short recap and return the learner to the course. The existing optional module quiz provides practice.
- **Reduced motion:** show the complete diagram and captions. Do not auto-advance or start voice.
- **Leaving:** cancels the voice and stores nothing.

Nothing is saved about the session. No new storage, no new counters, no analytics.

---

### 6. Fit with decisions already made

| Decision                                      | Effect                                                                                 |
| --------------------------------------------- | -------------------------------------------------------------------------------------- |
| The app is local and has no cloud integration | Browser speech adds no provider integration; check how the selected voice handles text |
| No API keys or provider SDKs                  | Hosted TTS would change this decision                                                  |
| Reduced motion is respected                   | Keep voice off and avoid automatic playback                                            |
| Lessons are stored locally                    | Captions fit the lesson data; saved audio adds file and cleanup work                   |
| Optional module quizzes already exist         | Reuse them as the course practice step; do not duplicate them                          |

---

### 7. Open questions for the owner

1. **Tone:** narrate the explanation verbatim, or write a short walkthrough script ("first the browser
   asks…")? C makes this a prompt decision, and it is the difference between a lecture and a tour.
2. **Length of a session:** one topic or several topics? Current course limits allow up to 24 topics
   in total (`context/04-learn-feature.md:32-35`).
3. **Voice quality bar:** is the available browser voice good enough for a first version?
4. **Does anything get remembered?** Where a learner stopped, or how many sessions they finished,
   would need a new local file and a privacy line. The idea works without it.
5. **Language:** English only, matching the rest of the app, or does the narration need to follow the
   lesson's language later?

---

### 8. Risks

- **Voice availability and handling are unverified.** If there is no acceptable voice, keep captions
  and do not add hosted TTS without a decision.
- **Pacing.** The current 1.2-second interval may be too short for a spoken explanation. Playback
  must wait for the caption or the learner to advance.
- **Desync.** A step can reveal two things (a node and its arrow). Keep one sentence per step and the
  desync stays invisible; add two and it shows.
- **Accessibility regressions.** Double narration for screen-reader users, and autoplay that ignores
  reduced motion, are easy to ship by accident. Both must be covered by tests, not by care.
- **Market value is unverified.** The owner likes the idea, but no learner interviews or usage results
  show that it improves learning. Use the owner's C++ exam study and volunteer learners to test that.
  Paid customers are not required for this study.

---

### 9. First slice

1. Add validated generated captions to the versioned lesson reply and keep the old saved-lesson format readable.
2. Show objectives and the caption for the currently visible build step. Keep step movement under learner control and check the C++ example against trusted sources.
3. Reuse the existing module quiz for practice.
4. Test browser speech separately; add it only as an explicit, optional control if voice quality and accessibility are acceptable.

Do not add hosted voice, saved audio, module-wide autoplay, progress history, analytics, or a second quiz system in the first slice.

### 10. Provider check on 2026-11-27

- ElevenLabs shows a $1 first-month Starter offer, followed by $6 per month. Its API pricing page lists
  separate free character allowances and per-character prices. The API requires a secret key that
  must stay out of browser code. Sources: [plans](https://elevenlabs.io/pricing), [API pricing](https://elevenlabs.io/pricing/api), and [authentication](https://elevenlabs.io/docs/api-reference/authentication).
- Fish Audio's website Free plan and its API free model are different offers. The plan page says free
  web generations are for personal, non-commercial projects. The API pricing page lists a separate
  `s2.1-pro-free` model at zero price, with pay-as-you-go API access. Terms for that model still need
  review. Sources: [plans](https://fish.audio/plan/) and [API pricing](https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits).
- The [Kokoro-82M model card](https://huggingface.co/hexgrad/Kokoro-82M) lists Apache-2.0 weights, 82
  million parameters, 8 languages, and 54 voices. Its local setup and speed have not been tested in
  this app.

These checks do not change the current decision against API keys or provider SDKs. Start with a
browser or local voice test. Ask the owner before a hosted voice integration.

---

## Idea 2 — More expressive animated diagrams for complex lessons

Status: **planned.** The research plan starts with one OOP C++ example. No prototype or learner check
has been done.

### 1. The idea

The owner wants larger, more polished diagrams for lessons about complex systems. Motion should show
how the system changes, and each step should explain what the learner is seeing. This idea is about
the visual form. Captions and voice are tracked in Idea 1.

### 2. What already exists

| Claim                                                                                               | Evidence                                                                  |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Learn diagrams use the shared graph schema and are limited to 14 nodes and 20 edges                 | `src/shared/learn.ts:16-17,31-35`                                         |
| The lesson canvas is read-only and uses Excalidraw                                                  | `src/client/learn/LessonCanvas.tsx:1-3`, `context/04-learn-feature.md:84` |
| The build reveals nodes in dependency order, with edges appearing when both ends are shown          | `src/client/learn/build-steps.ts:17-50`                                   |
| The decision names Excalidraw as the editor; a Learn-only renderer would leave the editor unchanged | `context/05-decisions.md:12`, `src/client/learn/LessonCanvas.tsx:17-31`   |

### 3. Verdict and smallest useful proof

**Take, but prototype one lesson first.** A polished picture may help, and extra motion may distract.
The code does not show whether the current animation or a new visual improves understanding.

Choose one complex lesson. Compare its current diagram with a prototype that uses deliberate
transitions and short explanations. Ask target learners to explain the system flow after each version.
Keep Excalidraw for the editor. Do not replace the lesson renderer or expand the schema until the
prototype shows a clear benefit.

The owner can test this with the C++ exam topic and a few volunteer learners. The test should measure
correct explanations and transfer to a new example. It does not need a customer or market study.

### 4. Research leads for the visual and guided-step ideas

I confirmed two relevant research records by title and DOI: [Höffler and Leutner's 2007 meta-analysis
on instructional animation](https://doi.org/10.1016/j.learninstruc.2007.09.013) and [Mayer and
Chandler's 2001 study of learner interaction with multimedia](https://doi.org/10.1037/0022-0663.93.2.390).
The publisher pages did not expose their abstracts in this check, so this entry does not claim a
learning effect from either paper.

---

## Idea 3 — Reduce empty space while reading a lesson

Status: **proposed.** The blank area has not been measured in a running lesson.

### 1. The idea

The owner reports that the lesson page has too much empty white space while scrolling. Keep the
existing lesson information. Find the blank area and make the reading layout feel connected.

### 2. What already exists

| Claim                                                                          | Evidence                                                                       |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| The desktop lesson uses a two-column grid, aligned at the top                  | `src/client/learn/learn.css:29-34`                                             |
| The diagram canvas has a fixed height of 70vh and a 420px minimum              | `src/client/learn/learn.css:40-49`                                             |
| The right panel lays out its explanation, terms, and sources in a natural grid | `src/client/learn/learn.css:110-120`, `src/client/learn/LessonPanel.tsx:45-63` |
| The lesson stacks the diagram above the explanation on phones                  | `context/04-learn-feature.md:8`                                                |

The CSS does not stretch the right panel to match the canvas. The blank area could be around the
canvas, after the panel, or between lesson sections. The source alone cannot show which one the owner
sees.

### 3. Verdict and smallest useful proof

**Take, but inspect a real lesson before changing the layout.** Do not add filler to occupy space.
Check one short and one long lesson while scrolling on desktop and phone. Record where the gap appears.
Then make one layout change and confirm that the lesson text, diagram, and sources still read in a
clear order.

---

## Idea 4 — Make Learn the main product path

Status: **planned.** The owner approved this direction. The feature branch makes Learn the home route and gives Drawings its own route; review and merge are pending.

### 1. The idea

Make Learn the first place a learner sees. Put it first in the navigation and make it the root page.
Keep Drawings available as a supporting tool. Do not delete existing drawings or change their ids.

### 2. What already exists

| Claim                                                                            | Evidence                                                     |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Before this feature branch, the root route opened the drawing list.              | `src/client/App.tsx`; `src/client/lib/route.ts`              |
| Before this feature branch, Drawings came before Learn in the shared navigation. | `src/client/nav/PageHeader.tsx`                              |
| Learn already has course, lesson, and outline pages.                             | `src/client/App.tsx:31-42`; `src/client/learn/LearnPage.tsx` |

### 3. Verdict and smallest proof

**Take.** The owner asked to make the app serve learning first. Start by putting Learn first and
opening it at the root route. Give the drawing list an explicit route such as `#/drawings`. Keep
existing diagram and architecture links valid. Check every back link before changing the default.

---

## Idea 5 — Download lesson notes and diagram images

Status: **planned.** Local export helpers and controls are implemented on the feature branch; review and merge are pending. Browser print readability has not been checked, and there is no PDF export.

### 1. The idea

Let the learner save notes and the diagram from the lesson. The files should work offline and match
the lesson on screen.

### 2. What already exists

| Claim                                                                           | Evidence                                                                                                      |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| A lesson already has an explanation, key terms, sources, and a diagram.         | `src/shared/learn.ts:45-54`                                                                                   |
| The editor exports PNG, SVG, and Excalidraw JSON.                               | `src/client/editor/export.ts:8,66-74`                                                                         |
| The feature branch adds Markdown notes plus full-diagram SVG and PNG downloads. | `src/client/learn/lesson-exports.ts`; `src/client/learn/LessonPanel.tsx`; `src/client/learn/LessonCanvas.tsx` |

### 3. Verdict and smallest proof

**Take.** Generate Markdown from the saved lesson. Export the visible diagram as SVG and PNG using the
existing export path where it fits. Test whether learners also need a print-ready PDF before adding a
separate PDF generator. Do not make a second AI request for the notes.

---

## Idea 6 — Add a practice and progress loop

Status: **shipped for the core practice loop.** The app already has optional module quizzes with local answers and aggregate self-ratings.

### 1. The idea

Use prediction, recall, application, and feedback to make learning active. Keep practice low-pressure and local. The core module-level practice feature already exists; the current build should connect guided lessons to it instead of adding a second quiz system.

### 2. What already exists

| Claim                                                                                           | Evidence                                                    |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| A learner can open a module quiz, draft answers locally, reveal a sample answer, and self-rate. | `src/client/learn/ModuleQuiz.tsx`                           |
| The API saves only aggregate attempt and self-rating counts, not typed answers.                 | `src/server/routes/learn-courses.ts`, `src/shared/learn.ts` |
| Course progress stores the last topic opened.                                                   | `src/shared/learn.ts`                                       |

### 3. Verdict and next step

**Already exists.** Keep the current quiz as the course practice step. The guided lesson should help learners reach the relevant module quiz. Do not add another per-lesson question model, answer storage, streak, leaderboard, or points system unless later learning evidence shows a clear gap.

---

## Idea 7 — Connect architecture maps to guided lessons

Status: **planned.** The owner approved proceeding with the hybrid learning-first plan. The feature branch adds a local guide from a selected map node; a general "How to read a code map" lesson remains future work.

### 1. The idea

Keep Architecture as a map workspace, and make Learn the place to study architecture. The first
branch slice lets a learner open one selected map component or package in a guided lesson. An AI-built
architecture course and a general map-reading lesson remain deferred.

### 2. What already exists

| Claim                                                                                | Evidence                          |
| ------------------------------------------------------------------------------------ | --------------------------------- |
| Learn and Architecture are separate tabs by decision.                                | `context/05-decisions.md:15`      |
| Architecture maps store folder and package nodes, members, groups, and import links. | `src/shared/arch-model.ts:1-52`   |
| AI review is built from map metadata and computed findings.                          | `src/server/arch/review.ts:34-65` |

### 3. Verdict and smallest proof

**Take the hybrid.** Keep the Architecture map workspace for browsing and inspecting code structure. Make Learn the primary learning path and provide an explicit action to open a selected map component or package as a guided lesson. The implemented first slice is deterministic and local: it does not send map data to an AI provider. The AI-guided variant and a general **How to read a code map** lesson are deferred follow-ups; they need a separate product and privacy review before implementation.

The code must still keep the metadata boundary narrow and visible. A map is supplied only when the learner chooses it; never read source files as lesson context.

### 4. Privacy boundary

Start with labels, counts, dependency links, and checked findings. Do not send source file contents,
absolute paths, or credentials. A folder name and an import link do not prove what the code does.

---

## Idea 8 — Version teaching instructions and evaluate lesson quality

Status: **planned.** The new plan includes a small quality harness. No harness code exists yet.

### 1. The idea

Give the learning provider clear, versioned instructions for outlining courses, teaching a lesson,
building a visual, writing practice questions, and explaining architecture maps. Check the result
against a fixed set of topics and a human review sheet.

### 2. What already exists

| Claim                                                                                                  | Evidence                           |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| The lesson prompt asks for a beginner explanation, sources, and a diagram.                             | `src/server/learn/lesson.ts:14-25` |
| The output schema validates lesson fields and limits diagram size.                                     | `src/shared/learn.ts:31-54`        |
| Source links are checked before the lesson is saved.                                                   | `src/server/learn/lesson.ts:42-62` |
| Version 2 lessons include objectives and step captions; the lesson contract has no practice questions. | `src/shared/learn.ts:113-120`      |

### 3. Verdict and smallest proof

**Take.** Keep prompt instructions separate by teaching job and keep learner input marked as data.
Create a small set of C++ OOP examples with checked reference answers. Test facts, level, order, diagram
alignment, and sources. Use automated schema checks and human review. Do not trust an AI judge as the
only quality check.
