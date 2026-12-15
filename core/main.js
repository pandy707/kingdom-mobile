/* Boot. Runs last, after every core file and every game file has loaded. */
(function (KP) {
  'use strict';

  function boot() {
    KP.store.load();
    KP.settings.applyAll();
    KP.input.init();
    KP.loop.init();
    KP.ui.init();
    KP.host.init();
    KP.menuBg.init();
    KP.audio.init();
    KP.loop.start();
    KP.PAD.init(); // (K5-J)
    if (KP.touch) KP.touch.init(); // (K11-E) phone and tablet controls
    // (K11-E) on a web address (not the desktop file), work offline and install to a phone's home screen
    // (on http://localhost only with ?sw, so testing never sees old files)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw\b/.test(location.search))) {
      const had = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('[KP] offline mode is off:', e));
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) KP.ui.toast('An update is ready. It loads the next time you open Kingdom Projects.', 'good', 7000); });
    }

    // Save when the window is hidden or closed, so nothing is lost.
    document.addEventListener('visibilitychange', () => { if (document.hidden) KP.store.flush(); });
    window.addEventListener('pagehide', () => KP.store.flush());

    if (!KP.store.canStore) KP.ui.toast('Saving is turned off in this browser, so progress will be lost when you close it.', 'bad', 9000);
    if (KP.store.lastError) KP.ui.toast(KP.store.lastError, 'warn', 9000);
    if (KP.games.errors.length) {
      KP.ui.toast(KP.games.errors.length + ' game file(s) could not load. Press F12 and open the Console to see why.', 'warn', 9000);
    }
    KP.ready = true;
    KP.emit('ready');
    // index.html#play=<game id> opens straight into a game (Dye Land.cmd uses it)
    const play = /^#play=([\w-]+)$/.exec(location.hash);
    if (play && KP.games.byId[play[1]]) KP.host.start(play[1]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(globalThis.KP);
