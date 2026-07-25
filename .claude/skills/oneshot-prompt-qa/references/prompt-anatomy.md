# Anatomy of a one-shot build prompt

Distilled from the aiformortals.co same-app bake-off, where identical one-shot
prompts were handed to Kimi K3, Fable 5, and GPT-5.6 to build ambitious
showpieces (a WebGPU whirlpool, a photoreal 3D product site, a playable game).
The prompts that produced the best builds share a very specific shape. This file
is that shape.

A one-shot prompt succeeds or fails on completeness and on how hard it pins the
quality bar. The model fills every gap with the *average* of what it has seen, so
"make it look nice" yields generic output; the winning prompts leave almost
nothing to the average. Each section below closes a specific class of guess.

## Table of contents
1. Title + framing paragraph
2. Role assignment
3. Stack + the build-vs-reuse ground rule
4. The single most important thing (+ name the prior failure)
5. Quality bar, sectioned by element, with name-checked requirements
6. Feel & interactivity
7. Design system (for anything visual)
8. Runtime handling
9. Standards & iteration — the self-review loop + anti-cheat clause
10. Deliverable
11. Pre-flight checklist

Not every build needs all ten (a CLI tool has no "design system"), but sections
1–4 and 8–10 are load-bearing for essentially any ambitious one-shot. Say
"N/A — <reason>" for a section you drop, so it reads as a decision.

---

## 1. Title + framing paragraph
Open with a titled framing paragraph: what it is, who/what it's for, and — this
is the part people omit — **the quality bar stated as a comparison.** The article
prompts don't say "good graphics"; they say *"It has to look like a 2026 AAA
video game — real dynamic lighting, real materials, real depth — not a tech
demo."* A concrete external reference ("AAA game," "a photograph of the real
camera," "award-worthy") gives the model a target it can actually aim at.

Also state the top-level constraint here if it defines the whole build, e.g.
*"Everything is generated in code."*

## 2. Role assignment
One line casting the model as the expert who'd build this: *"You are a
world-class real-time graphics engineer working in the browser."* / *"...creative
front-end + real-time 3D engineer."* / *"...graphics engineer AND game
developer."* It's cheap and it measurably shifts the model toward
domain-appropriate patterns and vocabulary.

## 3. Stack + the build-vs-reuse ground rule
Pin the stack explicitly — language, framework, module system, build step or
not, storage, backend-or-not. "A modern web app" is the single biggest source of
divergent builds; the article prompts are surgical: *"WebGPU via Three.js
(WebGPURenderer + TSL), native ES modules, no build step."*

Then the technique most one-shot prompts miss — **draw the line between what the
model must build from scratch and what it may reuse.** The article calls this out
every time:

> build ALL geometry and ALL materials procedurally, in code — no pre-made 3D
> model files, no downloaded textures, no HDRIs. You MAY use Three.js addons and
> open-source *libraries* for simulation, physics, and post-processing... The
> point is that libraries are for the hard rendering/physics plumbing, not for
> the content.

Without this line the model either reinvents plumbing it should reuse, or reaches
for a prefab that trivializes the actual thing you're testing. State both halves:
what's yours to build, what's fair game to import.

## 4. The single most important thing (+ name the prior failure)
Name the one requirement the whole build lives or dies on, in its own callout —
and, powerfully, **name the specific failure mode you've seen before and forbid
it.** From the whirlpool prompt:

> The last version failed in one specific way: the ocean was okay, but **the ship
> read as a flat, dimensionless blob and the figure looked like a stick figure.**
> That cannot happen again... **stick-figure or featureless-blob is a fail.**

Naming the concrete anti-example does far more than a positive instruction. The
model knows exactly what "bad" looks like and steers around it. Every article
prompt has this: "a stick-figure or featureless blob is a fail," "if it reads
like a gray box... fix it."

## 5. Quality bar, sectioned by element, with name-checked requirements
Break the build into its elements (ocean / whirlpool / ship / figures / lighting;
or body / lens / magazine / screen), and under each, **name-check the specific
techniques and give concrete specs.** The article's phrase is *"Name-check every
one of these; all required."* Two things make this section work:

- **Named techniques, not adjectives.** Not "realistic water" but "FFT/Tessendorf
  spectrum, multi-cascade, derive normals and the Jacobian for foam, Fresnel
  reflectance, subsurface scattering, SSR." Named techniques are verifiable and
  leave no room for the model to hand-wave.
- **Concrete numbers and verbatim data.** "film runs ~5.6 feet/sec at 24fps,"
  "frame rate 23.999 / 24.000 fps," "Rem: 00:42," "35.5V / 3.2A," exact hex
  colors. Specific data is what pushes output from "generic prop" to "reads
  real." Invent plausible specifics rather than leaving fields blank.

This section is the spec's spine. It's also the source of your QA checklist —
every named requirement becomes a pass/fail item afterward.

## 6. Feel & interactivity
How it behaves and plays: controls, camera, input, HUD, the moment-to-moment
experience. Be specific about interaction, not just presence: *"press-and-hold to
heat + aim, release to thrust; a subtle heat gauge; camera pushes in on the eye
with shake on impact and a brief slow-mo on the hit."* Include a live **FPS
readout** and difficulty/assist toggles where relevant — the article asks for
these every time.

