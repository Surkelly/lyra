---
name: oneshot-prompt-qa
description: >-
  Write, tighten, and QA/QC "one-shot" build prompts — a single self-contained
  prompt that asks a model to build a whole app, game, 3D scene, site, or tool in
  one turn (no back-and-forth). Use this skill whenever the user wants to generate
  a one-shot / single-prompt / "build the whole thing at once" prompt, wants their
  existing build prompt reviewed or made spec-complete before they run it, or
  wants to QA/QC, grade, score, or compare the output(s) a one-shot prompt
  produced — including head-to-head bake-offs of the same build across models
  (e.g. Kimi K3 vs Fable 5 vs GPT-5.6), logging cost, tokens, and time. Trigger
  even when the user just says "make me a prompt to one-shot X", "is this prompt
  good enough to one-shot?", "review what the model built", or "which of these
  builds is better and which is the best value?". Based on the aiformortals.co
  same-app model bake-off methodology.
---

# One-Shot Prompt QA/QC

## What a "one-shot" prompt is and why it's hard

A one-shot prompt asks a model to build a complete, runnable thing — an app, a
game, a 3D scene, a site, a CLI — from a **single message**, with no follow-up
clarification. Whatever the model isn't told, it guesses, drawing on the *average*
of everything it has seen — which is why "make it look nice" yields generic output
and an under-specified prompt produces a plausible-but-wrong build you don't catch
until you run it. The entire quality ceiling is set before the model writes a
line.

This skill is based on the aiformortals.co bake-off that handed identical one-shot
prompts to Kimi K3, Fable 5, and GPT-5.6 to build ambitious showpieces, then
logged the real cost and time for each. It does two jobs — usually the user wants
one; figure out which:

