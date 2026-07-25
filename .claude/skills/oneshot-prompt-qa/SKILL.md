---
name: oneshot-prompt-qa
description: >-
  Write, tighten, and QA/QC "one-shot" build prompts — a single self-contained
  prompt that asks a model to build a whole app, game, tool, or feature in one
  turn (no back-and-forth). Use this skill whenever the user wants to
  generate a one-shot / single-prompt / "build the whole thing at once" prompt,
  wants their existing build prompt reviewed or made more spec-complete before
  they run it, or wants to QA/QC, grade, score, or compare the output(s) that a
  one-shot prompt produced — including head-to-head comparisons of the same app
  built by different models (e.g. Kimi vs Fable vs GPT). Trigger even when the
  user just says "make me a prompt to build X", "is this prompt good enough to
  one-shot?", "review what the model built", or "which of these two builds is
  better?". Inspired by the aiformortals.co same-app model bake-off methodology.
---

# One-Shot Prompt QA/QC

## What a "one-shot" prompt is and why it's hard

A one-shot prompt asks a model to build a complete, runnable thing — an app, a
game, a dashboard, a CLI, a landing page — from a **single message**, with no
follow-up clarification. Whatever the model doesn't know, it guesses. So the
entire quality ceiling is set before the model writes a line: an
under-specified prompt produces a plausible-but-wrong build, and you don't find
out until you run it.

This skill does two jobs. They're separate, and the user usually wants one or
the other — figure out which:

- **Generate / tighten** a one-shot prompt so the spec is complete enough that
  a capable model can build it correctly without asking questions. See
  [Generating a one-shot prompt](#generating-a-one-shot-prompt).
- **QA/QC** the output a one-shot prompt produced — grade one build against the
  spec, or compare several builds of the same spec head-to-head. See
  [QA/QC an output](#qaqc-an-output).

If the user's intent is ambiguous ("help me with my prompt"), ask which one
before diving in — the two paths barely overlap.

## The core idea: acceptance criteria are the bridge

The single most important move in this skill is that **the prompt you write and
the QA you run are the same list, read twice.** Every feature and constraint
you put in the prompt becomes a checkbox you test afterward. If you can't state
how you'd verify a requirement, it's too vague to put in the prompt — sharpen
it until it's testable. This is what keeps the two halves of the skill honest
and is the reason both live in one skill.

---

## Generating a one-shot prompt

Goal: a prompt so complete the model never needs to ask a question, yet lean
enough that it doesn't drown the model in boilerplate. Work through the eight
sections below with the user. You don't need a section if it genuinely doesn't
apply, but say so out loud rather than skipping silently — a missing stack or
missing acceptance criteria is the usual reason a one-shot build goes wrong.

Read `references/prompt-anatomy.md` for the full treatment of each section with
worked examples. The short version:

1. **Objective** — one or two sentences: what it is and who it's for. Anchors
   every ambiguous decision the model will otherwise make randomly.
2. **Tech stack** — pinned and explicit: language, framework, styling, storage,
   and crucially whether there's a backend or it's all client-side. "Modern web
   app" is the single biggest source of divergent builds; name the stack.
3. **Core features** — enumerated and prioritized. Split **must-have** from
   **nice-to-have** so the model spends its effort where it matters and you know
   what's optional when you grade.
4. **Data & state** — the entities, their fields, and how they relate; where
   state lives and whether it persists across reload.
5. **UI / UX** — screens/layout, key interactions, visual style, empty and
   loading states, responsive behavior. Vague here = generic-looking output.
6. **Constraints** — the guardrails: single file vs. project, dependencies
   allowed or not, must run offline / with no API keys, performance or size
   limits, accessibility floor.
7. **Acceptance criteria** — a checklist of observable, testable statements
   ("adding a task with an empty title shows an inline error and doesn't
   submit"). This is the section people skip and the one that makes or breaks a
   one-shot. It doubles as your QA checklist.
8. **Output & run** — deliverable shape (file layout), and exact run/build
   instructions so "does it run?" has a definite answer.

Use `assets/prompt-template.md` as the fill-in skeleton. Fill every section from
what the user told you; where they were silent on something that matters, either
ask or state the sensible default you're assuming inline in the prompt (e.g.
"Assume no login; single local user") so the model doesn't invent its own.

**Before handing the prompt over, self-check it** against
`references/prompt-anatomy.md`'s checklist — the most common misses are: no
stack pinned, features not prioritized, zero acceptance criteria, and no run
instructions. Fixing those four resolves most one-shot failures.

---

## QA/QC an output

Goal: an honest, evidence-backed verdict on whether a build meets its spec and
actually works — not a vibe. QC is "does it run and is it correct?"; QA is "does
it match what was asked?". You need both.

### Inputs you need first

- The **spec** — ideally the original prompt (its acceptance criteria are your
  test list). If there's no written prompt, reconstruct the intended
  requirements with the user first; you can't grade against nothing.
- The **build(s)** — the code/files produced. For a comparison, all builds of
  the same spec.

### Process

1. **Static pass — read the code.** Check spec adherence (right stack, features
   present, constraints honored), obvious correctness bugs, security foot-guns
   (hardcoded secrets, unescaped user input → XSS, injection), and scope
   discipline (did it invent features or over-build?).
2. **Dynamic pass — actually run it.** This is non-negotiable and the step most
   reviews skip. Install/build, launch, and exercise it. If you can run it in
   this environment, do — use the `run` skill or a sandbox. If you genuinely
   can't execute it, say so explicitly and mark run-dependent criteria
   **UNVERIFIED**, never "pass". A build that reads correctly but crashes on
   start is a fail, and only running finds that.
3. **Walk the acceptance criteria.** Go down the checklist from the prompt. Each
   item gets **pass / fail / unverified** with a one-line piece of evidence (the
   line number, the behavior you saw, the error). No evidence = not graded.
4. **Score the rubric.** Rate each dimension in `references/qa-rubric.md`
   (runs, completeness, correctness, spec-adherence, UI/UX, robustness, code
   quality, scope). Weight toward "runs" and "correctness" — a pretty build that
   doesn't work loses to a plain one that does.
5. **Report** using `assets/qa-scorecard.md`. Lead with the verdict and the
   top three things to fix, then the filled scorecard, then the
   criteria-by-criteria evidence. Be specific and cite locations — "looks buggy"
   helps no one; "`app.js:42` mutates state during render, list doesn't update"
   does.

### Comparing multiple builds (the bake-off)

When several models built the same spec (the aiformortals same-app format),
score **each build independently against the same rubric first** — don't grade
relatively, or the weakest build drags your standards down. Then produce a
comparison table: one row per build, one column per rubric dimension, plus
totals and **cost/speed if known** (a build that's 5× cheaper and 90% as good is
often the right pick). Call a winner and say *why* in one paragraph, naming the
specific things that separated it — not just the total. Read
`references/qa-rubric.md` for the comparison table format and weighting.

---

## Reference files

- `references/prompt-anatomy.md` — the eight sections in depth, with good/bad
  examples and the pre-flight checklist. Read when generating or tightening a
  prompt.
- `references/qa-rubric.md` — the scoring rubric, weights, verdict bands, and
  the multi-build comparison format. Read when QA/QC-ing output.
- `assets/prompt-template.md` — fill-in skeleton for a one-shot build prompt.
- `assets/qa-scorecard.md` — blank scorecard/report to fill in during QA.
