"""Makes the Instrument Serif subset that the cards embed (local only, run when new characters are needed).

    python tools/fonts/subset.py [path to instrument-serif-latin-400-normal.woff2]

Needs Python 3 with fonttools and brotli. Default source: the portfolio's @fontsource package.
Writes scripts/fonts/instrument-serif.woff2 and scripts/fonts/instrument-serif.chars (the characters it
covers; the card generator refuses serif text with characters outside this list).
Instrument Serif is under the SIL Open Font License 1.1 (scripts/fonts/OFL.txt).
"""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / 'portfolio-website/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2'
CHARS = ''.join(chr(c) for c in range(0x20, 0x7f)) + 'ÄÖÜäöüß·–—‘’“”„→↗…'

font = TTFont(SRC)
cmap = font.getBestCmap()
chars = ''.join(c for c in CHARS if ord(c) in cmap)
opts = Options(); opts.flavor = 'woff2'; opts.layout_features = ['kern', 'liga']; opts.name_IDs = [0, 1, 2, 13, 14]
sub = Subsetter(opts); sub.populate(text=chars); sub.subset(font)
out = ROOT / 'scripts/fonts'; out.mkdir(parents=True, exist_ok=True)
font.flavor = 'woff2'; font.save(out / 'instrument-serif.woff2')
(out / 'instrument-serif.chars').write_text(chars, encoding='utf-8')
missing = ''.join(c for c in CHARS if ord(c) not in cmap)
print(f'{len(chars)} characters, {(out / "instrument-serif.woff2").stat().st_size} bytes' + (f'; not in the font: {missing}' if missing else ''))
