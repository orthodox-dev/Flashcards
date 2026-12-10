## Demo

Live demo: https://deepskyblue-antelope-756920.hostingersite.com/

![Step by Step home: Games, Languages, and Music](docs/screenshots/01-home.png)

![A flashcard front: the question side of a Holy Spirit card](docs/screenshots/02-card-front.png)

![A flashcard back: the answer side, after flipping](docs/screenshots/03-card-back.png)

![Study progress: cards marked learned fill the round bar](docs/screenshots/04-study-progress.png)

## Built with Grok

Step by Step is built iteratively with Grok Build (CLI + editor) and Cursor. I plan in markdown first, then let the agent implement, test, and refine.

**How I plan**

- Keep a short map of the app in markdown that the agent reads at the start of a session, and open a source file only when the task touches it.
- Keep a one-page status snapshot that is replaced, not appended, so it never drifts from the code.

**Markdown files in this repo**

- `AGENTS.md`: a map of the app, not a manual: what each page and script does, the catalog and pack rules, and the invariants to keep.
- `STATUS.md`: the current snapshot: version, what shipped last, known limits, and what is next.
- `README.md`: the human docs. The version history here is the only changelog.

**How the work moves**

- There is no build step, so changes are tried in the browser locally, reviewed, and pushed only when I ask.
- The site deploys from `main`.

**Agent routing**

- A primary Grok Bot routes work to specialist bots: `coder-v1` for code, `astro-review` for the review pass before a commit, `ui-taste` for UI advice, and `ticket-router` for tickets.

# Step by Step

A browser flashcard app. Study on your own or play a scored team game. Official Bible content is from **Pope Shenouda III’s *Quizzes on the Holy Bible***. You can also import your own packs from a spreadsheet template.

**Version:** 4.24.0

Version numbers use `MAJOR.MINOR.PATCH`:

- **MAJOR** — large changes (new modes, big redesigns, breaking behavior)
- **MINOR** — mid-size changes (new features or noticeable UX work)
- **PATCH** — small fixes and tweaks

## Version history

