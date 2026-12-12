# Hero loop

The hero at the top of the profile is rendered from the portfolio's own home scene
(`portfolio-website/src/lib/scene/journey/`), so it always matches the site. It is built on a computer
with a browser and committed; the scheduled workflow never renders it.

## Re-render after the portfolio scene, its colours or the hero texts change

1. Have the portfolio checked out next to this repository (`../portfolio-website`) with `npm install` done.
2. Have Node and Python 3 with `playwright` (and `python -m playwright install chromium`) and `Pillow`.
3. Run `python tools/hero/render.py` (about 2 minutes per file with a GPU, 8 files).
   Use `--only en-light-desktop` for one file, `--preview` for a PNG of the first frame only.
4. Look at the files in `assets/hero/`, then commit them.

The texts come from `scripts/content.mjs` (the same object as the cards). The fonts are the portfolio's own
(Manrope, Instrument Serif, JetBrains Mono), read from its `node_modules`.

## How the loop is made

- `bundle.mjs` bundles the scene unchanged. Only in memory, a few speeds are rounded so that every motion
  (rain, pulses, spindle, spinning window, people) completes whole cycles in 10 seconds, and the drill state
  is made reachable. If the portfolio code changes shape, it stops with an error instead of guessing.
- `frames.js` drills one borehole before the first frame, so the loop starts in its own end state, then
  drills the same borehole again at 1.5 s: the rig moves over, drills, the core flies to the box.
- `render.py` renders 150 frames at 15 fps, puts the text layer over them, checks that the frame after the
  last one is identical to the first (the loop is seamless), and writes an animated WebP plus a still WebP of
  the first frame (used for reduced motion and as what shows before the animation has loaded).
