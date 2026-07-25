# One-shot build prompt — fill-in template

Copy this, replace every `‹…›`, and delete guidance in parentheses. Any section
that genuinely doesn't apply: write "N/A — <reason>" rather than deleting it, so
the reader (and the QA pass) knows it was a decision, not an omission. Where the
user was silent on something that matters, state the default you're assuming
inline (e.g. "Assume no auth; single local user") so the model doesn't invent
one.

---

**Objective:** ‹one or two sentences — what it is and who it's for›

**Tech stack:**
- Language: ‹e.g. TypeScript›
- Framework: ‹e.g. React + Vite, or "vanilla, no framework"›
- Styling: ‹e.g. Tailwind / plain CSS / shadcn›
- Storage: ‹e.g. localStorage / SQLite / Postgres / in-memory›
- Backend: ‹none (client-only) / Node+Express / …›
- Dependencies: ‹none / only ‹list› / anything on npm›

**Core features** (mark each [must] or [nice]):
- [must] ‹one testable behavior›
- [must] ‹…›
- [nice] ‹…›

**Data & state:**
- Entities: ‹Entity { field: type, … }›
- Persistence: ‹persists across reload? synced? single device?›

**UI / UX:**
- Layout / screens: ‹…›
- Visual style: ‹vibe, or a real product to echo›
- Key interactions: ‹…›
- Empty / loading / error states: ‹what shows when there's no data / while
  loading / on failure›
- Responsive: ‹desktop only / must work on mobile›

**Constraints:**
- ‹single file vs project›
- ‹must run offline / no API keys or secrets / no network›
- ‹performance or size budget›
- ‹accessibility floor — keyboard nav, labelled inputs›

**Acceptance criteria** (observable, testable — this is also the QA checklist):
- Loads with no console errors.
- ‹specific behavior + expected result›
- ‹edge case + expected result›
- ‹persistence / reload check›
- ‹…›

**Output & run:**
- Deliverable: ‹single index.html / project with /src, package.json, README›
- Run: ‹exact steps — "open index.html", or "npm install && npm run dev, open
  http://localhost:5173"›

**Build the complete, working thing in one response. Do not ask clarifying
questions — where something is unspecified, choose a sensible default and note
it briefly.**