- **4.24.0** — Note Walls: a miss pushes the whole remaining line back (even spacing, no overlap). Piano picks the starting Do for Note Walls and Scale Run (tuner key sets it too).
- **4.23.0** — Pitch Training: score popup with Try again on Note Walls and Scale Run. Tuner voice type is the default on those games. Note Walls shows the next wall coming (zoomed out), the last Do lingers, and every run starts and ends on Do.
- **4.22.0** — Pitch Training Note Walls and Scale Run: Casual / Normal / Expert (same hole sizes as the old Easy / Normal / Hard; walls and scale notes 2s / 1.25s / 0.75s apart). Reference piano toggle on both. Piano sample rings on its own — no sine tone on top.
- **4.21.0** — Pitch Training phone HUD: tuner keeps the cents meter and staff on an iPhone screen (compact chrome, one-line voice chips, scroll if still tall). Microphone: ask on every visit when it is not live; capture from Allow / Start (not a double request); iOS uses `play-and-record` while listening so Safari/Chrome/Firefox/Edge can actually get the mic.
- **4.20.0** — Note Walls: solid walls, one-octave Do–Do run, pass chime with a spinning ring. Scale Run: voice-type octave (low→high or high→low), teacher piano that plays and highlights each note.
- **4.19.0** — Pitch Training: last-note coaching stays on screen after you stop; Note Walls bounce back if you miss the hole, with voice-type range, up/down/random wall patterns, and navy/gold game art.
- **4.18.0** — Pitch Training tuner: longer/hold piano, same-key replay, voice types on the main screen, YIN restored, and coaching that scores the stable center of a sung note (±20¢ default hit window).
- **4.17.0** — Pitch Training: real piano samples at media volume, choir voice types (Bass through Soprano) for the keyboard range, McLeod pitch detection, and iPhone loud-speaker routing so the piano is not the quiet call earpiece.
- **4.16.0** — Pitch Training tuner: calmer held-note display, a clickable piano to hear and match a target (flat/sharp vs that note, or Any note for free-form), and navy/gold HUD colors to match Step by Step.
- **4.15.3** — Play shrinks question and answer type to stay inside the card. Packs may set `cardTextScale` (editor Preview A+/A−).
- **4.15.2** — Play cards keep author line breaks in questions and answers (`white-space: pre-wrap`).
- **4.15.1** — Shenouda pack **1.0.0 → 1.0.1**: fourteen CHILDREN / WORK / GIVING answers restored to the printed book (missing sentences, full verse quotes, and the book’s own references).
- **4.15.0** — Flashcards play: quieter score/next tones, a working previous-card arrow, and a card-first layout so the whole card stays on screen in landscape, on a desktop, or when mirrored to a TV.
- **4.14.1** — Pitch Training microphone: ask in the same tap as opening the module, in-app help instead of an alert (desktop, Android, iPhone), and looser fallbacks if the browser rejects strict mic settings.
- **4.14.0** — Music is on Home. Music landing adds **Learn to Sing** beside Hymns and Spiritual Songs. Learn to Sing opens Pitch Training (tuner, note walls, scale run) with on-device microphone pitch detection. Hymn and spiritual-song packs are still empty. Liturgies stay hidden.
- **4.13.1** — Jeopardy (and Flashcards game) minus from 0 can go negative. Category picker names use the full button width and wrap; the card count sits on a second row with the check so long titles do not overflow on phones.
- **4.13.0** — Flashcards game mode and Jeopardy can host a join room like Pictionary: others join with a 4-letter code, QR, or copied/shared link. Guests see the question and scores; the answer appears when the host flips the card or reveals the Jeopardy clue. Study mode stays this-device-only. Pictionary is unchanged.
- **4.12.1** — Pictionary host refresh keeps the room: host token stays in sessionStorage on that device, the Worker waits 3 minutes to reconnect, and guests see “Host reconnecting…”. Ending from setup still closes the room.
- **4.12.0** — Pictionary host ready screen: when others can join, the word and timer wait until the host taps Start round. Guests see a waiting screen, never the word.
- **4.11.0** — Pictionary host Invite: QR on the bar, copy join link, and Share when the phone/browser supports it. Guests still never see the word.
- **4.10.2** — Games on iPhone: catalog.json and mode/hub scripts are cache-busted so Safari does not keep a pre-Games-picker catalog (which skipped Flashcards / Jeopardy / Drawing and jumped to the Bible pack). Pack lists stay hidden until the engine tiles are ready.
- **4.10.1** — Pictionary guest canvas letterboxes to the host’s aspect ratio so drawings are not squished on phones. Stroke thickness scales with that size.
- **4.10.0** — Pictionary teams on the host: optional 2–4 named teams, +/− scoring, ranked results. Guests can see scores; they do not pick a team yet.
- **4.9.0** — Pictionary join-by-code: host can let others watch from their own phones. Guests open Join, type a 4-letter code, and see the canvas and timer only — never the word. Live rooms run on a Cloudflare Worker (no account ids, emails, or tokens in the repo). Solo “this device only” is unchanged. No teams yet.
- **4.8.0** — Pictionary: Coptic & Family word pack (30 prompts, separate from Bible cards), optional typed timer, same-screen play on the Free Draw canvas. Hide the word if guessers can see the device. No teams or extra-device viewers yet.
- **4.7.1** — Drawing thickness, eraser size, and color popovers sit beside the button that opened them and close after a choice (they were clipped inside the tool rail, so Firefox showed nothing).
- **4.7.0** — Drawing is playable: Games opens a Free Draw canvas (pen, thickness, color palette, eraser, clear, fullscreen) with a Pictionary tile still coming soon. Pack files unchanged.
- **4.6.0** — Games opens Flashcards, Jeopardy, or Drawing (coming soon). Jeopardy is a full-screen 6×5 board on its own page: pick 6 categories, name 2–4 teams, host awards or subtracts point values. Flashcards play is unchanged. Pack files unchanged.
- **4.5.1** — Opening Alphabet chart or Categories on the play setup screen scrolls that bar to the top. Categories no longer shows “Tap a topic to include or exclude it”; the action buttons sit closer under the bar.
- **4.5.0** — Alphabet charts and letter-card fronts show uppercase on the left and lowercase on the right when the letter has a Unicode case pair (Coptic `Ⲁ ⲁ`). Arabic stays a single glyph. Pack files unchanged.
- **4.4.1** — Coptic English TTS no longer spells unknown hyphenated names. Letter Ⲅ says **gamma** (not “G H A mma”); other `speak` strings use dictionary words or spaced lowercase syllables. Pack version 1.0.1.
- **4.4.0** — Second Languages pack: **Coptic** (32-letter Greco-Bohairic alphabet + 50 beginner words). Browsers have no Coptic voice, so taps play English phonetic respellings (`speak`) instead of Coptic glyphs. Chart and cards use large Coptic type.
- **4.3.11** — Language TTS speaks in the tap on iPhone (no 60ms delay that dumped audio to the earpiece). Letter names use fuller citation forms so alef and ye are closer in loudness. Flip still waits 1s; iOS unlocks speech on the flip tap.
- **4.3.10** — Play 💡 uses each card’s own cue: letter sound after the em dash, word `hint` (romanization), or the stored Bible `hint`. No more generic “biblical story” toast on language cards.
- **4.3.9** — Alphabet-chart taps speak Arabic letter names (`أَلِف`, `بيه`, …) while the chart still shows English phonetics (alef, be, geem). Isolated glyphs are never sent to TTS.
- **4.3.8** — Alphabet-chart taps speak the pack’s letter names (alef, be, geem) instead of isolated Arabic glyphs, which TTS was reading as MSA names like “alif”.
- **4.3.7** — Shenouda pack tile uses a square crop of the printed *Quizzes on the Holy Bible* cover (title and cathedral dome cross in frame).
- **4.3.6** — Language-card questions use the large alphabet type for every Arabic prompt, not only 1–3 characters.
- **4.3.5** — No-voice note uses the device UI language (English or Arabic). Flipping to an answer waits 1 second before pronunciation plays.
- **4.3.4** — Language TTS prefers installed natural Arabic voices (then `lang: ar-EG` so Windows OneCore voices like Hoda can play). The no-voice note only appears if Arabic speech actually fails. Tighter padding above that note.
- **4.3.3** — Alphabet chart starts collapsed. If the device has no Arabic voice, a help note with a Microsoft language-pack link sits above the chart, not inside it.
- **4.3.2** — Play setup starts with no categories selected; Start stays disabled until the user picks topics.
- **4.3.1** — Language pronunciation no longer fails silently when the device has no Arabic voice; English names play instead, with a note on the alphabet chart.
- **4.3.0** — Language packs can pronounce letters and words: tap a letter on the alphabet chart; flipping a card auto-plays the target language, with a replay button under the card. Native recordings play when present; otherwise the browser’s Arabic voice is used.
- **4.2.1** — Alphabet chart type enlarged (3 columns on phone, 4 on desktop) so English names are readable.
- **4.2.0** — First Languages pack: **Egyptian Arabic** (Alphabet + 50 beginner words). Play setup shows an in-order alphabet chart before flashcards.
- **4.1.7** — Library, Import, Submit, and play dark panels use navy and gold instead of cold slate.
- **4.1.6** — Wider gap between cover columns; fallback Coptic-cross tile uses navy and gold.
- **4.1.5** — Cover tiles sized like phone album art; missing pack art uses `CopticCross.png`.
- **4.1.4** — Home and mode pack lists use square cover tiles (image + caption). Shenouda pack uses a book-cover tile.
- **4.1.3** — Home skips catalog modes marked `"hidden": true` (Liturgies and Music). Games and Languages stay on the hub; hidden modes remain in `catalog.json`.
- **4.1.2** — Home version moved to the lower-right of the panel.
- **4.1.1** — Play/study uses the light hub chrome; Coptic cross hidden during a round; green hint/instruction popups centered; cream medallion. App version is shown on the Home page only.
- **4.1.0** — Branded **Step by Step**. Hub modes: Games, Languages, Liturgies, Music (Hymns and Spiritual Songs). Off-white hub panel on a dark page; Coptic cross in a header medallion. Mode ids `bible` and `trivia` unchanged.
- **4.0.0** — Multi-mode packs, spreadsheet import, IndexedDB library, submit-via-download.
- **3.0.0** — MAJOR.MINOR.PATCH versioning; study/game engine.
- **1.x / 2.x** — Single-page Bible flashcards.

