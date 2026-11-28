# Two Takes — GitHub-only setup

This version uses **one public repository** for the app and the shared score file. GitHub Pages hosts the app; `public/ratings.csv` is the database. No Firebase project, billing plan, home server, or second repo is involved.

## 1. Create the one repo

1. Sign in as `nathanmelenbrink` and open [github.com/new](https://github.com/new).
2. Set **Owner** to `nathanmelenbrink`, **Repository name** to `two-takes`, and choose **Public**.
3. Leave **Add a README**, `.gitignore`, and license unchecked because this project already contains those files. Click **Create repository**.

## 2. Put this project in that repo

Download and unzip the project package. From a terminal opened in the extracted project folder, run these commands (the GitHub repository must still be empty):

```sh
git init -b main
git add .
git commit -m "Add Two Takes app"
git remote add origin https://github.com/nathanmelenbrink/two-takes.git
git push -u origin main
```

If Git asks you to sign in, complete the browser sign-in flow. This is your normal GitHub account sign-in; it is separate from the token the app uses to save ratings.

## 3. Turn on Pages

1. In `nathanmelenbrink/two-takes`, open **Settings**. If the tab is under the `…` menu, open that menu and choose **Settings**.
2. In the left sidebar under **Code and automation**, choose **Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**. Save if GitHub shows a Save button.
4. Open the **Actions** tab. The included **Publish Two Takes to GitHub Pages** workflow should run after the first push. When it completes green, return to **Settings → Pages** and open the published URL. It will usually be `https://nathanmelenbrink.github.io/two-takes/`.

The workflow publishes only `public/`. It ignores commits that change only `public/ratings.csv`, so recording scores does not redeploy the site. The app fetches the latest CSV from GitHub’s API instead of relying on the older copy in a Pages build.

## 4. Make the one repo token

While signed in as `nathanmelenbrink`:

1. Click your profile picture → **Settings**.
2. In the left sidebar, choose **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
3. Give it a name such as `Two Takes ratings`. Choose an expiration you are comfortable with.
4. Set **Resource owner** to `nathanmelenbrink`.
5. Under **Repository access**, choose **Only select repositories**, then select `two-takes`.
6. Under **Repository permissions**, set **Contents** to **Read and write**. Leave other permissions at **No access**. Generate and copy the token. GitHub displays the full value once.

Open the Pages app. The connection card should already say owner `nathanmelenbrink`, repo `two-takes`, branch `main`, file `public/ratings.csv`. Paste the token and click **Connect to GitHub**. Use that same token once in the browser Ji will use; it is saved separately in each browser’s local storage.

Each rating saves a commit to the CSV. The app checks for new changes about every 12 seconds, and retries if two saves race. Your website code remains public; as you wanted, the ratings CSV is public too. The token is not in the repo or CSV. Anyone who has the token can edit this repo, so keep it in the browser and do not paste it into a commit, chat, or screenshot.

## 5. Use it

- For each show or film, either person can click **Not seen** or choose a score from **0–10**. A title stays in the quiz until both have answered.
- Click **Next title** to continue. **Our list** shows existing responses; **Export scores CSV** downloads a spreadsheet.
- In **Discover**, filter current Watchmode catalog results by service and genre, then add candidates to the quiz. Rental/purchase rows remain labeled separately.
- **Settings** includes optional API keys for real poster art/plots (TMDb), IMDb/Rotten Tomatoes ratings (OMDb), current streaming lookup (Watchmode), and direct LLM calls. Leave the LLM key blank to copy a recommendation prompt for any model.

## Optional provider keys

- **TMDb:** get an API Read Access Token from [TMDb account settings](https://www.themoviedb.org/settings/api). It provides real title posters and plot text when found.
- **OMDb:** request a key at [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx). It supplies IMDb and Rotten Tomatoes scores where available.
- **Watchmode:** request a key at [Watchmode](https://api.watchmode.com/requestApiKey/) for current availability and discovery.
- **LLM:** enter an OpenAI-compatible endpoint, model, and key, or leave the key blank and paste the copied prompt into your preferred model.

These optional keys are stored in the browser’s local storage and sent directly to their providers when used. Metadata, ratings, or streaming sources may be missing; availability can change.

## Troubleshooting

- **404 when connecting:** check that the repo is public, the path is exactly `public/ratings.csv`, and branch is `main`. The repo contents must be pushed before the app can connect.
- **401:** token is expired, revoked, or copied incorrectly. Generate a replacement and enter it under **Settings**.
- **403:** verify the token’s resource owner, selected repo, and **Contents: Read and write** permission.
- **Ji’s browser cannot save:** enter the same repo-owner token on that browser; the token is saved separately there.
- **GitHub Pages is blank or 404:** check **Settings → Pages** says **GitHub Actions**, then check **Actions → Publish Two Takes to GitHub Pages** for a failed run.

## How this works

The GitHub Contents API returns the CSV contents and its current file SHA. To save, the app submits the edited CSV with that SHA; if another save lands first, it rereads the latest file and reapplies the change before retrying. GitHub’s API accepts base64-encoded file content and requires the current SHA to update an existing file.
