# Flashcard App

Static flashcard web app, branded **Step by Step**. App version is `appVersion` in `data/catalog.json` (now 4.24.0), shown only on Home (`index.html`), lower-right of the panel. Official Bible content is Pope Shenouda III’s *Quizzes on the Holy Bible*: 366 cards in 23 categories. Study, scored team flashcards, Jeopardy, free draw, Pictionary, or pitch training under Music.

Hub skips catalog modes with `"hidden": true`. Visible: Games (`bible`), Languages, Music. Liturgies (`trivia`) stay hidden. Home, Games engines, and pack lists are square cover tiles (image + caption). Missing `image` uses `assets/images/CopticCross.png`.

This file is a map, not a manual. Open a source file only when the task touches it. Do not append history here.

## Files

| File | Role |
| --- | --- |
| `index.html` | Hub: visible modes as square cover tiles. |
| `mode.html` | Games engine tiles, or official + personal packs. |
| `play.html` | Flashcard study/game UI. |
| `jeopardy.html` | Jeopardy board: team setup, 6×5 grid, host scoring. |
| `drawing.html` | Free Draw / Pictionary landing, setup, and canvas. Guest: `drawing.html?room=CODE`. |
| `sing.html` | Learn to Sing landing and the Pitch Training HUD. |
| `join.html` | Guest enters a 4-letter code; routed to the matching viewer. |
| `library.html` | Personal packs in this browser. |
| `import.html` | CSV / XLSX / published Google Sheet CSV / `pack.json` → play or save. |
| `submit.html` | Convert a template to `pack.json` and send it for review. |
| `css/app.css` | Shared styles. Tailwind still via CDN. |
| `css/sing.css` | Pitch Training HUD (navy/gold, not the light hub frame). |
| `js/` | Vanilla JS. Shared: `catalog.js`, `pack.js`, `play.js`, `storage.js`, `spreadsheet.js`, `convert.js`, `import.js`, `audio.js`, `submit.js`, `jeopardy.js`, `drawing.js`, `sing.js`, `session.js`, `rooms-ui.js`, `qrcode.js`. Pages: `hub.js`, `mode.js`, `library.js`. |
| `realtime/` | Cloudflare Worker + Durable Object (`wrangler.toml` has no account id or tokens). |
| `data/catalog.json` | Official modes and packs. |
| `data/<mode>/<slug>/pack.json` | One official pack. Bible: `data/bible/shenouda-quizzes/pack.json`. Languages: `data/languages/egyptian-arabic-alphabet/pack.json`, `data/languages/coptic-bohairic/pack.json`. Pictionary: `data/pictionary/coptic-family/pack.json` (words, not quiz cards). |
| `data/<mode>/<slug>/audio/` | Optional audio for that pack. |
| `assets/images/CopticCross2.png` | Cross in the light hub panel (`--coptic-cross`). Faint on play-card fronts. |
| `assets/images/modes/` | Home covers (`games.jpg`, `languages.jpg`, `music.jpg`). |
| `assets/images/games/` | Engine covers (`flashcards.jpg`, `jeopardy.jpg`, `drawing.jpg`). |
| `assets/images/music/` | Music tiles (`learn-to-sing.jpg`, `pitch.jpg`). |
| `assets/audio/piano/` | Short FluidR3 piano one-shots for the tuner. |
| `assets/images/sing/` | Note Walls sprites. |
| `assets/images/packs/` | Official pack covers. |
| `assets/images/CopticCross.png` | Default cover when a pack or mode has no `image`. |
| `schema/pack.v1.json` | JSON Schema for `pack.json`. |
| `schema/templates/` | CSV + XLSX templates and Google Sheet instructions. |
| `README.md` | Human docs. **Version history** is the only changelog. Not read at session start. |
| `AGENTS.md` | This map. |
| `STATUS.md` | Current snapshot. Replace, do not append. |
| `.gitignore` | OS junk, editor files, `.env`, `node_modules/`, logs, `terminals/`, `.wrangler/`. |

No build step. SheetJS is loaded from CDN on Import and Submit only.

## Cards and packs

Stored keys are `q`, `a`, `hint`. Do not rename them without updating `js/play.js`. Optional `audio: { "q": "audio/file.mp3", "a": "audio/file.mp3" }`. At load, JS sets `id` to `"<SECTION>::<index>"` (not stored). Spreadsheet columns are `section, question, answer, hint, audio_q, audio_a`. `js/convert.js` maps `question` / `answer` → `q` / `a`.

