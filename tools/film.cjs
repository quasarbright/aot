// Films a gym scene frame by frame, and writes down how things moved for tools/motion-graph.mjs.
//   npx http-server or python3 -m http.server 8123   (from the repo root), then
//   node tools/film.cjs slice-down /tmp/down 1280 720 '[[0,1.7,1],[0.55,1.2,5,1.9]]' [--graph]
// Segments are [from, to, times slower, zoom], in game seconds; each one plays the scene from its start. The clip is 60 frames a
// second: ffmpeg -framerate 60 -i /tmp/down/%04d.jpg -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart down.mp4
// --graph skips the pictures and only writes motion.json, which takes seconds instead of minutes.
const { chromium } = require('playwright'), fs = require('fs'); (async () => {
  const [scene, out, W, H, segs] = process.argv.slice(2).filter((a) => !a.startsWith('--')), only = process.argv.includes('--graph'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +W, height: +H } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.addInitScript(() => { const real = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.aot ? 1 : real(f)); const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return g.call(this, t, { ...o, preserveDrawingBuffer: true }); }; });
  await p.goto('http://localhost:8123/index.html?drag&scene=' + scene); await p.waitForFunction(() => window.aot, null, { timeout: 60000, polling: 200 });
  await p.evaluate(() => document.getElementById('play').click()); await p.waitForTimeout(600); const screen = await p.evaluate(() => document.body.dataset.screen); if (screen !== 'play') console.log('screen', screen);
  let n = 0; const motion = [], t0 = Date.now();
  for (const [from, to, slow, zoom = 1] of JSON.parse(segs)) {
    await p.evaluate(async ([z, from, slow]) => {
      const { RANK } = await import('/src/config.js'); window.holds ??= { ...RANK.hold }; Object.assign(RANK.hold, window.holds); if (slow > 1) for (const k in RANK.hold) RANK.hold[k] = 0; // the stop on a hit is an instant in play, and a long freeze when slowed down
      aot.game.run = null; const c = aot.view.camera; aot.view.reset(); c.zoom = 1; c.clearViewOffset();
      window.follow = () => { if (z === 1) return; c.updateMatrixWorld(); c.clearViewOffset(); const W = innerWidth, H = innerHeight, q = aot.view.player.group.position.clone().project(c), x = (q.x * 0.5 + 0.5) * W * z, y = (0.5 - q.y * 0.5) * H * z, cl = (v, m) => Math.max(0, Math.min(m, v)); c.setViewOffset(W * z, H * z, cl(x - W * 0.42, W * z - W), cl(y - H * 0.55, H * z - H), W, H); };
      window.note = () => { const a = aot.view.player, g = a.group, r = (v) => v.toArray().slice(0, 3).map((k) => +k.toFixed(5)), j = a.joints, bend = (s) => +j['shoulder' + s].clone().sub(j['elbow' + s]).angleTo(j['wrist' + s].clone().sub(j['elbow' + s])).toFixed(4), t = aot.game.titans[0], ta = t && aot.view.titans.get(t); return { 'camera': r(c.position), 'camera turn': r(c.quaternion), 'hero': r(g.position), 'hero from the camera': r(g.position.clone().sub(c.position)), 'body turn': r(g.quaternion), 'left hand': r(j.wristL), 'right hand': r(j.wristR), 'left elbow': r(j.elbowL), 'right elbow': r(j.elbowR), 'elbow bend L': bend('L'), 'elbow bend R': bend('R'), 'left axe tip': r(a.tips[0].clone().sub(g.position)), 'right axe tip': r(a.tips[1].clone().sub(g.position)), 'left foot': r(j.ankleL), 'chest pitch': +a.pose.pitch.toFixed(5), ...(ta && ta.joints ? { 'giant head': r((ta.joints.head || ta.joints.mouth || g.position).clone()) } : {}) }; };
      for (let t = 0; t < from - 1e-6; t += 1 / 60) aot.step(1 / 60);
    }, [zoom, from, slow]);
    const N = Math.round((to - from) * 60 * slow), took = [];
    for (let i = 0; i < N; i++) { const [m, u] = await p.evaluate(([dt, only]) => { aot.view.camera.clearViewOffset(); aot.step(dt); window.follow(); const m = window.note(); if (only) return [m]; aot.view.render(); return [m, aot.view.renderer.domElement.toDataURL('image/jpeg', 0.9)]; }, [1 / 60 / slow, only]); took.push(m); if (u) fs.writeFileSync(`${out}/${String(n).padStart(4, '0')}.jpg`, Buffer.from(u.split(',')[1], 'base64')); n++; }
    const tracks = {}; for (const k in took[0]) tracks[k] = took.map((m) => m[k] ?? took[0][k]); motion.push({ from, to, slow, dt: 1 / 60 / slow, tracks }); fs.writeFileSync(`${out}/motion${motion.length}.json`, JSON.stringify(motion.at(-1)));
  }
  console.log(scene, n, 'frames', (Date.now() - t0) / 1000); await b.close();
})();
