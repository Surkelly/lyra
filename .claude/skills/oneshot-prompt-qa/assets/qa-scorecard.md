# One-shot build — QA/QC scorecard

Fill one per build. For a bake-off, fill one per build, then add the comparison
table at the bottom. Scores are 0–4 per dimension (see `references/qa-rubric.md`);
use UNVERIFIED for anything you could not actually check.

---

## Build: ‹name / model›
**Spec source:** ‹original prompt / reconstructed with user›
**Ran it?** ‹yes — how / no — why. If no, run-dependent items are UNVERIFIED.›

### Ledger
| Input tokens | Output tokens | Cost ($) | Wall-clock time |
|:--:|:--:|:--:|:--:|
| ‹…› | ‹…› | ‹…› | ‹…› |

### Verdict
**‹Clears the bar / Solid / Rough / Weak / Failing›** — ‹one sentence›

**Top fixes (most impactful first):**
1. ‹…›
2. ‹…›
3. ‹…›

### Scorecard
| # | Dimension | Wt | Score (0–4) | Weighted | Evidence |
|---|-----------|:--:|:-----------:|:--------:|----------|
| 1 | Runs / builds clean | ×3 |  |  | ‹clean start / error @ …› |
| 2 | Correctness / plays | ×3 |  |  | ‹played to win? controls work?› |
| 3 | Clears the quality bar | ×3 |  |  | ‹named techniques actually met?› |
| 4 | Feature completeness | ×2 |  |  | ‹which element/section missing?› |
| 5 | Spec adherence | ×2 |  |  | ‹stack + build-vs-reuse honored?› |
| 6 | Robustness (runtime block) | ×2 |  |  | ‹detection, states, resize, FPS› |
| 7 | Design / polish | ×1 |  |  | ‹design system followed?› |
| 8 | Scope & honesty | ×1 |  |  | ‹placeholders / fallback / invented API?› |
|   | **Total** |  |  | **/68** |  |

Gradable max (excl. UNVERIFIED): ‹…› · Percentage: ‹…%› · Band: ‹…›
_(If Runs = 0, cap the verdict at "Rough" regardless of percentage.)_

### Bar walk (named requirements + forbidden failures from the prompt)
| Requirement / forbidden failure | Pass / Fail / Unverified | Evidence |
|---------------------------------|:------------------------:|----------|
| ‹e.g. "ocean uses FFT foam, not noise"› |  |  |
| ‹e.g. "figure is not a stick — forbidden"› |  |  |
| ‹…› |  |  |

### Notes
‹security foot-guns, notable strengths, evidence the self-review passes happened
(or didn't), anything the reader needs›

---

## Comparison (bake-off only)

| Build | Runs ×3 | Plays ×3 | Bar ×3 | Complete ×2 | Spec ×2 | Robust ×2 | Polish ×1 | Honesty ×1 | **/68** | In tok | Out tok | Cost | Time |
|-------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| ‹A› |  |  |  |  |  |  |  |  |  |  |  |  |  |
| ‹B› |  |  |  |  |  |  |  |  |  |  |  |  |  |
| ‹C› |  |  |  |  |  |  |  |  |  |  |  |  |  |

**Raw-quality winner:** ‹build› — ‹what specifically separated it›
**Value winner (quality per $/time):** ‹build› — ‹e.g. "90% of the quality at a
quarter of the cost"; note if the per-token-cheapest model isn't the per-build-
cheapest because of turn count›
