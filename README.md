# A Thousand Ways to Say I Love You

**Live:** https://dasarivamsikrishna07.github.io/a-thousand-ways/

A small, mobile-first love letter for the web. It opens with a short pink story (a greeting
that follows the visitor's clock, a little note, and a yes/no question whose *No* button runs
away), then real text forms a heart: “I love you” in **206 languages** (206 distinct language
codes, 28 writing systems) drifts in, assembles, beats gently and keeps re-forming. A hidden
star unlocks a personal message.

Make it your own by editing one file, then publish it for free on GitHub Pages.

- Next.js 16 (App Router, static export) · React 19 · TypeScript
- HTML Canvas 2D engine, independent of React (`lib/animation/`): heart mask, typographic
  packing, a staggered assembly, a heartbeat and rolling morphs, cached phrase sprites
- Local, version-controlled dataset with provenance (`data/translations.json`)
- Respects `prefers-reduced-motion`; keyboard and screen-reader friendly
- No AI, no runtime translation, no analytics, no external calls at runtime

## Personalise it

Everything personal lives in **`content/message.ts`**:

- `INTRO`: the story screens (titles, lines, button labels, the pleas of the runaway *No*
  button, the thank-you line). The greeting's first words (Good morning / afternoon /
  evening / Hey night owl) follow the visitor's clock.
- `RECIPIENT_NAME` / `SENDER_NAME`: shown as “For …” and “— …” on the hidden message.
- `PERSONAL_MESSAGE`: the message behind the star. Blank lines start a new paragraph.

Featured languages, the star's timing and optional ambient music are in
`content/experience.ts`.

> This is a static site: everything in `content/` ends up in the public HTML and JavaScript.
> Don't write anything there you wouldn't post publicly.

## Run locally

Node 22.6+ (the dataset scripts use Node's built-in TypeScript support).

```bash
npm ci
npm run dev            # http://localhost:3000
```

| Task | Command |
| --- | --- |
| Unit tests (Vitest) | `npm test` |
| Type check / lint | `npm run typecheck` · `npm run lint` |
| Everything except e2e | `npm run check` |
| Production build (static, to `out/`) | `npm run build` |
| Preview the build | `node scripts/serve-out.mjs 3201` |
| End-to-end tests (Playwright) | `npm run build && npx playwright install chromium && npm run test:e2e` |
| Validate the dataset | `npm run validate:data` |
| Rebuild the dataset from the pinned source | `npm run build:data` |

## Deploy to GitHub Pages

The workflow in `.github/workflows/pages.yml` builds and deploys on every push to `main`.

1. Fork or push this repository to GitHub.
2. **Settings → Pages → Source: GitHub Actions.**
3. If your repository isn't called `a-thousand-ways`, change `PAGES_BASE_PATH` in the
   workflow to `/<your-repo-name>` (or to an empty string for a custom domain).

To build exactly what Pages serves:

```bash
PAGES_BASE_PATH=/a-thousand-ways npm run build
```

More in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): heart mask, layout, animation states, rendering, performance
- [docs/TRANSLATIONS.md](docs/TRANSLATIONS.md): dataset, provenance, adding and validating languages
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): GitHub Pages, the base path, local preview

## Credits

Translations come from English Wiktionary's “I love you” translation table
(revision 92711314), licensed **CC BY-SA 4.0**; see [docs/TRANSLATIONS.md](docs/TRANSLATIONS.md).
The attribution is also shown in the app's language explorer. The display font is
Cormorant Garamond (SIL Open Font License), self-hosted by `next/font`.
