# Status

## Last session

- Bumped **4.23.0 → 4.24.0** (MINOR: Note Walls miss rewinds the whole remaining line together, even spacing. Piano picks starting Do for Note Walls and Scale Run; a Tuner key sets the same Do.)
- Bumped **4.22.0 → 4.23.0** (MINOR: Note Walls and Scale Run score popup with Try again. Tuner voice is the default. Note Walls shows the next wall (zoomed out), last Do lingers, every run starts and ends on Do.)
- Bumped **4.21.0 → 4.22.0** (MINOR: Note Walls and Scale Run Casual / Normal / Expert — same hole sizes as Easy / Normal / Hard, walls and scale notes 2s / 1.25s / 0.75s apart. Reference piano toggle. Piano sample no longer layers a sine tone.)
- Bumped **4.20.0 → 4.21.0** (MINOR: Pitch Training phone HUD so the cents meter and staff stay on an iPhone 15 Pro; tuner panel can scroll. Mic card on every visit if the stream is not live; `getUserMedia` only from Allow / Start. iOS `play-and-record` while listening — `playback` before capture was blocking Safari even when Settings → Safari → Microphone was On.)
- Bumped **4.19.0 → 4.20.0** (MINOR: Note Walls solid one-octave Do–Do run, pass chime + spinning ring. Scale Run: voice-type octave with teacher piano that plays and highlights notes.)
- Bumped **4.18.0 → 4.19.0** (MINOR: Tuner keeps last Mean/Held/Stable/Scoop after you stop. Note Walls: bounce-back on a miss, voice-type range, up/down/random patterns, navy/gold sprites.)
- Bumped **4.17.0 → 4.18.0** (MINOR: Pitch Training tuner. Longer/hold piano, same-key replay, voice types on the main screen, YIN restored, coaching on the stable center of a note.)
- Bumped **4.16.0 → 4.17.0** (MINOR: Pitch Training. Sampled piano at media volume, Bass–Soprano voice types, McLeod pitch detection, iPhone loud-speaker routing instead of the call earpiece.)
- Bumped **4.15.3 → 4.16.0** (MINOR: Pitch Training tuner. Less jumpy held-note display, clickable piano to hear/match a target with flat/sharp prompts, Any note still free-form, HUD restyled to navy/gold.)
- Bumped **4.15.2 → 4.15.3** (PATCH: Play fits question/answer text inside the card. Optional pack `cardTextScale` from the editor Preview size controls.)
- Bumped **4.15.1 → 4.15.2** (PATCH: Play question and answer text keep hard line breaks from pack.json.)
- Bumped **4.15.0 → 4.15.1** (PATCH: Shenouda pack **1.0.0 → 1.0.1**. Fourteen CHILDREN / WORK / GIVING answers now follow the printed book: restored truncated sentences and quotes, and switched a few cards to the book’s verse references.)
- Bumped **4.14.1 → 4.15.0** (MINOR: Flashcards play. Softer +/− / next tones. ← walks cards shown this round and is dim on the first card. The round view fills the viewport so the whole card stays visible: portrait stacks scores above and controls below; landscape / desktop / TV puts scores on the left and controls on the right.)
- Bumped **4.14.0 → 4.14.1** (PATCH: Pitch Training microphone. Opening the module asks in the same tap. In-app card instead of `alert()`, with desktop / Android / iPhone unblock steps. Constraint fallbacks, AudioContext unlock, `play-and-record` on iOS, in-app-browser warning, resume on tab-return.)
- Bumped **4.13.1 → 4.14.0** (MINOR: Music is on Home. Music landing adds **Learn to Sing** beside Hymns and Spiritual Songs. Learn to Sing opens `sing.html`; Pitch Training is the first module — Tuner, Note Walls, Scale Run, on-device mic pitch detection from the old PitchPath page. Back stops the mic. Hymns / Spiritual Songs stay empty pack lists. Liturgies stay hidden.)
- Bumped **4.13.0 → 4.13.1** (PATCH: Jeopardy minus from 0 goes negative, including guest score sync. Flashcards game minus no longer floors at 0. Category buttons put the name on its own full-width line so long titles wrap; count and check sit on a row under the name.)
- Bumped **4.12.1 → 4.13.0** (MINOR: Flashcards game mode and Jeopardy host/join. Setup: this device only vs others can join. Join opens a ready screen (code, QR, guest count, Start). Guests type the code on Join and are routed to the right viewer. They see the question and scores; the answer is sent only after the host flips or reveals it. Study mode has no join. Pictionary unchanged. Worker stores a room `game` kind and GET `/room/CODE` for routing.)
- Bumped **4.12.0 → 4.12.1** (PATCH: Host refresh no longer kills a Pictionary room. sessionStorage keeps code/token/word/teams on that device; Worker grants a 3-minute reconnect window; canvas/scores reload from the Durable Object. Leave/End still wipes the room.)
- Bumped **4.11.0 → 4.12.0** (MINOR: Pictionary host ready screen. “Others can join” opens the room first: code, QR, guest count, Start round. Word, timer, and drawing stay off until the host starts. Guests wait with no word. This-device-only still starts immediately.)
- Bumped **4.10.2 → 4.11.0** (MINOR: Pictionary host Invite. Bar shows a small QR and Invite. Modal: large QR, 4-letter code, copy link, Share when `navigator.share` exists. Join URL is `join.html?room=CODE` on the current origin. Localhost note if the host URL would not work on a phone.)
- Bumped **4.10.1 → 4.10.2** (PATCH: iPhone Games landing. `catalog.json` and hub/mode scripts were cached without a version query, so Safari could keep a catalog from before the engine picker and show only Shenouda. Fetch now uses `?v=` + `cache: no-cache`. Official/personal pack panels start hidden.)
- Bumped **4.10.0 → 4.10.1** (PATCH: Pictionary guests letterbox the canvas to the host aspect ratio and scale stroke width, so a phone viewer is not a stretched copy of the desktop drawing.)
- Bumped **4.9.0 → 4.10.0** (MINOR: Pictionary teams on the host. Setup checkbox: 2–4 named teams. Host +/− scores; guests see names and points, not the word. Ranked results when the host ends a team round. Guests do not pick a team yet. No QR. Host refresh still ends the room.)
- Bumped **4.8.0 → 4.9.0** (MINOR: Pictionary join-by-code. Setup: this device only vs others can join. Host shows a 4-letter code. Guests open `join.html` and see canvas + timer only; the Worker strips the word and any unknown fields. Cloudflare Worker in `realtime/` deployed with Wrangler. No account id, email, or tokens in git. Solo play unchanged. No teams. Flashcards/Jeopardy join not built.)
- Bumped **4.7.1 → 4.8.0** (MINOR: Pictionary on the Free Draw canvas. Setup: Coptic & Family word pack (30 prompts, not Bible cards), optional timer with typed minutes, no teams. Play: shared screen, hide/show word, next word, time’s up. Multi-device viewers not built.)
- Bumped **4.7.0 → 4.7.1** (PATCH: Free Draw thickness / eraser-size / color menus were clipped by the left rail, so Firefox showed no popover. Menus are now fixed next to the clicked button and close after a pick.)
- Bumped **4.6.0 → 4.7.0** (MINOR: Drawing is playable. Games tile opens `drawing.html` (`skipPacks`, no pack list). Free Draw is a full-viewport canvas with a left tool rail: pen, thickness, color palette, eraser, clear, fullscreen. Pictionary is a coming-soon tile. Pack files unchanged.)
- Bumped **4.5.1 → 4.6.0** (MINOR: Games landing picks Flashcards / Jeopardy / Drawing. Jeopardy is `jeopardy.html` + `js/jeopardy.js`: 6×5 board from pack sections, 2–4 teams, host ± scoring. Drawing is a coming-soon tile. Flashcards and Languages unchanged. Pack files unchanged.)
- Bumped **4.5.0 → 4.5.1** (PATCH: play setup — opening Alphabet chart or Categories scrolls that bar to the top. Removed “Tap a topic to include or exclude it”; tighter gap above Select All / Random 5 / Clear All. All packs share play.html.)
- Bumped **4.4.1 → 4.5.0** (MINOR: alphabet charts and letter-card fronts show uppercase left / lowercase right when Unicode has a case pair. Coptic `Ⲁ ⲁ` etc. Arabic unchanged. Pack files unchanged.)
- Bumped **4.4.0 → 4.4.1** (PATCH: Coptic `speak` strings dropped ALL-CAPS hyphens that English TTS spelled letter-by-letter. Ⲅ / ghamma now says **gamma**. Chart labels unchanged. Pack **1.0.0 → 1.0.1**.)
- Bumped **4.3.11 → 4.4.0** (MINOR: official Coptic pack — 32 Greco-Bohairic letters + 50 beginner words. No Coptic browser voice, so TTS plays English phonetic `speak` text with `en-US`, never Coptic glyphs. Chart/cards use large LTR Coptic type. Cover tile at `assets/images/packs/coptic-bohairic.jpg`.)
- Bumped **4.3.10 → 4.3.11** (PATCH: iOS language TTS speaks in the tap instead of after 60ms, which was routing audio to the earpiece at whisper volume. Letter TTS uses fuller citation names so alef/ye are closer in loudness. Flip still pauses 1s; a silent unlock speak runs on the flip tap.)
- Bumped **4.3.9 → 4.3.10** (PATCH: 💡 no longer says “Think about the biblical story” on language cards. Letters toast the sound cue after `—` in `a`; words and Bible cards use stored `card.hint`.)
- Bumped **4.3.8 → 4.3.9** (PATCH: alphabet taps speak Arabic letter names with tashkeel / Egyptian teaching forms (`أَلِف`, `بيه`, …) via `ar-EG`. Chart still shows English phonetics. Isolated glyphs are never sent to TTS. English `hint` is only the no-Arabic-voice fallback.)
- Bumped **4.3.7 → 4.3.8** (PATCH: alphabet letters speak the pack `hint` name in English — alef, be, geem — instead of isolated glyphs / MSA names that TTS read as “alpha”/“alif”). Short names that English TTS would read as English words (`he`, `sad`, `dad`) are respelled for speech only (`heh`, `sahd`, `dahd`); chart labels stay the same.
- Bumped **4.3.6 → 4.3.7** (PATCH: Shenouda pack tile is a 1024×1024 JPEG crop of the printed *Quizzes on the Holy Bible* cover, framed so the title and the cross on the cathedral’s left dome stay in the square).
- Bumped **4.3.5 → 4.3.6** (PATCH: all Arabic language-card questions use the large alphabet type; longer beginner words wrap instead of staying `text-xl`).
- Bumped **4.3.4 → 4.3.5** (PATCH: no-voice note follows the device UI language; 1s pause before auto-play on flip-to-answer).
- Bumped **4.3.3 → 4.3.4** (PATCH: prefer installed natural Arabic voices; speak with `lang: ar-EG` so OneCore Hoda can play; no-voice note only after Arabic speech fails; less padding above the note).
- Bumped **4.3.2 → 4.3.3** (PATCH: alphabet chart starts collapsed; no-Arabic-voice note sits above the chart with a Microsoft language-pack help link).
- Bumped **4.3.1 → 4.3.2** (PATCH: play category chips start unselected so the user picks what to study or play).
- Bumped **4.3.0 → 4.3.1** (PATCH: pronunciation was silent on this PC because only English SAPI voices are installed).
- TTS prefers listed natural/local Arabic voices, then `utterance.lang = ar-EG` (so Windows OneCore Hoda can play even when late to `getVoices()`). English names and the help note appear only if Arabic speech errors. Chromium cancel-then-speak is delayed 60ms so the utterance is not dropped.
- Bumped **4.2.1 → 4.3.0** (MINOR: language-pack pronunciation).
- Egyptian Arabic pack **1.1.0 → 1.2.0** (added `speech` metadata only; cards unchanged).
- Alphabet chart letters are buttons: tap to hear. Isolated letters expand to fuller Arabic citation names (`أَلِف`, `بَاء`, `يَاء`) and speak with `ar-EG`. The chart still shows English `hint` labels. iPhone speaks in the tap (no 60ms delay). Native recording first, else words use browser TTS (`ar-EG` with `ar-SA` / `ar` fallbacks). English `hint` plays only if Arabic speech fails.
- Flipping a language **word** card to the answer auto-plays the target-language text (`q`), not the English gloss. Alphabet cards speak the Arabic letter name.
- Replay is a speaker button **under** the card (not inside `#flip-card`), so it cannot flip the card. Hidden on the question face.
- Bible / Games: still file-only Play question / Play answer; no TTS, no auto-play, no replay icon.
- Standing rule: always bump app version on shipped changes (MAJOR/MINOR/PATCH). Do not show `v…` on subpages.

