"""Selected-work tiles: each project's exploded figure from the portfolio on its figure plate, with the title.

    python tools/work/render.py [--portfolio ../portfolio-website]

Reads the projects from scripts/content.mjs (WORK) and the figures from the portfolio
(src/assets/figures/<light|dark>-<figure>-750.webp, the same files the site shows), and writes
assets/work/<key>-<en|de>-<light|dark>.webp: 600 x 480 px, shown at up to 406 px wide in the README.
Needs Python with Playwright (Chromium) and Pillow. Run it again when a figure or a title changes;
the scheduled workflow does not need it.
"""
import argparse, base64, io, json, pathlib, subprocess, sys
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]

# Portfolio tokens: --figure-plate (src/styles/tokens.css) and the text inks.
PLATE = {
    'light': '#e6e3d6',
    'dark': 'radial-gradient(ellipse 72% 62% at 50% 42%, #3a4b41 0%, #26332b 58%, #1c2721 100%)',
}
INK = {'light': '#1b231d', 'dark': '#edf1e7'}


def load_work():
    out = subprocess.run(['node', '--input-type=module', '-e',
                          "const m = await import('./scripts/content.mjs'); console.log(JSON.stringify(m.WORK))"],
                         cwd=ROOT, capture_output=True, encoding='utf-8', check=True).stdout
    return json.loads(out)


def tile_html(fig_uri, serif_uri, theme, title):
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>
      @font-face{{font-family:'Instrument Serif';src:url({serif_uri})}}
      html,body{{margin:0;background:transparent}}
      .tile{{width:300px;height:240px;border-radius:12px;overflow:hidden;background:{PLATE[theme]};position:relative}}
      .tile img{{position:absolute;left:15px;top:0;width:270px;height:180px}}
      .tile h2{{position:absolute;left:16px;right:16px;bottom:14px;margin:0;font:400 26px/1 'Instrument Serif';
               letter-spacing:-.01em;color:{INK[theme]};white-space:nowrap}}
    </style></head><body><div class="tile"><img src="{fig_uri}" alt=""><h2>{title}</h2></div></body></html>'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--portfolio', default=str(ROOT.parent / 'portfolio-website'))
    args = ap.parse_args()
    portfolio = pathlib.Path(args.portfolio)
    serif = portfolio / 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2'
    serif_uri = 'data:font/woff2;base64,' + base64.b64encode(serif.read_bytes()).decode()
    out_dir = ROOT / 'assets' / 'work'
    out_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 300, 'height': 240}, device_scale_factor=2)
        for project in load_work():
            for theme in ('light', 'dark'):
                fig = portfolio / 'src/assets/figures' / f"{theme}-{project['figure']}-750.webp"
                fig_uri = 'data:image/webp;base64,' + base64.b64encode(fig.read_bytes()).decode()
                for lang in ('en', 'de'):
                    title = project[lang][0]
                    page.set_content(tile_html(fig_uri, serif_uri, theme, title))
                    page.evaluate("document.fonts.load('26px \"Instrument Serif\"')")
                    if not page.evaluate("document.fonts.check('26px \"Instrument Serif\"')"):
                        sys.exit('Instrument Serif did not load')
                    if page.evaluate("(() => { const h = document.querySelector('h2'); return h.scrollWidth > h.clientWidth; })()"):
                        sys.exit(f'title too long for the tile: {title}')
                    png = page.locator('.tile').screenshot(omit_background=True)
                    path = out_dir / f"{project['key']}-{lang}-{theme}.webp"
                    Image.open(io.BytesIO(png)).save(path, 'WEBP', quality=86, method=6)
                    print(f'{path.relative_to(ROOT)}: {path.stat().st_size // 1024} KB')
        browser.close()


if __name__ == '__main__':
    main()