## Features

- **Hub** to pick a mode as a square cover tile (Games, Languages, and Music; Liturgies stay in the catalog, hidden)
- **Games** then picks an engine: Flashcards, Jeopardy, or Drawing
- **Music** then picks Learn to Sing, Hymns, or Spiritual Songs. Learn to Sing currently has Pitch Training (tuner with a sampled piano and choir voice ranges, note walls, scale run); hymn and song packs are empty for now.
- **Drawing:** Free Draw canvas (mouse, finger, or stylus) with a left tool rail; Pictionary uses a separate word pack, optional timer, optional teams, and join-by-code on the same canvas. Guests can join with a 4-letter code, a QR, or a copied/shared link, and never see the word.
- **Flashcards game mode** and **Jeopardy** can use the same join rooms: guests see the question (and the board, for Jeopardy) and scores; the answer waits until the host reveals it.
- **Jeopardy** board: 6 categories × 5 values, team scores, host awards points from the same pack cards
- Official packs plus packs saved in this browser
- **366 Bible questions** in **23 categories** (search, select all, clear, or pick 5 at random)
- Flip a card to see the answer; **hint** button shows a short cue
- Optional **audio** on a card when the pack includes it; language packs fall back to the device’s speech voice when no recording is present. Coptic uses English phonetic respellings because there is no Coptic browser voice.
- **Alphabet chart** letters are tappable to hear pronunciation; letters with upper and lower case (Coptic) show both in one cell. Flipping a language card auto-plays, and a speaker under the card replays without flipping
- **Study mode:** mark a card learned (`+`) or keep it in rotation (`−`); seen cards are remembered in the browser
- **Game mode:** 2–4 named teams (all teams compete, or take turns)
- Import **CSV**, **Excel**, a **published Google Sheet CSV URL**, or `pack.json`
- Submit a pack for the public list (you review it, then it is added to the catalog)

