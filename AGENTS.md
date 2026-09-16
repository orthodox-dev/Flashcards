# Flashcard App

Static flashcard web app (v4.24.0), branded **Step by Step**. Official Bible content is from Pope Shenouda III’s *Quizzes on the Holy Bible*: 366 cards in 23 categories. Study alone, play a scored team flashcard game, play a Jeopardy-style board, free-draw, play Pictionary, or train pitch under Music. Hub buttons skip catalog modes with `"hidden": true`. Visible hub modes: Games (`bible`), Languages, Music. Games opens an engine picker (`mode.games`): Flashcards, Jeopardy, Drawing. Drawing skips Bible packs (`skipPacks`) and opens `drawing.html` (Free Draw and Pictionary). Pictionary uses its own word packs (`pictionaryPacks` on the drawing game), not flashcard `q`/`a` cards. Guests can join Pictionary, Flashcards (game mode), or Jeopardy with a 4-letter code, a QR on the host bar, or a copied/shared `join.html?room=CODE` link. Pictionary guests never receive the word. Flashcards and Jeopardy guests see the question, then the answer when the host reveals it. Liturgies (`trivia`) stay in the catalog, hidden. Music lists nested categories Learn to Sing, Hymns, and Spiritual Songs. Learn to Sing skips packs (`skipPacks`) and opens `sing.html` (Pitch Training; more modules later). Hymns and Spiritual Songs still have empty pack lists. Home, Games engines, and pack lists use square cover tiles (image + caption).

## Files

| File | Role |
| --- | --- |
| `index.html` | Hub: pick visible modes as square cover tiles (skips `"hidden": true`). |
| `mode.html` | Mode landing: Games engine tiles, or official + personal packs. |
| `play.html` | Flashcard study/game UI. |
| `jeopardy.html` | Jeopardy board: team setup, 6×5 grid, host scoring. |
| `drawing.html` | Drawing landing (Free Draw / Pictionary), Pictionary setup, and the shared canvas. Guest view: `drawing.html?room=CODE`. |
| `sing.html` | Learn to Sing landing (Pitch Training tile) and the pitch trainer HUD. |
| `join.html` | Guest types a 4-letter room code, then opens the matching viewer (Pictionary, Flashcards, or Jeopardy). |
| `library.html` | Personal packs stored in this browser. |
| `import.html` | CSV / XLSX / published Google Sheet CSV / `pack.json` → play or save. |
| `submit.html` | Convert a template to `pack.json` and send it for review. |
| `css/app.css` | Shared styles. Tailwind still via CDN. |
| `css/sing.css` | Pitch Training HUD styles (navy/gold, not the light hub frame). |
| `js/` | Vanilla JS. Shared: `catalog.js`, `pack.js`, `play.js`, `storage.js`, `spreadsheet.js`, `convert.js`, `import.js`, `audio.js`, `submit.js`, `jeopardy.js`, `drawing.js`, `sing.js`, `session.js`, `rooms-ui.js`, `qrcode.js`. Page scripts: `hub.js`, `mode.js`, `library.js`. |
| `realtime/` | Cloudflare Worker + Durable Object for live rooms (`wrangler.toml` has no account id or tokens). |
| `data/catalog.json` | Official modes and packs (the public list). |
| `data/<mode>/<slug>/pack.json` | One official pack. Bible: `data/bible/shenouda-quizzes/pack.json`. Languages: `data/languages/egyptian-arabic-alphabet/pack.json`, `data/languages/coptic-bohairic/pack.json`. Pictionary: `data/pictionary/coptic-family/pack.json` (word list, not quiz cards). |
| `data/<mode>/<slug>/audio/` | Optional audio files referenced from that pack. |
| `assets/images/CopticCross2.png` | Cross mark inside the light hub panel (`--coptic-cross`). Also used faintly on play-card fronts. |
| `assets/images/modes/` | Home mode cover images (`games.jpg`, `languages.jpg`, `music.jpg`). |
| `assets/images/games/` | Games-engine cover images (`flashcards.jpg`, `jeopardy.jpg`, `drawing.jpg`). |
| `assets/images/music/` | Music tiles (`learn-to-sing.jpg`, `pitch.jpg`). |
| `assets/audio/piano/` | Short FluidR3 piano one-shots for the tuner keyboard. |
| `assets/images/sing/` | Note Walls sprites (`bg-hall.jpg`, `wall-brick.jpg`, `orb.png`, `hole-ring.png`). |
| `assets/images/packs/` | Official pack covers (`shenouda-quizzes.jpg`, `egyptian-arabic-alphabet.jpg`, `coptic-bohairic.jpg`). |
| `assets/images/CopticCross.png` | Default cover tile when a pack or mode has no `image` (navy field, gold cross). |
| `schema/pack.v1.json` | JSON Schema for `pack.json`. |
| `schema/templates/` | CSV + XLSX templates and Google Sheet instructions. |
| `README.md` | Human docs. |
| `AGENTS.md` | Agent memory (this file). |
| `STATUS.md` | Current status for future sessions. |
| `.gitignore` | Ignores OS junk, editor files, `.env`, `node_modules/`, logs, `terminals/`. |

