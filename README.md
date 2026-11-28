# Two Takes

A private shared TV and movie quiz for two people. It starts with 600+ curated titles, shows one title at a time, and saves two independent responses: **Not seen** or a **0–10 score**. It also has genre/service discovery, CSV export, and an optional recommendation prompt based on both score histories.

## Free hosting design

- **Interface:** static HTML/CSS/JavaScript, suitable for GitHub Pages or your Apache server.
- **Sign-in and shared database:** Firebase Authentication + Cloud Firestore on the free Spark plan. No Functions, server, billing account, or card required.
- **Artwork and plot descriptions:** optional TMDb read access token, entered in each browser.
- **IMDb and Rotten Tomatoes scores:** optional free OMDb key, entered in each browser.
- **Current US streaming data:** optional Watchmode Developer key, entered in each browser. Its free tier is for non-commercial use and requires visible attribution.
- **LLM picks:** optional. Leave the key blank to copy a prompt and use any model yourself.

The browser talks directly to Firebase and the optional data providers. API keys are not in the source files, but a key entered into a browser is visible to someone with access to that browser. The Firebase web config is public by design; Firestore rules protect the data.

See [SETUP.md](SETUP.md) for GitHub Pages and free Firebase steps, plus the home-server tradeoff.

## What is included

- 636 curated titles: 309 TV series and 327 films.
- The numeric ratings already given in the conversation are seeded when a new room is created.
- Real title poster artwork and plot description from TMDb when available; no stock-photo substitutes.
- IMDb and Rotten Tomatoes scores from OMDb when available.
- “Not seen” for each person, which prevents the title returning as unanswered.
- Shared score history and UTF-8 CSV export.
- Genre and streaming-source search; rental/purchase rows remain distinguishable from subscriptions/free sources.
- Optional AI-ranked candidates or a clipboard prompt that needs no LLM key.

## Run locally

Copy `public/firebase-config.example.js` to `public/firebase-config.js`, add your Firebase web app values, create a local static server, and open the page. GitHub Pages can also publish the included `public/` directory via the included Actions workflow.
