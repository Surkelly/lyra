# QA/QC rubric for one-shot builds

This mirrors how the aiformortals.co bake-off actually judged builds: run the
same one-shot prompt through each model *in its own official harness at max
reasoning effort*, log the real **input tokens, output tokens, dollar cost, and
wall-clock time**, then judge the output against the bar the prompt set —
weighing quality against what it cost to get there.

QC is "does it run and is it correct?"; QA is "does it clear the bar the prompt
set?". You need both, plus the cost/time ledger.

## Step 0 — log the ledger (do this for every build)
Before grading quality, record what the build cost. The article treats this as
first-class data, because a build that's 4–15× cheaper and nearly as good is
often the right pick.

| Metric | Why it matters |
|--------|----------------|
| Input tokens | Harness efficiency. Fable's autonomous loop re-read a huge cached context every turn → 167M in; Sol ran fewer turns → 14–25M. |
| Output tokens | How much was actually produced. |
| **Cost ($)** | The decision number. Cheapest *per token* ≠ cheapest *per build* — turn count dominates. Kimi K3 is cheapest per token ($3/$15 per M) yet not always cheapest per build; Sol wins totals by running fewer turns. |
| **Wall-clock time** | Real minutes to finish (article builds ran 12–184 min). |

If a number is unknown, mark it — don't omit the ledger.

## Quality scoring — eight dimensions, 0–4 each
Score each dimension **0–4**, multiply by weight, sum. Weighting favors "runs"
and "correctness": the article's builds are *"judged on how real it looks AND how
it actually plays,"* and a showpiece that doesn't start loses to a plainer one
that does.

- **0** absent/broken · **1** attempted, largely fails · **2** partial, real gaps
  · **3** meets it, minor issues · **4** fully meets it.

Use **UNVERIFIED** (not a number) for anything you couldn't actually check —
usually because you couldn't run it. Never score a run-dependent dimension from
reading code; say unverified and why.

| # | Dimension | Weight | What you're checking |
|---|-----------|:------:|----------------------|
| 1 | **Runs / builds clean** | ×3 | Launches with no console errors, no invented APIs, no crash on load. The gate. |
| 2 | **Correctness / plays** | ×3 | Core logic and interactions actually work end-to-end (game winnable, scroll scrubs, controls respond), including edge/empty states. |
| 3 | **Clears the quality bar** | ×3 | The *named* requirements from the prompt's element sections are actually met — the ocean uses real FFT foam, the camera reads photoreal, the giant isn't a blob. This is the heart of the article's judging. |
| 4 | **Feature completeness** | ×2 | Every element/section the prompt enumerated is present and functional. |
| 5 | **Spec adherence** | ×2 | Right stack; build-vs-reuse line honored (built what should be built, didn't prefab it); constraints kept (no secrets, no build step, procedural-only if required). |
| 6 | **Robustness (runtime block)** | ×2 | The required runtime handling: capability detection + graceful message, loading/failure states, resize, reduced-motion, perf safeguards, FPS holds. |
| 7 | **Design / polish** | ×1 | Design system followed (palette, type, motion, banned patterns), and it looks intentional, not generic. |
| 8 | **Scope & honesty** | ×1 | No placeholders, no hidden fallback rendering, no stubbed "TODO" behavior; didn't hallucinate features or over-build past the spec. |

Max raw = 4 × (3+3+3+2+2+2+1+1) = **68**.

## Verdict bands (as % of gradable max)
Compute against the max of only the dimensions you could grade — exclude
UNVERIFIED from both score and max, so unverifiable work isn't silently zeroed.

- **≥ 85%** — Clears the bar / clear winner.
- **70–84%** — Solid; short fix list gets it there.
- **50–69%** — Rough; runs but real gaps or bugs.
- **30–49%** — Weak; major elements missing or broken.
- **< 30%** — Failing; doesn't run or barely resembles the spec.

A build with **Runs = 0 cannot rank above "Rough"** regardless of percentage —
say so explicitly; the weighted number flatters a build that never starts.

## Reporting rules
- Lead with the verdict, the ledger (cost/time), and the **top three fixes**.
- Every non-perfect score needs one line of **evidence** — a file:line, an
  observed behavior, a console error, a screenshot. "Feels off" is not a finding.
- Honor the self-review clause when you grade: if the prompt demanded screenshot-
  and-inspect passes, check whether the output shows evidence of them (or run the
  inspection yourself). Placeholders and console errors are automatic hits on
  dimensions 1 and 8.
- Distinguish **fail** (checked, broken) from **unverified** (couldn't check).
  Conflating them is the most common QA dishonesty. If you couldn't run it, say
  so at the very top — it changes how much to trust the whole review.

---

## Comparing multiple builds (the bake-off)

The article's core format: the same prompt, multiple models. To reproduce it
honestly:

1. **Same conditions.** Same prompt, one-shot, max reasoning effort, each model
   in its own official harness. Note any difference — it explains score gaps.
2. **Grade each build independently against the bar first.** Never grade builds
   relative to each other; the weakest one lowers your standard and a mediocre
   field all looks fine. Score against what the prompt demanded.
3. **Comparison table** — one row per build:

| Build | Runs ×3 | Plays ×3 | Bar ×3 | Complete ×2 | Spec ×2 | Robust ×2 | Polish ×1 | Honesty ×1 | **/68** | In tok | Out tok | **Cost** | **Time** |
|-------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| A |  |  |  |  |  |  |  |  |  |  |  |  |  |
| B |  |  |  |  |  |  |  |  |  |  |  |  |  |
| C |  |  |  |  |  |  |  |  |  |  |  |  |  |

4. **Judge on quality-per-dollar, not just quality.** The article's headline is
   that the cheap open model *"held up shockingly well, at a fraction of the
   price."* Call the raw-quality winner, but also call the value winner if a much
   cheaper/faster build lands close. State cost *per build* and note when the
   per-token-cheapest model isn't the per-build-cheapest (turn count decides).
5. **Declare a winner in one paragraph naming what separated it** — the element
   one build nailed and the others blobbed, the crash the others had — not just
   "it scored higher." If it's "A wins quality, B wins value," say that and let
   the user's budget decide.
6. **One-shot failure modes to hunt across builds:** silently dropped elements,
   confident code that throws on first interaction, stick-figure/gray-box geometry
   where realism was demanded, missing runtime-handling block, placeholders and
   hidden fallback rendering, invented APIs, and over-building past the spec.
