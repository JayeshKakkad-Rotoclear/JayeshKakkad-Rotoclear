#!/usr/bin/env node
/**
 * Profile cards in the look of the portfolio ("The Connected System"): Paper for light, Night for dark.
 *
 *   node scripts/profile-cards.mjs           # render every card from scripts/content.mjs and assets/cards/stats.json
 *   node scripts/profile-cards.mjs --fetch   # refresh stats from the GitHub API first (token in METRICS_TOKEN)
 *
 * Every card is written per language, theme and layout, plus a still version without motion:
 *   assets/cards/<card>-<en|de>-<light|dark>-<desktop|phone>[-still].svg
 * Motion lives inside the SVG (SMIL and CSS) and also stops through the SVG's own reduced-motion query.
 *
 * Headlines use an embedded subset of Instrument Serif (scripts/fonts, OFL); small text uses the system fonts.
 * No dependencies; Node 22.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT } from './content.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'assets', 'cards');

// ---------------------------------------------------------------------------
// Tokens (portfolio src/styles/tokens.css and src/lib/scene/palette.js)
// ---------------------------------------------------------------------------

const THEMES = {
  light: {
    bg: '#efede4', raised: '#e6e3d6', rule: '#c8cabb', ink: '#1b231d', muted: '#4f5b51', signal: '#3f6d18',
    edge: '#1b231d', edgeOpacity: 0.78, shadow: 'rgba(27,35,29,.10)',
    body: ['#f6f4ec', '#dedcd0', '#c6c4b6'], dark: ['#3a433d', '#2b332e', '#222a25'],
    glass: '#d8eef5', warm: '#e39a3b', screen: '#1b2a1f',
  },
  dark: {
    bg: '#0e1411', raised: '#151d18', rule: '#2c3830', ink: '#edf1e7', muted: '#a3b0a5', signal: '#cff27a',
    edge: '#070a08', edgeOpacity: 0.7, shadow: 'rgba(0,0,0,.35)',
    body: ['#cfd3c6', '#aab2a6', '#8f998c'], dark: ['#2c3531', '#1f2824', '#1b2320'],
    glass: '#bfe3ef', warm: '#e7a24a', screen: '#11180f',
  },
};

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";
const SERIF = "'IS', 'Instrument Serif', Georgia, 'Times New Roman', serif";

// Phone layout: wherever GitHub gives the image less than about 560 px (below 640 px, and 768 to 930 px with
// the profile sidebar beside it). Used in the README's <picture> sources.
export const PHONE_MEDIA = ['(max-width: 640px)', '(min-width: 768px) and (max-width: 930px)'];

// The <picture> for one image in the README: phone or desktop layout, Paper or Night, moving or still.
// `file(theme, layout, still)` returns the path. GitHub keeps every media query (checked at Gate 0).
export function picture({ file, alt, href, indent = '' }) {
  const DARK = '(prefers-color-scheme: dark)', REDUCE = '(prefers-reduced-motion: reduce)';
  const media = (phone, extra) => (phone ? PHONE_MEDIA.map(p => [p, ...extra].join(' and ')) : [extra.join(' and ')]).join(', ');
  const sources = [];
  for (const phone of [true, false]) {
    const layout = phone ? 'phone' : 'desktop';
    for (const [theme, still, extra] of [['dark', true, [DARK, REDUCE]], ['dark', false, [DARK]], ['light', true, [REDUCE]], ['light', false, []]]) {
      if (!phone && theme === 'light' && !still) continue; // that one is the <img>
      sources.push(`${indent}  <source media="${media(phone, extra)}" srcset="${file(theme, layout, still)}">`);
    }
  }
  const pic = [`${indent}<picture>`, ...sources, `${indent}  <img alt="${esc(alt)}" src="${file('light', 'desktop', false)}" width="100%">`, `${indent}</picture>`];
  return (href ? [`<a href="${href}">`, ...pic.map(l => '  ' + l), '</a>'] : pic).join('\n');
}

// ---------------------------------------------------------------------------
// Embedded serif
// ---------------------------------------------------------------------------

const FONT_DIR = path.join(ROOT, 'scripts', 'fonts');
const SERIF_B64 = fs.readFileSync(path.join(FONT_DIR, 'instrument-serif.woff2')).toString('base64');
const SERIF_CHARS = new Set(fs.readFileSync(path.join(FONT_DIR, 'instrument-serif.chars'), 'utf8'));
const serifFace = `@font-face{font-family:'IS';src:url(data:font/woff2;base64,${SERIF_B64}) format('woff2')}`;

function checkSerif(s) {
  const missing = [...s].filter(ch => !SERIF_CHARS.has(ch));
  if (missing.length) throw new Error(`"${s}" uses characters outside the serif subset: ${missing.join('')}. Run tools/fonts/subset.py.`);
  return s;
}

// ---------------------------------------------------------------------------
// SVG helpers
// ---------------------------------------------------------------------------

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 10) / 10;

function text(x, y, value, { size = 14, fill, family = SANS, weight = 400, spacing = 0, anchor = 'start', style = '' } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" font-family="${family}" font-size="${size}"${weight !== 400 ? ` font-weight="${weight}"` : ''} fill="${fill}"` +
    `${spacing ? ` letter-spacing="${spacing}"` : ''}${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${style ? ` font-style="${style}"` : ''}>${esc(value)}</text>`;
}
const serif = (x, y, value, opts) => text(x, y, checkSerif(value), { ...opts, family: SERIF });

// Small label in the portfolio's figure style: signal dot, mono capitals.
const figLabel = (x, y, label, t) =>
  `<circle cx="${x + 3.5}" cy="${y - 4}" r="3.5" fill="${t.signal}"/>` + text(x + 14, y, label.toUpperCase(), { size: 11, fill: t.muted, family: MONO, spacing: 1.6 });

function frame(w, h, t, body, title, { animated = false, motionCss = '' } = {}) {
  const css = serifFace + (animated ? `${motionCss}@media (prefers-reduced-motion: reduce){.m{display:none}}` : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${css}</style>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="${t.bg}" stroke="${t.rule}"/>
${body}
</svg>
`;
}

// ---------------------------------------------------------------------------
// Isometric figures (same view direction as the portfolio scenes: x to the lower right, y to the lower left)
// ---------------------------------------------------------------------------

const COS = Math.cos(Math.PI / 6), SIN = 0.5;
const iso = (o) => (x, y, z) => [o[0] + (x - y) * COS, o[1] + (x + y) * SIN - z];
const pts = (list) => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');
// A face with the figure outline; `flat` draws it without outline (screen contents), `opacity` fades it.
const poly = (P, list, fill, t, { flat = false, opacity } = {}) =>
  `<polygon points="${pts(list.map(p => P(...p)))}" fill="${fill}"` +
  (flat ? '' : ` stroke="${t.edge}" stroke-opacity="${t.edgeOpacity}" stroke-width="1" stroke-linejoin="round"`) +
  (opacity ? ` opacity="${opacity}"` : '') + '/>';

// A box from (x, y, z) with size (w, d, h); faces = [top, left (y = max), right (x = max)].
function box(P, [x, y, z], [w, d, h], faces, t) {
  const [X, Y, Z] = [x + w, y + d, z + h];
  return poly(P, [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], faces[1], t) +
    poly(P, [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], faces[2], t) +
    poly(P, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], faces[0], t);
}
// A flat shape on the plane x = const (right face) or y = const (left face), from rectangle corners.
const onRight = (P, x, [y0, z0, y1, z1], fill, t, opts) => poly(P, [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], fill, t, opts);
const onLeft = (P, y, [x0, z0, x1, z1], fill, t, opts) => poly(P, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill, t, opts);
function ellipseOnRight(P, x, cy, cz, r, fill, t) {
  const list = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [x, cy + r * Math.cos(a), cz + r * Math.sin(a)]; });
  return poly(P, list, fill, t);
}
const groundShadow = (P, w, d, t) => `<polygon points="${pts([[-w, -d, 0], [w, -d, 0], [w, d, 0], [-w, d, 0]].map(p => P(...p)))}" fill="${t.shadow}"/>`;

// The four stages of "from device to software". Each returns its SVG and the point where data lines meet it.
const STAGES = [
  // Device: a camera unit with lens and status light
  (P, t) => ({
    svg: groundShadow(P, 30, 26, t) +
      box(P, [-14, -18, 0], [28, 36, 8], t.body, t) +
      box(P, [-20, -16, 8], [40, 32, 30], t.body, t) +
      ellipseOnRight(P, 20, 0, 23, 11, t.dark[1], t) + ellipseOnRight(P, 20.5, 0, 23, 6.5, t.glass, t) +
      `<circle cx="${r1(P(-10, -8, 38)[0])}" cy="${r1(P(-10, -8, 38)[1])}" r="2.6" fill="${t.signal}"/>`,
    anchor: P(0, 0, 48),
  }),
  // Edge: a small fanless computer with fins and ports
  (P, t) => ({
    svg: groundShadow(P, 34, 30, t) +
      box(P, [-26, -22, 0], [52, 44, 16], t.dark, t) +
      [0, 1, 2, 3, 4].map(i => box(P, [-22 + i * 9.5, -18, 16], [4, 36, 6], t.dark, t)).join('') +
      [0, 1, 2].map(i => onLeft(P, 22, [-18 + i * 12, 5, -10 + i * 12, 10], t.body[2], t)).join('') +
      onRight(P, 26, [-12, 6, -4, 10], t.signal, t),
    anchor: P(0, 0, 32),
  }),
  // Platform: a server rack with slots
  (P, t) => ({
    svg: groundShadow(P, 26, 26, t) +
      box(P, [-18, -18, 0], [36, 36, 74], t.dark, t) +
      [0, 1, 2, 3, 4].map(i => onLeft(P, 18, [-14, 10 + i * 12, 14, 17 + i * 12], t.body[2], t) +
        onLeft(P, 18.2, [8, 12 + i * 12, 11, 15 + i * 12], i % 2 ? t.signal : t.body[0], t)).join(''),
    anchor: P(0, 0, 82),
  }),
  // Interface: a laptop with a dashboard on screen
  (P, t) => ({
    svg: groundShadow(P, 34, 26, t) +
      box(P, [-26, -18, 0], [52, 38, 4], t.body, t) +
      onLeft(P, 20.2, [-20, 4, 20, 4.01], t.body[2], t) +
      box(P, [-26, -20, 4], [52, 3, 36], t.body, t) +
      onLeft(P, -16.8, [-22, 8, 22, 37], t.screen, t) +
      onLeft(P, -16.6, [-18, 30, 2, 33], t.signal, t, { flat: true }) +
      onLeft(P, -16.6, [-18, 13, -10, 24], t.body[1], t, { flat: true }) +
      onLeft(P, -16.6, [-7, 13, 1, 20], t.body[1], t, { flat: true }) +
      onLeft(P, -16.6, [4, 13, 18, 27], t.signal, t, { flat: true, opacity: 0.55 }),
    anchor: P(0, -10, 48),
  }),
];

// ---------------------------------------------------------------------------
// Card: from device to software (animated: one pulse hands over from stage to stage)
// ---------------------------------------------------------------------------

const LOOP = 8; // seconds

function pulses(paths, t) {
  // Pulse k leaves at 2k + 0.3 s and arrives 1.5 s later; then the next stage lights up briefly.
  const k3 = (v) => Math.max(0, Math.min(1, v)).toFixed(4);
  return paths.map((d, k) => {
    const a = (2 * k + 0.3) / LOOP, b = (2 * k + 1.8) / LOOP;
    const [ex, ey] = d.end;
    return `<path d="${d.d}" fill="none" stroke="${t.signal}" stroke-width="1.6" stroke-opacity=".9"/>` +
      `<g class="m"><circle r="4.2" fill="${t.signal}" opacity="0">` +
      `<animateMotion dur="${LOOP}s" repeatCount="indefinite" path="${d.d}" keyPoints="0;0;1;1" keyTimes="0;${k3(a)};${k3(b)};1" calcMode="spline" keySplines="0 0 1 1;.45 0 .55 1;0 0 1 1"/>` +
      `<animate attributeName="opacity" dur="${LOOP}s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;${k3(a)};${k3(a + 0.01)};${k3(b - 0.01)};${k3(b)};1"/></circle>` +
      `<circle cx="${r1(ex)}" cy="${r1(ey)}" r="5" fill="none" stroke="${t.signal}" stroke-width="1.5" opacity="0">` +
      `<animate attributeName="r" dur="${LOOP}s" repeatCount="indefinite" values="5;5;15;15" keyTimes="0;${k3(b)};${k3(b + 0.12)};1"/>` +
      `<animate attributeName="opacity" dur="${LOOP}s" repeatCount="indefinite" values="0;0;.9;0;0" keyTimes="0;${k3(b)};${k3(b + 0.005)};${k3(b + 0.12)};1"/></circle></g>`;
  }).join('');
}

function renderSystem(c, t, layout, still) {
  const s = c.system;
  const parts = [];
  let w, h, origins, labels, curve;
  if (layout === 'desktop') {
    w = 846; h = 300;
    origins = [0, 1, 2, 3].map(i => [118 + i * 204, 168]);
    labels = (i) => [origins[i][0], 222, 'middle'];
    curve = (a, b) => { const top = Math.min(a[1], b[1]) - 58; return `M${r1(a[0])} ${r1(a[1])} Q${r1((a[0] + b[0]) / 2)} ${r1(top)} ${r1(b[0])} ${r1(b[1])}`; };
    parts.push(figLabel(28, 40, s.title, t));
  } else {
    w = 340; h = 560;
    origins = [150, 252, 394, 500].map(y => [92, y]);
    labels = (i) => [170, origins[i][1] - 26, 'start'];
    curve = (a, b) => `M${r1(a[0])} ${r1(a[1])} C${r1(a[0] - 90)} ${r1(a[1] + 20)} ${r1(b[0] - 90)} ${r1(b[1] - 40)} ${r1(b[0])} ${r1(b[1])}`;
    parts.push(figLabel(22, 38, s.title, t));
  }
  const figs = STAGES.map((stage, i) => stage(iso(origins[i]), t));
  const paths = figs.slice(0, -1).map((f, i) => ({ d: curve(f.anchor, figs[i + 1].anchor), end: figs[i + 1].anchor }));
  // lines behind the figures, pulses on top
  const lineSvg = still ? paths.map(p => `<path d="${p.d}" fill="none" stroke="${t.signal}" stroke-width="1.6" stroke-opacity=".9"/>`).join('') : pulses(paths, t);
  parts.push(figs.map(f => f.svg).join('\n'));
  parts.push(lineSvg);
  s.stages.forEach(([name, sub], i) => {
    const [x, y, anchor] = labels(i);
    const big = layout === 'desktop' ? 25 : 27;
    parts.push(text(x, y, String(i + 1).padStart(2, '0'), { size: 11, fill: t.muted, family: MONO, spacing: 1.2, anchor }));
    parts.push(serif(x, y + 28, name, { size: big, fill: t.ink, anchor }));
    parts.push(text(x, y + 50, sub, { size: layout === 'desktop' ? 13.5 : 15.5, fill: t.muted, anchor }));
  });
  const title = `${s.title}: ${s.stages.map(([n, d]) => `${n} (${d})`).join(' → ')}`;
  return frame(w, h, t, parts.join('\n'), title, { animated: !still });
}

// ---------------------------------------------------------------------------

const CARDS = { system: renderSystem };

// An <img> shows nothing at all for a malformed SVG, so check the two mistakes a string builder can make.
function checkXml(svg, file) {
  for (const tag of svg.match(/<[a-zA-Z][^>]*>/g)) {
    const names = [...tag.matchAll(/\s([a-zA-Z:-]+)="/g)].map(m => m[1]);
    const twice = names.find((n, i) => names.indexOf(n) !== i);
    if (twice) throw new Error(`${file}: attribute ${twice} twice in ${tag.slice(0, 80)}`);
  }
  const stack = [];
  for (const [tag, close, name] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?>/g)) {
    if (tag.endsWith('/>')) continue;
    if (!close) stack.push(name);
    else if (stack.pop() !== name) throw new Error(`${file}: unbalanced </${name}>`);
  }
  if (stack.length) throw new Error(`${file}: unclosed <${stack.pop()}>`);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const written = [];
  for (const [lang, content] of Object.entries(CONTENT)) {
    for (const [themeName, theme] of Object.entries(THEMES)) {
      for (const layout of ['desktop', 'phone']) {
        for (const [card, render] of Object.entries(CARDS)) {
          for (const still of [false, true]) {
            const file = `${card}-${lang}-${themeName}-${layout}${still ? '-still' : ''}.svg`;
            const svg = render(content, theme, layout, still);
            checkXml(svg, file);
            fs.writeFileSync(path.join(OUT_DIR, file), svg);
            written.push([file, Buffer.byteLength(svg)]);
          }
        }
      }
    }
  }
  const largest = written.reduce((a, b) => (b[1] > a[1] ? b : a));
  console.log(`${written.length} cards written to assets/cards; largest ${largest[0]} ${(largest[1] / 1024).toFixed(1)} KB`);
  const over = written.filter(([, size]) => size > 60 * 1024);
  if (over.length) throw new Error(`over 60 KB: ${over.map(([f]) => f).join(', ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
