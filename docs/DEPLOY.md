# Deploying Cluery

Cluery goes on **Cloudflare Workers** as static files, connected to the GitHub repo. You set it up once (steps 1 to 4).
After that, every push to `main` updates the live site by itself. Serving static files is free.

(The first plan was Cloudflare Pages. Cloudflare now sends new projects to Workers, which does the same job.)

You need a free Cloudflare account and access to `meephuu/cluery` on GitHub.

## 1. Push everything to GitHub

Cloudflare builds what is on GitHub, not what is on your computer. `wrangler.jsonc` has to be there too: it tells
Cloudflare to serve `dist/`.

```powershell
git push origin main
```

Check that it says `## main...origin/main`, with no "ahead":

```powershell
git status -sb
```

## 2. Connect the repo on Cloudflare

1. Sign in at <https://dash.cloudflare.com>.
2. Go to **Workers & Pages**.
3. **Create application** → **From Git repository** → **Connect GitHub**.
4. When GitHub asks, give access to **only** the `cluery` repository.
5. Select `cluery`.

## 3. Fill in the settings

The names on the page may differ a little.

| Setting           | Value                                                                         |
| ----------------- | ----------------------------------------------------------------------------- |
| Project name      | `cluery` (must be the same as `name` in `wrangler.jsonc`, or the build fails) |
| Production branch | `main`                                                                        |
| Build command     | `pnpm build`                                                                  |
| Deploy command    | `npx wrangler deploy` (already filled in)                                     |
| Root directory    | leave as it is                                                                |
| Variables         | none (the Node version comes from `.nvmrc`)                                   |

Choose **Save and Deploy** and wait for the build to finish. The log should include `[cases] compiled 8 case(s)`.

## 4. Check the live site

The address is `cluery.<your subdomain>.workers.dev`. The subdomain is shown under **Account details** on the
**Workers & Pages** page. It may be made from your own name: if you don't want that in the public link, change it there
(the pencil) **before** you share the site.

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

## If something goes wrong

| Problem                     | What to do                                                                                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| The build fails             | Read the build log in the project. Then run `pnpm build` on your computer to see if it fails there too.                                       |
| It fails while installing   | Cloudflare uses an older pnpm than yours. Add the build variable `PNPM_VERSION` = `12.29.0` under **Settings** → **Build**, then build again. |
| It complains about the name | The project name on Cloudflare and `name` in `wrangler.jsonc` must be the same.                                                               |
| No case on the desk         | Open `/cases/schedule.json` on the live site. If cases are missing, they were not pushed.                                                     |
| The new version is broken   | Roll back to an older version under **Deployments** in the project, or undo the commit with `git revert` and push.                            |

## Your own domain (optional)

In the project: **Settings** → **Domains & Routes** → add a custom domain. The domain must be on your Cloudflare account
first (its nameservers point to Cloudflare).

**Decide the final address before you share the link.** Progress is saved in the browser per address, so players would
start again after a change of domain or subdomain.

## Once it is live

- [x] Put the live link in `README.md` (#t58).
- [x] Add the link preview: description and picture. If the address changes, change it in `index.html` and `README.md`.
- [ ] Mark #t38 as done in the roadmap.