A pack wraps `sections`: `{ "<CATEGORY NAME>": [ cards ] }` plus `id`, `title`, `mode`, `version`, `source`. Language packs may add pack-level `speech` (`lang`, optional `fallbackLangs`, `text` default `q`, `autoPlayOnFlip`). Card `speak` is English phonetic text when `speech.text` is `"speak"`. Native audio files win over TTS.

Pack `version` (not the app version): Shenouda `1.0.1`, Egyptian Arabic `1.2.0`, Coptic `1.0.1`, Pictionary Coptic & Family `1.0.0`. Bump a pack version only when that pack’s cards or metadata change.

## Invariants

**Catalog.** Games opens engine tiles from `mode.games` (Flashcards, Jeopardy, Drawing) via `mode.html?mode=bible&game=…`. Pack tiles use that engine’s `playPage` (`play.html` or `jeopardy.html`). Drawing has `skipPacks` and opens `drawing.html` (no Bible pack list). Pictionary words are `pictionaryPacks` on the drawing game, not flashcard `q`/`a`. Languages open straight to packs. Music lists Learn to Sing, Hymns, and Spiritual Songs. Learn to Sing has `skipPacks` and opens `sing.html`. `flattenCatalogModes` skips `skipPacks` entries, so Import/Submit list only Hymns and Spiritual Songs under Music. `games` is not flattened. Mode ids stay `bible` (Games) and `trivia` (Liturgies).

**Chrome.** Dark page, off-white `.app-frame`. Play and Jeopardy setup use the light frame. Jeopardy board, Drawing canvas, and Pitch Training HUD are full-screen dark. Library / Import / Submit / play dark panels are navy with gold edges, not slate.

**Play.** Categories start unselected; Start stays disabled until one is picked. Opening Alphabet chart or Categories scrolls that bar to the top. Alphabet chart starts collapsed. Front = `q`, back = `a`. No shuffle button; cards are picked at random at session start (unseen first). Scores may go negative. Study has no join. Seen history is per pack: `flashcards-seen-study::<packId>` and `flashcards-seen-game::<packId>`. Legacy `bible-flashcards-seen-study` / `-game` / `bible-flashcards-seen` migrate for Shenouda only. Personal packs and audio blobs live in IndexedDB `flashcards-app`. Nothing is uploaded. 💡 uses the pronunciation after `—` in `a` for alphabet letters, else `card.hint`, else the first `(...)` in `a`. Questions and answers keep hard line breaks. Optional pack `cardTextScale`.

**Speech.** Isolated glyphs are never sent to TTS. Arabic chart taps speak fuller citation names (`أَلِف`, `بَاء`, `يَاء`) with `lang: ar-EG`; the chart still shows English `hint`. Prefer installed natural Arabic voices, then `ar-EG` so late OneCore voices (Hoda) can play. English `hint` plays only if Arabic speech fails. The no-voice note (device UI language) sits above the chart only then; Coptic does not show it. Coptic plays `speak` with an English voice: dictionary words or spaced lowercase syllables, never hyphenated ALL-CAPS, never Coptic glyphs. Letters with a Unicode case pair show uppercase left and lowercase right; Arabic stays one glyph. Chart `lang` / `dir` follow the script. On iPhone/iPad, `speak()` runs in the tap (Chromium desktop waits 60ms after cancel). Flip waits 1 second; iOS queues a silent utterance on the flip tap. Word-card flip auto-plays `speech.text` (Arabic `q`, Coptic `speak`). Replay is a speaker button under the card, not on it. File `audio.q` / `audio.a` buttons show only when those files exist, and they win over TTS.

**Jeopardy.** Own page, not `play.js`. Exactly 6 sections with at least 5 cards each. Board is 6×5; five shuffled cards per category; values 200–1000 are not difficulty. Host may −value (repeatable) then +value one team or Nobody. Scores may go negative. No buzzers, Daily Double, Final Jeopardy, or seen-history.

**Drawing / Pictionary.** Free Draw is a full-viewport canvas (mouse, finger, stylus). Thickness, color, and eraser-size menus are `position: fixed` beside the button and close after a choice. iOS has no element Fullscreen API; the canvas already fills the viewport. Pictionary: word pack, optional typed-minutes timer, this device only or join-by-code, optional 2–4 named teams scored on the host. Others-can-join shows a ready screen (code, QR, guest count) before the word and timer start. Guests never receive the word; the canvas is letterboxed to the host aspect ratio. Same-screen guessers see the word unless it is hidden. Guests do not pick a team.

