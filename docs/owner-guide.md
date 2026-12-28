# The owner's guide

How to run, edit and publish <https://www.jacksonhoran.dev>. The editor is at <https://www.jacksonhoran.dev/edit>. The [README](../README.md) says what the site is and how the code is laid out.

Every word on the site lives in one file, `content/site.json`. You never need to open it. The editor at `/edit` changes it for you.

**The repository is public.** Everyone can read the code, `content/site.json` and every older version of them. Only you can change them.

- [Run it on your computer](#run-it-on-your-computer)
- [Use the editor](#use-the-editor)
- [Put it online](#put-it-online)
- [Your first real publish](#your-first-real-publish)
- [Connect a domain](#connect-a-domain)
- [Undo a bad publish](#undo-a-bad-publish)
- [When something goes wrong](#when-something-goes-wrong)

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.9 or newer. Open a terminal in the project folder. The first time, run:

```bash
npm install
```

Then, whenever you want to work on the site:

```bash
npm run dev
```

Open <http://localhost:3000> for the site and <http://localhost:3000/edit> for the editor. Press `Ctrl` and `C` in the terminal to stop.

On your own computer the editor needs no sign-in and saves straight to the files in the project folder. That shortcut is not included in the live site at all.

Saving on your computer does not change the live site. To change the live site, use the editor on the live site. Your publishes there are commits on GitHub, so run `git pull` before you work on your computer again.

## Use the editor

The fields are on the left. The real site is on the right and changes as you type.

- **Find a field.** Click any word, card or sign on the site, and its field opens on the left.
- **Bold, italic and underline.** Select words in a bullet, a card paragraph or another longer field, then press **B**, **I** or **U** above it. `Cmd` with `B`, `I` or `U` works too. You can also type the marks yourself: `**bold**`, `*italic*` and `__underlined__`. To show a mark as an ordinary character, put a backslash in front of it: `\*`.
- **Undo.** Use the arrows at the top, or `Cmd` and `Z`.
- **Link a résumé entry.** Each entry has an optional **Link**, such as a project's code or a live demo. Visitors see it next to the organization, on the page and in the PDF.
- **Colors at night.** You only choose the colors for the day. The night sky at each stop is made from them. Press the moon in the preview to look at it.
- **Hide something.** Each stop and each résumé entry has a switch. Hidden stops keep their landmark but lose their words, and their signs go blank. Visitors cannot find hidden text, even in the page's source. It is still in `content/site.json`, which anyone can read on GitHub, so never put a secret there. Stops without a card, such as Fenway Park, are scenery. Their signs always show, so change or clear those under **Signs and billboards**.
- **Your draft is safe.** It stays in this browser, even if you close the tab, and all its tabs show the same draft. It does not follow you to another browser or computer. Signing out keeps the draft and the files in it, so on a computer you share, press **Discard all changes** first. The cover letter has [its own rules](#your-cover-letter).
- **Make it live.** Press **Review and publish**, read the list of changes, then press **Publish**. It takes about one to two minutes. The window tells you when visitors can see it.

If the site changed somewhere else since you started, the editor shows both versions and asks which one to keep. It never overwrites anything quietly.

### Your résumé as a PDF

The site makes the PDF by itself, from the same words as the résumé page. There is nothing to upload.

- **Visitors** press **Download PDF** on the résumé. The file is also at `/resume.pdf`, where it opens in the browser.
- **You** can press **Download as PDF** at the top of the **Résumé** section in the editor. That one has your draft in it, even before you publish.

The text gets up to 8% smaller if that keeps the résumé on one page. Emoji are left out, because the PDF has no font for them.

If you would rather give visitors a PDF you made elsewhere, upload it under **Files**. It replaces the one the site makes, and it does not change when you edit your résumé.

> **Before you upload a résumé PDF:** if the PDF has your phone number or street address on it, everyone will be able to see them, even after you remove the file, because GitHub keeps every version. Upload a copy without them.

When you remove or replace a PDF or an image and publish, the old file is deleted from the site. It stays in the history of the repository, where anyone can find it, and in Vercel's older deployments until you delete those.

### Your cover letter

Open **Cover letter** in the editor to write a letter that looks like it belongs with your résumé. It has the same name and contact details at the top, the same headings and the same colors. The page on the right is the letter as it will be in the PDF, with the same line breaks.

- **Write it.** The letter starts with example text, and the words in brackets say what to put there. You can format, add, move, hide and undo as you do on the résumé. A section without a heading is only its paragraphs, and an empty field does not show.
- **Sign it.** What you type under **Signature** is shown in handwriting. Clear the field if you would rather sign on paper.
- **Change the top.** The name and contact details come from **Profile**. Click them on the letter to open their fields. A change there is also a change to the site once you publish it.
- **Download it.** Press **Download as PDF** at the top of the section. As on the résumé, the text gets up to 8% smaller if that keeps the letter on one page, and emoji are left out.
- **Start the next one.** Press **Start over** at the bottom of the section to get the example text back. **Undo** brings your letter back until you close or reload the page.

**The letter is never published.** It is not in `content/site.json`, on GitHub or anywhere on the site. The site only sees it for the moment it takes to make the PDF, and does not keep it.

**It lives only in this browser.** Another browser or computer does not have it, and clearing this browser's site data removes it. The PDF is your copy, so keep it. Signing out does not remove the letter, and neither does **Discard all changes**. On a computer you share, download the PDF and then press **Start over**.

## Put it online

This takes about 20 minutes, once. You need a GitHub account and a free [Vercel](https://vercel.com) account.

You will collect seven values on the way. Keep them in a password manager. Never paste a secret into a chat, an email or a file in the project folder.

### 1. Put the code on GitHub

The code is in the repository `JacksonHoran/personal-website`. Vercel publishes the `main` branch, so merge the pull request before you go on.

### 2. Create the Vercel project

1. On Vercel, click **Add New**, then **Project**.
2. Choose this repository and click **Import**. If you do not see it, let Vercel access it when it asks.
3. Leave every setting as it is and click **Deploy**.
4. When it finishes, open the project page and copy the short address under **Domains**, for example `https://your-project.vercel.app`. That is your `SITE_URL`. Do not use a longer address with random letters in it. Those belong to a single deployment, and signing in does not work there.

The site is now public. The editor stays locked until you finish the next steps.

### 3. Create the GitHub sign-in

This lets the editor check that it is really you.

1. On GitHub, click your picture, then **Settings**, **Developer settings**, **OAuth apps**.
2. Click **New OAuth App**. GitHub calls it **Register a new application** if it is your first.
3. Fill in:
   - **Application name:** `My site editor`
   - **Homepage URL:** your `SITE_URL`
   - **Authorization callback URL:** your `SITE_URL` followed by `/api/auth/callback/github`, for example `https://your-project.vercel.app/api/auth/callback/github`
4. Click **Register application**.
5. Copy the **Client ID**. That is `AUTH_GITHUB_ID`.
6. Click **Generate a new client secret** and copy it right away, because GitHub shows it once. That is `AUTH_GITHUB_SECRET`.

### 4. Create the GitHub token

This lets the editor save to your repository, and to nothing else.

1. Open [this GitHub page](https://github.com/settings/personal-access-tokens/new?name=Website+editor&expires_in=366&contents=write). The name, the expiry date and the permission are filled in for you.
2. Under **Repository access**, choose **Only select repositories** and pick this one.
3. Under **Permissions**, check that **Contents** says **Read and write**. GitHub adds **Metadata: Read-only** by itself. There should be nothing else.
4. Click **Generate token** and copy it. That is `GITHUB_CONTENT_TOKEN`.

The token stops working after a year. Put a reminder in your calendar to make a new one.

### 5. Give Vercel the values

In your Vercel project, open **Environment Variables** and add each line below. Choose the **Production** environment only.

| Name                   | Value                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `SITE_URL`             | Your address, from step 2                                                                            |
| `AUTH_SECRET`          | A long random text. Make one with `openssl rand -base64 33` in a terminal                            |
| `AUTH_GITHUB_ID`       | The Client ID, from step 3                                                                           |
| `AUTH_GITHUB_SECRET`   | The client secret, from step 3                                                                       |
| `EDITOR_GITHUB_ID`     | Your GitHub account as a number. Open `https://api.github.com/users/YOUR-USERNAME` and copy the `id` |
| `GITHUB_REPOSITORY`    | `JacksonHoran/personal-website`                                                                      |
| `GITHUB_CONTENT_TOKEN` | The token, from step 4                                                                               |

New values only count after a new deployment. Open **Deployments**, click the three dots next to the newest one, and choose **Redeploy**.

### 6. Check the lock

1. Open `/edit` on your live site and sign in with GitHub. You should see the editor.
2. Open `/edit` in a private window. You should see only a sign-in button.

## Your first real publish

Do this once, with something small, to see that every part works.

1. Open `/edit` on the live site and sign in.
2. Change one small thing, such as a word on the Boston card.
3. Press **Review and publish**. Check that the list shows that one change.
4. Press **Publish** and wait for **Your changes are live**.
5. Open the site in a private window and look for the change.
6. Look at the repository on GitHub. There is a new commit that touches only `content/site.json`.
7. In the editor, open **History**, press **Restore** next to the previous version, and publish again. The word is back.

## Connect a domain

The site uses `https://www.jacksonhoran.dev`, with the `www`. If you ever change the domain, follow these steps with the new one.

1. Buy a domain from any seller. Vercel sells them too.
2. In your Vercel project, open **Settings**, then **Domains**, then **Add Existing**, and type your domain.
3. Vercel shows one or two DNS records. Add them where you bought the domain. It can take from a few minutes to a day.
4. In **Environment Variables**, change `SITE_URL` to the new address, for example `https://www.jacksonhoran.dev`.
5. In your GitHub OAuth app, change the **Homepage URL** to the new address, and the **Authorization callback URL** to the new address followed by `/api/auth/callback/github`, for example `https://www.jacksonhoran.dev/api/auth/callback/github`. The `www` must match the address you sign in at. Click **Update application**.
6. Redeploy, as in step 5 above.

From then on, open the editor at the new address. Signing in at the old one no longer works.

## Undo a bad publish

**The usual way.** Open `/edit`, then **History**. Press **Restore** next to the version you want. It loads as a draft, so you can look at it first. Then publish it. If that version used a PDF or an image that you removed since, the editor asks you to choose the file again.

**If the editor does not open.** On GitHub, open the repository, then **Commits**. Open the bad commit and use **Revert**, or edit `content/site.json` by hand. Vercel publishes the fix by itself.

**If the whole site is broken and it is urgent.** In your Vercel project, click **Instant Rollback** and choose the previous version. It takes seconds. Vercel then stops publishing new versions until you undo the rollback, so fix the problem and undo the rollback on the same page.

## When something goes wrong

| What you see                                                                                             | What to do                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Editing is not set up**                                                                                | A value in step 5 is missing, or you did not redeploy. `AUTH_SECRET` must have at least 32 characters                                                                 |
| GitHub says the redirect address is wrong, or the editor says **GitHub sign-in is not set up correctly** | The callback URL in the OAuth app does not match the address you are using, including the `www`. It should be `https://www.jacksonhoran.dev/api/auth/callback/github` |
| **You do not have access**, after signing in                                                             | `EDITOR_GITHUB_ID` is not your number, or you are signed in to GitHub with another account                                                                            |
| Publishing says GitHub refused                                                                           | The token has expired or cannot write to this repository. Make a new one as in step 4, change the value and redeploy                                                  |
| **Published, but not live yet**                                                                          | Your change is saved. Open the newest deployment on Vercel. If it failed, the page says why                                                                           |
| A secret got out                                                                                         | Delete the token or the client secret on GitHub, make a new one, change it in Vercel and redeploy. For `AUTH_SECRET`, make a new value                                |
