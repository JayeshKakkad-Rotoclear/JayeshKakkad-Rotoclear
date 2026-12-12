#!/usr/bin/env node
/**
 * Profile cards in the look of the portfolio ("The Connected System"): Paper for light, Night for dark.
 *
 *   node scripts/profile-cards.mjs           # render every card from scripts/content.mjs and assets/cards/stats.json
 *   node scripts/profile-cards.mjs --fetch   # refresh stats from the GitHub API first (token in METRICS_TOKEN);
 *                                            # exits with an error if that fails, so the workflow run turns red
 *
 * Writes every card per language, theme and layout, plus a still version without motion:
 *   assets/cards/<system|build|activity>-<en|de>-<light|dark>-<desktop|phone>[-still].svg
 * and rewrites the image blocks between <!-- card:NAME --> markers in README.md and README.de.md
 * (hero, system, build, work, activity), so the alt texts always carry the current content and numbers.
 *
 * Headlines use an embedded subset of Instrument Serif (scripts/fonts, OFL); small text uses the system fonts.
 * Only aggregate numbers are fetched and stored, never repository names. No dependencies; Node 22.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT, WORK } from './content.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'assets', 'cards');
const STATS_FILE = path.join(OUT_DIR, 'stats.json');
const README = { en: 'README.md', de: 'README.de.md' };

// ---------------------------------------------------------------------------
// Tokens (portfolio src/styles/tokens.css and src/lib/scene/palette.js)
// ---------------------------------------------------------------------------

const THEMES = {
  light: {
    bg: '#efede4', raised: '#e6e3d6', rule: '#c8cabb', ink: '#1b231d', muted: '#4f5b51', signal: '#3f6d18',
    edge: '#1b231d', edgeOpacity: 0.78, shadow: 'rgba(27,35,29,.10)',
    body: ['#f6f4ec', '#dedcd0', '#c6c4b6'], dark: ['#3a433d', '#2b332e', '#222a25'], board: ['#4c9a5b', '#3f8a4e', '#33733f'],
    glass: '#d8eef5', warm: ['#efb066', '#e39a3b', '#c9842c'], screen: '#1b2a1f',
    panel: '#1b2a1f', onPanel: '#edf1e7', onPanelMuted: '#c5cec1', panelRule: '#4b5a4e', trace: '#cff27a',
  },
  dark: {
    bg: '#0e1411', raised: '#151d18', rule: '#2c3830', ink: '#edf1e7', muted: '#a3b0a5', signal: '#cff27a',
    edge: '#070a08', edgeOpacity: 0.7, shadow: 'rgba(0,0,0,.35)',
    body: ['#cfd3c6', '#aab2a6', '#8f998c'], dark: ['#2c3531', '#1f2824', '#1b2320'], board: ['#3a7d48', '#2f6b3c', '#275a32'],
    glass: '#bfe3ef', warm: ['#f0b45e', '#e7a24a', '#c98a37'], screen: '#11180f',
    panel: '#18221b', onPanel: '#edf1e7', onPanelMuted: '#c5cec1', panelRule: '#4b5a4e', trace: '#cff27a',
  },
};

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";
const SERIF = "'IS', 'Instrument Serif', Georgia, 'Times New Roman', serif";

// Phone layout wherever GitHub gives the image too little width for the desktop layout. The column is 846 px
// from 1280 px up, 578–846 px from 1012 px, 398–641 px from 768 px (sidebar beside it) and the full width below.
// Cards: desktop text stays at 10 px or more down to about 560 px. The hero's desktop text needs about 510 px.
export const PHONE_MEDIA = ['(max-width: 640px)', '(min-width: 768px) and (max-width: 930px)'];
export const HERO_PHONE_MEDIA = ['(max-width: 640px)', '(min-width: 768px) and (max-width: 879px)'];

// ---------------------------------------------------------------------------
// README markup
// ---------------------------------------------------------------------------

// The <picture> for one image: phone or desktop layout, Paper or Night, moving or still.
// `file(theme, layout, still)` returns the path. GitHub keeps every media query (checked at Gate 0 and Gate 1).
export function picture({ file, alt, href, phoneMedia = PHONE_MEDIA }) {
  const DARK = '(prefers-color-scheme: dark)', REDUCE = '(prefers-reduced-motion: reduce)';
  const media = (phone, extra) => (phone ? phoneMedia.map(p => [p, ...extra].join(' and ')) : [extra.join(' and ')]).join(', ');
  const sources = [];
  for (const phone of [true, false]) {
    for (const [theme, still, extra] of [['dark', true, [DARK, REDUCE]], ['dark', false, [DARK]], ['light', true, [REDUCE]], ['light', false, []]]) {
      if (!phone && theme === 'light' && !still) continue; // that one is the <img>
      sources.push(`  <source media="${media(phone, extra)}" srcset="${file(theme, phone ? 'phone' : 'desktop', still)}">`);
    }
  }
  const pic = ['<picture>', ...sources, `  <img alt="${esc(alt)}" src="${file('light', 'desktop', false)}" width="100%">`, '</picture>'];
  // <a> and <picture> on separate lines: written on one line, GitHub's Markdown breaks them apart (Gate 0).
  return (href ? [`<a href="${href}">`, ...pic.map(l => '  ' + l), '</a>'] : pic).join('\n');
}

function replaceBlock(md, name, body, file) {
  const open = `<!-- card:${name} -->`, close = `<!-- /card:${name} -->`;
  const a = md.indexOf(open), b = md.indexOf(close);
  if (a < 0 || b < a) throw new Error(`${file}: markers for "${name}" not found`);
  return md.slice(0, a + open.length) + '\n' + body + '\n' + md.slice(b);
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

function text(x, y, value, { size = 15, fill, family = SANS, weight = 400, spacing = 0, anchor = 'start', cls = '' } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" font-family="${family}" font-size="${size}"${weight !== 400 ? ` font-weight="${weight}"` : ''} fill="${fill}"` +
    `${spacing ? ` letter-spacing="${spacing}"` : ''}${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${cls ? ` class="${cls}"` : ''}>${esc(value)}</text>`;
}
const serif = (x, y, value, opts) => text(x, y, checkSerif(value), { ...opts, family: SERIF });

// Width estimate for the system sans fonts (an <img> has no layout engine), and word wrapping with it.
function textWidth(s, size) {
  let units = 0;
  for (const ch of s) {
    if ('ilI.,:;|!\'·'.includes(ch)) units += 0.28;
    else if ('fjrt()[] -'.includes(ch)) units += 0.36;
    else if ('mwMW'.includes(ch)) units += 0.86;
    else if (ch >= 'A' && ch <= 'Z') units += 0.66;
    else if (ch >= '0' && ch <= '9') units += 0.58;
    else units += 0.54;
  }
  return units * size;
}
function wrap(s, maxWidth, size) {
  const lines = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size) > maxWidth && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
const lines = (x, y, list, lead, opts) => list.map((l, i) => text(x, y + i * lead, l, opts)).join('');

// Small label in the portfolio's figure style: signal dot, mono capitals.
const figLabel = (x, y, label, t) =>
  `<circle cx="${x + 3.5}" cy="${y - 4}" r="3.5" fill="${t.signal}"/>` + text(x + 14, y, label.toUpperCase(), { size: 12, fill: t.muted, family: MONO, spacing: 1.5 });

// Motion classes: .m is hidden and .a stops under reduced motion; still files carry no motion at all.
function frame(w, h, t, body, title, motionCss = '') {
  const css = serifFace + (motionCss ? `${motionCss}@media (prefers-reduced-motion: reduce){.m{display:none}.a{animation:none!important}}` : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${css}</style>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="16" fill="${t.bg}" stroke="${t.rule}"/>
${body}
</svg>
`;
}

// ---------------------------------------------------------------------------
// Isometric figures (the portfolio's view direction: x to the lower right, y to the lower left, z up)
// ---------------------------------------------------------------------------

const COS = Math.cos(Math.PI / 6), SIN = 0.5;
const iso = (o, s = 1) => (x, y, z) => [o[0] + (x - y) * COS * s, o[1] + (x + y) * SIN * s - z * s];
const pts = (list) => list.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');
// A face with the figure outline; `flat` draws it without outline (screen contents), `opacity` fades it.
const poly = (P, list, fill, t, { flat = false, opacity, dash } = {}) =>
  `<polygon points="${pts(list.map(p => P(...p)))}" fill="${fill}"` +
  (flat ? '' : ` stroke="${dash ? t.signal : t.edge}" stroke-opacity="${dash ? 1 : t.edgeOpacity}" stroke-width="${dash ? 1.4 : 1}" stroke-linejoin="round"`) +
  (dash ? ` stroke-dasharray="${dash}"` : '') + (opacity ? ` opacity="${opacity}"` : '') + '/>';

// A box from (x, y, z) with size (w, d, h); faces = [top, left (y = max), right (x = max)].
function box(P, [x, y, z], [w, d, h], faces, t) {
  const [X, Y, Z] = [x + w, y + d, z + h];
  return poly(P, [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], faces[1], t) +
    poly(P, [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], faces[2], t) +
    poly(P, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], faces[0], t);
}
const onRight = (P, x, [y0, z0, y1, z1], fill, t, opts) => poly(P, [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], fill, t, opts);
const onLeft = (P, y, [x0, z0, x1, z1], fill, t, opts) => poly(P, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill, t, opts);
const onTop = (P, z, [x0, y0, x1, y1], fill, t, opts) => poly(P, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], fill, t, opts);
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
function ellipseOnRight(P, x, cy, cz, r, fill, t) { return poly(P, ring(24, a => [x, cy + r * Math.cos(a), cz + r * Math.sin(a)]), fill, t); }
// An upright cylinder: side band between the outermost points of the bottom and top circles, then the top.
function cylinder(P, [cx, cy, z], r, h, faces, t) {
  const bottom = ring(32, a => P(cx + r * Math.cos(a), cy + r * Math.sin(a), z));
  const top = ring(32, a => P(cx + r * Math.cos(a), cy + r * Math.sin(a), z + h));
  const xs = bottom.map(p => p[0]), left = xs.indexOf(Math.min(...xs)), right = xs.indexOf(Math.max(...xs));
  const lower = [];
  for (let i = right; ; i = (i + 1) % 32) { lower.push(bottom[i]); if (i === left) break; } // the front half of the bottom circle
  const side = [top[left], top[right], ...lower];
  const stroke = `stroke="${t.edge}" stroke-opacity="${t.edgeOpacity}" stroke-width="1" stroke-linejoin="round"`;
  return `<polygon points="${pts(side)}" fill="${faces[1]}" ${stroke}/><polygon points="${pts(top)}" fill="${faces[0]}" ${stroke}/>`;
}
const groundShadow = (P, w, d, t) => `<polygon points="${pts([[-w, -d, 0], [w, -d, 0], [w, d, 0], [-w, d, 0]].map(p => P(...p)))}" fill="${t.shadow}"/>`;
const dot = (P, [x, y, z], r, fill) => { const [cx, cy] = P(x, y, z); return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r}" fill="${fill}"/>`; };

// ---------------------------------------------------------------------------
// Card: from device to software (one pulse hands over from stage to stage)
// ---------------------------------------------------------------------------

const STAGES = [
  (P, t) => ({ // Device: a camera unit with lens and status light
    svg: groundShadow(P, 30, 26, t) + box(P, [-14, -18, 0], [28, 36, 8], t.body, t) + box(P, [-20, -16, 8], [40, 32, 30], t.body, t) +
      ellipseOnRight(P, 20, 0, 23, 11, t.dark[1], t) + ellipseOnRight(P, 20.5, 0, 23, 6.5, t.glass, t) + dot(P, [-10, -8, 38], 2.6, t.signal),
    anchor: P(0, 0, 48),
  }),
  (P, t) => ({ // Edge: a small fanless computer with fins and ports
    svg: groundShadow(P, 34, 30, t) + box(P, [-26, -22, 0], [52, 44, 16], t.dark, t) +
      [0, 1, 2, 3, 4].map(i => box(P, [-22 + i * 9.5, -18, 16], [4, 36, 6], t.dark, t)).join('') +
      [0, 1, 2].map(i => onLeft(P, 22, [-18 + i * 12, 5, -10 + i * 12, 10], t.body[2], t)).join('') + onRight(P, 26, [-12, 6, -4, 10], t.signal, t),
    anchor: P(0, 0, 32),
  }),
  (P, t) => ({ // Platform: a server rack with slots
    svg: groundShadow(P, 26, 26, t) + box(P, [-18, -18, 0], [36, 36, 74], t.dark, t) +
      [0, 1, 2, 3, 4].map(i => onLeft(P, 18, [-14, 10 + i * 12, 14, 17 + i * 12], t.body[2], t) +
        onLeft(P, 18.2, [8, 12 + i * 12, 11, 15 + i * 12], i % 2 ? t.signal : t.body[0], t)).join(''),
    anchor: P(0, 0, 82),
  }),
  (P, t) => ({ // Interface: a laptop with a dashboard on screen
    svg: groundShadow(P, 34, 26, t) + box(P, [-26, -18, 0], [52, 38, 4], t.body, t) + box(P, [-26, -20, 4], [52, 3, 36], t.body, t) +
      onLeft(P, -16.8, [-22, 8, 22, 37], t.screen, t) + onLeft(P, -16.6, [-18, 30, 2, 33], t.signal, t, { flat: true }) +
      onLeft(P, -16.6, [-18, 13, -10, 24], t.body[1], t, { flat: true }) + onLeft(P, -16.6, [-7, 13, 1, 20], t.body[1], t, { flat: true }) +
      onLeft(P, -16.6, [4, 13, 18, 27], t.signal, t, { flat: true, opacity: 0.55 }),
    anchor: P(0, -10, 48),
  }),
];

const SYSTEM_LOOP = 8; // seconds

function pulses(paths, t) {
  // Pulse k leaves at 2k + 0.3 s and arrives 1.5 s later; a ring opens at the stage it reaches.
  const f = (v) => Math.max(0, Math.min(1, v)).toFixed(4);
  return paths.map((d, k) => {
    const a = (2 * k + 0.3) / SYSTEM_LOOP, b = (2 * k + 1.8) / SYSTEM_LOOP, [ex, ey] = d.end, L = SYSTEM_LOOP;
    return `<path d="${d.d}" fill="none" stroke="${t.signal}" stroke-width="1.6" stroke-opacity=".9"/>` +
      `<g class="m"><circle r="4.2" fill="${t.signal}" opacity="0">` +
      `<animateMotion dur="${L}s" repeatCount="indefinite" path="${d.d}" keyPoints="0;0;1;1" keyTimes="0;${f(a)};${f(b)};1" calcMode="spline" keySplines="0 0 1 1;.45 0 .55 1;0 0 1 1"/>` +
      `<animate attributeName="opacity" dur="${L}s" repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;${f(a)};${f(a + 0.01)};${f(b - 0.01)};${f(b)};1"/></circle>` +
      `<circle cx="${r1(ex)}" cy="${r1(ey)}" r="5" fill="none" stroke="${t.signal}" stroke-width="1.5" opacity="0">` +
      `<animate attributeName="r" dur="${L}s" repeatCount="indefinite" values="5;5;15;15" keyTimes="0;${f(b)};${f(b + 0.12)};1"/>` +
      `<animate attributeName="opacity" dur="${L}s" repeatCount="indefinite" values="0;0;.9;0;0" keyTimes="0;${f(b)};${f(b + 0.005)};${f(b + 0.12)};1"/></circle></g>`;
  }).join('');
}

function renderSystem(c, t, layout, still) {
  const s = c.system, desktop = layout === 'desktop', parts = [];
  let w, h, origins, labels, curve;
  if (desktop) {
    w = 846; h = 300;
    origins = [0, 1, 2, 3].map(i => [118 + i * 204, 166]);
    labels = (i) => [origins[i][0], 218, 'middle'];
    curve = (a, b) => `M${r1(a[0])} ${r1(a[1])} Q${r1((a[0] + b[0]) / 2)} ${r1(Math.min(a[1], b[1]) - 58)} ${r1(b[0])} ${r1(b[1])}`;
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
  parts.push(figs.map(f => f.svg).join('\n'));
  parts.push(still ? paths.map(p => `<path d="${p.d}" fill="none" stroke="${t.signal}" stroke-width="1.6" stroke-opacity=".9"/>`).join('') : pulses(paths, t));
  s.stages.forEach(([name, sub], i) => {
    const [x, y, anchor] = labels(i);
    parts.push(text(x, y, String(i + 1).padStart(2, '0'), { size: 12, fill: t.muted, family: MONO, spacing: 1.2, anchor }));
    parts.push(serif(x, y + 29, name, { size: desktop ? 27 : 28, fill: t.ink, anchor }));
    parts.push(text(x, y + 52, sub, { size: desktop ? 15 : 16, fill: t.muted, anchor }));
  });
  return frame(w, h, t, parts.join('\n'), systemAlt(c), still ? '' : ' ');
}
const systemAlt = (c) => `${c.system.title}: ${c.system.stages.map(([n, d], i) => `${String(i + 1).padStart(2, '0')} ${n} (${d.replace(' · ', ', ')})`).join(', ')}.`;

// ---------------------------------------------------------------------------
// Card: what I build (four exploded figures; one at a time comes apart and settles)
// ---------------------------------------------------------------------------

const GAP = 15;          // lift between the layers of an exploded figure, in figure units
const BUILD_LOOP = 16;   // seconds; each figure has a 4-second turn

// Each figure is a list of layers [level, svg], drawn bottom to top in their exploded position.
const FIGURES = [
  (P, t) => [ // Platform architecture: foundation, services, network
    [0, groundShadow(P, 30, 30, t) + box(P, [-24, -24, 0], [48, 48, 5], t.body, t)],
    [1, box(P, [-20, -20, 5 + GAP], [12, 12, 12], t.dark, t) + box(P, [-6, -6, 5 + GAP], [12, 12, 16], t.dark, t) + box(P, [8, 8, 5 + GAP], [12, 12, 10], t.dark, t) +
      dot(P, [-14, -14, 17 + GAP], 2, t.signal) + dot(P, [0, 0, 21 + GAP], 2, t.signal) + dot(P, [14, 14, 15 + GAP], 2, t.signal)],
    [2, box(P, [-22, -22, 21 + 2 * GAP], [44, 44, 2], t.body, t) +
      `<polyline points="${pts([[-12, -12], [12, -8], [-6, 12], [-12, -12]].map(([x, y]) => P(x, y, 23 + 2 * GAP)))}" fill="none" stroke="${t.signal}" stroke-width="1.4"/>` +
      [[-12, -12], [12, -8], [-6, 12]].map(([x, y]) => dot(P, [x, y, 23 + 2 * GAP], 3, t.signal)).join('')],
  ],
  (P, t) => [ // Embedded engineering: board with chip, heat sink, lid
    [0, groundShadow(P, 30, 24, t) + box(P, [-24, -18, 0], [48, 36, 3], t.board, t) + box(P, [-8, -8, 3], [16, 16, 3], t.dark, t) +
      [0, 1, 2].map(i => box(P, [14, -12 + i * 8, 3], [5, 4, 2], t.body, t)).join('')],
    [1, box(P, [-9, -9, 6 + GAP], [18, 18, 2], t.body, t) + [0, 1, 2, 3].map(i => box(P, [-9 + i * 5, -9, 8 + GAP], [2, 18, 7], t.body, t)).join('')],
    [2, box(P, [-25, -19, 15 + 2 * GAP], [50, 38, 4], t.body, t) + onTop(P, 19 + 2 * GAP, [-20, -14, -6, -10], t.signal, t, { flat: true })],
  ],
  (P, t) => [ // Full-stack development: database, API, interface
    [0, groundShadow(P, 22, 22, t) + cylinder(P, [0, 0, 0], 15, 16, t.body, t) +
      `<polyline points="${pts(ring(32, a => P(15 * Math.cos(a), 15 * Math.sin(a), 8)).filter((p, i) => i < 17 || i > 30))}" fill="none" stroke="${t.edge}" stroke-opacity="${t.edgeOpacity * 0.5}"/>`],
    [1, box(P, [-14, -14, 16 + GAP], [28, 28, 8], t.dark, t) + onRight(P, 14, [-8, 2 + 16 + GAP, -2, 6 + 16 + GAP], t.signal, t)],
    [2, box(P, [-24, -18, 24 + 2 * GAP], [48, 36, 3], t.body, t) + onTop(P, 27 + 2 * GAP, [-21, -15, 21, -10], t.screen, t, { flat: true }) +
      onTop(P, 27 + 2 * GAP, [-21, -7, -3, 12], t.body[1], t, { flat: true }) + onTop(P, 27 + 2 * GAP, [1, -7, 21, 2], t.signal, t, { flat: true, opacity: 0.6 }) +
      onTop(P, 27 + 2 * GAP, [1, 5, 21, 12], t.body[1], t, { flat: true })],
  ],
  (P, t) => { // Security engineering: device, policy boundary, lock
    const z2 = 14 + 2 * GAP;
    const shackle = ring(24, a => a <= Math.PI ? [6 * Math.cos(a), 0, z2 + 12 + 9 * Math.sin(a)] : null).filter(Boolean);
    return [
      [0, groundShadow(P, 26, 22, t) + box(P, [-20, -16, 0], [40, 32, 14], t.body, t) + onRight(P, 20, [-10, 5, 4, 9], t.dark[1], t) + dot(P, [-14, -10, 14], 2.4, t.signal)],
      [1, onTop(P, 14 + GAP, [-26, -22, 26, 22], 'none', t, { dash: '4 3' })],
      [2, `<polyline points="${pts([[6, 0, z2 + 12], ...shackle, [-6, 0, z2 + 12]].map(p => P(...p)))}" fill="none" stroke="${t.dark[0]}" stroke-width="3" stroke-linecap="round"/>` +
        box(P, [-8, -4, z2], [16, 8, 12], t.warm, t) + onLeft(P, 4, [-1.5, z2 + 3, 1.5, z2 + 8], t.dark[1], t, { flat: true })],
    ];
  },
];

function buildMotion(i, scale) {
  const p = (s) => `${r1((s / BUILD_LOOP) * 100)}%`, s0 = i * 4;
  let css = '';
  for (const k of [1, 2]) {
    const d = r1(k * GAP * scale);
    css += `@keyframes f${i}k${k}{0%,${p(s0)}{transform:translate(0px,${d}px)}${p(s0 + 1.2)},${p(s0 + 2.8)}{transform:translate(0px,0px)}${p(s0 + 4)},100%{transform:translate(0px,${d}px)}}` +
      `.f${i}k${k}{animation:f${i}k${k} ${BUILD_LOOP}s cubic-bezier(.65,0,.35,1) infinite}`;
  }
  css += `@keyframes g${i}{0%,${p(s0 + 0.3)}{opacity:0}${p(s0 + 1.2)},${p(s0 + 2.8)}{opacity:1}${p(s0 + 3.6)},100%{opacity:0}}.g${i}{animation:g${i} ${BUILD_LOOP}s linear infinite}`;
  return css;
}

// Draws figure i at origin o; the still and reduced-motion state is the exploded view, as on the portfolio.
function figure(i, o, scale, t, still) {
  const P = iso(o, scale), layers = FIGURES[i](P, t);
  const top = P(0, 0, 40 + 2 * GAP), bottom = P(0, 0, 0);
  const guide = `<line x1="${r1(bottom[0])}" y1="${r1(bottom[1])}" x2="${r1(top[0])}" y2="${r1(top[1])}" stroke="${t.muted}" stroke-width="1" stroke-dasharray="3 4" opacity=".7"${still ? '' : ` class="a g${i}"`}/>`;
  return guide + layers.map(([k, svg]) => (k && !still ? `<g class="a f${i}k${k}">${svg}</g>` : svg)).join('');
}

function renderBuild(c, t, layout, still) {
  const b = c.build, desktop = layout === 'desktop', parts = [];
  // Desktop: 2 × 2 cells, figure left of the text. Phone: one column, title across the cell, figure right of
  // the description (long German titles need the full width). Cells grow with their text.
  const w = desktop ? 846 : 340, pad = desktop ? 28 : 14, gap = 16;
  const cw = desktop ? (w - 2 * pad - gap) / 2 : w - 2 * pad;
  const g = desktop
    ? { tx: 140, size: 15, lead: 21, title: 26, tlead: 28, scale: 1.0 }
    : { tx: 18, size: 15, lead: 20, title: 25, tlead: 27, scale: 0.8, figW: 100 };
  const titleW = cw - g.tx - 16, bodyW = desktop ? titleW : cw - g.tx - g.figW;
  const tagSize = 11.5, tagChars = Math.floor(bodyW / (tagSize * 0.6 + 0.8)); // monospace: 0.6 em a character
  const laid = b.items.map(([title, desc, tags]) => {
    // Instrument Serif is narrow: about 0.78 of the sans estimate
    const tl = textWidth(title, g.title * 0.78) > titleW ? wrap(title, titleW, g.title * 0.78) : [title];
    const dl = wrap(desc, bodyW, g.size);
    const tgl = [];
    for (const tag of tags.map(x => x.toUpperCase())) {
      const last = tgl.at(-1);
      if (last && (last + ' · ' + tag).length <= tagChars) tgl[tgl.length - 1] = last + ' · ' + tag; else tgl.push(tag);
    }
    const height = 66 + (tl.length - 1) * g.tlead + 24 + (dl.length - 1) * g.lead + 14 + tgl.length * 17 + 14;
    return { title, tl, dl, tgl, height: Math.max(desktop ? 176 : 150, height) };
  });
  const top = desktop ? 62 : 58;
  const rowH = desktop ? [0, 1].map(r => Math.max(laid[2 * r].height, laid[2 * r + 1].height)) : laid.map(l => l.height);
  const rowY = rowH.map((_, r) => top + rowH.slice(0, r).reduce((s, x) => s + x + gap, 0));
  const h = rowY.at(-1) + rowH.at(-1) + (desktop ? 28 : 14);
  parts.push(figLabel(desktop ? 28 : 22, desktop ? 40 : 38, b.title, t));
  let motion = '';
  laid.forEach((l, i) => {
    const r = desktop ? Math.floor(i / 2) : i, x = pad + (desktop ? (i % 2) * (cw + gap) : 0), y = rowY[r], ch = rowH[r];
    parts.push(`<rect x="${r1(x)}" y="${y}" width="${r1(cw)}" height="${ch}" rx="12" fill="${t.raised}"/>`);
    const dy = y + 66 + (l.tl.length - 1) * g.tlead + 24;
    // The exploded figure spans about 75 units above its origin and 25 below: centre it in its column.
    const fig = desktop ? [x + g.tx / 2 + 4, y + ch / 2 + 34 * g.scale] : [x + cw - g.figW / 2 + 2, (dy - 16 + y + ch) / 2 + 34 * g.scale];
    parts.push(figure(i, fig, g.scale, t, still));
    const tx = x + g.tx;
    parts.push(text(tx, y + 34, String(i + 1).padStart(2, '0'), { size: 12, fill: t.muted, family: MONO, spacing: 1.2 }));
    l.tl.forEach((line, li) => parts.push(serif(tx, y + 66 + li * g.tlead, line, { size: g.title, fill: t.ink })));
    parts.push(lines(tx, dy, l.dl, g.lead, { size: g.size, fill: t.muted }));
    parts.push(lines(tx, dy + (l.dl.length - 1) * g.lead + 14 + 17, l.tgl, 17, { size: tagSize, fill: t.signal, family: MONO, spacing: 0.8 }));
    if (!still) motion += buildMotion(i, g.scale);
  });
  return frame(w, h, t, parts.join('\n'), buildAlt(c), motion);
}
const buildAlt = (c) => `${c.build.title}. ${c.build.items.map(([n, d, tags], i) => `${String(i + 1).padStart(2, '0')} ${n}: ${d} (${tags.join(', ')})`).join(' ')}`;

// ---------------------------------------------------------------------------
// Card: GitHub activity (all data always drawn; only a slow ring pulses at the running month)
// ---------------------------------------------------------------------------

const fmt = (n, locale) => Number(n || 0).toLocaleString(locale);
const asOfDate = (stats, locale) => new Date(stats.generatedAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
// Three letters in both languages (Jan … Dez); the locales' own short forms vary in length (Sept., März, Juni).
const monthName = (m, locale) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString(locale, { month: 'long', timeZone: 'UTC' }).slice(0, 3); };
const pct = (v, locale) => `${v.toLocaleString(locale, { maximumFractionDigits: v < 10 ? 1 : 0 })}${locale === 'de-DE' ? ' %' : '%'}`;

function kpis(a, stats) {
  return [stats.commitsYear, stats.commits12Months, stats.commitsThisMonth, stats.activeRepositories]
    .map((v, i) => [fmt(v, a.locale), a.kpis[i].replace('{year}', stats.year)]);
}

function trace(a, t, stats, [x, y, w, h], still, phone) {
  const months = stats.months.slice(-12), max = Math.max(1, ...months.map(m => m.count)), parts = [];
  parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${t.panel}"/>`);
  parts.push(text(x + 16, y + 26, a.chart, { size: 13, fill: t.onPanelMuted }));
  const px0 = x + 26, px1 = x + w - 26, py0 = y + (phone ? 72 : 62), py1 = y + h - 40;
  for (const f of [0, 0.5, 1]) {
    const gy = py1 - f * (py1 - py0);
    parts.push(`<line x1="${px0 - 10}" y1="${r1(gy)}" x2="${px1 + 10}" y2="${r1(gy)}" stroke="${t.panelRule}" stroke-width="1"${f ? ' stroke-dasharray="2 4"' : ''}/>`);
  }
  const at = (i) => [px0 + (i / (months.length - 1)) * (px1 - px0), py1 - (months[i].count / max) * (py1 - py0)];
  const xy = months.map((_, i) => at(i));
  const full = xy.slice(0, -1), last = xy.slice(-2);
  const d = (list) => 'M' + list.map(([px, py]) => `${r1(px)} ${r1(py)}`).join(' L');
  // complete months: solid; the current month is still running: dashed
  parts.push(`<path d="${d(full)}" fill="none" stroke="${t.trace}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
  // No draw-in: a browser that starts the animation late (an image below the fold, Firefox) would show an empty chart.
  parts.push(`<path d="${d(last)}" fill="none" stroke="${t.trace}" stroke-width="2" stroke-dasharray="3 4"/>`);
  // Direct labels: the peak above its point; the running month (hollow point) in the panel header, clear of the line.
  const peak = months.findIndex(m => m.count === max), now = months.length - 1;
  const [qx, qy] = xy[peak], anchor = qx > px1 - 40 ? 'end' : qx < px0 + 40 ? 'start' : 'middle';
  if (peak !== now) parts.push(text(qx + (anchor === 'end' ? 6 : anchor === 'start' ? -6 : 0), qy - 11, fmt(max, a.locale), { size: 13, fill: t.onPanel, anchor }));
  if (!still) parts.push(`<g class="m"><circle cx="${r1(xy[now][0])}" cy="${r1(xy[now][1])}" r="4" fill="none" stroke="${t.trace}" stroke-width="1.5" opacity="0">` +
    `<animate attributeName="r" dur="3.2s" repeatCount="indefinite" values="4;15" keyTimes="0;1"/>` +
    `<animate attributeName="opacity" dur="3.2s" repeatCount="indefinite" values="0;.8;0" keyTimes="0;.12;1"/></circle></g>`);
  for (const i of new Set([peak, now])) parts.push(`<circle cx="${r1(xy[i][0])}" cy="${r1(xy[i][1])}" r="4" fill="${i === now ? t.panel : t.trace}" stroke="${t.trace}" stroke-width="2"/>`);
  parts.push(text(phone ? x + 16 : x + w - 16, y + (phone ? 46 : 26), `${monthName(months[now].month, a.locale)} ${fmt(months[now].count, a.locale)} · ${a.partial}`, { size: 13, fill: t.onPanel, anchor: phone ? 'start' : 'end' }));
  months.forEach((m, i) => {
    if (phone && (now - i) % 2) return;
    parts.push(text(xy[i][0], py1 + 24, monthName(m.month, a.locale), { size: 12.5, fill: t.onPanelMuted, family: MONO, anchor: 'middle' }));
  });
  return parts.join('');
}

function languageRows(a, t, stats, place) {
  const parts = [];
  const langs = stats.languages.map(l => (l.name === 'Other' ? { ...l, name: a.other } : l));
  const max = Math.max(...langs.map(l => l.percent));
  langs.forEach((l, i) => {
    const { x, y, w } = place(i);
    parts.push(text(x, y, l.name, { size: 15, fill: t.ink }));
    parts.push(text(x + w, y, pct(l.percent, a.locale), { size: 14, fill: t.muted, anchor: 'end' }));
    parts.push(`<rect x="${x}" y="${y + 8}" width="${w}" height="6" rx="3" fill="${t.raised}"/>`);
    parts.push(`<rect x="${x}" y="${y + 8}" width="${r1(Math.max(6, (l.percent / max) * w))}" height="6" rx="3" fill="${t.signal}"/>`);
  });
  return parts.join('');
}

function renderActivity(c, t, layout, stats, still) {
  const a = c.activity, desktop = layout === 'desktop', parts = [], k = kpis(a, stats);
  let w, h;
  if (desktop) {
    w = 846; h = 440;
    parts.push(figLabel(28, 40, `${a.title} · ${a.period}`, t));
    parts.push(text(w - 28, 40, `${a.asOf} ${asOfDate(stats, a.locale)}`, { size: 12.5, fill: t.muted, family: MONO, anchor: 'end' }));
    k.forEach(([value, label], i) => {
      const x = 28 + (i % 2) * 140, y = 104 + Math.floor(i / 2) * 104;
      parts.push(serif(x, y, value, { size: 42, fill: t.ink }));
      parts.push(lines(x, y + 24, wrap(label, 128, 15), 19, { size: 15, fill: t.muted }));
    });
    parts.push(trace(a, t, stats, [318, 62, 500, 226], still, false));
    parts.push(text(28, 324, a.languages, { size: 15, fill: t.muted }));
    parts.push(languageRows(a, t, stats, (i) => ({ x: 28 + (i % 3) * 268, y: 356 + Math.floor(i / 3) * 40, w: 236 })));
  } else {
    w = 340; h = 784;
    parts.push(figLabel(22, 38, a.title, t));
    parts.push(text(22, 62, `${a.period} · ${a.asOf} ${asOfDate(stats, a.locale)}`, { size: 12.5, fill: t.muted, family: MONO }));
    k.forEach(([value, label], i) => {
      const x = 22 + (i % 2) * 158, y = 118 + Math.floor(i / 2) * 100;
      parts.push(serif(x, y, value, { size: 38, fill: t.ink }));
      parts.push(lines(x, y + 23, wrap(label, 140, 15), 19, { size: 15, fill: t.muted }));
    });
    parts.push(trace(a, t, stats, [16, 290, 308, 220], still, true));
    parts.push(text(22, 548, a.languages, { size: 15, fill: t.muted }));
    parts.push(languageRows(a, t, stats, (i) => ({ x: 22, y: 582 + i * 34, w: 296 })));
  }
  return frame(w, h, t, parts.join('\n'), activityAlt(c, stats), still ? '' : ' ');
}

function activityAlt(c, stats) {
  const a = c.activity, k = kpis(a, stats), months = stats.months.slice(-12);
  return `${a.title}, ${a.asOf} ${asOfDate(stats, a.locale)}: ${k.map(([v, l]) => `${l} ${v}`).join(', ')}. ` +
    `${a.chart}: ${months.map((m, i) => `${monthName(m.month, a.locale)} ${fmt(m.count, a.locale)}${i === months.length - 1 ? ` (${a.partial})` : ''}`).join(', ')}. ` +
    `${a.languages}: ${stats.languages.map(l => `${l.name === 'Other' ? a.other : l.name} ${pct(l.percent, a.locale)}`).join(', ')}.`;
}

// ---------------------------------------------------------------------------
// GitHub stats (aggregates only)
// ---------------------------------------------------------------------------

/**
 * Counts real commits with commit search (author + author date, default branches, every repository the token
 * can read), not the profile contribution graph, which undercounts organisation work.
 * "Last 12 months" is a rolling window: the 365 days up to and including today.
 */
