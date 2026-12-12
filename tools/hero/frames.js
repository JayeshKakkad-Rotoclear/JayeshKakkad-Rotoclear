// Runs in the browser page of render.py. Needs the bundle from bundle.mjs as the global `Scene`.
// setupHero() builds the diorama, drills one borehole so the scene starts in the loop's end state,
// and returns how many frames the loop has; heroFrame(i) must then be called for i = 0, 1, 2, … in order.
/* global Scene */
window.setupHero = async ({ theme, width, height, fps, framing, drillAtSeconds, spot }) => {
  const S = Scene, L = globalThis.__loop.L, dt = 1 / fps, frames = Math.round(L * fps);
  const plan = S.planDiorama({ tier: 'full', theme });
  for (const step of plan.steps) await step();
  const d = plan.finish();

  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const renderer = new S.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(width, height, false);
  renderer.outputColorSpace = S.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = S.PCFShadowMap;

  const orientation = width / height < 1 ? 'portrait' : 'landscape';
  const state = Object.assign(S.blendState(S.STATES[orientation], 0, S.emptyState()), framing || {});
  const [x, z] = spot, core = S.coreAt(x, z), fx = d.drill.fx;
  const drill = () => { fx.count = 0; d.drill.start({ x, z, layers: core.layers, water: core.water }); };

  // Warm-up: drill the borehole once, so frame 0 already shows its result (flag, log on the face, core in the box).
  d.apply(state); drill();
  let warm = 0;
  while (d.drill.busy()) { d.tick(warm, dt); warm += dt; if (warm > 30) throw new Error('warm-up drill did not finish'); }

  let old = null, last = -1;
  const drillFrame = Math.round(drillAtSeconds * fps);
  window.heroFrame = (i) => {
    if (i !== last + 1) throw new Error(`frames must be rendered in order (got ${i} after ${last})`);
    last = i;
    if (i === drillFrame) { old = fx.holes.pop(); drill(); }   // drill the same hole again; the old one steps aside
    d.apply(state);
    d.tick(i / fps, dt);
    if (old) {
      const job = fx.job;
      if (job?.hole && old.group.visible) { old.group.visible = false; old.pieces.forEach(p => { p.visible = false; }); if (old.tag) old.tag.visible = false; }
      if (job?.core.visible) old.core.visible = false;
      if (!job) { [old.core, old.group, ...old.pieces, old.tag].forEach(n => n?.removeFromParent()); old = null; }
    }
    S.aimCamera(d.camera, state, width, height, S.frustum);
    d.root.updateMatrixWorld(true);
    renderer.render(d.scene, d.camera);
    return canvas.toDataURL('image/png');
  };
  return { frames, renderer: renderer.getContext().getParameter(renderer.getContext().VERSION) };
};