## What works

- Static v4.24.0 hub (`index.html`) titled **Step by Step**, subtitle “games and learning tools to grow in the orthodox faith”, with phone-sized square cover buttons for Games, Languages, and Music and a wider gap between columns. Games opens engine tiles (Flashcards, Jeopardy, Drawing) from catalog `games`; packs stay on mode id `bible`. Drawing skips packs and opens `drawing.html`. Home, Drawing, Flashcards, and Jeopardy include a Join link. Liturgies remain in the catalog, hidden. Music is visible: Learn to Sing (`sing.html`, skipPacks), Hymns, and Spiritual Songs. Off-white content panel on a dark page; cream Coptic-cross medallion. Version line on Home only, lower-right. Packs without `image` use `assets/images/CopticCross.png` on a navy/gold tile. Library / Import / Submit / play dark panels are navy with gold edges, not slate gray. Alphabet chart is 3 columns on phone with larger English names; letters are tappable for pronunciation. Coptic chart cells and letter-card fronts show capital left and small right; Arabic stays a single glyph.
- Official Bible pack at `data/bible/shenouda-quizzes/pack.json` (pack version 1.0.1), listed under Games → Flashcards and Games → Jeopardy as a square crop of the printed book cover (`assets/images/packs/shenouda-quizzes.jpg`).
- Official Languages pack **Egyptian Arabic** at `data/languages/egyptian-arabic-alphabet/pack.json` (Alphabet 28 + Beginner words 50, pack version 1.2.0). Play setup shows an ordered alphabet chart above categories. Arabic questions (letters and beginner words) use the large alphabet type. Chart taps speak Arabic letter names while showing English phonetics; word cards auto-play Arabic `q`. Native files win when present.
- Official Languages pack **Coptic** at `data/languages/coptic-bohairic/pack.json` (Alphabet 32 + Beginner words 50, pack version 1.0.1). Greco-Bohairic church pronunciation. Chart/cards are LTR Coptic uncial. Alphabet tiles and letter-card fronts show uppercase left and lowercase right (derived with `toLowerCase()`; `q` stays the capital). Taps play English `speak` respellings as dictionary words or spaced lowercase syllables (`gamma`, `nough free`) because Web Speech API has no Coptic voice and does not honor SSML phonemes. Hyphenated ALL-CAPS is avoided (it was spelled letter-by-letter). Chart still shows English letter names (`hint`). Native files would still win if added later.
- `mode.html` lists official packs from `data/catalog.json` plus personal packs for that mode. Music lists nested categories Learn to Sing, Hymns, and Spiritual Songs. Learn to Sing has `skipPacks` and is not an Import/Submit mode.
- Hub mode ids stay `bible` (Games) and `trivia` (Liturgies); Shenouda pack path unchanged.
- `play.html` is the existing study/game engine, loaded from a pack (`source` / `mode` / `pack` query params). Category chips start unselected. Alphabet chart starts collapsed. Opening Alphabet chart or Categories scrolls that bar to the top of the screen. Game mode can host a join room; study cannot.
- `jeopardy.html` is a separate team board game. Setup reuses the pack’s sections (exactly 6, each with ≥5 cards). The board is full-screen; the host reveals the answer and awards or subtracts 200–1000. Optional join-by-code uses the same rooms as Pictionary. No buzzers, Daily Double, or seen-history.
- `sing.html` is a pack-free Learn to Sing landing. Pitch Training is a full-screen navy/gold HUD. Tuner keeps last coaching stats after you stop. On a phone the cents meter and staff stay on screen (compact chrome, one-line voice chips; the panel scrolls if needed). Note Walls: solid walls, one-octave Do–Do (up / down / up-and-down / random) from the piano’s starting Do (tuner voice and last valid tuner key are the default). A miss pushes the remaining line back as one; walls never overlap. A pass chimes and the ring spins. Several walls on screen (zoomed out). Casual / Normal / Expert keep hole sizes and 2s / 1.25s / 0.75s between walls. Last wall lingers, then a score popup (Try again or Change setup). Scale Run: one octave low→high or high→low from the same Do; same difficulty timing; teacher piano highlights each note; same score popup. Reference piano On/Off on both (footer ♪ toggles during play). Piano samples play without a sine overlay. Opening the module shows the mic card if the stream is not live; Allow / Start runs `getUserMedia` once. While listening, iOS `audioSession` is `play-and-record`. Audio never leaves the device.
- `drawing.html` is a pack-free engine for Free Draw. Landing tiles: Free Draw and Pictionary. Free Draw: left rail (pen, thickness, color, eraser, clear, fullscreen, back). Thickness and color popovers are fixed beside the button that opened them (eraser opens the size menu) and hide after a choice. Pointer drawing (mouse / touch / stylus), confirm on clear and on leave if the canvas is dirty.
- Pictionary uses `data/pictionary/coptic-family/pack.json` (30 Coptic Orthodox / family-friendly prompts), listed on the drawing game as `pictionaryPacks`, not mixed with Bible flashcards. Setup: pick pack, optional timer (minutes typed), this device only or others can join, optional 2–4 named teams. Play: others-can-join starts on a ready screen (QR/code, then Start round). Same canvas, word bar with hide/show, Next word, join code when hosting, and host +/− scores. Same-screen guessers see the word unless hidden. Phone guests open Join, type the code, scan the host QR, or use a copied/shared link, and never receive the word; they can see scores. Guests do not pick a team yet. Flashcards game mode and Jeopardy use the same Join page and ready screen; guests see the question (and the Jeopardy board) and scores, and the answer only after the host flips or reveals it.
- Import: CSV, XLSX (SheetJS CDN), published Google Sheet CSV URL, or `pack.json`. Use once or save to IndexedDB.
- Submit: convert to `pack.json`, download, email or open a GitHub issue. Approval is git (`catalog.json` + pack folder).
- Optional card audio buttons when `audio.q` / `audio.a` are present (non-speech packs).
- Seen history is per pack; Shenouda keys migrate from the v3 localStorage names.
- GitHub `main` (`orthodox-dev/Flashcards`) is the source of truth; Hostinger deploys from `main`.

