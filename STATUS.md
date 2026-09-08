# Status

## Last session

- Bumped **4.2.0 → 4.2.1** (PATCH: alphabet chart uses larger type and fewer columns so names are readable on phone and desktop).
- Home shows Games and Languages as 1:1 covers with title + description under the image. Hidden modes still skipped.
- Games (`mode.html?mode=bible`) still has **Official packs** and **On this device**. Official packs are cover tiles; Shenouda uses `assets/images/packs/shenouda-quizzes.jpg` (original book-cover style art, not a scraped photo). Caption is title + author.
- Personal packs use the same tile with the Coptic-cross fallback when there is no `image`.
- Catalog `image` is optional on modes, categories, and packs.
- Standing rule: always bump app version on shipped changes (MAJOR/MINOR/PATCH). Do not show `v…` on subpages.
- Play/study uses the light hub chrome; Coptic cross hidden during a round; green toasts centered; cream medallion.
- Hub chrome: dark page + off-white `.app-frame` on Home / mode / library / import / submit. Nav is high-contrast pills; current page is marked. Coptic cross sits in a small navy medallion inside the panel, not on the full-page background. Play stays dark (cards still use the cross).
- Hub cards: Bible → **Games**, Trivia → **Liturgies**. Mode ids unchanged (`bible`, `trivia`).
- **Music** mode with nested **Hymns** and **Spiritual Songs** (catalog only while hidden).
- Hub branding: **Step by Step**. Bible pack file was not rewritten.

## What works

- Static v4.2.1 hub (`index.html`) titled **Step by Step**, subtitle “games and learning tools to grow in the orthodox faith”, with phone-sized square cover buttons for Games and Languages and a wider gap between columns. Liturgies and Music remain in the catalog, hidden. Off-white content panel on a dark page; cream Coptic-cross medallion. Version line on Home only, lower-right. Packs without `image` use `assets/images/CopticCross.png` on a navy/gold tile. Library / Import / Submit / play dark panels are navy with gold edges, not slate gray. Alphabet chart is 3 columns on phone with larger English names.
- Official Bible pack at `data/bible/shenouda-quizzes/pack.json`, listed on Games as a square book-cover tile.
- Official Languages pack **Egyptian Arabic** at `data/languages/egyptian-arabic-alphabet/pack.json` (Alphabet 28 + Beginner words 50). Play setup shows an ordered alphabet chart above categories. Short Arabic questions render large.
- `mode.html` lists official packs from `data/catalog.json` plus personal packs for that mode. Music lists nested categories Hymns and Spiritual Songs.
- Hub mode ids stay `bible` (Games) and `trivia` (Liturgies); Shenouda pack path unchanged.
- `play.html` is the existing study/game engine, loaded from a pack (`source` / `mode` / `pack` query params). Category chips on play are unchanged.
- Import: CSV, XLSX (SheetJS CDN), published Google Sheet CSV URL, or `pack.json`. Use once or save to IndexedDB.
- Submit: convert to `pack.json`, download, email or open a GitHub issue. Approval is git (`catalog.json` + pack folder).
- Optional card audio buttons when `audio.q` / `audio.a` are present.
- Seen history is per pack; Shenouda keys migrate from the v3 localStorage names.
- GitHub `main` (`orthodox-dev/Flashcards`) is the source of truth; Hostinger deploys from `main`.

## Known bugs / rough edges (from the files)

- `hint` on each card is unused. 💡 parses the first `(...)` in `a` instead.
- `fetch` needs HTTP; opening files as `file://` often shows no packs.
- No shuffle control. Randomization is only at session start (and Random 5 for categories).
- One data mismatch: MISCELLANEOUS asks for a woman St. Paul raised; the answer is St. Peter / Tabitha.
- Submit has no hosted inbox (no Formspree). Users download `pack.json` and send it.
- Google Sheet import is published-CSV or downloaded file only (no Google API).
- Liturgies, Hymns, and Spiritual Songs have no official packs yet.
- Mode / play / library / import / submit document titles still say Flashcards.
- Cover images are generated originals, not the printed Shenouda book jacket.

## Next

Wait for the user’s task. Optional follow-ups (do not start unless asked):

- Swap in a rights-cleared photo of the printed Quizzes on the Holy Bible cover.
- Unhide Liturgies / Music (or add official packs) when they want those buttons back.
- Rename remaining page titles (mode/play/library/import/submit) from Flashcards to Step by Step if they want a full rebrand.
- Host a copy-template Google Sheet URL in `schema/templates/GOOGLE-SHEET.md`.
- Optional Formspree (or similar) endpoint on Submit.
- First official Liturgies, Hymns, or Spiritual Songs pack.
- Games Jeopardy board (team only; own page).
- Push this commit to `origin/main` (Hostinger) when they ask after review.

## Do not

- Spawn subagents unless the user approved them for this task.
- Rewrite in React/Vue or add a bundler unless asked.
- Refactor or restyle the whole app.
- Change card field names or wipe the Bible pack.
- Commit secrets, Google API keys, or model files.
- Push unless asked after review.
- Add user accounts or a review dashboard until that is the task.