- **Generate / tighten** a one-shot prompt so the spec pins the quality bar hard
  enough that a capable model builds it right without asking questions. See
  [Generating a one-shot prompt](#generating-a-one-shot-prompt).
- **QA/QC** the output(s) — grade one build against the bar the prompt set, or run
  a head-to-head bake-off across models weighing quality against cost and time.
  See [QA/QC an output](#qaqc-an-output).

If the intent is ambiguous ("help me with my prompt"), ask which one — the two
paths barely overlap.

## The core idea: the quality bar is written twice

The single most important move in this skill: **the bar you set in the prompt and
the checklist you QA against are the same list, read twice.** Every named
requirement and forbidden failure you put in the prompt becomes a pass/fail item
afterward. If you can't say how you'd verify a requirement, it's too vague for the
prompt — sharpen it until it's checkable. That's what keeps the two halves honest,
and why they live in one skill.

The article's prompts push this further than most: they don't request "realistic
water," they name the *techniques* ("FFT/Tessendorf spectrum, Fresnel, SSR"), pin
concrete *numbers* ("23.999/24.000 fps", exact hex), name the *failure to avoid*
("a stick figure is a fail"), and bake the *QA loop into the prompt itself*
("render it, screenshot your output, inspect it, fix it, go again — minimum three
passes"). That style is the point of this skill.

---

## Generating a one-shot prompt

Goal: a prompt so complete the model never needs to ask a question, with the
quality bar pinned as concretely as the article's do. Work through the sections in
`references/prompt-anatomy.md` — it's the real structure distilled from the
bake-off, with worked examples and a pre-flight checklist. The load-bearing pieces:

1. **Title + framing paragraph** — what it is, and the quality bar stated as a
   *concrete comparison* ("has to look like a 2026 AAA game — not a tech demo"),
   not adjectives. A vague bar is the #1 cause of generic output.
2. **Role** — cast the model as the expert who'd build this ("you are a
   world-class real-time graphics engineer"). Cheap, and it shifts the output.
3. **Stack + build-vs-reuse line** — pin the stack, and draw the line between what
   the model must build from scratch and what libraries it may reuse for
   "plumbing." Both halves.
4. **The single most important thing** — name the one requirement it lives or dies
   on, and **name the specific prior failure to forbid** ("that cannot happen
   again"). The forbidden anti-example does more than any positive instruction.
5. **Quality bar, sectioned by element** — under each element, name-check the
   required techniques and give concrete numbers/verbatim data. Named techniques
   are verifiable; adjectives aren't.
6. **Feel & interactivity** — controls, camera, HUD as specific behaviors.
7. **Design system** (visual builds) — palette (exact hex), type, motion, copy
   rules, and *banned patterns* ("no glassmorphism, no stock imagery").
8. **Runtime handling** — the robustness block: capability detection + graceful
   message, loading/failure states, resize, reduced-motion, perf safeguards.
9. **Standards & iteration** — the **self-review loop** (build → screenshot →
   inspect against the bar → fix → repeat N passes) and the **anti-cheat clause**
   ("no placeholders, no invented APIs, no console errors, no hidden fallback
   rendering").
10. **Deliverable** — exact file shape and run instructions.

Use `assets/prompt-template.md` as the fill-in skeleton. Fill every section from
what the user told you; where they were silent on something that matters, either
ask or invent a plausible specific and state it in the prompt (the article invents
authentic-sounding data — "Rem: 00:42", "35.5V/3.2A" — rather than leaving fields
blank, because specificity is what makes output read real).

**Before handing it over, self-check** against the pre-flight checklist in
`references/prompt-anatomy.md`. The four misses that most degrade a one-shot: a
vague quality bar, no forbidden-failure anchor, no self-review loop, no run
instructions.

---

## QA/QC an output

Goal: an honest, evidence-backed verdict on whether a build clears the bar its
prompt set and actually runs — plus the cost/time ledger the article treats as
first-class. QC is "does it run and work?"; QA is "does it clear the bar?".

### Inputs you need first
- The **spec** — ideally the original prompt (its named requirements and forbidden
  failures are your checklist). No written prompt? Reconstruct the intended bar
  with the user first; you can't grade against nothing.
- The **build(s)** — the code/files produced. For a bake-off, all builds of the
  same prompt.
- The **ledger** — input/output tokens, dollar cost, and wall-clock time per
  build, if known. Log these first (`references/qa-rubric.md`, Step 0).

### Process
1. **Log the ledger.** Cost and time are decision data, not trivia — a build 4–15×
   cheaper and nearly as good is often the right pick.
2. **Static pass — read the code.** Spec adherence (right stack, build-vs-reuse
   line honored, constraints kept), correctness bugs, security foot-guns
   (hardcoded secrets, unescaped input → XSS), and the honesty checks
   (placeholders, invented APIs, hidden fallback rendering, stubbed TODOs).
3. **Dynamic pass — actually run it.** Non-negotiable and the step most reviews
   skip. Build, launch, exercise it (play the game to a win, scrub the scroll,
   drive the controls). Use the `run` skill or a sandbox. If you genuinely can't
   execute it, say so and mark run-dependent items **UNVERIFIED** — never "pass."
   A build that reads clean but crashes on start is a fail, and only running finds
   it.
4. **Walk the bar.** Go down the prompt's named requirements and forbidden
   failures. Each gets **pass / fail / unverified** with one line of evidence
   (file:line, observed behavior, console error, screenshot). No evidence = not
   graded.
5. **Score the rubric** in `references/qa-rubric.md` — eight dimensions weighted
   toward runs, plays, and clears-the-bar.
6. **Report** using `assets/qa-scorecard.md`: verdict + ledger + top three fixes
   first, then the scorecard, then the bar-by-bar evidence. Cite locations —
   "looks buggy" helps no one; "`app.js:42` mutates state during render, list
   never updates" does.

### Comparing multiple builds (the bake-off)
When several models built the same prompt (the aiformortals same-app format):
score **each build independently against the bar first** — never relative to the
others, or the weakest drags your standard down. Then build the comparison table
(`references/qa-rubric.md`), one row per build with scores **plus cost/tokens/
time**. Call the **raw-quality winner and the value winner** — the article's whole
thesis is that the cheap open model held up at a fraction of the price, so quality-
per-dollar is a real verdict. Explain in one paragraph what specifically separated
them (the element one nailed and the others blobbed, the crash the others had),
not just the totals.

---

## Reference files
- `references/prompt-anatomy.md` — the ten prompt sections in depth, with the
  article's real techniques, examples, and the pre-flight checklist. Read when
  generating or tightening a prompt.
- `references/qa-rubric.md` — the ledger, the weighted 8-dimension rubric, verdict
  bands, and the bake-off comparison format. Read when QA/QC-ing output.
- `assets/prompt-template.md` — fill-in skeleton for a one-shot build prompt.
- `assets/qa-scorecard.md` — blank scorecard/report with the cost/time ledger.
