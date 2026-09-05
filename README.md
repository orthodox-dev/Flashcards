# Bible Flashcards

A browser flashcard app based on **Pope Shenouda III’s *Quizzes on the Holy Bible***. Study on your own or play a scored team game. This is the template for creating custom uploads using the same features.

**Version:** 3.0.0  
**Live files:** open `index.html` with `data.json` and the image assets in the same folder.

Version numbers use `MAJOR.MINOR.PATCH`:

- **MAJOR** — large changes (new modes, big redesigns, breaking behavior)
- **MINOR** — mid-size changes (new features or noticeable UX work)
- **PATCH** — small fixes and tweaks

Current release is **3.0.0**. From here, bump only the last number that matches the size of the change.

## Features

- **366 questions** in **23 categories** (search, select all, clear, or pick 5 at random)
- Flip a card to see the answer; **hint** button shows a short cue
- **Study mode:** mark a card learned (`+`) or keep it in rotation (`−`); seen cards are remembered in the browser
- **Game mode:** 2–4 named teams
  - *All teams compete* — everyone answers the same card
  - *Take turns* — each team gets its own cards (optional random first turn)
- Round size: 10, 20, 30, or all selected questions
- Separate “seen” history for study and game (can be reset independently)

## How to run

The app loads questions with `fetch('data.json')`, so it needs to be served over HTTP (opening the file directly often fails).

From this folder:

```powershell
python -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

Any static file server works (`npx serve`, VS Code Live Server, GitHub Pages, and so on). Keep these files together:

| File | Role |
| --- | --- |
| `index.html` | App UI and logic (Tailwind CSS via CDN) |
| `data.json` | All questions, answers, and hints |
| `CopticCross2.png` | Background artwork |
| `CopticCross.png` | Alternate cross image |

Progress is stored only in **localStorage** on the device (`bible-flashcards-seen-study` and `bible-flashcards-seen-game`). Nothing is sent to a server.

## How to use

1. Choose categories (leave the picker collapsed to use the current selection).
2. Pick **Study** or **Game**.
3. Set questions per round.
4. In Game mode, choose free-for-all or rotation, team count, and names.
5. Start. Tap the card or **Flip Card** to see the answer. Use **💡** for a hint.

## Categories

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

## Adding or editing cards

Edit `data.json`. Each category is an array of objects:

```json
{
  "q": "Question text",
  "a": "Answer text",
  "hint": "Short hint (verse or name)"
}
```

Add a new category by adding another key under `"sections"`. Reload the page; no build step is required.

## License

No license file is included. The quiz content follows Pope Shenouda III’s *Quizzes on the Holy Bible*.
