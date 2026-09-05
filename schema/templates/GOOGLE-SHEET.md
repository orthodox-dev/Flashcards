# Google Sheet template

The app does not use a Google API key. Authors fill a sheet that matches the CSV/XLSX template, then either download it or publish a CSV URL.

## Columns (first row must be headers)

| section | question | answer | hint | audio_q | audio_a |
| --- | --- | --- | --- | --- | --- |

- `section`, `question`, and `answer` are required on every data row.
- `hint`, `audio_q`, and `audio_a` are optional.
- Put audio **filenames** in `audio_q` / `audio_a`. Attach the sound files in the Import or Submit page; do not paste audio into the sheet.

Optional second tab named `meta` with two columns `key` and `value`:

- title
- mode (`bible` for Games, `languages`, `trivia` for Liturgies, `music`, `hymns`, `spiritual-songs`, or another catalog mode id)
- author
- description

## Make a copy

1. Create a Google Sheet with a tab named `cards` and the header row above.
2. Optionally add a `meta` tab.
3. File → Share → anyone with the link can view, or keep it private and download.

## Bring it into the app

**Download (simplest):** File → Download → Comma Separated Values (.csv) or Microsoft Excel (.xlsx). Then use Import or Submit and choose that file.

**Published CSV URL:** File → Share → Publish to web → choose the `cards` tab → Comma-separated values (.csv). Copy the URL and paste it into Import. The sheet must be published; a normal sharing link will not work.

If the browser blocks the published URL (CORS), download the CSV instead.
