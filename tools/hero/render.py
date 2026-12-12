"""Renders the profile hero from the portfolio's own home scene (local only; see README.md).

    python tools/hero/render.py                      # everything: en/de x light/dark x desktop/phone
    python tools/hero/render.py --only en-light-desktop --preview   # frame 0 as PNG, for framing checks

Needs: a checkout of the portfolio with `npm install` done (default ../portfolio-website), Node,
Python 3 with `playwright` (Chromium installed) and `Pillow`.
Writes assets/hero/hero-<lang>-<theme>-<layout>.webp (loop) and ...-still.webp (first frame).
"""
import argparse, base64, io, json, os, subprocess, sys, tempfile, time
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'assets' / 'hero'

LOOP_SECONDS = 10
FPS = 15
DRILL_AT = 1.5          # seconds into the loop when the rig starts its borehole
SPOT = [-0.2, 4.6]      # where it drills: a free spot near the front face (portfolio ground.js SPOTS[0])

THEMES = {  # from portfolio src/styles/tokens.css
    'light': dict(bg='#efede4', ink='#1b231d', muted='#4f5b51', signal='#3f6d18', lime='#cff27a', onLime='#11180f', dot='#3f6d18'),
    'dark': dict(bg='#0e1411', ink='#edf1e7', muted='#a3b0a5', signal='#cff27a', lime='#cff27a', onLime='#11180f', dot='#cff27a'),
}

# CSS size of the image, render scale, where the scene canvas sits, and its camera framing (states.js fields).
LAYOUTS = {
    'desktop': dict(w=846, h=440, scale=1.5, scene=(0, 0, 846, 440),
                    framing=dict(target=[0.3, -1.5, 0.3], zoom=0.74, sx=0.25, sy=0.0, ax=0.5)),
    'phone': dict(w=340, h=600, scale=620 / 340, scene=(0, 300, 340, 300),
                  framing=dict(target=[0.3, -1.2, 0.3], zoom=0.9, sx=0.0, sy=0.0, ax=0.5)),
}

CSS = {
    'desktop': '''
      #t{width:846px;height:440px;position:relative}
      .copy{position:absolute;left:30px;top:70px;width:420px}
      .eyebrow{font:500 14.5px/1.4 Manrope;margin:0 0 14px;display:flex;gap:8px;align-items:center}
      h1{font:400 58px/1.0 'Instrument Serif';letter-spacing:-.012em;margin:0}
      .lede{font:400 17.5px/1.5 Manrope;margin:16px 0 20px;max-width:390px}
      .cta{font:600 14px/1 Manrope;padding:11px 18px;border-radius:99px;display:inline-block}
      .path{position:absolute;left:30px;bottom:22px;font:500 10px/1 'JetBrains Mono';letter-spacing:.14em}''',
    'phone': '''
      #t{width:340px;height:600px;position:relative}
      .copy{position:absolute;left:20px;top:26px;width:300px}
      .eyebrow{font:500 14.5px/1.35 Manrope;margin:0 0 12px;display:flex;gap:8px;align-items:flex-start}
      .eyebrow span{margin-top:6px}
      h1{font:400 47px/1.0 'Instrument Serif';letter-spacing:-.012em;margin:0}
      .lede{font:400 17px/1.5 Manrope;margin:14px 0 18px}
      .cta{font:600 15px/1 Manrope;padding:11px 18px;border-radius:99px;display:inline-block}
      .path{display:none}''',
}


def font_faces(portfolio):
    # Inlined as data URIs: a page opened with set_content() may not load file:// fonts.
    nm = portfolio / 'node_modules'
    data = lambda rel: 'data:font/woff2;base64,' + base64.b64encode((nm / rel).read_bytes()).decode()
    return f'''
      @font-face{{font-family:Manrope;font-weight:200 800;src:url({data('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2')})}}
      @font-face{{font-family:'Instrument Serif';src:url({data('@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2')})}}
      @font-face{{font-family:'Instrument Serif';font-style:italic;src:url({data('@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2')})}}
      @font-face{{font-family:'JetBrains Mono';font-weight:100 800;src:url({data('@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2')})}}'''


