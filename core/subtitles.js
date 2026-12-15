/* Subtitles and sound captions. Modes: off, all games, or chosen per game. */
(function (KP) {
  'use strict';

  const lines = [];
  const box = () => document.getElementById('subtitles');

  function enabledFor(gameId) {
    const a = KP.settings.data().audio;
    if (a.subtitles === 'off') return false;
    if (a.subtitles === 'all') return true;
    return !!gameId && a.subtitleGames[gameId] === true;
  }

  // show('Hello', { speaker, gameId, kind: 'speech'|'sound', duration, force })
  function show(text, opts) {
    opts = opts || {};
    const a = KP.settings.data().audio;
    if (!opts.force) {
      if (!enabledFor(opts.gameId)) return null;
      if (opts.kind === 'sound' && !a.soundCaptions) return null;
    }
    const el = box();
    if (!el) return null;
    text = String(text);
    if (opts.kind !== 'sound' && KP.touch && KP.touch.on && KP.touch.on(opts.gameId || (KP.host && KP.host.current && KP.host.current.id))) text = KP.touch.words(text); // (K11-F: 'tap', not 'click', on a phone)
    const line = KP.h('div', { class: 'sub-line' + (opts.kind === 'sound' ? ' sub-sound' : '') },
      opts.speaker ? KP.h('span', { class: 'sub-speaker' }, opts.speaker + ': ') : null,
      text);
    el.append(line);
    lines.push(line);
    while (lines.length > 3) remove(lines[0]);
    const duration = opts.duration || Math.min(7000, 1600 + text.length * 55);
    line._timer = setTimeout(() => remove(line), duration);
    return line;
  }

  function remove(line) {
    clearTimeout(line._timer);
    const i = lines.indexOf(line);
    if (i >= 0) lines.splice(i, 1);
    line.remove();
  }

  function clear() { lines.slice().forEach(remove); }

  // Turn subtitles on/off for one game. Switches to "per game" mode and keeps the other games as they were.
  function setForGame(gameId, on) {
    const a = KP.settings.data().audio;
    const games = Object.assign({}, a.subtitleGames);
    if (a.subtitles !== 'perGame') {
      const was = a.subtitles === 'all';
      for (const g of KP.games.list) games[g.id] = was;
    }
    games[gameId] = !!on;
    KP.settings.patch('audio', { subtitles: 'perGame', subtitleGames: games });
  }

  KP.subtitles = { show, clear, enabledFor, setForGame };
})(globalThis.KP);