## How to run

The app loads JSON with `fetch`, so it needs to be served over HTTP.

From this folder:

```powershell
python -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

Progress is stored only on this device (localStorage + IndexedDB). Pack files are not uploaded automatically. Optional Pictionary join rooms send drawing strokes (not the secret word) through a public Cloudflare Worker. Wrangler credentials never go in git.

## How to use

1. Choose a mode (Games, Languages, or Music). Games then asks Flashcards, Jeopardy, or Drawing. Music then asks Learn to Sing, Hymns, or Spiritual Songs.
2. Open an official pack, a pack from **My Library**, or **Import**.
3. Flashcards: pick **Study** or **Game**, set questions per round, and start. Tap the card or **Flip Card** to see the answer. Use **💡** for a hint.
4. Jeopardy: pick 6 categories and 2–4 team names, then play the board. Show the answer and award or subtract that cell’s value.
5. Drawing: pick **Free Draw** or **Pictionary**. Free Draw is a blank canvas. Pictionary picks a word pack and an optional timer, then uses the same drawing tools. Hide the word if guessers can see the screen.
6. Music → Learn to Sing → **Pitch Training**: a card asks for the microphone each visit until it is running. Tap **Allow microphone**. If it is blocked, the card says how to turn it on for this computer or phone (site permission, not only the OS Safari/Chrome toggle). Audio stays on this device.

## Import your own cards

Download a template, fill one row per card, then use **Import**:

- [CSV template](schema/templates/flashcards-template.csv)
- [Excel template](schema/templates/flashcards-template.xlsx)
- [Google Sheet instructions](schema/templates/GOOGLE-SHEET.md)

Required columns: `section`, `question`, `answer`. Optional: `hint`, `audio_q`, `audio_a` (filenames; attach the audio files on Import).

The app converts the sheet to `pack.json`. Choose **Use once** (this tab only) or **Save to this device**.

To offer a pack to everyone, use **Submit a pack**, download the converted `pack.json`, and send it. Approved packs are added under `data/<mode>/<slug>/` and listed in `data/catalog.json`.

## Bible categories

| Category | Cards |
| --- | ---: |
| FIRST | 30 |
| WHO? | 31 |
| THE APOSTLES | 30 |
| ST. PAUL’S ASSISTANTS AND DISCIPLES | 6 |
| THE HOLY SPIRIT | 47 |
| FASTING | 7 |
| WAYS IN WHICH GOD SPOKE | 10 |
| GOD'S PROMISE | 5 |
| AFTER THE RESURRECTION | 11 |
| WOMEN | 19 |
| MOTHERS | 8 |
| THE HOLY VIRGIN | 12 |
| CHILDREN | 20 |
| KINGS AND PROPHETS | 19 |
| CHURCH SACRAMENTS | 7 |
| WORSHIP IN THE OLD TESTAMENT | 10 |
| FROM THE PARABLES OF LORD JESUS | 8 |
| WORK | 11 |
| GIVING | 14 |
| PERSONALITIES | 9 |
| ABOUT LORD JESUS CHRIST | 32 |
| MISCELLANEOUS | 8 |
| SPECIALISED CHAPTERS | 12 |

## Adding an official pack

1. Put `pack.json` (and optional `audio/`) in `data/<mode>/<slug>/`.
2. Add a row under that mode in `data/catalog.json`.
3. Reload; no build step is required.

Card shape inside `sections`:

```json
{
  "q": "Question text",
  "a": "Answer text",
  "hint": "Short hint (verse or name)"
}
```

## License

No license file is included. The Bible quiz content follows Pope Shenouda III’s *Quizzes on the Holy Bible*.
