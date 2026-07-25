# QA/QC rubric for one-shot builds

Grade a build against its spec on eight dimensions. Score each **0–4**, multiply
by its weight, and sum. The weighting is deliberate: a build that doesn't run or
is wrong loses to a plainer build that works. Beauty is a tiebreaker, not a
headline.

## Scoring scale (per dimension)
- **0** — Absent or broken. Requirement not met at all, or actively harmful.
- **1** — Attempted but largely fails.
- **2** — Partially meets it; noticeable gaps.
- **3** — Meets it with minor issues.
- **4** — Fully meets it, no notable issues.

Use **UNVERIFIED** (not a number) for anything you could not actually check —
most often because you couldn't run the build. Never score a run-dependent
dimension from reading code alone; say it's unverified and why.

## Dimensions and weights

| # | Dimension | Weight | What you're checking |
|---|-----------|:------:|----------------------|
| 1 | **Runs / builds** | ×3 | Installs, builds, and launches with no errors. Starts clean; no console/runtime errors on load. The gate — a 0 here caps the practical value regardless of the rest. |
| 2 | **Correctness** | ×3 | Core logic actually works, including edge cases and empty states. No data loss, no wrong results. |
| 3 | **Feature completeness** | ×2 | Every **[must]** feature present and functional. [nice] features count only as bonus, never let a missing must be offset by a present nice. |
| 4 | **Spec adherence** | ×2 | Right stack, constraints honored (no-secrets, offline, single-file, deps limit), no forbidden choices. |
| 5 | **Robustness** | ×2 | Input validation, error handling, empty/loading/error states, doesn't fall over on bad input or resize. |
| 6 | **UI / UX quality** | ×1 | Matches the described look and interaction; responsive; sensible defaults. |
| 7 | **Code quality** | ×1 | Readable, organized, no dead code, no obvious security foot-guns (hardcoded secrets, XSS via unescaped input, injection). |
| 8 | **Scope discipline** | ×1 | Built what was asked — didn't hallucinate features, didn't over-engineer, didn't leave TODO stubs where real behavior was required. |

Max raw = 4 × (3+3+2+2+2+1+1+1) = **60**.

## Verdict bands (as % of gradable max)
Compute against the max of only the dimensions you could grade — exclude
UNVERIFIED dimensions from both the score and the max so unverifiable work
doesn't silently count as zero.

- **≥ 85%** — Ship / clear winner. Meets spec, runs, minor polish at most.
- **70–84%** — Solid. Works and mostly complete; a short fix list gets it there.
- **50–69%** — Rough. Runs but with real gaps or bugs; needs another pass.
- **30–49%** — Weak. Major features missing or broken.
- **< 30%** — Failing. Doesn't run or barely resembles the spec.

A build with **Runs = 0** cannot rank above "Rough" no matter the percentage —
note this explicitly; the weighted number can flatter a build that doesn't
actually start.

## Reporting rules
- Lead with the verdict and the **top three fixes**, most impactful first.
- Every non-perfect score needs one line of **evidence** — a file:line, an
  observed behavior, or an error message. "Feels off" is not a finding.
- Distinguish **fail** (checked, doesn't work) from **unverified** (couldn't
  check). Conflating them is the most common QA dishonesty.
- If you couldn't run it, say so at the top — it changes how much weight the
  reader should give the whole review.

---

## Comparing multiple builds (bake-off format)

For the same-app, multiple-model format (e.g. Kimi K3 vs Fable 5 vs GPT-5.6):

1. **Grade each build independently against this rubric first.** Do not grade
   relatively — if you compare builds to each other instead of to the spec, the
   weakest one lowers your bar and a mediocre field all looks fine.
2. **Build the comparison table** — one row per build:

| Build | Runs ×3 | Correct ×3 | Complete ×2 | Spec ×2 | Robust ×2 | UI ×1 | Code ×1 | Scope ×1 | **Total /60** | Cost | Time |
|-------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| A |  |  |  |  |  |  |  |  |  |  |  |
| B |  |  |  |  |  |  |  |  |  |  |  |

3. **Include cost and speed when known.** They're real decision factors: a build
   that's 5× cheaper or far faster and 90% as good is often the right pick. The
   aiformortals bake-offs surface exactly this — cheaper/open models landing
   close to frontier ones on one-shots. Note it if the cheaper build is
   competitive.
4. **Declare a winner and say why in one paragraph** — name the specific things
   that separated it (the feature the others missed, the crash the others had),
   not just "it scored higher." If the honest answer is "B wins on quality but A
   wins on cost-for-good-enough," say that; the user's constraints decide.
5. **Watch for one-shot-specific failure modes** across builds: silently
   dropped [must] features, confident code that throws on first interaction,
   missing empty/error states, hardcoded secrets or placeholder API keys, and
   over-building well past the spec. These are where models most often diverge.