async function fetchStats(token) {
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'profile-cards', 'X-GitHub-Api-Version': '2022-11-28' };
  const get = async (url) => {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url.startsWith('http') ? url : `https://api.github.com${url}`, { headers });
      if (res.ok) return { body: await res.json(), link: res.headers.get('link') || '' };
      // Search has a secondary rate limit: wait as told (at most 70 s) and try again, three times.
      if ((res.status === 403 || res.status === 429) && attempt < 4) {
        const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now();
        const wait = Math.min(70_000, Number(res.headers.get('retry-after')) * 1000 || (reset > 0 ? reset + 1000 : 20_000 * attempt));
        console.log(`GitHub API ${res.status} for ${url.split('?')[0]}; waiting ${Math.round(wait / 1000)} s (attempt ${attempt})`);
        await new Promise(r => setTimeout(r, wait));
        continue;
      }
      throw new Error(`GitHub API ${res.status} for ${url.split('?')[0]}: ${(await res.text()).slice(0, 200)}`);
    }
  };
  const nextLink = (link) => /<([^>]+)>;\s*rel="next"/.exec(link)?.[1] || null;

  const { body: user } = await get('/user');
  const login = user.login, day = (d) => d.toISOString().slice(0, 10);
  const countCommits = async (from, to) => {
    const q = encodeURIComponent(`author:${login} author-date:${day(from)}..${day(to)}`);
    return (await get(`/search/commits?q=${q}&per_page=1`)).body.total_count;
  };

  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const yearStart = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const windowStart = new Date(today.getTime() - 364 * 86_400_000);
  const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  const months = [];
  for (let i = 0; i < 12; i++) {
    const from = new Date(Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + i, 1));
    const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 0));
    months.push({ month: day(from).slice(0, 7), count: await countCommits(from, to) });
  }
  const commitsYear = await countCommits(yearStart, today);
  const commits12Months = await countCommits(windowStart, today);

  const repos = [];
  for (let url = '/user/repos?per_page=100&affiliation=owner,collaborator,organization_member'; url;) {
    const { body, link } = await get(url);
    repos.push(...body.filter(r => !r.fork));
    url = nextLink(link);
  }
  // Active repositories: at least one own commit in the rolling window
  const active = [];
  for (const repo of repos) {
    try {
      const { body } = await get(`/repos/${repo.full_name}/commits?author=${login}&since=${windowStart.toISOString()}&per_page=1`);
      if (Array.isArray(body) && body.length > 0) active.push(repo);
    } catch { /* empty repositories answer 409 */ }
  }
  const bytes = {};
  for (const repo of active) {
    const { body } = await get(`/repos/${repo.full_name}/languages`);
    for (const [name, size] of Object.entries(body)) bytes[name] = (bytes[name] || 0) + size;
  }
  const total = Object.values(bytes).reduce((x, y) => x + y, 0) || 1;
  const sorted = Object.entries(bytes).sort((x, y) => y[1] - x[1]);
  const languages = sorted.slice(0, 5).map(([name, size]) => ({ name, percent: (size / total) * 100 }));
  const rest = sorted.slice(5).reduce((sum, [, size]) => sum + size, 0);
  if (rest > 0) languages.push({ name: 'Other', percent: (rest / total) * 100 });

  return {
    generatedAt: now.toISOString(), year: now.getUTCFullYear(),
    window: { from: day(windowStart), to: day(today) },
    commitsYear, commits12Months, commitsThisMonth: months[11].count, activeRepositories: active.length,
    months, languages,
  };
}

