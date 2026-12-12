// Bundles the portfolio's home scene for the hero renderer (local only; see README.md).
//
//   node tools/hero/bundle.mjs <portfolio-dir> <out-file> <loop-seconds>
//
// The scene is imported unchanged from the portfolio checkout. Only in memory, while bundling, a few
// speeds are rounded so that every motion completes whole cycles in one loop, and the drill state is
// exposed so the loop can drill the same borehole again. Every rewrite must match the source exactly;
// if the portfolio code changes shape, this script stops with an error instead of guessing.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const [portfolio, outFile, loopArg] = process.argv.slice(2);
if (!portfolio || !outFile || !loopArg) throw new Error('usage: bundle.mjs <portfolio-dir> <out-file> <loop-seconds>');
const require = createRequire(path.join(path.resolve(portfolio), 'package.json'));
const esbuild = require('esbuild');
const SCENE = path.join(path.resolve(portfolio), 'src/lib/scene/journey');
const L = Number(loopArg);

// [description, pattern, replacement, expected number of matches]
const REWRITES = [
  ['rain speeds: whole cycles per loop', 'speed: 5.5 + r() * 3', 'speed: __loop.rain(5.5 + r() * 3)', 1],
  ['pulse speeds: whole cycles per loop', 'speed: 0.12 + i * 0.015', 'speed: __loop.pulse(0.12 + i * 0.015)', 1],
  ['drill marker pulse', 'Math.sin(elapsed * 9)', 'Math.sin(elapsed * __loop.w(9))', 1],
  ['expose the drill state', 'drill: {start: startDrill,', 'drill: {fx: drillFx, start: startDrill,', 1],
];

function rewriteTick(src) {
  // Inside tick(): every `elapsed * <number>` and `t * <number>` is an angular speed; round each one.
  const start = src.indexOf('function tick(elapsed, dt = 0) {');
  const end = src.indexOf('function setTheme(', start);
  if (start < 0 || end < 0) throw new Error('tick() not found in diorama.js');
  let count = 0;
  const body = src.slice(start, end).replace(/\b(elapsed|t) \* (\d+(?:\.\d+)?)\b/g, (_, v, n) => { count++; return `${v} * __loop.w(${n})`; });
  if (count < 12) throw new Error(`expected at least 12 speeds in tick(), found ${count}`);
  return { src: src.slice(0, start) + body + src.slice(end), count };
}

const loopPlugin = {
  name: 'loop',
  setup(build) {
    build.onLoad({ filter: /journey[\\/]diorama\.js$/ }, async (args) => {
      let src = fs.readFileSync(args.path, 'utf8');
      for (const [what, from, to, expected] of REWRITES) {
        const found = src.split(from).length - 1;
        if (found !== expected) throw new Error(`${what}: expected ${expected} match, found ${found} for "${from}"`);
        src = src.replaceAll(from, to);
      }
      const t = rewriteTick(src);
      console.log(`diorama.js: ${REWRITES.length} rewrites, ${t.count} speeds in tick() rounded to a ${L} s loop`);
      return { contents: t.src, loader: 'js' };
    });
  },
};

const entry = `
const L = ${L}, TAU = Math.PI * 2;
globalThis.__loop = {
  L,
  w: w => TAU * Math.max(1, Math.round(w * L / TAU)) / L,            // angular speed, whole turns per loop
  rain: s => (4 / L) * Math.max(1, Math.round(s * L / 4)),             // a drop falls 4 units per cycle
  pulse: s => Math.max(1, Math.round(s * L)) / L,                      // a pulse runs the line once per cycle
};
export * from ${JSON.stringify(path.join(SCENE, 'diorama.js').replaceAll('\\', '/'))};
export * from ${JSON.stringify(path.join(SCENE, 'states.js').replaceAll('\\', '/'))};
export { coreAt, SPOTS } from ${JSON.stringify(path.join(SCENE, 'ground.js').replaceAll('\\', '/'))};
export { WebGLRenderer, PCFShadowMap, SRGBColorSpace } from 'three';
`;

await esbuild.build({
  stdin: { contents: entry, resolveDir: SCENE, loader: 'js' },
  bundle: true, format: 'iife', globalName: 'Scene', outfile: outFile,
  plugins: [loopPlugin], logLevel: 'warning', nodePaths: [path.join(path.resolve(portfolio), 'node_modules')],
});
console.log(`bundle written: ${outFile} (${Math.round(fs.statSync(outFile).size / 1024)} KB)`);