No build step. SheetJS is loaded from CDN on Import and Submit only (Excel files).

## One card in `pack.json`

Each card object has:

```json
{ "q": "question text", "a": "answer text", "hint": "short cue" }
```

Optional:

```json
{ "q": "...", "a": "...", "hint": "...", "audio": { "q": "audio/file.mp3", "a": "audio/file.mp3" } }
```

- `q`, `a`, `hint` are the stored text keys. Do not rename them without updating `js/play.js`.
- At load time JS assigns `id` as `"<SECTION>::<index>"` (not stored in the file).
- Spreadsheet authors use columns `section, question, answer, hint, audio_q, audio_a`. `js/convert.js` maps `question`/`answer` → `q`/`a`.

A pack wraps sections:

```json
{
  "id": "shenouda-quizzes",
  "title": "Quizzes on the Holy Bible",
  "mode": "bible",
  "version": "1.0.0",
  "source": "Pope Shenouda III, Quizzes on the Holy Bible",
  "sections": { "<CATEGORY NAME>": [ cards ] }
}
```

Language packs may add pack-level `speech` (`lang`, optional `fallbackLangs`, `text` default `q`, `autoPlayOnFlip`). Optional card `speak` is English phonetic text for TTS when `speech.text` is `"speak"` (Coptic: no browser Coptic voice, so English respellings). Native `audio.q` / `audio.a` files still win when present.

## UI (what exists)

**Hub** (`index.html`): choose Games / Languages / Music as square cover tiles (image + title + description). Liturgies stay in `catalog.json` with `"hidden": true` and are skipped when drawing Home buttons. Dark page, off-white `.app-frame` panel, Coptic cross in a small navy medallion (not a full-page background). Nav links are high-contrast pills. Same chrome on mode / library / import / submit. Play and Jeopardy setup use the light frame; the Jeopardy board, Drawing canvas, and Pitch Training HUD are full-screen dark.

**Mode** (`mode.html?mode=bible`): Games shows engine tiles from catalog `games` (Flashcards, Jeopardy, Drawing). `mode.html?mode=bible&game=flashcards` (or `jeopardy`) lists official + personal packs as square cover tiles; headings **Official packs** and **On this device** stay. Pack tiles use that engine’s `playPage` (`play.html` or `jeopardy.html`). Drawing has `skipPacks` and opens `drawing.html` (no pack list). Languages still opens straight to packs. Catalog `image` is optional; missing art uses `assets/images/CopticCross.png`. Music lists nested categories (Learn to Sing, Hymns, Spiritual Songs). A category with `skipPacks` and `playPage` (Learn to Sing → `sing.html`) is not a pack destination; `flattenCatalogModes` skips those so Import/Submit still only lists Hymns and Spiritual Songs under Music. `games` is not flattened into Import/Submit.

**Drawing** (`drawing.html`): landing tiles Free Draw and Pictionary. Free Draw is a full-viewport canvas with a left tool rail: pen, line thickness popover, color swatch popover, eraser (opens size popover), clear (confirm), fullscreen, back. Thickness and color menus are `position: fixed` beside the clicked button and close after a choice. Pointer events cover mouse, finger, and stylus. iOS has no element Fullscreen API; the canvas already fills the viewport.

