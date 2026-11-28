# Two Takes — setup

This version has **no paid Firebase dependency**. GitHub Pages serves the static interface. Firebase Spark supplies sign-in and the shared score database directly from the browser; no server-side functions or billing account are used.

## 1. Create the free Firebase project

1. In [Firebase Console](https://console.firebase.google.com/), create a project and keep it on **Spark**. Do not link a billing account.
2. Open **Authentication → Get started → Sign-in method** and enable **Email/Password**.
3. Open **Firestore Database → Create database** and create the database in production mode.
4. In **Project settings → General → Your apps**, register a web app and copy the Firebase configuration.
5. In **Authentication → Settings → Authorized domains**, add your GitHub Pages host, such as `your-name.github.io`. Add a custom domain here too if you use one.

Cloud Firestore's free quota includes 1 GiB stored data, 50,000 document reads/day, 20,000 writes/day and 10 GiB/month transfer. On Spark, if a free quota is exceeded, that product is disabled for the rest of the billing period; it does not silently charge a card. This small household app should use very little quota.

## 2. Add the public Firebase web config

Copy `public/firebase-config.example.js` to `public/firebase-config.js` and replace the placeholder values with the web app config from Firebase Console.

The Firebase web config is meant to be present in browser code; it is not a server secret. Access is controlled by Authentication and the included Firestore rules. The rules allow a room's two signed-in accounts to read and write that room's scores and reject other access.

## 3. Deploy the Firestore rules

Install the Firebase CLI once, sign in, and deploy only the rules to your Firebase project:

```sh
npm install --global firebase-tools
firebase login
firebase deploy --project YOUR_FIREBASE_PROJECT_ID --only firestore:rules
```

This does not deploy Functions and does not require Blaze. You can also paste `firestore.rules` into **Firestore Database → Rules** and publish them in the Firebase Console.

## 4. Publish on GitHub Pages

GitHub Pages serves static files; this app does not need a custom web server because Firebase's web SDK talks to Authentication and Firestore from the browser.

1. Create a **public** GitHub repository if your account is on GitHub Free.
2. Add the project files, including `public/firebase-config.js` and `.github/workflows/pages.yml`, then push to the `main` branch.
3. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
4. The included workflow publishes the `public/` directory. When it finishes, open the URL shown in the Pages settings.

GitHub Free requires a public repository for Pages. That makes the app's source and Firebase web config visible; it does not publish your room data. Firebase rules still control database access. If you want the site source kept private, use GitHub Pro or host the static files on your own Apache server.

## 5. Use the room

1. Create an account with your email and a password.
2. Create a room. It will show a one-time 16-character invite code, valid for seven days.
3. Your wife signs in with a separate account and joins with that code.
4. For each title, each person chooses **Not seen** or a score from 0 to 10. Ratings sync automatically; a title returns only while someone has not answered.
5. Use **Export scores CSV** whenever you want a recommendation file.

A small set of numeric scores already shared in the conversation is seeded into each newly created room. Other titles start unanswered.

## 6. Optional title data and streaming keys

The quiz works without these keys; the corresponding metadata or discovery feature stays unavailable until a key is entered under **API settings**. Keys are saved in that browser's local storage and must be entered separately on each device.

- **TMDb:** request an API key from your [TMDb account settings](https://www.themoviedb.org/settings/api) and enter the **API Read Access Token** under API settings. It supplies the real movie/TV poster art and plot description. The TMDb API is free for non-commercial use with attribution; the app includes the required logo and notice in About.
- **OMDb:** request the free key at [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx). The free key limit is 1,000 requests/day. OMDb supplies IMDb and Rotten Tomatoes scores when available, and can serve as a fallback for plot/poster data. OMDb states its content is CC BY-NC 4.0; attribution is shown in About.
- **Watchmode:** request a [Developer key](https://api.watchmode.com/requestApiKey/). The free tier provides 2,500 credits/month for non-commercial use, supports up to three countries, and requires visible attribution. Pick the US region for this setup. It can show current availability and subscription/rental/purchase sources; its free plan does not include full release/change feeds for newly added titles.

These keys are not committed to the repository. They are still sent from the browser to their provider, so a person using that browser can inspect them. For a small private household this may be acceptable; for keys you want to keep private, use a home-server proxy.

AI ranking is optional. With no LLM key, **Get AI picks** copies a prompt containing the selected candidates and a compact summary of your scores. You can paste it into a model you already use. If you enter an API key, that model provider may charge for its requests.

## Home-server option

There are two different meanings of “self-host.”

### Host only the page on your Ubuntu/Apache server

This is easy: Apache can serve the `public/` directory as static files, while Firebase Spark continues to handle login and shared scores. No Node server is needed. It does not make the OMDb/Watchmode keys private, because they are still entered in each browser.

### Own the database and keep API keys on the server

That requires replacing the Firebase data/auth calls with a small Node.js API and SQLite database, then putting the API keys in server environment variables. It is a modest but real backend change: roughly one evening for this app, plus time to configure and check access away from home. It is not a Firebase checkbox.

Your existing Ubuntu/Apache and Cloudflare Tunnel setup already covers the main pieces, and the tunnel avoids port-forwarding through Starlink's CGNAT. The careful route would use a **new hostname** for this app, leave the Seafile hostname untouched, run the service on localhost under `systemd` (no Docker required), reverse-proxy it through Apache, then add the new hostname to the tunnel. If you want that version, I can adapt the project to SQLite and give you exact commands against your server layout.

## Data and service limits

- TMDb poster art and plot descriptions, OMDb ratings, and OMDb fallback data may be missing for a title.
- Watchmode availability is a snapshot, not a guarantee; confirm in the streaming service before watching.
- “Released in the last year” filters by a title's original release date. Watchmode's free plan does not supply full recently-added-to-service feeds.
- Rental/purchase services are labeled separately from subscription and free sources.
- Use only a public GitHub repository you are comfortable having visible. The app sends room data only to your Firebase project and sends API keys to the selected data provider when you request that data.
