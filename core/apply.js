/* Settings at runtime: get/set, and applying them to the page (theme, brightness, UI size, colorblind colors). */
(function (KP) {
  'use strict';

  // Colorblind-safe colors (based on the Okabe-Ito palette). "off" uses the theme's own colors.
  const CB_PALETTES = {
    protanopia: { good: '#0072B2', bad: '#E69F00', warn: '#F0E442', info: '#56B4E9', team: ['#0072B2', '#E69F00', '#F0E442', '#CC79A7'] },
    deuteranopia: { good: '#0072B2', bad: '#E69F00', warn: '#F0E442', info: '#56B4E9', team: ['#0072B2', '#E69F00', '#F0E442', '#CC79A7'] },
    tritanopia: { good: '#009E73', bad: '#D55E00', warn: '#CC79A7', info: '#E0E0E0', team: ['#D55E00', '#009E73', '#CC79A7', '#E0E0E0'] },
  };
  const DEFAULT_TEAMS = ['#e53935', '#1e88e5', '#43a047', '#fdd835'];

  function data() { return KP.store.data.settings; }

  function get(path) {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), data());
  }

  function set(path, value) {
    const next = KP.clone(data());
    const keys = path.split('.');
    let o = next;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
    commit(next, path);
    return get(path);
  }

  // Set several fields of one section at once: patch('audio', { subtitles: 'perGame' })
  function patch(section, fields) {
    const next = KP.clone(data());
    Object.assign(next[section], fields);
    commit(next, section);
  }

  function commit(next, changed) {
    const prev = data();
    KP.store.data.settings = KP.sanitizeSettings(next);
    KP.store.saveSoon();
    apply();
    KP.emit('settings', { settings: data(), prev, changed });
  }

  function resetAll() {
    commit(KP.clone(KP.SETTINGS_DEFAULTS), '*');
  }

  function apply() {
    if (typeof document === 'undefined') return;
    const s = data();
    const html = document.documentElement;
    html.dataset.theme = KP.shop && KP.shop.look ? KP.shop.look().theme : s.interface.theme; // (K4-U: or the look being tried on)
    html.dataset.quality = s.video.quality;
    html.dataset.reduceMotion = s.video.reduceMotion ? 'on' : 'off';
    html.dataset.subSize = s.audio.subtitleSize;
    html.dataset.subBg = s.audio.subtitleBackground ? 'on' : 'off';
    html.dataset.cb = s.video.colorblind;
    html.style.setProperty('--ui-scale', String(s.interface.uiScale / 100));

    const pal = CB_PALETTES[s.video.colorblind];
    for (const k of ['good', 'bad', 'warn', 'info']) {
      if (pal) html.style.setProperty('--' + k, pal[k]);
      else html.style.removeProperty('--' + k);
    }

    const root = document.getElementById('root');
    if (root) root.style.filter = s.video.brightness === 100 ? '' : 'brightness(' + s.video.brightness / 100 + ')';

    const fps = document.getElementById('fps');
    if (fps) fps.hidden = !s.video.showFps;
  }

  // Colors games should use for good/bad/warning/info and team colors. Follows the colorblind setting.
  function palette() {
    const mode = data().video.colorblind;
    const pal = CB_PALETTES[mode];
    if (pal) return { mode, good: pal.good, bad: pal.bad, warn: pal.warn, info: pal.info, team: pal.team.slice() };
    const cs = getComputedStyle(document.documentElement);
    const read = (k) => cs.getPropertyValue('--' + k).trim();
    return { mode, good: read('good'), bad: read('bad'), warn: read('warn'), info: read('info'), team: DEFAULT_TEAMS.slice() };
  }

  KP.settings = { data, get, set, patch, resetAll, applyAll: apply };
  KP.on('preview', apply); // (K4-U) first the theme, then (in menubg.js) the background, which takes its colours from it
  KP.palette = palette;
})(globalThis.KP);