**Learn to Sing** (`sing.html`): Music category with `skipPacks`. Landing uses hub chrome and lists training modules as square tiles. **Pitch Training** is the only live module (Tuner, Note Walls, Scale Run). The HUD uses navy/gold like the rest of the app. Tuner: sampled piano (Hold keeps a pitch bed so you can sing along; the same key replays instead of clearing); choir voice types on the tuner in one scrolling row; YIN F0; coaching scores the stable center after ~200ms onset lock. When the singer stops, Mean / Held / Stable / Scoop and the last note stay on screen. On a phone the cents meter and staff stay in view (compact chrome; the tuner panel scrolls if Safari’s bars eat height). **Note Walls:** one-octave Do–Do run in the chosen voice type (tuner voice is the default); solid navy/gold walls. A miss pushes the whole remaining line back as one (even spacing, no overlap); three blocked hits on the same wall cost a life. A pass plays a soft chime and the ring spins. Several walls on screen; zoomed out so the next is visible. Casual / Normal / Expert keep hole sizes and 2s / 1.25s / 0.75s between walls. Starting Do is picked on the piano (tuner key sets it too). Every pattern starts and ends on that Do. Last wall lingers, then a score popup (Try again or Change setup). Optional reference piano (On by default; footer ♪ toggles it). **Scale Run:** one octave low→high or high→low from the same piano Do; same difficulty timing; teacher piano highlights each note and plays only when reference piano is On. Same score popup. Tuner / guide piano is the sample only (no sine overlay); Hold loops the sample tail. Opening Pitch Training shows the mic card every visit if the stream is not live; `getUserMedia` runs from Allow / Start microphone (one request, same tap). While listening, iOS `audioSession` is `play-and-record` (setting `playback` first blocked capture). After stop, session returns to playback/auto. Audio is not uploaded. Back stops the microphone. Breath control and other modules are not built.

**Pictionary** (same page): setup picks a word pack and an optional timer (typed minutes). Who can watch: this device only, or others join with a code. Optional 2–4 named teams; the host awards +/− points (Jeopardy-style). Play reuses the Free Draw canvas. If others can join, the host first sees a ready screen (code, QR, guest count, Start round) — the word and timer do not begin until the host starts. A top bar shows the current word (hide/show), progress, timer if on, Next word, join code, a small QR / Invite (copy or share `join.html?room=CODE`), and team scores. Same-screen guessers still see the word unless it is hidden. Guests open `join.html`, type the code, and see the canvas (letterboxed to the host aspect ratio), progress, timer, and scores — never the word. They do not pick a team yet. Time’s up offers Next word or Keep drawing on the host; guests wait. Ending a team round shows ranked scores. Flashcards game mode and Jeopardy use the same join rooms: host ready screen, QR/Invite, guests see the question (not the answer until the host flips or reveals it). Guests do not pick a team yet.

**Play** (`play.html?source=official&mode=bible&pack=shenouda-quizzes`)

