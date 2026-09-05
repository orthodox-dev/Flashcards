# Status

## What works

- Static app in `index.html` + `data.json` (366 cards, 23 categories). Version shown: 3.0.0.
- Category picker: search, select all, clear, random 5.
- Study mode: random unseen-first queue, flip, hint toast, ← / →, + learned / − keep in rotation, seen history in `localStorage`.
- Game mode: 2–4 teams, free-for-all or rotation, +/− scoring, skip, themed cards in rotation, separate seen history.
- Round sizes, end-round confirm (game), results modal, Coptic cross background (`CopticCross2.png`).
- GitHub `main` (`orthodox-dev/Flashcards`) is the source of truth; Hostinger deploys from `main`.

## Known bugs / rough edges (from the files)

- `hint` on each card is unused. 💡 parses the first `(...)` in `a` instead.
- `fetch('data.json')` needs HTTP; opening `index.html` as a file often shows no cards.
- `CopticCross.png` is unused.
- No shuffle control. Randomization is only at session start (and Random 5 for categories).
- One data mismatch: MISCELLANEOUS asks for a woman St. Paul raised; the answer is St. Peter / Tabitha.

## Next

- Custom deck upload from JSON.

## Do not

- Rewrite in React/Vue or add a bundler unless asked.
- Refactor or restyle the whole app.
- Change card field names or wipe `data.json`.
- Commit secrets or model files.
- Push unless asked after review.
- Implement upload, multiple decks, or LLM help until that is the task.
