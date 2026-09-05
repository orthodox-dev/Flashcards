# Flashcard App

Static Bible flashcard web app (v3.0.0). Content is from Pope Shenouda III’s *Quizzes on the Holy Bible*: 366 cards in 23 categories. Study alone or play a scored team game.

## Files

| File | Role |
| --- | --- |
| `index.html` | Entire UI and logic (HTML + CSS + vanilla JS). Tailwind CSS via CDN. |
| `data.json` | All questions. Shape: `{ "sections": { "<CATEGORY NAME>": [ cards ] } }`. |
| `CopticCross2.png` | Background artwork used by CSS (`--coptic-cross`). |
| `CopticCross.png` | Present in the repo; not referenced by `index.html`. |
| `README.md` | Human docs. |
| `AGENTS.md` | Agent memory (this file). |
| `STATUS.md` | Current status for future sessions. |
| `.gitignore` | Ignores OS junk, editor files, `.env`, `node_modules/`, logs, `terminals/`. |

No build step. No other source files.

## One card in `data.json`

Each card object has exactly these fields:

```json
{ "q": "question text", "a": "answer text", "hint": "short cue" }
```

- `q`, `a`, `hint` are the only keys stored in JSON.
- At load time JS assigns `id` as `"<SECTION>::<index>"` (not stored in the file).
- Do not rename `q` / `a` / `hint` or change `sections` without updating `index.html`.

## UI (what exists)

Two screens: selection, then study/game.

**Selection**

- Collapsible category picker: search, Select All, Clear All, Random 5.
- Mode: Study or Game.
- Round size: 10 / 20 / 30 / all (Study and free-for-all). Rotation uses 5 / 7 / 10 cards per team.
- Game only: free-for-all vs take-turns rotation; 2–4 named teams; optional random first turn in rotation.
- Separate seen-history reset for study vs game.

**During a round**

- **Flip:** tap the card or **Flip Card**. Front = `q`, back = `a`.
- **← / →:** previous / next. In study, → on the latest card is “keep in rotation” (−), not a separate next-deck control. In game, → advances the scoring card.
- **No shuffle button.** Cards are picked at random when a session starts (unseen first when any remain). Category “Random 5” only randomizes which categories are selected.
- **💡:** toast hint. Does **not** read `card.hint`; it takes the first `(...)` in `a`, else a generic line.
- **Score (Game):** each team has + / −. Free-for-all: every team can score the same card. Rotation: only the active team scores/skips; card front is themed to that team. Skip replaces the card without advancing the round count.
- **Score (Study):** − keep in rotation, + mark learned (writes that card id to study seen history). Progress = learned / round size.
- **End Round:** study ends immediately; game asks to confirm if scoring cards remain. Then a results modal and back to selection.

Progress lives only in `localStorage` on the device:

- Study: `bible-flashcards-seen-study`
- Game: `bible-flashcards-seen-game`
- Legacy key `bible-flashcards-seen` is migrated then removed.

Nothing is uploaded.

## How `data.json` is loaded

On `window.onload`, `loadData()` does `fetch('data.json')`, parses JSON into `allData`, assigns ids, loads seen sets, then renders category cards.

Because of `fetch`, the app needs HTTP. Opening the file as `file://` often fails.

## Stack and hosting

- Static HTML + vanilla JS + JSON. Tailwind via CDN already in `index.html`.
- Source of truth: GitHub `orthodox-dev/Flashcards`, branch `main`.
- Hostinger Git deploy from `main`. Live Hostinger URL: unknown.

## Hard rules

- Small diffs only. Do not refactor or rewrite unless asked.
- No new framework (React, Vue, etc.) unless asked. Do not rip out the existing Tailwind CDN.
- Do not break or rewrite current cards in `data.json` unless the task is a specific card fix.
- No secrets, API keys, or model weights in the repo.
- Do not push unless the user asks after review.

## How to test locally

Serve this folder over HTTP, then open `index.html` through that server. Example:

```powershell
python -m http.server 8080
```

Then open http://localhost:8080

Keep `index.html`, `data.json`, and `CopticCross2.png` in the same folder. Opening `index.html` as a file often fails (`fetch('data.json')`).

## Planned — not built

These are not in the code:

- Custom dataset upload
- Multiple decks
- Language-model help via API (not local model weights)
