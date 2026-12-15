/* Kingdom Projects - core namespace. Loaded first. Plain script (no modules) so it runs from file://. */
(function (root) {
  'use strict';
  const KP = root.KP || {};

  KP.VERSION = '0.223.0 (K11-G)';

  KP.clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  KP.isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  KP.clone = (o) => JSON.parse(JSON.stringify(o));
  KP.ID_RE = /^[a-z0-9][a-z0-9_-]{0,47}$/i;

  // Tiny event bus: KP.on('settings', fn), KP.emit('settings', data)
  const handlers = {};
  KP.on = (ev, fn) => {
    (handlers[ev] || (handlers[ev] = [])).push(fn);
    return () => KP.off(ev, fn);
  };
  KP.off = (ev, fn) => {
    const list = handlers[ev];
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  };
  KP.emit = (ev, data) => {
    (handlers[ev] || []).slice().forEach((fn) => {
      try { fn(data); } catch (e) { console.error('[KP] handler for "' + ev + '" failed:', e); }
    });
  };

  // DOM helper: KP.h('div', { class: 'x', onclick: fn }, child, 'text', [more])
  KP.h = function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'style') el.style.cssText = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  };

  KP.formatTime = (ms) => {
    const s = Math.floor((ms || 0) / 1000);
    const hrs = Math.floor(s / 3600), mins = Math.floor((s % 3600) / 60), secs = s % 60;
    if (hrs) return hrs + 'h ' + mins + 'm';
    if (mins) return mins + 'm ' + secs + 's';
    return secs + 's';
  };

  root.KP = KP;
})(typeof window !== 'undefined' ? window : globalThis);