## Known bugs / rough edges (from the files)

- 💡 uses letter pronunciation (after `—`) or `card.hint`. Alphabet `hint` remains the on-screen English phonetic and the no-Arabic-voice TTS fallback.
- `fetch` needs HTTP; opening files as `file://` often shows no packs.
- No shuffle control. Randomization is only at session start (and Random 5 for categories).
- One data mismatch remains in the printed book (and the pack): MISCELLANEOUS asks for a woman St. Paul raised; the answer is St. Peter / Tabitha.
- Submit has no hosted inbox (no Formspree). Users download `pack.json` and send it.
- Google Sheet import is published-CSV or downloaded file only (no Google API).
- Liturgies, Hymns, and Spiritual Songs have no official packs yet.
- Mode / play / library / import / submit document titles still say Flashcards.
- Mode cover images (Games, Languages, Music) and the Egyptian Arabic, Coptic, Learn to Sing, and Pitch Training tiles are still generated originals. The Shenouda pack tile is a crop of the printed book cover.
- Browser Arabic TTS is device-dependent and usually MSA, not Cairene (e.g. `ج` / `ق`). This machine’s SAPI voices are English-only (David, Zira), so the app currently falls back to English names. Native speaker files override TTS when added as `audio.q` / `audio.a`. Install an Arabic voice in Windows Speech settings for native TTS. Safari on iPhone follows the Ring/Silent switch, not the media volume slider.
- No Coptic browser voice. Coptic TTS is English phonetic respelling of Greco-Bohairic, not a native speaker. Sounds English TTS cannot make (`kh`/`gh`) stay approximate. Native speaker files would override `speak` when added as `audio.q` / `audio.a`.
- Jeopardy’s 6-column board is tight in portrait; a “turn sideways” note shows on phones. Long category names clamp. iOS Safari has no element Fullscreen API; Free Draw / Pictionary already fill the viewport. Join guests need the live Worker URL in `js/session.js`. Host refresh reconnects for 3 minutes (sessionStorage on that tab). Closing the tab and waiting longer than that ends the room. Guests do not pick a team. Invite QR uses the current page origin (localhost links will not open on a phone). The Worker must be deployed for Flashcards/Jeopardy routing (`GET /room/CODE`); an old Worker still sends unknown codes to the Pictionary viewer.
- Pitch Training needs a microphone, HTTPS or localhost, and a steady sung vowel. Safari, Chrome, Firefox, or Edge on a recent phone or computer. Instagram/Facebook in-app browsers still cannot use the mic — open in the real browser. iPhone Settings → Safari → Microphone On is not enough if this *site* was denied (aA / lock → Website Settings → Microphone → Allow). While the mic is on, iOS uses `play-and-record` (needed for capture); piano may be quieter than with playback-only. Headphones still help if the mic hears the piano. Windows: the OS Privacy → Microphone toggle must allow the browser.

