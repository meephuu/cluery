# Deploying Cluery

Cluery goes on **Cloudflare Pages**, connected to the GitHub repo. You set it up once (steps 1 to 4). After that, every
push to `main` updates the live site by itself.

You need a free Cloudflare account and access to `meephuu/cluery` on GitHub.

## 1. Push everything to GitHub

Cloudflare builds what is on GitHub, not what is on your computer. **Don't skip this:** cases 1 to 3 are in commits that
were not pushed yet on 30 December 2026. Without them the site has no case to play until 4 January.

Commit what is left:

```powershell
git add src docs/DEPLOY.md .horizon/roadmap.md
```

```powershell
git commit -m "Remove the dev case picker and add a deploy guide"
```

Push:

```powershell
git push origin main
```

Check that it says `## main...origin/main`, with no "ahead":

```powershell
git status -sb
```

## 2. Create the project on Cloudflare

1. Sign in at <https://dash.cloudflare.com>.
2. Go to **Workers & Pages**, then **Create application**.
3. At the **bottom** of the page, choose **Get started** or **Continue to Pages** (the wording varies). The big options
   above it make a Worker, which is not what we want.
4. Choose **Import an existing Git repository**, then **GitHub**.
5. When GitHub asks, give access to **only** the `cluery` repository.
6. Select `cluery`, then **Begin setup**.

## 3. Fill in the settings

| Setting                | Value                                                    |
| ---------------------- | -------------------------------------------------------- |
| Project name           | `cluery` (this becomes the address, `<name>.pages.dev`)  |
| Production branch      | `main`                                                   |
| Framework preset       | React (Vite), or None: the next two rows are what matter |
| Build command          | `pnpm build`                                             |
| Build output directory | `dist`                                                   |
| Root directory         | leave empty                                              |
| Environment variables  | none (the Node version comes from `.nvmrc`)              |

Choose **Save and Deploy** and wait for the build to finish. The log should include `[cases] compiled 8 case(s)`.

## 4. Check the live site

Open the address Cloudflare gives you.

- [ ] This week's case is on the desk (28 December to 3 January: _The Quiet Violin_).
- [ ] The archive box has all 8 cases.
- [ ] On the computer, request a table and run a query. This shows that SQLite loads.
- [ ] Reload the page: your progress is still there.
- [ ] Play one case on a real iPad.

## Updating the site

Push to `main`. Cloudflare builds it and puts it live. Before pushing, run:

```powershell
pnpm typecheck; pnpm lint; pnpm test; pnpm cases:validate
```

- **New cases:** push a case before its Monday. The game picks the case by the player's own date, so there is nothing to
  do on the day.
- **A broken case can't go live:** any case error fails the build, and the old version stays up.
- **Other branches** get their own preview address, separate from the live site.

## If something goes wrong

| Problem                   | What to do                                                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| The build fails           | Open it under **Deployments** and read the log. Then run `pnpm build` on your computer to see if it fails there too.         |
| It fails while installing | Cloudflare uses an older pnpm than yours. Add the variable `PNPM_VERSION` = `12.29.0` under **Settings**, then deploy again. |
| No case on the desk       | Open `/cases/schedule.json` on the live site. If cases are missing, they were not pushed.                                    |
| The new version is broken | **Deployments** → the three dots on an older one → **Rollback to this deployment**.                                          |

## Your own domain (optional)

In the project: **Custom domains** → **Set up a custom domain**. For a bare domain (`example.com`), its nameservers must
point to Cloudflare first. A subdomain (`play.example.com`) can stay with another provider: add the CNAME record that
Cloudflare shows you.

**Decide this before you share the link.** Progress is saved in the browser per address, so players who start on
`pages.dev` would begin again on the new domain.

## Once it is live

- [ ] Put the live link in `README.md` (#t58).
- [ ] Add the link preview: description and picture. It needs the final address.
- [ ] Mark #t38 as done in the roadmap.