- Collapsible category picker: none selected by default; search, Select All, Clear All, Random 5. Opening Alphabet chart or Categories scrolls that bar to the top of the screen. Start is disabled until at least one category is picked.
- Language packs: alphabet chart starts collapsed. Isolated Arabic letters speak fuller citation names (`أَلِف`, `بَاء`, `يَاء`) with `lang: ar-EG`; the chart still shows English phonetics (`hint`: alef, be, geem). Beginner words use Arabic `q`. Coptic letters and words never send glyphs to TTS; they play the card `speak` field with an English voice (dictionary words or spaced lowercase syllables, not hyphenated ALL-CAPS). Alphabet letters with a Unicode case pair (Coptic) show uppercase left and lowercase right on the chart and on the card front; Arabic stays one glyph. Chart `lang`/`dir` follow the script (Arabic RTL, Coptic LTR). On iPhone/iPad, `speak()` runs in the tap (Chromium desktop still waits 60ms after cancel). Flip waits 1 second; iOS queues a silent utterance on the flip tap so the delayed speak is allowed. TTS prefers installed natural Arabic voices for Arabic packs, then speaks with `lang: ar-EG` so OneCore voices (e.g. Hoda) can play even if they are late to `getVoices()`. The no-voice note (device UI language: English or Arabic) sits above the chart only if Arabic speech fails. Coptic does not show that note.
- Session type: Study or Game.
- Round size: 10 / 20 / 30 / all (Study and free-for-all). Rotation uses 5 / 7 / 10 cards per team.
- Game only: free-for-all vs take-turns rotation; 2–4 named teams; optional random first turn in rotation; this device only vs others can join with a code (ready screen, QR/Invite). Guests see the question and scores; the answer is sent when the host flips.
- Separate seen-history reset for study vs game, now keyed per pack.
- **Flip:** tap the card or **Flip Card**. Front = `q`, back = `a`.
- **← / →:** previous / next through cards shown this round (← is dim on the first card). In study, → on the latest card is “keep in rotation” (−). In game, → advances the scoring card. Skip replaces the current card and does not keep it in the back stack.
- During a round the play view fills the viewport so the whole card stays on screen. Portrait: scores and progress above the card, controls below. Landscape, desktop, and TV: scores on the left, card in the center, controls on the right. Long answers scroll inside the card. Setup still uses the light hub frame.
- **No shuffle button.** Cards are picked at random when a session starts (unseen first when any remain).
- **💡:** toast hint. Alphabet letters use the pronunciation after `—` in `a` (e.g. “a as in father”). Other cards use `card.hint` (word romanization; Bible verse cues). If neither exists, the first `(...)` in `a`, else a pack-neutral line.
- **Audio:** Play question / Play answer buttons show only when that card has `audio.q` / `audio.a` (file packs). Language packs with `speech` tap alphabet-chart letters to hear the letter name (Arabic citation form, or Coptic English respelling); flipping a word card to the answer auto-plays `speech.text` (Arabic `q`, Coptic `speak`). A speaker button under the card (not on it) replays. Native files win; otherwise Web Speech API with `speech.lang`. If an Arabic pack has no Arabic voice, English `hint` names play instead of staying silent.
- **Score (Game):** each team has + / −. Scores may go negative. Free-for-all: every team can score the same card. Rotation: only the active team scores/skips; card front is themed to that team. Skip replaces the card without advancing the round count.
- **Score (Study):** − keep in rotation, + mark learned. Progress = learned / round size.
- **End Round:** study ends immediately; game asks to confirm if scoring cards remain. Then a results modal and back to the pack’s selection screen.

**Jeopardy** (`jeopardy.html?source=official&mode=bible&pack=shenouda-quizzes`): own page, not `play.js`. Setup (light chrome): pick exactly 6 pack sections with at least 5 cards each (Random 6 / Clear), 2–4 named teams; this device only vs others can join. Start builds a 6×5 board: five shuffled cards per category, values 200–1000 (not difficulty). If others can join, a ready screen (code, QR, Start) waits before clues. Full-screen navy/gold board; used cells empty. Tap a cell to consume it and show the clue (`q`); Show answer reveals `a`; host may −value a team (wrong, can repeat on other teams) then +value one team (correct) or Nobody. Scores may go negative. Guests see the board and clue, then the answer when revealed. End game confirms if clues remain; clearing the board auto-ends. Results then Play again (back to setup) or Back to packs. No buzzers, Daily Double, Final Jeopardy, or seen-history.

**Import:** CSV, XLSX, published Google Sheet CSV URL, or `pack.json`. Use once (sessionStorage) or save to IndexedDB on this device.

**Submit:** same convert step, then download `pack.json` and email it or open a GitHub issue. You approve by adding `data/<mode>/<slug>/pack.json` and a row in `catalog.json`.

Progress lives only on the device:

- Study: `flashcards-seen-study::<packId>`
- Game: `flashcards-seen-game::<packId>`
- Legacy `bible-flashcards-seen-study` / `-game` / `bible-flashcards-seen` are migrated for the Shenouda pack.