**Pitch Training.** Only live Learn to Sing module (Tuner, Note Walls, Scale Run). Mic audio stays on the device. The mic card shows whenever the stream is not live; `getUserMedia` runs from Allow / Start (one request, same tap). While listening, iOS `audioSession` is `play-and-record` (setting `playback` first blocks capture). After stop, session returns to playback/auto. Back stops the microphone. Open `js/sing.js` for detection, wall, and scale mechanics. Do not copy those rules into this file.

**Rooms.** Pictionary, Flashcards game mode, and Jeopardy share the Worker. Study cannot host. Guests use a 4-letter code, the host QR, or `join.html?room=CODE`. Flashcards and Jeopardy guests see the question (and the Jeopardy board); the answer is sent when the host flips or reveals it. Worker URL in `js/session.js` is public. Room codes are the access control. The Worker stores a `game` kind; `GET /room/CODE` routes the guest. Host token lives in `sessionStorage` on that device, not in git. Reconnect window is 3 minutes after the host drops. No account ids, emails, tokens, or host tokens in the repo.

**Load.** `play.html` and Jeopardy read `source`, `mode`, and `pack`. Official: `fetch('data/catalog.json?v=' + the catalog.js query)` with `cache: 'no-cache'`, then `fetch(entry.path)`. Personal: IndexedDB. One-shot: `sessionStorage`. `file://` usually fails.

## Stack and hosting

Static HTML, vanilla JS, JSON. Tailwind via CDN. Do not add a framework or bundler unless asked. Source of truth: GitHub `orthodox-dev/Flashcards`, branch `main`. Hostinger deploys from `main`. Live Hostinger URL: unknown.

## Session start

1. Read `STATUS.md` and `AGENTS.md` only. Do not read `README.md` unless the task is the changelog or the human docs.
2. Run `git status`, `git log -8 --oneline`, `git diff`.
3. Do not read `play.html`, `pack.json`, or the rest of the tree unless the task needs them.
4. Summarize branch, uncommitted work, last commit, what STATUS says is next, and any STATUS vs git mismatch. Then wait unless the user already gave the task.

## Hard rules

- These two files stay small. `AGENTS.md` is a map: if a change alters an invariant, replace that bullet. Do not append a session log or restate README. `STATUS.md` replaces `## Now` and edits `## Still true` in place. Do not add a “Last session” log. Keep STATUS near 40 lines; if it grows past that, cut before finishing.
- README **Version history** is the only changelog. When the app ships, add one bullet there, replace `STATUS.md` `## Now` with one sentence, and update any invariant this change broke.
- Bump `appVersion`, the Home version line, and README only when the app changes (`MAJOR` new modes / big redesigns / breaking behavior, `MINOR` new features or noticeable UX, `PATCH` small fixes). Editing these two notes alone does not bump the version. Show the version on Home only.
- Small diffs only. Do not refactor or rewrite unless asked.
- No new framework (React, Vue, etc.) unless asked. Do not rip out the Tailwind CDN.
- Do not break or rewrite Bible `pack.json` cards unless the task is a specific card fix.
- No secrets, API keys, or model weights in the repo. No Google Sheets API.
- Do not push unless the user asks after review.
- Do not spawn subagents unless the user has approved them for that task. If a task would go faster with subagents, ask first.

## How to test locally

```powershell
python -m http.server 8080
```

Open http://localhost:8080. Keep `index.html`, `play.html`, `data/`, `js/`, `css/`, and `assets/` together.

## Approving a public pack

1. Convert/review the submitted `pack.json` (and any audio).
2. Copy into `data/<mode>/<slug>/pack.json` (audio under that folder’s `audio/`).
3. Add a row to that mode in `data/catalog.json`.
4. Commit to `main` only when the user asks after review. Hostinger deploys from `main`.

## Not built

Do not start these unless asked:

- Hosted Google Sheet “Make a copy” template URL
- Formspree (or similar) submit inbox
- Guests picking a team from their phone (Pictionary, Flashcards, or Jeopardy)
- Jeopardy Daily Double, Final Jeopardy, or buzzers
- More Learn to Sing modules (breath control, and others)
- First official Liturgies, Hymns, or Spiritual Songs pack
- Cloud sync of personal packs
- Logged-in admin review dashboard
- Language-model help via API
- Other language packs (same `speech` block; if the browser has no voice, do not send isolated glyphs to TTS)