def text_html(portfolio, layout, theme, c):
    t = THEMES[theme]
    esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;')
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{font_faces(portfolio)}
      html,body{{margin:0;background:transparent}}
      {CSS[layout]}
      .eyebrow{{color:{t['muted']}}} .eyebrow span{{width:7px;height:7px;border-radius:50%;background:{t['dot']};flex-shrink:0}}
      h1{{color:{t['ink']}}} h1 em{{font-style:italic}} .lede{{color:{t['muted']}}}
      .cta{{background:{t['lime']};color:{t['onLime']}}} .path{{color:{t['muted']}}}
    </style></head><body><div id="t"><div class="copy">
      <p class="eyebrow"><span></span>{esc(c['eyebrow'])}</p>
      <h1>{esc(c['title'][0])}<br><em>{esc(c['title'][1])}</em></h1>
      <p class="lede">{esc(c['lede'])}</p>
      <span class="cta">{esc(c['cta'])}</span></div>
      <div class="path">{esc(c['path'])}</div></div></body></html>'''


def load_content():
    code = "import('./scripts/content.mjs').then(m => console.log(JSON.stringify(m.CONTENT)))"
    out = subprocess.run(['node', '--input-type=module', '-e', code], cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True)
    return {lang: c['hero'] for lang, c in json.loads(out.stdout).items()}


def launch(p):
    # A real GPU through ANGLE when there is one; SwiftShader otherwise (slower, same picture).
    for args in (['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'], ['--enable-unsafe-swiftshader']):
        b = p.chromium.launch(args=args)
        pg = b.new_page()
        if pg.evaluate("!!document.createElement('canvas').getContext('webgl2')"):
            pg.close(); return b
        b.close()
    sys.exit('No WebGL2 in headless Chromium.')


def render_one(browser, portfolio, bundle, lang, theme, layout, content, preview):
    L, t = LAYOUTS[layout], THEMES[theme]
    s = L['scale']; W, H = round(L['w'] * s), round(L['h'] * s)
    sx, sy, sw, sh = [round(v * s) for v in L['scene']]

    ctx = browser.new_context(viewport={'width': L['w'], 'height': L['h']}, device_scale_factor=s)
    page = ctx.new_page()
    page.set_content(text_html(portfolio, layout, theme, content[lang]))
    page.evaluate("Promise.all(['16px Manrope', '16px \"Instrument Serif\"', 'italic 16px \"Instrument Serif\"', '16px \"JetBrains Mono\"'].map(f => document.fonts.load(f)))")
    missing = page.evaluate("['Manrope', 'Instrument Serif', 'JetBrains Mono'].filter(f => !document.fonts.check('16px \"' + f + '\"'))")
    if missing: sys.exit(f'fonts not loaded: {missing}')
    text = Image.open(io.BytesIO(page.locator('#t').screenshot(omit_background=True))).convert('RGBA').resize((W, H))
    ctx.close()

    page = browser.new_page()
    page.set_content('<!doctype html><html><body style="margin:0"></body></html>')
    page.add_script_tag(path=str(bundle)); page.add_script_tag(path=str(HERE / 'frames.js'))
    info = page.evaluate('o => setupHero(o)', dict(theme=theme, width=sw, height=sh, fps=FPS, framing=L['framing'],
                                                   drillAtSeconds=DRILL_AT, spot=SPOT))
    n = 1 if preview else info['frames']

    def frame(i):
        png = base64.b64decode(page.evaluate('i => heroFrame(i)', i).split(',', 1)[1])
        im = Image.new('RGBA', (W, H), t['bg'])
        im.alpha_composite(Image.open(io.BytesIO(png)).convert('RGBA'), (sx, sy))
        im.alpha_composite(text)
        return im.convert('RGB')

    started = time.time()
    frames = [frame(i) for i in range(n)]
    name = f'hero-{lang}-{theme}-{layout}'
    if preview:
        frames[0].save(OUT / f'{name}-preview.png'); page.close(); return
    # Seamless loop: the frame after the last one must be the first one again.
    diff = ImageChops.difference(frame(n), frames[0]).getbbox()
    page.close()
    if diff: print(f'  WARNING {name}: frame {n} differs from frame 0 in {diff}')
    frames[0].save(OUT / f'{name}-still.webp', quality=86, method=6)
    frames[0].save(OUT / f'{name}.webp', save_all=True, append_images=frames[1:], duration=round(1000 / FPS), loop=0,
                   quality=72, method=6, minimize_size=True, allow_mixed=True)
    kb = lambda f: round((OUT / f).stat().st_size / 1024)
    print(f'  {name}: {n} frames {W}x{H} in {time.time() - started:.0f} s; loop {kb(name + ".webp")} KB, '
          f'still {kb(name + "-still.webp")} KB, seamless {"yes" if not diff else "NO"}; GL {info["renderer"]}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--portfolio', default=str(ROOT.parent / 'portfolio-website'))
    ap.add_argument('--only', help='comma list like en-light-desktop')
    ap.add_argument('--preview', action='store_true', help='frame 0 only, as PNG')
    a = ap.parse_args()
    portfolio = Path(a.portfolio).resolve()
    OUT.mkdir(parents=True, exist_ok=True)
    content = load_content()
    with tempfile.TemporaryDirectory() as tmp:
        bundle = Path(tmp) / 'scene.js'
        subprocess.run(['node', str(HERE / 'bundle.mjs'), str(portfolio), str(bundle), str(LOOP_SECONDS)], check=True)
        jobs = [(l, th, ly) for l in ('en', 'de') for th in ('light', 'dark') for ly in ('desktop', 'phone')]
        if a.only: jobs = [j for j in jobs if '-'.join(j) in a.only.split(',')]
        with sync_playwright() as p:
            browser = launch(p)
            for job in jobs: render_one(browser, portfolio, bundle, *job, content, a.preview)
            browser.close()


if __name__ == '__main__':
    main()