Personal packs and audio blobs live in IndexedDB (`flashcards-app`). Nothing is uploaded automatically.

## How a pack is loaded

`play.html` reads `source`, `mode`, and `pack` query params. Official packs: `fetch('data/catalog.json?v=' + the catalog.js query)` with `cache: 'no-cache'` (so iPhone Safari does not keep a pre-Games catalog), then `fetch(entry.path)`. Personal: IndexedDB. One-shot: `sessionStorage`.

Because of `fetch`, the app needs HTTP. Opening files as `file://` often fails.

## Stack and hosting

- Static HTML + vanilla JS + JSON. Tailwind via CDN. SheetJS CDN on Import/Submit.
- App version **4.24.0** lives in `data/catalog.json` (`appVersion`). The visible `vMAJOR.MINOR.PATCH` line is **Home (`index.html`) only**, lower-right of the panel. Pack files have their own `version` (Shenouda is `1.0.1`; Egyptian Arabic is `1.2.0`; Coptic is `1.0.1`; Pictionary Coptic & Family is `1.0.0`).
- Source of truth: GitHub `orthodox-dev/Flashcards`, branch `main`.
- Hostinger Git deploy from `main`. Live Hostinger URL: unknown.
- Pictionary join rooms run on a Cloudflare Worker (`realtime/`, deployed with Wrangler). The Worker URL in `js/session.js` is public. Room codes are the access control. Host refresh reconnects with the host token in `sessionStorage` (this device only, not git). The Worker waits 3 minutes after the host drops before ending the room. Wrangler login and account id stay on the machine (`.wrangler/` is gitignored). Do not put account ids, emails, tokens, or host tokens in the repo.

## Session start

1. Read `STATUS.md` and `AGENTS.md` only.
2. Run `git status`, `git log -8 --oneline`, `git diff`.
3. Do not read `play.html` / `pack.json` / the whole repo unless the task needs them.
4. Summarize branch, uncommitted work, last commit, what STATUS says is next, and any STATUS vs git mismatch. Then wait unless the user already gave the task.

## Hard rules

- Small diffs only. Do not refactor or rewrite unless asked.
- No new framework (React, Vue, etc.) unless asked. Do not rip out the existing Tailwind CDN.
- Do not break or rewrite current cards in the Bible `pack.json` unless the task is a specific card fix.
- No secrets, API keys, or model weights in the repo. No Google Sheets API.
- Do not push unless the user asks after review.
- Do not spawn subagents unless the user has approved them for that task. If a task would go faster with subagents, ask first.
- **Always bump the app version** when shipping a change, using `MAJOR.MINOR.PATCH` in README: MAJOR = new modes / big redesigns / breaking behavior; MINOR = new features or noticeable UX; PATCH = small fixes and tweaks. Update `data/catalog.json` `appVersion`, Home chrome, README history, `AGENTS.md`, and `STATUS.md`. Show the version on Home only. Do not bump a pack’s `version` unless that pack’s cards or metadata changed.

## How to test locally

Serve this folder over HTTP:

```powershell
python -m http.server 8080
```

Then open http://localhost:8080

Keep `index.html`, `play.html`, `data/`, `js/`, `css/`, and `assets/` together.

## Approving a public pack

1. Convert/review the submitted `pack.json` (and any audio files).
2. Copy into `data/<mode>/<slug>/pack.json` (audio under that folder’s `audio/`).
3. Add a row to that mode in `data/catalog.json`.
4. Commit to `main` only when the user asks after review. Hostinger deploys from `main`.

## Planned — not built

- Hosted Google Sheet “Make a copy” template URL
- Formspree (or similar) submit inbox
- Guests picking a Pictionary team from their phone
- Jeopardy Daily Double, Final Jeopardy, or buzzers
- More Learn to Sing modules (breath control, etc.)
- First official Liturgies, Hymns, or Spiritual Songs pack
- Cloud sync of personal packs
- Logged-in admin review dashboard
- Language-model help via API
- Other language packs: same `speech` block. Coptic already ships with English phonetic `speak` text; native recordings still win if added later. Languages with no browser voice should not send isolated glyphs to TTS.
