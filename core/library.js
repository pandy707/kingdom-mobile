/* Library: games that live OUTSIDE Kingdom Projects' code, each in its own folder under library/.
   Every game folder has an info.js "card" that calls KP.addLibraryGame({...}). The tool
   tools/add-game.mjs makes the folder, copies the game in, zips it for the Download button and
   writes the card, so nobody has to do this by hand. No DOM here (the self-test loads this in Node). */
(function (KP) {
  'use strict';

  const TYPES = ['html', 'exe', 'other'];
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  // A path inside the game's own folder: any file name is fine (it's encoded when used), but no "..",
  // no "." parts, no empty parts, no leading slash, no drive letter, no backslash, no control characters.
  const okPath = (p) => typeof p === 'string' && p.length > 0 && p.length <= 400 && !/[\\\u0000-\u001f\u007f]/.test(p) &&
    !/^[A-Za-z]:/.test(p) && p.split('/').every((part) => part !== '' && part !== '.' && part !== '..');

  KP.library = { list: [], byId: {}, errors: [] };

  // A card file that is missing or has a mistake in it must not vanish silently: note it, so the
  // Library tab can say so. (Only in the browser; the Node tests have no window.)
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('error', (e) => {
      const t = e.target;
      if (t && t.tagName === 'SCRIPT' && /library\/[^/]+\/info\.js/.test(t.src || '')) KP.library.errors.push(decodeURIComponent(t.src.split('/library/')[1]) + ' did not load (missing file?)');
      else if (e.filename && /\/library\/[^/]+\/info\.js/.test(e.filename)) KP.library.errors.push(decodeURIComponent(e.filename.split('/library/')[1]) + ' has a mistake: ' + e.message);
    }, true);
  }

  // Returns the cleaned card, or null (and records why) if it can't be used.
  KP.addLibraryGame = function (raw) {
    const bad = (why) => { KP.library.errors.push((raw && raw.id ? raw.id + ': ' : '') + why); console.warn('[KP] library: ' + why, raw); return null; };
    if (!KP.isObj(raw)) return bad('card is not an object');
    const id = str(raw.id, 40);
    if (!KP.ID_RE.test(id)) return bad('bad id');
    if (KP.library.byId[id]) return bad('the same id twice');
    const name = str(raw.name, 60);
    if (!name) return bad('no name');
    const type = TYPES.includes(raw.type) ? raw.type : 'other';
    const play = raw.play == null ? '' : raw.play;
    if (play && !okPath(play)) return bad('bad play path');
    if (type === 'html' && !play) return bad('a browser game needs a play path');
    const download = raw.download == null ? '' : raw.download;
    const launcher = typeof raw.launcher === 'string' && /^[A-Za-z0-9 ._()-]{1,80}\.cmd$/.test(raw.launcher) ? raw.launcher : ''; // a .cmd next to info.js
    if (download && !okPath(download)) return bad('bad download path');
    const lines = (v) => (Array.isArray(v) ? v.map((x) => str(x, 300)).filter(Boolean).slice(0, 30) : str(v, 300) ? [str(v, 300)] : []);
    const def = {
      id, name, type,
      description: str(raw.description, 400),
      about: lines(raw.about),          // longer info, one paragraph per line
      howToPlay: lines(raw.howToPlay),
      controls: lines(raw.controls),
      author: str(raw.author, 80),
      version: str(raw.version, 40),
      added: str(raw.added, 20),
      run: str(raw.run, 240),           // for a Windows program: which file to open after unzipping
      needsServer: raw.needsServer === true, // engine exports (.wasm/.data) can't run from file://: Download only
      color: /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : '#6b5b95',
      play,                              // relative to library/<id>/
      download,                          // relative to library/<id>/
      launcher,                          // a double-click launcher in library/<id>/ (browser games)
      size: Number.isFinite(raw.size) && raw.size >= 0 ? raw.size : 0,
      files: Number.isFinite(raw.files) && raw.files >= 0 ? Math.floor(raw.files) : 0,
      // its logo (a picture next to info.js) and the colour shown around it (K2-J)
      logo: typeof raw.logo === 'string' && okPath(raw.logo) && /\.(png|jpe?g|webp|gif|svg)$/i.test(raw.logo) ? raw.logo : '',
      logoBg: /^#[0-9a-fA-F]{6}$/.test(raw.logoBg || '') ? raw.logoBg : '',
      versions: [],                      // a game with several versions (V1, V2...): each has its own copy (K2-I)
      defaultVersion: '',
    };
    if (Array.isArray(raw.versions)) {
      for (const v of raw.versions.slice(0, 20)) {
        if (!KP.isObj(v)) return bad('a version is not an object');
        const vid = str(v.id, 40), vname = str(v.name, 40);
        if (!KP.ID_RE.test(vid) || !vname) return bad('a version needs an id and a name');
        if (def.versions.some((o) => o.id === vid)) return bad('the same version twice: ' + vid);
        const vplay = v.play == null ? '' : v.play, vdl = v.download == null ? '' : v.download;
        if ((vplay && !okPath(vplay)) || (vdl && !okPath(vdl))) return bad('bad path in version ' + vid);
        if (type === 'html' && !vplay) return bad('version ' + vid + ' needs a play path');
        def.versions.push({
          id: vid, name: vname, play: vplay, download: vdl,
          launcher: typeof v.launcher === 'string' && /^[A-Za-z0-9 ._()-]{1,80}\.cmd$/.test(v.launcher) ? v.launcher : '',
          size: Number.isFinite(v.size) && v.size >= 0 ? v.size : 0,
          files: Number.isFinite(v.files) && v.files >= 0 ? Math.floor(v.files) : 0,
          needsServer: v.needsServer === true,
        });
      }
      const dv = str(raw.defaultVersion, 40);
      def.defaultVersion = def.versions.some((o) => o.id === dv) ? dv : def.versions.length ? def.versions[def.versions.length - 1].id : '';
    }
    KP.library.list.push(def);
    KP.library.byId[id] = def;
    return def;
  };

  // One version of a game, as a card of its own (same id; play, launcher, download and size of that version).
  // vid: the version you want; unknown or missing = the default (the newest). A game with no versions: itself.
  KP.libraryVersion = function (def, vid) {
    if (!def.versions || !def.versions.length) return def;
    const v = def.versions.find((o) => o.id === vid) || def.versions.find((o) => o.id === def.defaultVersion) || def.versions[def.versions.length - 1];
    return Object.assign({}, def, { play: v.play, download: v.download, launcher: v.launcher, size: v.size, files: v.files,
      needsServer: v.needsServer, version: v.name, versionId: v.id });
  };

  // Paths are relative to library/<id>/; this turns them into links from index.html.
  KP.libraryUrl = (def, rel) => 'library/' + encodeURIComponent(def.id) + '/' + rel.split('/').map(encodeURIComponent).join('/');

  KP.formatSize = function (bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  };
})(globalThis.KP);
