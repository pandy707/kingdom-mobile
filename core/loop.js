/* Main loop: fixed 60 updates a second, drawing as often as the FPS limit allows.
   Stops while the window is hidden so it costs nothing in the background. */
(function (KP) {
  'use strict';

  const STEP = 1 / 60;
  const MAX_STEPS = 6;
  const subs = new Set();
  let raf = 0, running = false, last = 0, lastDraw = 0, acc = 0, over = 0;
  let frames = 0, fpsSince = 0, fps = 0, fpsEl = null;

  function call(s, fn, a, b) {
    try { s[fn](a, b); }
    catch (e) {
      console.error('[KP] loop error in ' + fn + ':', e);
      subs.delete(s);
      if (s.onError) s.onError(e);
    }
  }

  const early = new Set(); // (K5-P) run on every screen frame, before the updates: what they read (a controller) is then never a frame old
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    for (const f of early) { try { f(now); } catch (e) { console.error('[KP] early', e); } }
    tick(now);
  }

  function tick(now) {
    const cap = KP.settings.data().video.fpsCap;
    if (cap > 0) {
      const gap = 1000 / cap;
      const since = now - lastDraw;
      if (since < gap - 1.5) return; // small tolerance so 60 on a 60 Hz screen stays 60
      lastDraw = since > gap * 3 ? now : lastDraw + gap;
    } else {
      lastDraw = now;
    }

    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    if (dt < 0) dt = 0;

    // (K5-P) screens don't tick perfectly: a 60 Hz frame that comes a hair early used to get no update (everything you did was
    // shown a frame late) and the next one two. A frame this close to a whole step (or a half, or a quarter) counts as exactly
    // that; the little left over is kept, so time never drifts.
    for (const k of [1, 2, 0.5, 0.25]) {
      if (Math.abs(dt - STEP * k) < (k < 1 ? 0.0003 : 0.0008)) { over += dt - STEP * k; dt = STEP * k; break; }
    }
    if (Math.abs(over) > STEP / 2) { dt = Math.max(0, dt + over); over = 0; }

    const ts = KP.loop.timeScale || 1; // (Dev Mode game speed, K3-L)
    acc += dt * ts;
    let steps = 0;
    const maxSteps = Math.min(24, Math.ceil(MAX_STEPS * Math.max(1, ts)));
    while (acc >= STEP - 1e-9 && steps < maxSteps) {
      for (const s of subs) if (s.update) call(s, 'update', STEP);
      KP.input.endTick();
      acc -= STEP;
      steps++;
    }
    if (steps >= maxSteps) acc = 0; // too slow: drop time instead of spiralling

    const alpha = acc / STEP;
    for (const s of subs) if (s.render) call(s, 'render', alpha, dt);

    frames++;
    if (now - fpsSince >= 500) {
      fps = Math.round((frames * 1000) / (now - fpsSince));
      frames = 0;
      fpsSince = now;
      if (fpsEl && !fpsEl.hidden) fpsEl.textContent = fps + ' FPS';
    }
  }

  function start() {
    if (running) return;
    running = true;
    last = lastDraw = fpsSince = performance.now();
    acc = 0; over = 0;
    frames = 0;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function init() {
    fpsEl = document.getElementById('fps');
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { stop(); KP.emit('hidden'); }
      else { start(); KP.emit('visible'); }
    });
  }

  KP.loop = {
    STEP, init, start, stop,
    timeScale: 1,
    add(s) { subs.add(s); return () => subs.delete(s); },
    remove(s) { subs.delete(s); },
    early(f) { early.add(f); return () => early.delete(f); },
    // For testing in a hidden browser pane: run n frames by hand.
    step(n, ms) {
      ms = ms || 1000 / 60;
      let t = Math.max(last, lastDraw);
      for (let i = 0; i < (n || 1); i++) { t += ms; tick(t); }
    },
    get fps() { return fps; },
    get running() { return running; },
  };
})(globalThis.KP);