## Next

Wait for the user’s task. Optional follow-ups (do not start unless asked):

- Further Pitch Training polish (Scale Run UX, tighter detection).
- Next Learn to Sing modules (breath control, etc.).
- Drop native-speaker mp3s into `data/languages/egyptian-arabic-alphabet/audio/` or `data/languages/coptic-bohairic/audio/` and set `audio.q` on cards.
- Guests picking a Pictionary, Flashcards, or Jeopardy team from their phone.
- Jeopardy Daily Double, Final Jeopardy, or buzzers.
- Unhide Liturgies (or add official packs) when they want that button back.
- Rename remaining page titles (mode/play/library/import/submit) from Flashcards to Step by Step if they want a full rebrand.
- Host a copy-template Google Sheet URL in `schema/templates/GOOGLE-SHEET.md`.
- Optional Formspree (or similar) endpoint on Submit.
- First official Liturgies, Hymns, or Spiritual Songs pack.
- Push this commit to `origin/main` (Hostinger) when they ask after review.

## Do not

- Spawn subagents unless the user approved them for this task.
- Rewrite in React/Vue or add a bundler unless asked.
- Refactor or restyle the whole app.
- Change card field names or wipe the Bible pack.
- Commit secrets, Google API keys, or model files.
- Push unless asked after review.
- Add user accounts or a review dashboard until that is the task.
