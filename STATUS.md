# Status

## Last session

- Shipped locally (this commit): v4.0.0 multi-mode file tree. Hub, mode list, play engine on `pack.json`, CSV/XLSX/published-Sheet import, IndexedDB library, optional audio buttons, submit-via-download.
- Bible content moved from `data.json` to `data/bible/shenouda-quizzes/pack.json` (366 cards, 23 categories). Not rewritten.
- User rule: do **not** spawn subagents unless they approve. Ask first if a task would benefit.

## What works

- Static v4.0.0 hub (`index.html`) with modes Bible, Languages, Trivia.
- Official Bible pack at `data/bible/shenouda-quizzes/pack.json`.
- `mode.html` lists official packs from `data/catalog.json` plus personal packs for that mode.
- `play.html` is the existing study/game engine, loaded from a pack (`source` / `mode` / `pack` query params).
- Import: CSV, XLSX (SheetJS CDN), published Google Sheet CSV URL, or `pack.json`. Use once or save to IndexedDB.
- Submit: convert to `pack.json`, download, email or open a GitHub issue. Approval is git (`catalog.json` + pack folder).
- Optional card audio buttons when `audio.q` / `audio.a` are present.
- Seen history is per pack; Shenouda keys migrate from the v3 localStorage names.
- GitHub `main` (`orthodox-dev/Flashcards`) is the source of truth; Hostinger deploys from `main`.

## Known bugs / rough edges (from the files)

- `hint` on each card is unused. 💡 parses the first `(...)` in `a` instead.
- `fetch` needs HTTP; opening files as `file://` often shows no packs.
- `CopticCross.png` is unused.
- No shuffle control. Randomization is only at session start (and Random 5 for categories).
- One data mismatch: MISCELLANEOUS asks for a woman St. Paul raised; the answer is St. Peter / Tabitha.
- Submit has no hosted inbox (no Formspree). Users download `pack.json` and send it.
- Google Sheet import is published-CSV or downloaded file only (no Google API).
- Languages and Trivia have no official packs yet.

## Next

Wait for the user’s task. Optional follow-ups (do not start unless asked):

- Host a copy-template Google Sheet URL in `schema/templates/GOOGLE-SHEET.md`.
- Optional Formspree (or similar) endpoint on Submit.
- First official language or trivia pack.
- Push this commit to `origin/main` (Hostinger) when they ask after review.

## Do not

- Spawn subagents unless the user approved them for this task.
- Rewrite in React/Vue or add a bundler unless asked.
- Refactor or restyle the whole app.
- Change card field names or wipe the Bible pack.
- Commit secrets, Google API keys, or model files.
- Push unless asked after review.
- Add user accounts or a review dashboard until that is the task.
