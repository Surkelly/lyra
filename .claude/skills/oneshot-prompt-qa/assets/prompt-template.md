# One-shot build prompt — fill-in template

Modeled on the aiformortals.co bake-off prompts. Copy this, replace every `‹…›`,
delete the guidance in parentheses. Drop a section that truly doesn't apply by
writing "N/A — <reason>" so it reads as a decision. Where the user was silent on
something that matters, invent a plausible specific and state it inline (the
article invents authentic data — "Rem: 00:42", exact hex — rather than leaving
blanks; specificity is what makes output read real).

---

# Build Prompt — ‹Name›

‹One framing paragraph: what it is, who/what it's for, and the quality bar stated
as a CONCRETE COMPARISON — "it has to look like a 2026 AAA game / a photograph of
the real thing / an award-winning site — not a tech demo." State the one
top-level constraint if it defines the whole build, e.g. "Everything is generated
in code."›

---

You are a ‹world-class role that would build this — e.g. real-time graphics
engineer / creative front-end engineer / game developer›.

## Stack + ground rules
- Stack (pinned): ‹language · framework · module system · build step or not ·
  storage · backend-or-not›
- **Build from scratch:** ‹what the model must build itself — the content/logic
  that is the actual point›
- **May reuse (plumbing only):** ‹libraries/addons allowed for the hard plumbing —
  e.g. physics, post-processing, a scroll lib — NOT for the content›

## The single most important thing
‹The one requirement the build lives or dies on. AND name the specific failure
mode to forbid: "The last version failed because ‹X›. That cannot happen again —
‹X› is a fail."›

## Quality bar — name-check every one; all required
‹Break the build into its elements. Under each, list the NAMED techniques and
CONCRETE specs/numbers — not adjectives.›

### ‹Element 1›
- ‹named technique · concrete spec / number / verbatim data›
- ‹…›

### ‹Element 2›
- ‹…›

## Feel & interactivity
‹Controls, camera, HUD, moment-to-moment behavior — as specific behaviors, not
just "it's interactive." Include a live FPS readout / difficulty toggle if
relevant.›

## Design system (visual builds)
- **Palette:** ‹exact hex values + roles›
- **Type:** ‹display face character · body face · scale contrast›
- **Motion:** ‹easing · inertia · what maps to scroll›
- **Copy rules:** ‹voice — e.g. "factual, plainly stated, no marketing adjectives"›
- **Banned patterns:** ‹clichés to avoid — e.g. "no generic cards, stock imagery,
  glassmorphism"›

## Runtime handling (required)
‹Capability detection with a graceful message, loading/failure states, resize,
touch + keyboard, capped DPR, hidden-tab pause, `prefers-reduced-motion`,
accessibility, performance safeguards (LOD/throttling to hold frame rate).›

## Standards & iteration — do not stop early
Do not consider it done until every element above clears the bar. After you build
it, **render it, screenshot your own output, and inspect it** — ‹the specific
elements to scrutinize›. If ‹the specific failure to check for›, fix it and go
again. Do a minimum of **three full self-review-and-improve passes**, more if it's
not there yet. **No placeholders, no invented APIs, no console errors, no hidden
fallback rendering.**

## Deliverable
‹Exact shape — e.g. "Complete, directly runnable code (index.html + JS modules +
any pinned library imports) plus brief launch instructions."› Build the complete,
working thing in one response; where something is unspecified, choose a sensible
default and note it briefly rather than asking.
