# Status

## Now

App **v4.24.0** (`data/catalog.json` `appVersion`). Last shipped: Note Walls miss rewinds the remaining line as one (even spacing); piano sets starting Do for Note Walls and Scale Run. Full log: `README.md` version history. If this file disagrees with git, trust git.

## Still true

- `fetch` needs HTTP. `file://` often shows no packs.
- The printed book and the Shenouda pack both have this mismatch: MISCELLANEOUS asks for a woman St. Paul raised; the answer is St. Peter / Tabitha. Do not “fix” it unless asked.
- No Formspree. No Google Sheets API (published CSV or a downloaded file only).
- Document titles on mode, play, library, import, and submit still say Flashcards.
- Cover art for Games, Languages, Music, Egyptian Arabic, Coptic, Learn to Sing, and Pitch Training is generated. The Shenouda tile is a crop of the printed book cover.
- Arabic TTS is device-dependent (usually MSA, not Cairene). This PC’s SAPI voices are English-only (David, Zira), so the app falls back to English `hint` names. Native `audio.q` / `audio.a` override. iPhone Safari follows the Ring/Silent switch, not the media volume slider.
- No Coptic browser voice. TTS is English phonetic Greco-Bohairic; `kh` / `gh` stay approximate.
- Jeopardy’s 6 columns are tight in portrait (a “turn sideways” note shows). Long category names clamp. iOS has no element Fullscreen API; Drawing already fills the viewport.
- Join needs the Worker deployed (`GET /room/CODE` in `js/session.js`). An old Worker sends unknown codes to the Pictionary viewer. Host reconnect is 3 minutes via `sessionStorage` on that tab. Invite links use the current origin (localhost will not open on a phone). Guests do not pick a team.
- Pitch Training needs a mic, HTTPS or localhost, and a steady sung vowel. In-app browsers (Instagram/Facebook) cannot use the mic. On iPhone, this site’s Microphone setting must be Allow (Safari’s global toggle is not enough). While listening, `play-and-record` can make the piano quieter. On Windows, Privacy → Microphone must allow the browser.

## Next

Wait for the user’s task. Do not start the not-built list in `AGENTS.md`. Push only when asked after review.
