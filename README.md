# Two Takes

A shared TV and movie quiz for two people. It shows one title at a time, lets each person choose **Not seen** or a **0–10 score**, and syncs both scorecards through one CSV in a single GitHub repository.

## Hosting and storage

- GitHub Pages serves the static app from `public/`.
- `public/ratings.csv` is the shared, public database. GitHub keeps its revision history.
- The browser reads and updates the CSV through GitHub’s Contents API. There is no Firebase, server, paid database, or separate repo.
- A fine-grained GitHub token for this one repository is saved in each browser’s local storage and is not committed to the repo. Both people use the same token.

Follow [SETUP.md](SETUP.md) for current GitHub steps.

## Included

- 636 curated titles: 309 shows and 327 movies.
- The scores already shared in the conversation are preloaded in the CSV; other titles start unanswered.
- Actual title poster art and short plot descriptions from TMDb when available (no stock-photo substitutes).
- IMDb and Rotten Tomatoes scores from OMDb when available.
- Current service availability and genre discovery through Watchmode, including separate subscription/free/rent/buy labels.
- CSV export and optional AI picks from your ratings.

Optional provider keys are entered in Settings and remain in each browser. The app calls those providers directly.
