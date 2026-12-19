# tv-games-schedule

Weekly Hebrew football watch guide, with one tab per availability tag (e.g. TV Club, צ'רלטון, FreeTV), published as a static page on GitHub Pages.

The UI is plain HTML/CSS/vanilla JS (no build step) and reads all content from a single data file, `matches.json`, at the repo root. Weekly updates only need to change `matches.json`.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure (Hebrew, RTL) |
| `styles.css` | Mobile-first RTL styling |
| `app.js` | Loads `matches.json` and renders tabs, league toggles, days and matches |
| `matches.json` | The week's match data |

## `matches.json` schema

```json
{
  "weekLabel": "18–24 בדצמבר 2026",
  "windowNote": "17:00–20:00 שעון ישראל (חריגים עד 20:30)",
  "updatedAt": "2026-12-19",
  "footerNote": "לוח השידורים מתעדכן מדי שישי בבוקר.",
  "tags": [
    { "id": "tvclub", "label": "TV Club", "note": "..." },
    { "id": "charlton", "label": "צ'רלטון", "note": "..." },
    { "id": "freetv", "label": "FreeTV", "note": "..." }
  ],
  "matches": [
    {
      "day": "שבת, 19/12",
      "time": "19:30",
      "competition": "פרמייר ליג",
      "match": "ליברפול – טוטנהאם",
      "channel": "ספורט 1",
      "availableOn": ["charlton", "tvclub"],
      "featured": true,
      "exception": false
    }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `weekLabel` | string | Shown in the header |
| `windowNote` | string | Shown under the week label |
| `updatedAt` | string | `YYYY-MM-DD` is displayed as `DD/MM/YYYY` after "עודכן:"; any other text is shown as-is |
| `footerNote` | string | Footer text |
| `tags` | array of `{ id, label, note }` | One tab per entry, in array order (the first entry is the rightmost tab and the default selection). If missing or empty, the tab bar is hidden and an empty-state message is shown |
| `tags[].id` | string | Tag id, referenced by `matches[].availableOn` |
| `tags[].label` | string | Tab label (falls back to the id) |
| `tags[].note` | string | Note shown above the matches of that tab; hidden if empty or missing |
| `matches[].day` | string | Day heading; days are grouped in the order they first appear in the list |
| `matches[].time` | string | Kickoff time, e.g. `"19:30"` |
| `matches[].competition` | string | Competition name |
| `matches[].match` | string | Teams |
| `matches[].channel` | string | Broadcast channel |
| `matches[].availableOn` | string[] | Tag ids where the match is available; the match appears in every tab whose `tags[].id` is in this list |
| `matches[].featured` | boolean | Shows the "משחק מרכזי" badge |
| `matches[].exception` | boolean | Shows the "חריג" badge |

## League toggles

Under the provider tabs there is a row of league toggles, one per unique non-empty `matches[].competition` value, in the order the leagues first appear in the file. No extra field is needed in `matches.json`; keep league spelling consistent from week to week so a saved choice keeps matching.

- The row always shows all of the week's leagues, whichever provider tab is active.
- Every league starts **on**. Turning a league off hides its matches in every tab, and every tab's counter then counts only matches from leagues that are on.
- Turned-off leagues are saved in the browser's `localStorage` under the key `disabledLeagues` (a JSON array of competition names), so the choice survives reloads. Because only turned-off leagues are stored, a league that appears for the first time in a later week starts on.
- If the active tab has matches but all of them are hidden by the league filter, the page shows "אין משחקים בליגות שנבחרו." with a "הצג את כל הליגות" button that turns every league back on.

The tab counters are computed from the matches, so they don't need to be stored. A match can appear in several tabs (for example TV Club and צ'רלטון).

The previous schema (`providerNotes` + `matches[].provider`) is no longer used.

## GitHub Pages

Pages serves the `main` branch from the repository root (`/`).
Live page: https://go-dima.github.io/tv-games-schedule/

To enable it manually: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)` → Save**.

## Local preview

```bash
python3 -m http.server 8000
# open http://localhost:8000/
```
