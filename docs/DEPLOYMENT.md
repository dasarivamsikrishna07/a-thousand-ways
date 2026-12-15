# Deployment (GitHub Pages)

The site is a fully static export (`output: "export"` in `next.config.ts`). There is no
server, no API route and no environment secret: GitHub Pages serves the files in `out/`.

Live: https://dasarivamsikrishna07.github.io/a-thousand-ways/

## 1. Before pushing

```bash
npm ci
npm run check                                   # dataset, types, lint, unit tests
PAGES_BASE_PATH=/a-thousand-ways npm run build  # writes out/
```

## 2. The workflow

`.github/workflows/pages.yml` runs on every push to `main` (and manually via
*Run workflow*). It installs with `npm ci`, builds with `PAGES_BASE_PATH=/a-thousand-ways`,
adds `out/.nojekyll` (so the `_next/` folder is served), uploads `out/` as the Pages
artifact and deploys it.

One-time setup in the repository: **Settings → Pages → Build and deployment → Source:
GitHub Actions**.

## 3. The base path

A project site lives under `/<repository-name>/`, so every URL needs that prefix.
`next.config.ts` reads it from `PAGES_BASE_PATH` (default `""`) and uses it for
`basePath` and `assetPrefix`. Hand-written public-folder paths (the icon, optional ambient
audio) go through `withBasePath()` in `lib/base-path.ts`.

- Local development: leave `PAGES_BASE_PATH` unset; `npm run dev` serves at `/`.
- Forked under a different repository name: change `PAGES_BASE_PATH` in the workflow.
- Custom domain or a `<user>.github.io` repository: set it to an empty string.

## 4. Previewing the production build locally

```bash
npm run build                    # no base path
node scripts/serve-out.mjs 3201  # http://localhost:3201/
```

To check the base path exactly as Pages serves it, build with
`PAGES_BASE_PATH=/a-thousand-ways`, copy `out/` into a folder named `a-thousand-ways`, and
serve that folder's parent (for example `python -m http.server`), then open
`/a-thousand-ways/`.

## 5. What is public

Everything. The story text and the hidden-star message in `content/message.ts` are
rendered into the static HTML and JavaScript, so anyone can read them with view-source.
Don't put anything there you wouldn't post publicly. There is no analytics or tracking,
and no third-party request at runtime (the font is self-hosted at build time).
