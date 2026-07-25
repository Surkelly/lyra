# Anatomy of a one-shot build prompt

A one-shot prompt succeeds or fails on completeness. The model will fill every
gap you leave with a guess, and its guesses are drawn from the average of
everything it has seen — which is why under-specified prompts produce generic,
subtly-wrong builds. Each section below closes a specific class of guess.

Order the sections roughly as listed; models weight early context heavily, so
put the objective and stack first.

## Table of contents
1. Objective
2. Tech stack
3. Core features
4. Data & state
5. UI / UX
6. Constraints
7. Acceptance criteria
8. Output & run
9. Pre-flight checklist
10. Worked example (before → after)

---

## 1. Objective
One or two sentences: what the thing is, and who uses it. This is the anchor the
model resolves ambiguity against — a "budget tracker for one person" and a
"budget tracker for a finance team" diverge on almost every later decision.

- **Weak:** "Build a note-taking app."
- **Strong:** "Build a single-user, local-first note-taking app for quickly
  capturing and searching short text notes during meetings."

## 2. Tech stack
Pin it. Name the language, framework, styling approach, and storage, and state
explicitly whether there's a server or it's entirely client-side. "A modern web
app" is the number-one cause of two models producing completely different
architectures for the same request.

Include: language + version if it matters · framework (or "vanilla, no
framework") · styling (Tailwind / plain CSS / component lib) · storage
(in-memory / localStorage / SQLite / Postgres) · backend (none / Node+Express /
etc.) · allowed dependencies.

- **Weak:** "Use whatever's best."
- **Strong:** "Vanilla HTML/CSS/JS in a single `index.html`, no build step, no
  external dependencies, no backend. Persist to `localStorage`."

## 3. Core features
Enumerate them as a list, and **prioritize**: mark each **[must]** or
**[nice]**. Prioritization does two things — it tells the model where to spend a
limited effort budget, and it tells *you*, at QA time, what was optional. A flat
undifferentiated list gets built with flat undifferentiated effort.

Keep each feature to one testable behavior. If a "feature" needs a paragraph,
it's several features.

```
- [must] Add a note with a title and body.
- [must] Full-text search across all notes, filtering live as you type.
- [must] Delete a note with a confirm step.
- [nice] Tag notes and filter by tag.
- [nice] Dark mode toggle, remembered across reloads.
```

## 4. Data & state
Describe the entities, their fields (with types), and relationships. Say where
state lives and whether it survives a reload. Ambiguity here produces builds
that work in the demo and lose data on refresh.

```
Note: { id: string, title: string, body: string, tags: string[],
        createdAt: ISO timestamp }
State persists to localStorage; survives reload. No multi-device sync.
```

## 5. UI / UX
The difference between a generic build and a good-looking one lives here.
Specify: the screens or main layout, the key interactions, the visual style
(reference a vibe or a real product if useful), and — the commonly forgotten
part — **empty, loading, and error states**. "Show something helpful when there
are zero notes" is a requirement, not a detail.

- **Weak:** "Make it look nice."
- **Strong:** "Two-pane layout: note list on the left, editor on the right.
  Clean and minimal, plenty of whitespace, system font. Empty state: centered
  'No notes yet — press N to create one.' Must be usable on mobile (single pane,
  list collapses)."

## 6. Constraints
The guardrails that keep the build runnable in your context. Common ones:

- Single file vs. multi-file project.
- Dependencies: none / only these / anything on npm.
- Must run offline · must need **no API keys or secrets** · no network calls.
- Performance/size budget (e.g. "handles 10k notes without lag").
- Accessibility floor (keyboard-navigable, labelled inputs).
- Browser/runtime targets.

These matter doubly for one-shots because you often want to run the output
immediately — a build that needs a paid API key you don't have is dead on
arrival.

## 7. Acceptance criteria
The heart of the method. A checklist of **observable, testable** statements that
define "done." Write them as things you could hand to someone else to verify
without explanation. If you can't phrase a requirement as something checkable,
it's still too vague — sharpen it.

This section is what most people omit, and it's the one that most reliably
raises one-shot quality, because it forces the spec to be concrete and it hands
the model an explicit target. It becomes your QA checklist verbatim.

```
- Loads with no console errors.
- Adding a note with an empty title shows an inline error and does not save.
- Search for a term present in a note's body surfaces that note; clearing the
  box restores the full list.
- Deleting a note asks for confirmation; cancelling keeps the note.
- Reloading the page preserves all notes.
- Keyboard: "N" focuses a new note; "/" focuses search.
```

## 8. Output & run
State the deliverable shape (file layout) and the exact steps to run or build
it. This turns "does it run?" from a judgment call into a definite check, and
stops the model from delivering a fragment that assumes scaffolding you don't
have.

```
Deliver a single self-contained index.html. To run: open index.html in a
browser — no server, no build.
```
or
```
Deliver a project: /src, package.json, README. To run:
`npm install && npm run dev`, open http://localhost:5173.
```

---

## 9. Pre-flight checklist
Before handing a one-shot prompt over, confirm:

- [ ] Objective names what it is **and** who it's for.
- [ ] Stack is pinned — language, framework, styling, storage, backend-or-not.
- [ ] Features are enumerated **and** prioritized (must vs nice).
- [ ] Data model and persistence behavior are stated.
- [ ] UI covers layout, style, and empty/loading/error states.
- [ ] Constraints keep it runnable (deps, no-secrets, offline as needed).
- [ ] There is a real acceptance-criteria checklist (not zero, not one).
- [ ] Run/build instructions are exact.
- [ ] Every silent gap has a stated default in the prompt, or was asked about.

The four misses that cause most one-shot failures: **no stack, unprioritized
features, no acceptance criteria, no run instructions.** If you fix nothing
else, fix those.

---

## 10. Worked example (before → after)

**Before (typical one-liner):**
> Build me a pomodoro timer app.

A model will guess the stack, the durations, whether it persists, what it looks
like, and whether long-breaks exist — five coin-flips before it starts.

**After (one-shot-ready):**
> **Objective:** A single-user pomodoro timer for focused work sessions, used in
> the browser on desktop.
>
> **Stack:** Single `index.html`, vanilla JS, plain CSS, no dependencies, no
> backend. Persist settings to localStorage.
>
> **Features:**
> - [must] Start/pause/reset a 25-minute work timer with a large countdown.
> - [must] Auto-switch to a 5-minute break when work completes; after 4 work
>   sessions, a 15-minute long break.
> - [must] Audible + visual cue at each transition.
> - [must] Editable work/break/long-break durations, remembered across reloads.
> - [nice] Session counter for the day.
>
> **Data/state:** `settings { work, break, longBreak, sessionsBeforeLong }` in
> localStorage. Current timer state is in-memory (resets on reload is fine).
>
> **UI/UX:** Centered layout, giant mono countdown, three buttons (start/pause,
> reset, skip). Color shifts by mode (work = warm, break = cool). Settings behind
> a gear icon. Works on mobile.
>
> **Constraints:** Runs offline, no API keys, no build step. Timer must stay
> accurate if the tab is backgrounded.
>
> **Acceptance criteria:**
> - Loads with no console errors.
> - Start counts down from 25:00; pause holds the value; reset returns to 25:00.
> - On reaching 0:00 in work mode, it plays a sound and switches to a 5:00 break.
> - Changing work duration to 20 and reloading keeps it at 20.
> - Backgrounding the tab for a minute and returning shows roughly the correct
>   remaining time (no large drift).
>
> **Output/run:** One `index.html`; open it in a browser to run.

Every earlier coin-flip is now pinned, and the acceptance criteria are ready to
become the QA checklist.
