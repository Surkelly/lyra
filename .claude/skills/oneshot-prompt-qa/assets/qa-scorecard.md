# One-shot build — QA/QC scorecard

Fill this in per build. For a bake-off, fill one per build, then add the
comparison table at the bottom. Scores are 0–4 per dimension (see
`references/qa-rubric.md`); use UNVERIFIED for anything you could not actually
check.

---

## Build: ‹name / model›
**Spec source:** ‹original prompt / reconstructed with user›
**Ran it?** ‹yes — how / no — why. If no, run-dependent items are UNVERIFIED.›

### Verdict
**‹Ship / Solid / Rough / Weak / Failing›** — ‹one sentence›

**Top fixes (most impactful first):**
1. ‹…›
2. ‹…›
3. ‹…›

### Scorecard
| # | Dimension | Wt | Score (0–4) | Weighted | Evidence |
|---|-----------|:--:|:-----------:|:--------:|----------|
| 1 | Runs / builds | ×3 |  |  | ‹error / clean start @ …› |
| 2 | Correctness | ×3 |  |  | ‹…› |
| 3 | Feature completeness | ×2 |  |  | ‹which [must] missing?› |
| 4 | Spec adherence | ×2 |  |  | ‹stack/constraints honored?› |
| 5 | Robustness | ×2 |  |  | ‹empty/error states, bad input› |
| 6 | UI / UX quality | ×1 |  |  | ‹…› |
| 7 | Code quality | ×1 |  |  | ‹file:line if issue› |
| 8 | Scope discipline | ×1 |  |  | ‹hallucinated / over-built?› |
|   | **Total** |  |  | **/60** |  |

Gradable max (excl. UNVERIFIED): ‹…› · Percentage: ‹…%› · Band: ‹…›
_(If Runs = 0, cap the verdict at "Rough" regardless of percentage.)_

### Acceptance criteria walk
| Criterion (from prompt) | Pass / Fail / Unverified | Evidence |
|-------------------------|:------------------------:|----------|
| ‹criterion 1› |  |  |
| ‹criterion 2› |  |  |

### Notes
‹security foot-guns, notable strengths, anything the reader needs›

---

## Comparison (bake-off only)

| Build | Runs ×3 | Correct ×3 | Complete ×2 | Spec ×2 | Robust ×2 | UI ×1 | Code ×1 | Scope ×1 | **Total /60** | Cost | Time |
|-------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| ‹A› |  |  |  |  |  |  |  |  |  |  |  |
| ‹B› |  |  |  |  |  |  |  |  |  |  |  |
| ‹C› |  |  |  |  |  |  |  |  |  |  |  |

**Winner:** ‹build› — ‹one paragraph naming the specific things that separated
it, including cost/speed if a cheaper build was competitive›