## 7. Design system (for anything visual)
A compact block that removes taste-guesswork:
- **Palette** with exact hex (e.g. `#0a0a0a` near-black, `#f4f1ea` bone,
  `#e8a33d` film-amber accent).
- **Type** — display face character + body face + scale contrast.
- **Motion** — easing, inertia, what maps to scroll.
- **Copy rules** — voice and what to avoid (*"factual and plainly stated. No
  marketing adjectives, no jokes."*).
- **Banned patterns** — *"No generic cards, stock imagery, or glassmorphism."*
  Naming clichés to avoid is as useful as naming what to do.

## 8. Runtime handling
The robustness block, required in every article prompt. Standard contents:
capability detection with a graceful message (WebGPU/WebGL), loading and failure
states, resize, touch + keyboard, capped DPR, hidden-tab pause,
`prefers-reduced-motion`, accessibility, and performance safeguards (LOD /
throttling to hold frame rate). This is what separates a demo that works only on
the author's machine from something that survives a real visitor.

## 9. Standards & iteration — the self-review loop + anti-cheat clause
The article's signature move, and the heart of QA/QC being *built into the
prompt.* Tell the model to check its own work before declaring done:

> **Do not consider it done until every element clears the bar.** After you build
> it, **render it, screenshot your own output, and inspect it** — [the specific
> elements]. If [the specific failure], **fix it and go again.** Do a minimum of
> **three full self-review-and-improve passes**, more if it's not there yet.

Two ingredients: (a) restate the pass condition ("every element clears the bar"),
and (b) demand actual self-inspection of rendered output, not just re-reading
code — screenshot, look, compare to the bar, iterate N times.

Then the **anti-cheat clause**, verbatim from the article and worth keeping
near-verbatim: *"No placeholders, no invented APIs, no console errors, no hidden
fallback rendering."* This closes the escape hatches models use to *look* done —
stubbing a function, inventing a library call, silently degrading to a simpler
renderer.

## 10. Deliverable
State the exact shape and how to run it: *"Complete, directly runnable code
(index.html + JS modules, and any pinned library imports) plus brief launch
instructions."* This turns "does it run?" from a judgment call into a definite
check, and stops the model shipping a fragment that assumes scaffolding you don't
have.

---

## 11. Pre-flight checklist
Before handing the prompt over, confirm:

- [ ] Framing paragraph states the quality bar **as a concrete comparison**.
- [ ] A role is assigned.
- [ ] Stack is pinned **and** the build-vs-reuse line is drawn.
- [ ] The single most important thing is named, **with a forbidden failure mode**.
- [ ] The quality bar is sectioned by element, with **named techniques + concrete
      numbers**, not adjectives.
- [ ] Interactivity/controls are specific behaviors, not just features.
- [ ] (Visual builds) design system: palette, type, motion, copy rules, banned
      patterns.
- [ ] Runtime-handling block present.
- [ ] Self-review loop (screenshot + inspect + N passes) **and** the anti-cheat
      clause are present.
- [ ] Deliverable shape and run instructions are exact.

The misses that most degrade a one-shot: a vague quality bar (adjectives instead
of named techniques), no forbidden-failure anchor, no self-review loop, and no
run instructions. Fix those four and most one-shot builds jump a tier.

---

## Minimal example (before → after)

**Before:** "Build me a pomodoro timer app."

The model guesses stack, durations, persistence, look, and behavior — five
coin-flips before it starts, and nothing holding the quality bar.

**After (compressed, but hitting the load-bearing sections):**
> **Pomodoro Focus.** A single-user browser pomodoro timer. It has to feel like a
> polished native menubar app — calm, tactile, instant — not a bootstrap demo.
>
> You are a world-class front-end engineer.
>
> **Stack:** single `index.html`, vanilla JS, plain CSS, no build step, no
> dependencies, no backend. Persist settings to localStorage. Build all UI and
> animation yourself; no CSS frameworks.
>
> **Most important:** the countdown must stay accurate when the tab is
> backgrounded. A timer that drifts or freezes when hidden is a fail.
>
> **Behavior & bar:** giant mono countdown; start/pause/reset/skip; auto-switch
> work(25:00)→break(5:00), long break(15:00) every 4th; color shifts warm→cool by
> mode; editable durations remembered across reloads; audible + visual cue at each
> transition, synthesized via Web Audio (no audio files).
>
> **Design system:** near-black bg, one warm accent, system font, generous
> whitespace. Motion eased, never abrupt. No glassmorphism, no gradients-for-the-
> sake-of-it.
>
> **Runtime:** responsive to mobile, `prefers-reduced-motion`, no console errors.
>
> **Standards:** don't call it done until it runs clean and the background-tab
> accuracy holds. After building, run it, watch a full work→break transition, and
> fix anything that stutters. No placeholders, no invented APIs, no console errors.
>
> **Deliverable:** one `index.html`; open in a browser to run.

Every coin-flip is pinned, the bar is a comparison, the top risk is named and
forbidden, and the self-review + run instructions make QA definite.
