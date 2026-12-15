# Two Takes

A TV and movie quiz for two. It shows one title at a time; each person picks **Not seen** or a **0–10 score**.

## Hosting and storage

- GitHub Pages serves the static app from `public/` (no build step).
- Scores are stored in Firebase Cloud Firestore (project `two-takes-badce9`, collection `titles`, one document per title). Saves are instant and cached locally, so the app also works offline.
- No sign-in. The database rules (`firestore.rules`) allow open read/write to `titles` only, with score validation and no deletes.
- **Export scores CSV** in the sidebar downloads a backup.
- `public/ratings.csv` is the original GitHub-era data, already imported into Firestore. The app no longer reads it.

Optional TMDb, OMDb and Watchmode keys (posters, ratings, availability) are entered in Settings and stay in the browser.

## Deploying rule changes

```
~/.local/firebase-cli/node_modules/.bin/firebase deploy --only firestore:rules --project two-takes-badce9
```
