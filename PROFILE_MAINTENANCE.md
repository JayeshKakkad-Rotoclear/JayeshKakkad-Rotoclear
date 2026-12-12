# Profile maintenance

The profile follows the portfolio at [jayesh-kakkad.de](https://www.jayesh-kakkad.de/en/), "The Connected System": Paper (light) and Night (dark) themes, Instrument Serif headlines, isometric figures and a lime signal colour. The tokens come from the portfolio's `src/styles/tokens.css` and `src/lib/scene/palette.js`; Desk Companion keeps its own indigo look and is not affected.

## What is where

| Part | Source | Built by | When to rebuild |
|---|---|---|---|
| Hero loop (`assets/hero/`) | the portfolio's three.js scene; text from `scripts/content.mjs` | `tools/hero/render.py`, locally | only when the portfolio scene or the hero text changes |
| System line, What I build, Activity (`assets/cards/`) | `scripts/content.mjs`, `assets/cards/stats.json` | `scripts/profile-cards.mjs` | on every content change; the workflow refreshes stats |
| Selected-work tiles (`assets/work/`) | the portfolio's figures; titles from `WORK` in `scripts/content.mjs` | `tools/work/render.py`, locally | when a project, title or figure changes |
| Image blocks in both READMEs | the same content | `scripts/profile-cards.mjs` writes between `<!-- card:NAME -->` markers | with the cards |
| Everything else in the READMEs | plain Markdown | by hand | — |

## Rules

- Keep README.md and README.de.md aligned: same sections, same order, every card in both languages. English is the profile default.
- Portfolio links follow the README's language: `/en/` in README.md, `/de/` in README.de.md. Contact is contact@jayesh-kakkad.com.
- Edit texts in `scripts/content.mjs` (both languages), never in SVG files or between card markers, then run `node scripts/profile-cards.mjs`. It rewrites the cards and the image blocks, including the alt texts.
- Text sections (about, toolkit, teaching, content, contact) stay real Markdown: selectable, translatable, readable on phones.
- Every image carries alt text with all of its content, numbers included. The generator builds the alt texts from the same content as the images.
- Show only what is true and current. No invented numbers, projects or claims.
- Privacy: aggregate numbers only; no private repository names; no application screenshots; no gbm or Rotoclear logos; nothing from private projects; no secrets in files or logs. `METRICS_TOKEN` stays a repository secret.
- Selected work uses the portfolio's own figures and descriptions. Change the four projects in `WORK` (`scripts/content.mjs`), then run both `tools/work/render.py` and `scripts/profile-cards.mjs`.

## Motion

- Slow, few things moving at once, nothing flashing; every loop ends where it starts.
- Every moving image has a still twin (`-still`). The `<picture>` blocks pick the still under `prefers-reduced-motion: reduce`, and every animated SVG also stops itself under that setting.
- Hero: a 10 s loop at 15 fps, under 1.5 MB per theme, with a complete first frame so a slow connection shows a finished picture first.

## Layouts and limits

- GitHub shows the README column 846 px wide on large screens, 578–641 px on mid-size screens, 398–641 px from 768 px with the sidebar beside it, and the full width below (308 px on a 390 px phone).
- Cards switch to the phone layout at `(max-width: 640px)` and `(min-width: 768px) and (max-width: 930px)`; the hero at `(max-width: 640px)` and `(min-width: 768px) and (max-width: 879px)`. These lists live in `scripts/profile-cards.mjs` (`PHONE_MEDIA`, `HERO_PHONE_MEDIA`).
- No `width`/`height` attributes on the images: GitHub applies them to every `<source>`, and the phone versions have a different shape, so they would be stretched.
- Write `<a>` and `<picture>` on separate lines; on one line GitHub's Markdown breaks them apart. The one exception is inside an explicit `<p>…</p>` block (the work tiles).
- SVG cards stay under 60 KB each (the generator fails above that). GitHub serves them as images: no scripts, no external files, no hover. Fonts must be embedded.
- Headlines use an embedded subset of Instrument Serif (`scripts/fonts/`, SIL Open Font License). The generator refuses characters outside the subset; to add some, run `python tools/fonts/subset.py` with the portfolio checked out next to this repository.

## Activity card and workflow

- `.github/workflows/profile-cards.yml` runs four times a day, on manual dispatch and on pushes to `scripts/`. It needs Node 22 only: no browser, no GPU, no dependencies.
- It counts real commits with commit search (author and author date, every repository the token can read), not the contribution graph, which undercounts organisation work. "Last 12 months" is a rolling window: the 365 days up to the day of the run. Months are calendar months; the current one is marked "so far".
- It stores aggregates only in `assets/cards/stats.json`.
- If `METRICS_TOKEN` is missing or a fetch fails after three retries, the run fails and turns red, and the card keeps its last "as of" date. Fix the token (see METRICS_SETUP.md) and run the workflow again by hand.

## Re-rendering locally

```sh
# cards and README blocks from the stored stats
node scripts/profile-cards.mjs
# with fresh stats (token with repo and read:org scopes)
METRICS_TOKEN=... node scripts/profile-cards.mjs --fetch
# hero loops (portfolio checked out next to this repository, with node_modules; see tools/hero/README.md)
python tools/hero/render.py
# selected-work tiles
python tools/work/render.py
```

## Before publishing

Check both languages at desktop width and at 320 px in GitHub's mobile view, in light and dark, with reduced motion on and off; check that every link opens and that the activity card shows today's "as of" date.