// ---------------------------------------------------------------------------
// Checks and output
// ---------------------------------------------------------------------------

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

function readmeBlocks(lang, c, stats) {
  const card = (name) => (t, l, s) => `assets/cards/${name}-${lang}-${t}-${l}${s ? '-still' : ''}.svg`;
  const workTiles = (row) => ['<p>', ...row.map(p => {
    const [title, category] = p[lang], f = (theme) => `assets/work/${p.key}-${lang}-${theme}.webp`;
    return `<a href="${c.site}${p.path}"><picture><source media="(prefers-color-scheme: dark)" srcset="${f('dark')}"><img src="${f('light')}" width="48%" alt="${esc(c.work.tileAlt.replace('{title}', title).replace('{category}', category))}"></picture></a>`;
  }), '</p>'].join('\n');
  return {
    hero: picture({ file: (t, l, s) => `assets/hero/hero-${lang}-${t}-${l}${s ? '-still' : ''}.webp`, alt: c.hero.alt, href: c.site, phoneMedia: HERO_PHONE_MEDIA }),
    system: picture({ file: card('system'), alt: `${systemAlt(c)} ${c.system.motion}` }),
    build: picture({ file: card('build'), alt: `${buildAlt(c)} ${c.build.motion}` }),
    work: [workTiles(WORK.slice(0, 2)), workTiles(WORK.slice(2)), '',
      ...WORK.map(p => `- [**${p[lang][0]}**](${c.site}${p.path}) · ${p[lang][1]} — ${p[lang][2]}`), '',
      `[${c.work.catalogue}](${c.site}projects/) · [${c.work.repositories}](https://github.com/JayeshKakkad-Rotoclear?tab=repositories)`].join('\n'),
    activity: stats ? picture({ file: card('activity'), alt: activityAlt(c, stats) }) + `\n\n<sub>${esc(c.activity.note)}</sub>` : null,
  };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let stats = fs.existsSync(STATS_FILE) ? JSON.parse(fs.readFileSync(STATS_FILE, 'utf-8')) : null;
  if (process.argv.includes('--fetch')) {
    const token = process.env.METRICS_TOKEN || process.env.GITHUB_TOKEN;
    if (!token) throw new Error('--fetch needs METRICS_TOKEN (repository secret); the activity card was not refreshed');
    stats = await fetchStats(token); // any failure ends the run with an error: no silent fallback
    fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2) + '\n');
    console.log(`stats: ${stats.commitsYear} commits in ${stats.year}, ${stats.commits12Months} from ${stats.window.from} to ${stats.window.to}, ${stats.activeRepositories} active repositories`);
  }
  if (!stats) throw new Error('assets/cards/stats.json is missing; run with --fetch');

  const cards = {
    system: (c, t, l, s) => renderSystem(c, t, l, s),
    build: (c, t, l, s) => renderBuild(c, t, l, s),
    activity: (c, t, l, s) => renderActivity(c, t, l, stats, s),
  };
  const written = [];
  for (const [lang, content] of Object.entries(CONTENT)) {
    for (const [themeName, theme] of Object.entries(THEMES)) {
      for (const layout of ['desktop', 'phone']) {
        for (const [card, render] of Object.entries(cards)) {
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
    const readme = path.join(ROOT, README[lang]);
    let md = fs.readFileSync(readme, 'utf8');
    for (const [name, body] of Object.entries(readmeBlocks(lang, content, stats))) md = replaceBlock(md, name, body, README[lang]);
    fs.writeFileSync(readme, md);
  }
  const largest = written.reduce((x, y) => (y[1] > x[1] ? y : x));
  console.log(`${written.length} cards written to assets/cards (largest ${largest[0]}, ${(largest[1] / 1024).toFixed(1)} KB); READMEs updated`);
  const over = written.filter(([, size]) => size > 60 * 1024);
  if (over.length) throw new Error(`over 60 KB: ${over.map(([f]) => f).join(', ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(`::error::${err.message}`); process.exit(1); });
}
