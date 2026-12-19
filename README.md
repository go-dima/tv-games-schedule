# tv-games-schedule

Weekly Hebrew football watch guide (צ'רלטון & FreeTV), published as a static page on GitHub Pages.

The UI is plain HTML/CSS/vanilla JS (no build step) and reads all content from a single data file, `matches.json`, at the repo root. Weekly updates only need to change `matches.json`.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure (Hebrew, RTL) |
| `styles.css` | Mobile-first RTL styling |
| `app.js` | Loads `matches.json` and renders tabs, days and matches |
| `matches.json` | The week's match data |

## `matches.json` schema

```json
{
  "weekLabel": "18–24 בדצמבר 2026",
  "windowNote": "17:00–20:00 שעון ישראל (חריגים עד 20:30)",
  "updatedAt": "2026-12-19",
  "footerNote": "לוח השידורים מתעדכן מדי שישי בבוקר.",
  "providerNotes": {
    "charlton": "ערוצי ספורט 1–4 של צ'רלטון.",
    "freetv": "שידורים פתוחים וערוצי FreeTV."
  },
  "matches": [
    {
      "day": "שבת, 19/12",
      "time": "19:30",
      "competition": "פרמייר ליג",
      "match": "ליברפול – טוטנהאם",
      "channel": "ספורט 1",
      "provider": "charlton",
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
| `providerNotes.charlton` / `providerNotes.freetv` | string | Note above the matches of each tab; hidden if empty |
| `matches[].day` | string | Day heading; days are grouped in the order they first appear in the list |
| `matches[].time` | string | Kickoff time, e.g. `"19:30"` |
| `matches[].competition` | string | Competition name |
| `matches[].match` | string | Teams |
| `matches[].channel` | string | Broadcast channel |
| `matches[].provider` | `"charlton"` \| `"freetv"` | Which tab the match appears in |
| `matches[].featured` | boolean | Shows the "משחק מרכזי" badge |
| `matches[].exception` | boolean | Shows the "חריג" badge |

The tab counters are computed from the matches, so they don't need to be stored.

## GitHub Pages

Pages serves the `main` branch from the repository root (`/`).
Live page: https://go-dima.github.io/tv-games-schedule/

To enable it manually: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)` → Save**.

## Local preview

```bash
python3 -m http.server 8000
# open http://localhost:8000/
```
