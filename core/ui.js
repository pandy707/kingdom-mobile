/* Main menu: header, tabs (Games / Applications / Library / Settings), game cards, modals and toasts. */
(function (KP) {
  'use strict';
  const h = KP.h;

  const TABS = [
    { id: 'updates', label: 'Updates', icon: 'news' }, // (K6-B)
    { id: 'shop', label: 'Shop', icon: 'shop' }, // (K3-W)
    { id: 'games', label: 'Games', icon: 'dice' }, // (K9-Z: Minigames and Progressive are one tab now)
    { id: 'apps', label: 'Applications', icon: 'app' }, // (K9-Z)
    { id: 'library', label: 'Library', icon: 'book' },
    { id: 'achievements', label: 'Achievements', icon: 'trophy' },
    { id: 'settings', label: 'Settings', icon: 'gear' },
  ];

  const INFO = {
    games: {
      title: 'Games',
      text: 'Every game in Kingdom Projects. Quick ones you play in one sitting, and Progress ones that remember your levels, unlocks and scores.',
      empty: 'No games yet. New games show up here as we add them.',
      what: 'game', icon: 'dice',
    },
    apps: {
      title: 'Applications',
      text: 'Tools and apps that are not games.',
      empty: 'No applications yet. They will show up here when one is added.',
      what: 'application', icon: 'app',
    },
  };

  let nav, view, current = null, breadPill = null, bgKey = null, upGame = '', upFresh = 0;
  let opening = false; // (K4-V) a loot box is being opened: no second one until it is done
  const lastRandom = {}; // (K4-X) the game "Random" started last, per tab: not the same one twice running
  let mineTab = 'packs'; // (K5-T) what the Shop's Yours shows: packs, themes or backgrounds
  let shopTab = 'box'; // (K4-Y) the Shop section that is open (the tabs down its left side)
  function updateBread() { if (!breadPill || !KP.shop) return; breadPill.replaceChildren(KP.pixelIcon(KP.ICONS.bread.rows, KP.ICONS.bread.palette, 16), h('b', {}, String(KP.shop.balance()))); }

  /* ---------- tabs ---------- */

  // keep: a redraw of the same page (after a button) keeps your place on it; a new tab starts at the top
  function showTab(id, keep) {
    if (id === 'mini' || id === 'progressive') id = 'games'; // (K9-Z: the old tabs)
    if (!TABS.some((t) => t.id === id)) id = 'games';
    const y = view.scrollTop;
    current = id;
    KP.input.cancelCapture();
    for (const b of nav.children) b.setAttribute('aria-selected', String(b.dataset.tab === id));
    view.replaceChildren(id === 'settings' ? settingsView() : id === 'library' ? libraryView() : id === 'achievements' ? achievementsView() : id === 'shop' ? shopView() : id === 'updates' ? updatesView() : gamesView(id));
    newBadge();
    view.scrollTop = keep ? y : 0;
    if (keep) requestAnimationFrame(() => { view.scrollTop = y; }); // (again once fonts and pictures have settled)
    if (KP.store.data.ui.lastTab !== id) { KP.store.data.ui.lastTab = id; KP.store.saveSoon(); }
    updateBread(); // (K4-R) every page shows the same Bread as the Shop
    if (id !== 'shop' && KP.shop && KP.shop.previewing && KP.shop.previewing()) KP.shop.stopPreview('left'); // (K4-U)
  }

  // key: the card you clicked stays where it was on the screen (even if a new theme changes sizes above it)
  function refresh(key) {
    if (!current) return;
    const sel = key ? '[data-key="' + key + '"]' : null, a = sel && view.querySelector(sel), top = a ? a.getBoundingClientRect().top : 0;
    showTab(current, true);
    if (a) { const fix = () => { const b = view.querySelector(sel); if (b) view.scrollTop += b.getBoundingClientRect().top - top; }; fix(); requestAnimationFrame(fix); setTimeout(fix, 120); }
  }
  // (K4-N) Run fn without the page jumping: every box that scrolls around el keeps its place.
  function keepScroll(el, fn) {
    const boxes = [];
    for (let n = el; n && n !== document; n = n.parentNode) if (n.nodeType === 1 && n.scrollHeight > n.clientHeight) boxes.push([n, n.scrollTop]);
    const sx = window.scrollX, sy = window.scrollY;
    fn();
    for (const [n, top] of boxes) n.scrollTop = top;
    if (window.scrollX !== sx || window.scrollY !== sy) window.scrollTo(sx, sy);
  }

  /* ---------- the Updates tab (K6-B) ---------- */
  // a small number on the tab: how many updates you have not seen yet
  function newBadge() { const tab = nav && [...nav.children].find((b) => b.dataset.tab === 'updates'), b = tab && tab.querySelector('.tab-new'), n = KP.updates.fresh(KP.store.data.ui.seenUpdate); if (b) { b.hidden = !n; b.textContent = String(n); } }
  // (K6-G) down the left: which game. On the right: what is new since you last looked, then day by day (a day folds up).
  const upDays = {}; // day -> open or not, as you left it
  function updatesView() {
    const ui = KP.store.data.ui, top = KP.UPDATES[0].id;
    if (ui.seenUpdate !== top) { upFresh = KP.updates.fresh(ui.seenUpdate); ui.seenUpdate = top; KP.store.saveSoon(); } // (they stay marked New until the hub is closed)
    KP.achievements.unlock(KP.achievements.HUB, 'in-the-know'); // (K6-P)
    const games = [{ id: '', name: 'Everything' }, { id: 'hub', name: 'The hub' }].concat(KP.games.list.filter((g) => KP.updates.list(g.id).length).slice().sort((p, q) => p.name.localeCompare(q.name)));
    if (!games.some((g) => g.id === upGame)) upGame = '';
    const isNew = (u) => KP.UPDATES.findIndex((x) => x.id === u.id) < upFresh, list = KP.updates.list(upGame), news = list.filter(isNew);
    const icon = (id, px) => { const g = KP.games.byId[id], ic = id === 'hub' ? KP.ICONS.crown : id ? g && g.icon : KP.ICONS.news; return ic && ic.rows ? KP.pixelIcon(ic.rows, ic.palette, px) : null; }, name = (id) => (id === 'hub' ? 'The hub' : (KP.games.byId[id] || {}).name || id);
    const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
    const nav = h('div', { class: 'shop-nav up-nav', role: 'tablist', 'aria-label': 'Which game' }, games.map((g) => h('button', { class: 'subtab' + (g.id === upGame ? ' active' : ''), role: 'tab', 'aria-selected': String(g.id === upGame), 'data-key': 'up-' + (g.id || 'all'),
      onclick: () => { if (upGame === g.id) return; upGame = g.id; refresh('up-' + (g.id || 'all')); const b = view.querySelector('[data-key="up-' + (g.id || 'all') + '"]'); if (b) b.focus({ preventScroll: true }); } },
      h('span', { class: 'up-nav-name' }, icon(g.id, 16), g.name), h('span', { class: 'shop-count' }, String(KP.updates.list(g.id).length)))));
    // one update: its title, then its lines, the ones of one game together under that game
    const entry = (u) => {
      const ids = [...new Set(u.items.map((i) => i[0]))], tag = KP.updates.kind(u);
      return h('article', { class: 'up' + (isNew(u) ? ' new' : '') },
        h('div', { class: 'up-head' }, h('h4', {}, u.title), tag ? h('span', { class: 'up-tag ' + tag.id }, tag.name) : null, isNew(u) ? h('span', { class: 'up-new' }, 'New') : null, h('span', { class: 'dim small up-id' }, u.id)),
        ids.map((id) => h('div', { class: 'up-part' }, upGame ? null : h('span', { class: 'up-game' }, icon(id, 16), name(id)), h('ul', { class: 'up-list' }, u.items.filter((i) => i[0] === id).map((i) => h('li', {}, i[1]))))));
    };
    const days = [...new Set(list.map((u) => u.date))], blocks = days.map((d, i) => {
      const L = list.filter((u) => u.date === d), open = upDays[d] == null ? i === 0 || !!upGame : upDays[d], body = h('div', { class: 'up-day-body', hidden: !open }, L.map(entry));
      const head = h('button', { class: 'up-day', 'aria-expanded': String(open), 'data-key': 'upday-' + d, onclick: () => { const v = body.hidden; upDays[d] = v; body.hidden = !v; head.setAttribute('aria-expanded', String(v)); mark.textContent = v ? '▾' : '▸'; } });
      const mark = h('span', { class: 'up-mark', 'aria-hidden': 'true' }, open ? '▾' : '▸'); head.append(mark, h('b', {}, day(d)), h('span', { class: 'dim small' }, L.length + (L.length === 1 ? ' update' : ' updates')));
      return h('section', { class: 'up-block' }, head, body);
    });
    return h('section', { class: 'panel updates' },
      h('div', { class: 'up-top' }, h('div', {}, h('h2', {}, 'Updates'), h('p', { class: 'dim' }, 'What is new, newest first.')), h('span', { class: 'up-version' }, 'Version ' + KP.VERSION)),
      h('div', { class: 'shop-layout' }, nav, h('div', { class: 'shop-panel', role: 'tabpanel' },
        news.length ? h('p', { class: 'up-since' }, news.length + (news.length === 1 ? ' update' : ' updates') + ' since you last looked' + (upGame ? ' at ' + name(upGame) : '') + ', marked New.') : null,
        blocks)));
  }

  // Every achievement, grouped by game: won ones in gold with the date, locked ones grey with how far along you are.
  // Secret ones stay hidden until you win them.
  function achievementsView() {
    const A = KP.achievements, all = A.count();
    const groups = [{ id: A.HUB, name: 'Kingdom Projects', icon: KP.ICONS.crown }].concat(KP.games.list.filter((g) => g.achievements.length).map((g) => ({ id: g.id, name: g.name, icon: g.icon })));
    const pct = all.total ? Math.round((all.got / all.total) * 100) : 0;
    return h('section', { class: 'panel' },
      h('h2', {}, 'Achievements'),
      h('p', { class: 'dim' }, all.got + ' of ' + all.total + ' unlocked (' + pct + '%). Win them by playing; secret ones show up once you find them.'),
      h('div', { class: 'ach-bar' }, h('div', { class: 'ach-fill', style: 'width:' + pct + '%' })),
      groups.map((gr) => {
        const c = A.count(gr.id);
        return h('div', { class: 'ach-group' },
          h('h3', {}, gr.icon && gr.icon.rows ? KP.pixelIcon(gr.icon.rows, gr.icon.palette, 22) : null, h('span', {}, gr.name), h('span', { class: 'dim small' }, ' · ' + c.got + ' / ' + c.total)),
          h('div', { class: 'ach-grid' }, A.defs(gr.id).map((a) => {
            const got = A.isUnlocked(gr.id, a.id), hide = a.secret && !got;
            const when = got ? new Date(KP.store.data.achievements.unlocked[gr.id][a.id]) : null;
            const d = hide ? null : KP.achDone.of(gr.id, a); // (K6-A) what you have done so far
            return h('div', { class: 'ach' + (got ? ' got' : '') },
              h('div', { class: 'ach-icon' }, KP.pixelIcon(KP.ICONS.trophy.rows, null, 30)),
              h('div', { class: 'ach-body' },
                h('b', {}, hide ? '???' : a.name),
                h('p', {}, hide ? 'Secret achievement. Keep playing!' : a.desc),
                got ? h('span', { class: 'ach-when' }, 'Unlocked ' + when.toLocaleDateString()) : null,
                d ? achSoFar(d, gr.id + '/' + a.id) : null));
          })));
      }));
  }

  // (K6-A) the bar, and what you have done so far: the parts that are done and the ones that are not
  const achOpen = new Set(), ACH_SHOWN = 6;
  function achSoFar(d, key) {
    const box = h('div', { class: 'ach-far' });
    const draw = () => {
      const all = achOpen.has(key), done = d.items.filter((i) => i[1]), left = d.items.filter((i) => !i[1]), list = all ? d.items : done.concat(left).slice(0, ACH_SHOWN), more = d.items.length - ACH_SHOWN;
      box.replaceChildren(
        h('div', { class: 'ach-prog' }, h('div', { class: 'ach-bar small' }, h('div', { class: 'ach-fill', style: 'width:' + Math.round((d.n / d.of) * 100) + '%' })), h('span', {}, d.n.toLocaleString() + ' / ' + d.of.toLocaleString() + (d.unit ? (d.unit[0] === '%' ? '' : ' ') + d.unit : ''))),
        ...d.lines.map((s) => h('span', { class: 'ach-line' }, s)),
        ...(list.length ? [h('ul', { class: 'ach-items' }, list.map(([s, ok]) => h('li', { class: ok ? 'ok' : null }, h('span', { 'aria-hidden': 'true' }, ok ? '✓ ' : '○ '), s, h('span', { class: 'sr-only' }, ok ? ' (done)' : ' (not yet)'))))] : []),
        ...(more > 0 ? [h('button', { class: 'ach-more', 'aria-expanded': String(all), onclick: () => { if (all) achOpen.delete(key); else achOpen.add(key); draw(); const b = box.querySelector('.ach-more'); if (b) b.focus({ preventScroll: true }); } }, all ? 'Show less' : 'Show all ' + d.items.length)] : []));
    };
    draw();
    return box;
  }

  /* ---------- the Shop (K3-W): Bread and packs of looks ---------- */
  // (K5-T) a little live picture of a background
  function bgPicture(id, theme) { const c = h('canvas', { class: 'bg-live', 'aria-hidden': 'true' }); if (KP.menuBg && KP.menuBg.mini) KP.menuBg.mini(c, id, theme); return c; }
  KP.bgPicture = bgPicture;
  // See a look over the whole window, with the hub out of the way. Nothing is bought or saved; a click, any key or B goes back.
  function lookAt(p, mode, name) {
    if (KP.settings.data().video.quality === 'low') { toast('Backgrounds are hidden on Low quality (Settings › Video).', 'warn'); return; }
    const SH = KP.shop, before = SH.previewing(), from = document.activeElement && document.activeElement.closest ? document.activeElement.closest('[data-key]') : null, key = from ? from.dataset.key : p.id;
    SH.preview(p.id, mode);
    const x = h('button', { class: 'icon-btn', title: 'Back' }, '✕');
    const box = h('div', { class: 'modal look-modal', role: 'dialog', 'aria-label': name }, h('div', { class: 'modal-head' }, h('b', {}, name), h('span', { class: 'dim' }, 'Click, or press any key, to go back'), x));
    let open = true;
    const back = (e) => { if (!open) return; if (e) { e.preventDefault(); e.stopPropagation(); } open = false; window.removeEventListener('keydown', back, true); box.remove(); document.body.classList.remove('looking'); if (before) SH.preview(before.pack, before.mode); else SH.stopPreview('look'); refresh(key); };
    box.addEventListener('click', back); window.addEventListener('keydown', back, true);
    document.body.classList.add('looking'); document.getElementById('modal-root').append(box); x.focus();
  }
  // (K5-Z) O (rebindable): the background you have now, over the whole window. Any key, a click or B goes back.
  function lookNow() {
    if (KP.host.current || modalOpen() || opening || document.body.classList.contains('looking')) return;
    if (KP.settings.data().video.quality === 'low') { toast('Backgrounds are hidden on Low quality (Settings › Video).', 'warn'); return; }
    const from = document.activeElement, x = h('button', { class: 'icon-btn', title: 'Back' }, '✕');
    const what = KP.BACKGROUNDS.find((b) => b.id === KP.menuBg.style);
    const box = h('div', { class: 'modal look-modal', role: 'dialog', 'aria-label': 'The background' }, h('div', { class: 'modal-head' }, h('b', {}, (what || {}).name || 'Background'), h('span', { class: 'dim' }, 'Click, or press any key, to go back'), x));
    const back = (e) => { if (!box.isConnected) return; if (e) { e.preventDefault(); e.stopPropagation(); } window.removeEventListener('keydown', back, true); box.remove(); document.body.classList.remove('looking'); if (from && from.isConnected && from.focus) from.focus({ preventScroll: true }); };
    box.addEventListener('click', back); window.addEventListener('keydown', back, true);
    document.body.classList.add('looking'); document.getElementById('modal-root').append(box); x.focus();
  }
  // A small picture of a pack in its own colours: the title font, a panel, a button and the background's name.
  function packArt(p) {
    const T = KP.THEMES.find((t) => t.id === p.theme) || {}, B = KP.BACKGROUNDS.find((b) => b.id === p.background) || {};
    return h('div', { class: 'shop-art', 'data-theme': p.theme, 'aria-hidden': 'true' },
      bgPicture(p.background, p.theme), // (K5-T: the real moving background, small)
      h('span', { class: 'shop-art-title' }, T.name || p.theme),
      h('span', { class: 'shop-art-panel' }, h('span', { class: 'shop-art-line' }), h('span', { class: 'shop-art-line short' }), h('span', { class: 'shop-art-btn' }, 'Play')),
      h('span', { class: 'shop-art-bg' }, '\u25B6 ' + (B.name || p.background)));
  }
  function shopView() {
    const SH = KP.shop, bal = SH.balance(), owned = SH.ownedPacks().length, total = KP.PACKS.length, B = SH.BREAD;
    const bread = (size) => KP.pixelIcon(KP.ICONS.bread.rows, KP.ICONS.bread.palette, size || 22);
    // (K4-U) one buy, for the card and for the preview bar
    const buyFlow = async (p) => {
      if (!(await confirm('Buy ' + p.name + '?', 'It costs ' + p.price + ' Bread (you have ' + SH.balance() + '). You get its theme and its background.', { okLabel: 'Buy for ' + p.price }))) return;
      const r = SH.buy(p.id);
      if (!r.ok) { toast(r.reason, 'warn'); return; }
      KP.audio.play('coin', { caption: false });
      const put = await confirm(p.name + ' is yours!', 'Put it on now?', { okLabel: 'Use it', cancelLabel: 'Later' });
      SH.stopPreview('bought');
      if (put) SH.use(p.id);
      refresh(p.id);
    };
    const buyBtn = (p, long) => { const can = bal >= p.price; return h('button', { class: 'btn ' + (can ? 'primary' : ''), disabled: !can, title: can ? '' : (p.price - bal) + ' more Bread needed', onclick: () => buyFlow(p) }, long ? h('span', {}, 'Buy for') : null, bread(16), h('span', {}, String(p.price))); };
    const now = SH.previewing();
    /* ---- (K4-V) rarities and loot boxes ---- */
    const RAR = (id) => KP.RARITIES.find((r) => r.id === id) || KP.RARITIES[0];
    const pct = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1)) + '%';
    function rarityTag(p) { const r = SH.rarity(p.id); return h('span', { class: 'rarity-tag', style: '--rar:' + r.color, title: r.name + ' pack' }, r.name); }
    const boxNames = (ids) => { const n = ids.map((id) => (SH.box(id) || {}).name || id); return n.length > 1 ? n.slice(0, -1).join(', ') + ' or ' + n[n.length - 1] : n[0] || 'a loot box'; };
    // what came out: the pack in its own look, with its rarity. It is already yours and saved when this shows.
    function showReveal(r) {
      const p = r.pack, R = RAR(r.rarity), parts = SH.parts(p.id);
      return new Promise((resolve) => modal({
        title: R.name + ' pack!',
        body: h('div', { class: 'box-reveal', style: '--rar:' + R.color },
          h('div', { class: 'box-reveal-burst', 'aria-hidden': 'true' }),
          h('div', { class: 'box-reveal-card' }, packArt(p)),
          h('span', { class: 'rarity-tag big', style: '--rar:' + R.color }, R.name),
          h('b', { class: 'box-reveal-name' }, p.name),
          h('span', { class: 'dim' }, parts[0].name + ' theme + ' + parts[1].name),
          h('span', { class: 'dim small' }, 'It is yours now.')),
        buttons: [{ label: 'Later', value: 'later' }, { label: 'Use it', kind: 'primary', value: 'use' }],
        onClose: (v) => { if (v === 'use') { SH.stopPreview('use'); SH.use(p.id); toast(p.name + ' is on.', 'good'); } resolve(v); },
      }));
    }
    const openFlow = async (b) => {
      if (opening) return;
      const odds = SH.boxOdds(b.id);
      if (!(await confirm('Open a ' + b.name + '?', 'It costs ' + b.price + ' Bread (you have ' + SH.balance() + '). You get one pack you don\u2019t have: ' + odds.map((o) => RAR(o.rarity).name + ' ' + pct(o.pct)).join(', ') + '.', { okLabel: 'Open for ' + b.price }))) return;
      if (opening) return;
      opening = true;
      try {
        const r = SH.openBox(b.id);
        if (!r.ok) { toast(r.reason, 'warn'); return; }
        KP.store.flush(); // (the Bread is paid and the pack is yours, on disk, before anything is shown)
        KP.audio.play('coin', { caption: false });
        refresh('box-' + b.id);
        await showReveal(r);
      } finally { opening = false; refresh('box-' + b.id); }
    };
    function boxCard(b) {
      const odds = SH.boxOdds(b.id), left = SH.boxLeft(b.id), can = left > 0 && bal >= b.price;
      return h('div', { class: 'box-card' + (left ? '' : ' empty'), 'data-key': 'box-' + b.id, style: '--rar:' + (b.color || RAR(b.id).color) },
        h('div', { class: 'box-art', 'aria-hidden': 'true' }, h('span', { class: 'box-chest' }, h('span', { class: 'box-lid' }), h('span', { class: 'box-lock' }))),
        h('div', { class: 'shop-body' },
          h('b', {}, b.name),
          left ? h('div', { class: 'box-odds' }, odds.map((o) => h('span', { class: 'rarity-tag', style: '--rar:' + RAR(o.rarity).color, title: o.left + ' ' + RAR(o.rarity).name + (o.left === 1 ? ' pack' : ' packs') + ' you don\u2019t have' }, RAR(o.rarity).name + ' ' + pct(o.pct)))) : null,
          h('span', { class: 'dim small' }, left ? left + (left === 1 ? ' pack' : ' packs') + ' to find' : 'Nothing new left in this box.'),
          h('div', { class: 'shop-foot' }, h('button', { class: 'btn ' + (can ? 'primary' : ''), disabled: !can, title: !left ? 'Nothing left in this box for you' : can ? 'One pack you don\u2019t have' : (b.price - bal) + ' more Bread needed', onclick: () => openFlow(b) }, h('span', {}, 'Open'), bread(16), h('span', {}, String(b.price))))));
    }
    // (K4-Y) one Loot Box, and under it everything that can still come out of it for you
    const boxRow = () => {
      const b = KP.BOXES[0], pool = SH.boxPool(b.id), still = KP.RARITIES.map((r) => pool[r.id] || []).flat();
      return [h('h3', {}, 'Loot Box'),
        h('p', { class: 'set-help' }, 'The box gives one pack you don\u2019t have: one for Bread, or one of the ' + KP.PACKS.filter((p) => p.loot).length + ' that only come from the box. Never a repeat: no pack you have, and no theme or background you have. The odds shown are yours right now.'),
        h('div', { class: 'shop-grid boxes' }, boxCard(b)),
        still.length ? [h('h3', {}, 'Still in the box for you'), h('p', { class: 'set-help' }, 'One of these ' + still.length + ' comes out when you open it. Rarer ones come out less often.'), h('div', { class: 'shop-grid' }, still.map(card))] : null];
    };
    // (K4-U) "Try it on": the whole hub wears the pack until you stop, leave the Shop or start a game. Nothing is saved.
    const tryBtn = (p) => (now && now.pack === p.id
      ? h('button', { class: 'btn small shop-try on', title: 'Stop trying it on', onclick: () => { SH.stopPreview(); refresh(p.id); } }, '\u25A0 Stop')
      : h('button', { class: 'btn small shop-try', title: 'See the whole hub in this look. Nothing is bought or saved.', onclick: () => { SH.preview(p.id, 'pack'); refresh(p.id); } }, '\uD83D\uDC41 Try it on'));
    const previewBar = () => {
      const p = now && SH.pack(now.pack);
      if (!p) return null;
      const [T, B] = SH.parts(p.id), way = SH.wayToGet(p.id), low = KP.settings.data().video.quality === 'low';
      const mode = (id, label, tip) => h('button', { class: 'seg-btn', role: 'radio', 'aria-checked': String(now.mode === id), title: tip, onclick: () => { SH.preview(p.id, id); refresh(p.id); } }, label);
      const mine = (x) => (x.owned ? ' (yours)' : '');
      let get = null;
      if (way.how === 'owned') get = SH.inUse(p.id) ? h('span', { class: 'shop-tag good' }, '\u2713 In use') : h('button', { class: 'btn primary', onclick: () => { SH.stopPreview('use'); SH.use(p.id); toast(p.name + ' is on.', 'good'); refresh(p.id); } }, 'Use it');
      else if (way.how === 'buy') get = buyBtn(p, true);
      else if (way.how === 'loot') get = h('span', { class: 'shop-tag' }, '\uD83C\uDF81 From a ' + boxNames(way.boxes));
      else if (way.how === 'earn') get = h('span', { class: 'shop-tag' }, '\uD83C\uDFC6 ' + (way.giver.a.secret ? 'From a secret achievement' : 'From \u201C' + way.giver.a.name + '\u201D (' + way.giver.gameName + ')'));
      return h('div', { class: 'shop-preview', role: 'status' },
        h('div', { class: 'shop-preview-what' }, h('b', {}, '\uD83D\uDC41 Trying on: ' + p.name), h('span', { class: 'dim small' }, 'Nothing is bought or saved.' + (low ? ' Backgrounds are hidden on Low quality (Settings \u203A Video).' : ''))),
        h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'What to try on' },
          mode('pack', 'Whole pack', 'The theme and the background together'),
          mode('theme', 'Theme only: ' + T.name + mine(T), 'Only the theme (colours, fonts, music), over your own background'),
          mode('background', 'Background only: ' + B.name + mine(B), 'Only the moving background, over your own theme')),
        h('div', { class: 'shop-preview-get' }, get, h('button', { class: 'btn', onclick: () => { SH.stopPreview(); refresh(p.id); } }, 'Stop')));
    };
    const card = (p) => {
      const own = SH.owns(p), use = SH.inUse(p.id), giver = SH.giver(p);
      let foot;
      if (own) foot = use ? h('span', { class: 'shop-tag good' }, '\u2713 In use') : h('button', { class: 'btn', onclick: () => { SH.use(p.id); toast(p.name + ' is on.', 'good'); refresh(p.id); } }, 'Use');
      else if (p.price) {
        foot = buyBtn(p, false);
      } else if (p.loot) {
        foot = h('div', { class: 'shop-earn' }, h('span', { class: 'shop-tag' }, '\uD83C\uDF81 Loot Box only'), h('span', { class: 'dim small' }, 'From a ' + boxNames(SH.wayToGet(p.id).boxes) + '.'));
      } else if (giver) {
        const a = giver.a, prog = a.goal ? KP.achievements.progressOf(giver.game, a.id) : 0;
        foot = h('div', { class: 'shop-earn' }, h('span', { class: 'shop-tag' }, '\uD83C\uDFC6 ' + (a.secret ? 'A secret achievement' : a.name)),
          h('span', { class: 'dim small' }, giver.gameName + (a.secret ? '' : ' \u00B7 ' + a.desc)),
          a.goal ? h('div', { class: 'ach-bar small' }, h('div', { class: 'ach-fill', style: 'width:' + Math.round((prog / a.goal) * 100) + '%' })) : null);
      }
      return h('div', { class: 'shop-card' + (own ? ' owned' : '') + (use ? ' in-use' : '') + (now && now.pack === p.id ? ' trying' : ''), 'data-key': p.id, style: '--rar:' + SH.rarity(p.id).color },
        packArt(p),
        h('div', { class: 'shop-body' },
          h('div', { class: 'shop-name' }, h('b', {}, p.name), rarityTag(p)),
          h('span', { class: 'dim small' }, (KP.THEMES.find((t) => t.id === p.theme) || {}).name + ' theme + ' + (KP.BACKGROUNDS.find((b) => b.id === p.background) || {}).name),
          h('div', { class: 'shop-foot' }, foot),
          h('div', { class: 'shop-foot2' }, use && !(now && now.pack === p.id) ? null : tryBtn(p), h('button', { class: 'btn small', title: 'See its background and theme over the whole window', onclick: () => lookAt(p, 'pack', p.name) }, '⛶ Look'))));
    };
    const group = (title, help, list) => (list.length ? [h('h3', {}, title), help ? h('p', { class: 'set-help' }, help) : null, h('div', { class: 'shop-grid' }, list.map(card))] : []);
    const sorted = KP.PACKS.slice();
    // (K4-Y) The Shop's sections are tabs down its left side (along the top in a narrow window), like Settings. Each
    // says how many of its packs you have. The open one is remembered while the hub is open.
    const SECTIONS = [
      { id: 'box', label: 'Loot Box', count: () => { const n = SH.boxLeft(KP.BOXES[0].id); return n ? n + ' left' : 'empty'; }, body: boxRow },
      { id: 'bread', label: 'For Bread', list: sorted.filter((p) => p.price), title: 'For Bread', help: 'Buy the one you want. Or try your luck with the Loot Box: it costs less, but you don\u2019t choose.' },
      { id: 'loot', label: 'Loot Box only', list: sorted.filter((p) => p.loot), title: 'Only from the Loot Box', help: 'These have no price: they come out of the Loot Box. You can still try them on.' },
      { id: 'won', label: 'Achievements', list: sorted.filter((p) => p.by), title: 'Won with achievements', help: 'These come free the moment you win the achievement.' },
      { id: 'mine', label: 'Yours', list: sorted.filter((p) => SH.owns(p)), title: 'Yours', help: 'Every pack you have. Press Use to put one on.', mine: true, body: mineBody },
    ];
    // (K5-T) Yours: your packs, or just your themes, or just your backgrounds, to put together as you like
    function mineBody() {
      const I = KP.settings.data().interface, T = KP.THEMES.filter((t) => SH.themeOwned(t.id)), B2 = KP.BACKGROUNDS.filter((b) => SH.bgOwned(b.id)), packs = sorted.filter((p) => SH.owns(p));
      const tabs = [['packs', 'Packs', packs.length, KP.PACKS.length], ['themes', 'Themes', T.length, KP.THEMES.length], ['backgrounds', 'Backgrounds', B2.length, KP.BACKGROUNDS.length]];
      const bar = h('div', { class: 'seg mine-tabs', role: 'radiogroup', 'aria-label': 'What to show' }, tabs.map(([id, label, n, all]) => h('button', { class: 'seg-btn', role: 'radio', 'aria-checked': String(mineTab === id), 'data-key': 'mine-' + id, onclick: () => { if (mineTab === id) return; mineTab = id; refresh('mine-' + id); } }, label + ' ' + n + '/' + all)));
      const small = (key, use, theme, art, name, text, put, look) => h('div', { class: 'shop-card owned' + (use ? ' in-use' : ''), 'data-key': key }, art,
        h('div', { class: 'shop-body' }, h('b', {}, name), h('span', { class: 'dim small' }, text),
          h('div', { class: 'shop-foot' }, use ? h('span', { class: 'shop-tag good' }, '✓ In use') : h('button', { class: 'btn', onclick: put }, 'Use'), look)));
      const set = (k, id, name, key) => () => { SH.stopPreview('use'); KP.settings.set('interface.' + k, id); toast(name + ' is on.', 'good'); refresh(key); };
      if (mineTab === 'themes') return [bar, h('p', { class: 'set-help' }, 'Only the theme changes (colours, fonts, music); your background stays' + (I.background === 'theme' ? ', unless it is “Match theme”: then it changes too.' : '.')),
        h('div', { class: 'shop-grid' }, T.map((t) => { const key = 'theme-' + t.id, p = KP.PACKS.find((q) => q.theme === t.id); return small(key, I.theme === t.id, t.id, packArt({ theme: t.id, background: KP.backgroundOf({ theme: t.id, background: I.background }) }), t.name, t.text, set('theme', t.id, t.name, key), p ? h('button', { class: 'btn small', title: 'See it over the whole window', onclick: () => lookAt(p, 'theme', t.name) }, '⛶ Look') : null); }))];
      if (mineTab === 'backgrounds') return [bar, h('p', { class: 'set-help' }, 'Only the moving background changes; your theme stays. It takes its colours from the theme.'),
        h('div', { class: 'shop-grid' }, B2.map((b) => { const key = 'bg-' + b.id, p = KP.PACKS.find((q) => q.background === b.id); return small(key, I.background === b.id, null, h('div', { class: 'shop-art bg-only', 'data-theme': SH.look().theme, 'aria-hidden': 'true' }, bgPicture(b.id, I.theme), b.id === 'none' ? h('span', { class: 'shop-art-title' }, 'No background') : null), b.name, b.text, set('background', b.id, b.name, key), p ? h('button', { class: 'btn small', title: 'See it over the whole window', onclick: () => lookAt(p, 'background', b.name) }, '⛶ Look') : null); }))];
      return [bar, ...group('Yours', 'Every pack you have. Press Use to put one on.', packs)];
    }
    if (!SECTIONS.some((s) => s.id === shopTab)) shopTab = SECTIONS[0].id;
    const shopTabs = () => {
      const cur = SECTIONS.find((s) => s.id === shopTab);
      const count = (s) => (s.count ? s.count() : s.mine ? String(s.list.length) : s.list.filter((p) => SH.owns(p)).length + '/' + s.list.length);
      return h('div', { class: 'shop-layout' },
        h('div', { class: 'shop-nav', role: 'tablist', 'aria-label': 'Shop sections' }, SECTIONS.map((s) => h('button', {
          class: 'subtab' + (s.id === shopTab ? ' active' : ''), role: 'tab', 'aria-selected': String(s.id === shopTab), 'data-key': 'shoptab-' + s.id,
          onclick: () => { if (shopTab === s.id) return; shopTab = s.id; refresh('shoptab-' + s.id); },
        }, h('span', {}, s.label), h('span', { class: 'shop-count' }, count(s))))),
        h('div', { class: 'shop-panel', role: 'tabpanel', 'aria-label': cur.label }, cur.body ? cur.body() : cur.list.length ? group(cur.title, cur.help, cur.list) : [h('h3', {}, cur.title), h('p', { class: 'set-help' }, 'Nothing here yet.')]));
    };
    return h('section', { class: 'panel shop' },
      h('div', { class: 'shop-head' },
        h('div', {}, h('h2', {}, 'Shop'), h('p', { class: 'dim' }, 'Looks for the hub: each pack is a theme and a moving background. Try any of them on first. You own ' + owned + ' of ' + total + '.')),
        h('div', { class: 'bread-box', title: 'Bread: ' + SH.START + ' to start, ' + SH.earned() + ' baked, ' + (SH.START + SH.earned() - bal) + ' spent' }, bread(34), h('div', {}, h('b', {}, String(bal)), h('span', {}, 'Bread')))),
      h('p', { class: 'shop-how' }, 'You start with ' + SH.START + ' Bread. Every achievement you win bakes more: ' + B.plain + ' for most, ' + B.goal + ' for ones you count up to, ' + B.secret + ' for secret ones. Achievements you already have count too.'),
      previewBar(),
      shopTabs(),
      KP.store.dev ? h('div', { class: 'btn-row' }, h('button', { class: 'btn', onclick: () => { SH.devBread(500); refresh(); } }, 'Dev: +500 Bread'), h('button', { class: 'btn', onclick: () => { SH.devUnlockAll(); refresh(); } }, 'Dev: unlock every pack')) : null);
  }

  function settingsView() {
    return h('section', { class: 'panel' },
      h('h2', {}, 'Settings'),
      KP.settingsUI.build({ inGame: false }));
  }

  /* ---------- favourites (K6-S) ---------- */
  // A star on every game card. Your favourites come first in their tab, under "Favourites". Click the star, press the
  // favourite key (F) on the game you are on or pointing at, or X on a controller.
  const favList = () => { const ui = KP.store.data.ui; if (!Array.isArray(ui.favs)) ui.favs = []; return ui.favs; };
  const isFav = (id) => favList().includes(id);
  function toggleFav(id) {
    const def = KP.games.byId[id]; if (!def) return false;
    const l = favList(), i = l.indexOf(id), on = i < 0, el = document.activeElement, here = el && el.closest && el.closest('[data-key="game-' + id + '"]');
    if (on) l.push(id); else l.splice(i, 1);
    KP.store.saveSoon();
    toast(on ? '\u2605 ' + def.name + ' is a favourite now' : def.name + ' is no longer a favourite', on ? 'good' : '', 1800);
    if (current === KP.find.tabOf(def)) {
      refresh('game-' + id); // (the card stays where it was on the screen; the others move around it)
      if (here) { const star = view.querySelector('[data-key="game-' + id + '"] .card-fav'); if (star) star.focus({ preventScroll: true }); }
    }
    return on;
  }
  // the key: the game you are on, or the one under the mouse
  function favKey() {
    const el = document.activeElement, wrap = (el && el.closest && el.closest('.card-wrap')) || view.querySelector('.card-wrap:hover');
    const id = wrap && wrap.dataset.key && wrap.dataset.key.slice(5);
    if (id && KP.games.byId[id]) toggleFav(id); else if (view.querySelector('.card-fav')) toast('Point at a game first, then press ' + favName() + '.', '', 1800);
  }
  const favName = () => { const k = KP.input.keysFor('fav', 'global').filter(Boolean)[0]; return k ? KP.input.codeName(k) : 'the star'; };
  KP.favs = { list: () => favList().slice(), has: isFav, toggle: toggleFav, key: favKey };

  // (K9-Z) What the Games and Applications tabs show: the search words (kept until you leave the hub), and the genre,
  // type and sort (kept in your save, in ui.find).
  const typed = { games: '', apps: '' };
  function findOpts(tab) {
    const ui = KP.store.data.ui, f = (ui.find && ui.find[tab]) || {};
    return { q: typed[tab] || '', genre: typeof f.genre === 'string' ? f.genre : '', type: tab === 'games' && typeof f.type === 'string' ? f.type : 'all', sort: typeof f.sort === 'string' ? f.sort : 'az' };
  }
  function setFind(tab, key, v) {
    const ui = KP.store.data.ui;
    if (!ui.find || typeof ui.find !== 'object') ui.find = {};
    ui.find[tab] = Object.assign({}, ui.find[tab], { [key]: v });
    KP.store.saveSoon();
  }

  function gamesView(tab) {
    const info = INFO[tab] || INFO.games, F = KP.find;
    const all = KP.games.list.filter((g) => F.tabOf(g) === tab);
    const genres = F.genresIn(all);
    const o = findOpts(tab);
    if (o.genre && !genres.includes(o.genre)) o.genre = '';
    let shown = [];
    const body = h('div', { class: 'find-results' });
    // (K4-X) "Random": starts one of the games showing right now (when there is more than one to pick from)
    const lucky = h('button', { class: 'btn primary random-game', 'data-sound': 'open',
      onclick: () => {
        let pick = shown.filter((g) => g.id !== lastRandom[tab]); if (!pick.length) pick = shown;
        const g = pick[Math.floor(Math.random() * pick.length)]; if (!g) return;
        lastRandom[tab] = g.id; toast('\uD83C\uDFB2 ' + g.name + '!', 'good'); KP.host.start(g.id);
      } }, KP.pixelIcon(KP.ICONS.dice.rows, KP.ICONS.dice.palette, 18), h('span', {}, 'Random ' + info.what));

    function draw() {
      shown = F.sort(F.filter(all, o), o.sort, KP.store.data.stats.perGame, KP.games.list);
      const favs = shown.filter((g) => isFav(g.id)), rest = shown.filter((g) => !isFav(g.id));
      lucky.hidden = shown.length < 2;
      lucky.title = 'Starts one of these ' + shown.length + ' ' + info.what + 's, picked at random';
      count.textContent = all.length ? (shown.length === all.length ? all.length + ' ' + info.what + (all.length === 1 ? '' : 's') : shown.length + ' of ' + all.length + ' showing') : '';
      body.replaceChildren(...[
        favs.length ? [h('h3', { class: 'fav-head' }, '\u2605 Favourites'), h('div', { class: 'grid' }, favs.map(card)), rest.length ? h('h3', { class: 'fav-head' }, 'Everything else') : null] : null,
        rest.length ? h('div', { class: 'grid' }, rest.map(card)) : null,
        !all.length ? h('div', { class: 'empty' }, KP.pixelIcon(KP.ICONS[info.icon].rows, null, 48), h('p', {}, info.empty))
          : !shown.length ? h('div', { class: 'empty find-none' }, h('p', {}, 'No ' + info.what + 's match.'), h('button', { class: 'btn', onclick: () => { o.q = ''; typed[tab] = ''; o.genre = ''; o.type = 'all'; setFind(tab, 'genre', ''); setFind(tab, 'type', 'all'); field.value = ''; for (const s of [gSel, tSeg]) if (s) s.sync(); draw(); } }, 'Show them all')) : null,
      ].flat().filter(Boolean));
    }

    const count = h('span', { class: 'find-count dim', role: 'status' });
    const field = h('input', { type: 'search', class: 'ask-field find-search', placeholder: 'Search ' + info.what + 's', 'aria-label': 'Search ' + info.what + 's', autocomplete: 'off', spellcheck: 'false', maxlength: '60', value: o.q });
    field.addEventListener('input', () => { o.q = typed[tab] = field.value; draw(); });
    field.addEventListener('keydown', (e) => { if (e.key === 'Escape' && field.value) { field.value = ''; o.q = typed[tab] = ''; draw(); e.preventDefault(); e.stopPropagation(); } else if (e.key !== 'Escape') e.stopPropagation(); });
    const select = (label, key, items, cur) => {
      const s = h('select', { class: 'select find-' + key, 'aria-label': label, title: label }, items.map(([v, t]) => h('option', { value: v }, t)));
      s.value = cur;
      s.addEventListener('change', () => { o[key] = s.value; setFind(tab, key, s.value); draw(); });
      s.sync = () => { s.value = o[key]; };
      return s;
    };
    const gSel = genres.length > 1 ? select('Genre', 'genre', [['', 'All genres']].concat(genres.map((g) => [g, g])), o.genre) : null;
    let tSeg = null;
    if (tab === 'games') {
      tSeg = h('div', { class: 'seg find-type', role: 'radiogroup', 'aria-label': 'Type' });
      tSeg.sync = () => tSeg.replaceChildren(...F.TYPES.map((t) => h('button', { class: 'seg-btn', role: 'radio', 'aria-checked': String(o.type === t.id), 'data-sound': 'toggle',
        title: t.id === 'mini' ? 'Quick games you play in one sitting' : t.id === 'progressive' ? 'Games that remember your progress' : 'Every game',
        onclick: () => { o.type = t.id; setFind(tab, 'type', t.id); tSeg.sync(); draw(); } }, t.label)));
      tSeg.sync();
    }
    const sSel = select('Sort by', 'sort', F.SORTS.map((s) => [s.id, s.label]), o.sort);
    const bar = all.length ? h('div', { class: 'find-bar' }, field, gSel, tSeg, h('label', { class: 'find-sort' }, h('span', { class: 'dim' }, 'Sort'), sSel), count) : null;
    draw();
    return h('section', { class: 'panel' },
      h('div', { class: 'games-head' }, h('div', {}, h('h2', {}, info.title), h('p', { class: 'dim' }, info.text)), all.length > 1 ? lucky : null),
      bar, body);
  }

  function card(def) {
    const st = KP.store.data.stats.perGame[def.id];
    let meta = '';
    if (def.kind === 'progressive' && typeof def.progress === 'function') {
      try { meta = String(def.progress(KP.store.game(def.id)) || ''); } catch (e) { console.error('[KP] progress() failed for', def.id, e); }
    }
    if (!meta && st && st.plays) meta = 'Played ' + st.plays + '×' + (st.best !== null ? ' · Best ' + st.best : '');
    if (!meta) meta = 'New!';
    const tags = KP.find.genresOf(def).map(KP.find.tagOf).concat(def.kind === 'mini' ? ['Quick'] : def.kind === 'progressive' ? ['Progress'] : []); // (K9-Z)
    const icon = def.icon && Array.isArray(def.icon.rows)
      ? KP.pixelIcon(def.icon.rows, def.icon.palette, 56)
      : h('span', { class: 'card-letter' }, def.name.trim()[0].toUpperCase());
    const card = h('button', { class: 'card', 'data-sound': 'open', onclick: () => KP.host.start(def.id), title: 'Play ' + def.name },
      h('div', { class: 'card-icon' }, icon),
      h('div', { class: 'card-body' },
        h('h3', {}, def.name),
        h('p', {}, def.description),
        h('span', { class: 'card-tags' }, tags.map((t) => h('span', { class: 'card-tag' }, t))),
        h('span', { class: 'card-meta' }, meta)),
      h('span', { class: 'card-play' }, 'Play ▶'));
    // a "? How to play" button on the card opens How to play, and the star makes it a favourite (K6-S) (separate buttons, not inside the card)
    const fav = isFav(def.id), who = fav ? 'Remove ' + def.name + ' from your favourites' : 'Make ' + def.name + ' a favourite';
    if (fav) card.classList.add('is-fav');
    return h('div', { class: 'card-wrap', 'data-key': 'game-' + def.id }, card,
      def.howTo ? h('button', { class: 'card-help', title: 'How to play ' + def.name, 'aria-label': 'How to play ' + def.name, onclick: () => KP.showHowTo(def) }, h('span', { class: 'pad-key y' }), '? How to play') : null,
      h('button', { class: 'card-fav' + (fav ? ' on' : ''), 'aria-pressed': String(fav), title: who + ' (' + favName() + ')', 'aria-label': who, onclick: () => toggleFav(def.id) }, h('span', { class: 'pad-key x' }), fav ? '\u2605' : '\u2606'));
  }

  /* ---------- library (separate games, each in its own folder) ---------- */

  const TYPE_LABEL = { html: 'Browser game', exe: 'Windows program', other: 'Files' };

  function libraryView() {
    const list = KP.library.list;
    const errs = KP.library.errors;
    return h('section', { class: 'panel' },
      h('h2', {}, 'Library'),
      h('p', { class: 'dim' }, 'Games made outside Kingdom Projects. Each one keeps its own folder. Browser games open in their own window; everything can be downloaded as a .zip.'),
      errs.length ? h('p', { class: 'lib-warn' }, errs.length + ' library card(s) could not load: ' + errs.join('; ')) : null,
      list.length
        ? h('div', { class: 'grid' }, list.map(libCard))
        : h('div', { class: 'empty' }, KP.pixelIcon(KP.ICONS.book.rows, null, 48),
            h('p', {}, 'No games here yet. To add one, give Claude the folder the game is in: it copies the game into library/, makes a .zip for downloading and writes its card (tools/add-game.mjs).')));
  }

  // The game's own logo (a banner), when it has one.
  function libLogo(def, cls) {
    return h('div', { class: 'lib-logo ' + (cls || ''), style: 'background:' + (def.logoBg || def.color) },
      h('img', { src: KP.libraryUrl(def, def.logo), alt: def.name + ' logo', loading: 'lazy', draggable: 'false' }));
  }

  function libIcon(def, size) {
    return h('span', { class: 'card-letter lib-letter', style: 'background:' + def.color + ';width:' + size + 'px;height:' + size + 'px' }, def.name.trim()[0].toUpperCase());
  }

  function libCard(def) {
    const meta = [TYPE_LABEL[def.type], def.versions.length > 1 ? def.versions.length + ' versions' : '', KP.formatSize(def.size)].filter(Boolean).join(' · ');
    return h('button', { class: 'card' + (def.logo ? ' has-logo' : ''), 'data-sound': 'open', onclick: () => libDetails(def), title: def.name + ': details, Play and Download' },
      def.logo ? libLogo(def, 'lib-logo-card') : h('div', { class: 'card-icon' }, libIcon(def, 56)),
      h('div', { class: 'card-body' },
        h('h3', {}, def.name),
        h('p', {}, def.description || 'No description yet.'),
        h('span', { class: 'card-meta' }, meta)),
      h('span', { class: 'card-play' }, 'Open ▶'));
  }

  function libDetails(base) {
    const sect = (title, lines) => (lines.length ? [h('h3', {}, title), ...lines.map((l) => h('p', {}, l))] : []);
    const ui = KP.store.data.ui;
    // the version you picked last time (a game with one version has none to pick)
    let def = KP.libraryVersion(base, (ui.libVersion || {})[base.id]);
    const parts = h('div', { class: 'lib-ver-parts' });
    const many = base.versions.length > 1;
    const picker = many ? h('div', { class: 'seg lib-versions', role: 'radiogroup', 'aria-label': 'Version' }) : null;
    function draw() {
      if (picker) picker.replaceChildren(...base.versions.map((v) => h('button', {
        class: 'seg-btn', role: 'radio', 'aria-checked': String(v.id === def.versionId), 'data-sound': 'toggle',
        title: v.id === base.defaultVersion ? 'The newest version' : '',
        onclick: () => { def = KP.libraryVersion(base, v.id); (ui.libVersion || (ui.libVersion = {}))[base.id] = v.id; KP.store.saveSoon(); draw(); },
      }, v.name + (v.id === base.defaultVersion ? ' (newest)' : ''))));
      const facts = [
        ['Type', TYPE_LABEL[def.type]],
        ['Made by', def.author],
        ['Version', def.version],
        ['Added', def.added],
        ['Size', def.size ? KP.formatSize(def.size) + (def.files ? ' · ' + def.files + (def.files === 1 ? ' file' : ' files') : '') : ''],
      ].filter((f) => f[1]);
      parts.replaceChildren(...[
        def.launcher ? h('div', { class: 'lib-launch' },
          h('b', {}, 'Runs best from its launcher'),
          h('p', {}, 'Double-click ', h('code', {}, 'library\\' + def.id + '\\' + def.launcher), ' in the Kingdom Projects folder. It uses your strongest graphics card and a clean browser window. Saves made there are kept apart from saves made with Play below' + (many ? ', and apart from the other versions\u2019 saves.' : '.')),
          h('button', { class: 'btn', onclick: () => copyLauncher(def) }, 'Copy its path')) : null,
        def.type === 'exe' ? h('p', { class: 'dim' }, 'This is a Windows program, so it cannot run inside this window. Download the .zip, unzip it' + (def.run ? ', then open ' + def.run : '') + '.') : null,
        def.needsServer ? h('p', { class: 'dim' }, 'This game was made with a game engine that needs a small web server to run, so it cannot start straight from this window. Download the .zip to play it.') : null,
        facts.length ? h('dl', { class: 'lib-facts' }, ...facts.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])) : null,
      ].filter(Boolean)); // (replaceChildren would print a null as the word "null")
    }
    draw();
    const body = h('div', { class: 'lib-details' },
      base.logo ? libLogo(base, 'lib-logo-big') : null,
      h('div', { class: 'lib-head' }, base.logo ? null : libIcon(base, 64), h('p', {}, base.description || 'No description yet.')),
      many ? h('div', { class: 'lib-ver-row' }, h('b', {}, 'Version'), picker) : null,
      ...sect('About', base.about),
      ...sect('How to play', base.howToPlay),
      ...sect('Controls', base.controls),
      parts);
    const buttons = [];
    // (these two keep the window open: you may want to read on, or press the other button too). They use the
    // version picked right now.
    if (def.download) buttons.push({ label: 'Download .zip', onClick: () => { download(def); return false; } });
    if (def.type === 'html' && def.play && !def.needsServer) buttons.push({ label: 'Play ▶', kind: 'primary', onClick: () => { play(def); return false; } });
    buttons.push({ label: 'Close' });
    modal({ title: base.name, body, wide: true, buttons });
  }

  // One window per game: pressing Play again just brings it to the front (instead of restarting it).
  const gameWindows = {};
  function play(def) {
    const key = def.id + (def.versionId ? '-' + def.versionId : ''), label = def.name + (def.versionId ? ' ' + def.version : '');
    const open = gameWindows[key];
    if (open && !open.closed) { open.focus(); toast(label + ' is already open.'); return; }
    const w = window.open(KP.libraryUrl(def, def.play), 'kp-lib-' + key);
    if (!w) { toast('The game window was blocked. Allow pop-ups for Kingdom Projects and try again.', 'warn', 6000); return; }
    gameWindows[key] = w;
    toast('Opening ' + label + ' in its own window…');
    KP.achievements.unlock(KP.achievements.HUB, 'librarian'); // (K3-W)
  }

  // The launcher's full path on this computer (when the hub runs from a file), for pasting into File Explorer.
  function copyLauncher(def) {
    let p = 'library\\' + def.id + '\\' + def.launcher;
    if (location.protocol === 'file:') p = decodeURIComponent(location.pathname.replace(/^\/+/, '').replace(/[^/]*$/, '')).replace(/\//g, '\\') + p;
    const done = () => toast('Copied: ' + p + ' · paste it into File Explorer\u2019s address bar', 'good', 6000);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(p).then(done, () => toast(p, '', 8000));
    else toast(p, '', 8000);
  }

  function download(def) {
    const a = h('a', { href: KP.libraryUrl(def, def.download), download: def.download.split('/').pop() });
    document.body.append(a); a.click(); a.remove();
    toast('Downloading ' + def.download.split('/').pop() + (def.size ? ' (' + KP.formatSize(def.size) + ' unzipped)' : ''));
  }

  /* ---------- modals ---------- */

  const modals = [];

  function modal(o) {
    const root = document.getElementById('modal-root');
    const box = h('div', { class: 'modal panel' + (o.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title });
    const back = h('div', { class: 'modal-back' }, box);
    const m = { el: box, close };
    function close(value) {
      const i = modals.indexOf(m);
      if (i < 0) return;
      modals.splice(i, 1);
      back.remove();
      if (o.onClose) o.onClose(value);
    }
    const buttons = (o.buttons || []).map((b) => h('button', {
      class: 'btn ' + (b.kind || ''),
      onclick: () => { const r = b.onClick ? b.onClick() : undefined; if (r !== false) close(b.value); },
    }, b.label));
    box.append(
      h('div', { class: 'modal-head' },
        h('h2', {}, o.title),
        h('button', { class: 'icon-btn', 'aria-label': 'Close', title: 'Close (Esc)', 'data-sound': 'back', onclick: () => close(undefined) }, '✕')),
      h('div', { class: 'modal-body' }, o.body),
      ...(buttons.length ? [h('div', { class: 'modal-foot' }, buttons)] : [])); // (K5-Z: append(null) wrote the word null)
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(undefined); });
    root.append(back);
    modals.push(m);
    setTimeout(() => { const f = box.querySelector('.modal-foot .btn') || box.querySelector('button'); if (f) f.focus(); }, 0);
    return m;
  }

  function confirm(title, text, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      modal({
        title,
        body: h('p', {}, text),
        buttons: [
          { label: opts.cancelLabel || 'Cancel', value: false },
          { label: opts.okLabel || 'OK', kind: opts.danger ? 'danger' : 'primary', value: true },
        ],
        onClose: (v) => resolve(v === true),
      });
    });
  }

  function alert(title, text) {
    return new Promise((resolve) => modal({ title, body: h('p', {}, text), buttons: [{ label: 'OK', kind: 'primary' }], onClose: () => resolve() }));
  }

  // (K5-Y) Ask for a line of text. o: { label, okLabel, secret, check(value) -> '' or why it is not right }. Gives the text,
  // or null when it was closed. A wrong answer says why and leaves the window open.
  function ask(title, text, o) {
    o = o || {};
    return new Promise((resolve) => {
      const field = h('input', { type: o.secret ? 'password' : 'text', class: 'ask-field', 'aria-label': o.label || title, autocomplete: 'off', spellcheck: 'false', maxlength: '40' });
      const why = h('p', { class: 'ask-why', role: 'alert' });
      const tryIt = () => {
        const bad = o.check ? o.check(field.value) : '';
        if (!bad) return true;
        why.textContent = bad; field.value = ''; field.focus();
        return false;
      };
      const m = modal({
        title,
        body: h('div', {}, h('p', {}, text), field, why),
        buttons: [{ label: 'Cancel', value: false }, { label: o.okLabel || 'OK', kind: 'primary', value: true, onClick: tryIt }],
        onClose: (v) => resolve(v === true ? field.value : null),
      });
      field.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); if (tryIt()) m.close(true); }
        if (e.key !== 'Escape') e.stopPropagation(); // (typing is only typing: nothing in the hub listens in)
      });
      field.addEventListener('input', () => { why.textContent = ''; });
      setTimeout(() => field.focus(), 30);
    });
  }

  // (K6-D) Keys on the screen, for a controller: types into a field. onClose runs when it is closed.
  function keys(field, onClose) {
    const out = h('output', { class: 'keys-out' }), show = () => { out.textContent = (field.type === 'password' ? '•'.repeat(field.value.length) : field.value) || ' '; };
    const put = (v) => { field.value = v.slice(0, field.maxLength > 0 ? field.maxLength : 80); field.dispatchEvent(new Event('input', { bubbles: true })); show(); };
    const key = (c) => h('button', { class: 'btn key-cap', onclick: () => put(field.value + c) }, c === ' ' ? 'Space' : c);
    const row = (s) => h('div', { class: 'keys-row' }, [...s].map(key));
    show();
    modal({ title: field.getAttribute('aria-label') || 'Type', onClose, buttons: [{ label: 'Done', kind: 'primary' }],
      body: h('div', { class: 'keys' }, out, row('1234567890'), row('QWERTYUIOP'), row('ASDFGHJKL'), row('ZXCVBNM-'),
        h('div', { class: 'keys-row' }, key(' '), h('button', { class: 'btn', onclick: () => put(field.value.slice(0, -1)) }, '⌫ Back'), h('button', { class: 'btn', onclick: () => put('') }, 'Clear'))) });
  }

  const modalOpen = () => modals.length > 0;

  /* ---------- toasts ---------- */

  function toast(text, kind, ms) {
    const el = h('div', { class: 'toast ' + (kind || ''), role: 'status' }, text);
    document.getElementById('toasts').append(el);
    setTimeout(() => el.remove(), ms || 3200);
  }

  /* ---------- init ---------- */

  function init() {
    const app = document.getElementById('app');
    const crown = KP.ICONS.crown;
    nav = h('nav', { class: 'tabs', role: 'tablist' }, TABS.map((t) =>
      h('button', { class: 'tab', role: 'tab', 'data-tab': t.id, 'aria-selected': 'false', onclick: () => showTab(t.id) },
        KP.pixelIcon(KP.ICONS[t.icon].rows, null, 20), h('span', {}, t.label), t.id === 'updates' ? h('span', { class: 'tab-new', hidden: true, title: 'New updates' }) : null)));
    // (K4-I) your Bread, always showing, just above the Settings tab (click it for the Shop)
    const setTab = [...nav.children].find((b) => b.dataset.tab === 'settings');
    breadPill = h('span', { class: 'tab-bread', role: 'link', tabindex: '0', title: 'Your Bread (open the Shop)', onclick: (e) => { e.stopPropagation(); showTab('shop'); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); showTab('shop'); } } });
    if (setTab) setTab.append(breadPill);
    updateBread();
    view = h('main', { class: 'view', id: 'view' });
    app.append(
      h('header', { class: 'top' },
        h('div', { class: 'brand' },
          KP.pixelIcon(crown.rows, crown.palette, 64),
          h('div', {},
            h('h1', { class: 'title' }, 'Kingdom Projects'),
            h('p', { class: 'tagline' }, 'A kingdom of little games')),
          KP.store.dev ? h('span', { class: 'dev-badge', title: 'Dev Mode is on (Settings › Dev Mode). You are on the Dev save.' }, 'DEV MODE') : null)),
      nav,
      view,
      h('footer', { class: 'foot' },
        h('span', {}, 'Kingdom Projects ' + KP.VERSION),
        bgKey = h('button', { class: 'foot-btn', title: 'Hide the hub and look at the background', onclick: lookNow }),
        h('span', {}, 'Offline')));
    const nameKey = () => { const k = KP.input.keysFor('showBg', 'global').filter(Boolean)[0]; bgKey.textContent = (k && !document.documentElement.classList.contains('touched') ? KP.input.codeName(k) + ' · ' : '') + 'Show the background'; };
    nameKey(); KP.on('settings', nameKey);
    document.addEventListener('keydown', (e) => {
      const t = e.target, typing = t && t.closest && t.closest('input:not([type=range]), textarea, select, [contenteditable]');
      if (e.repeat || typing || e.ctrlKey || e.altKey || e.metaKey || KP.input.capturing() || !KP.input.keysFor('showBg', 'global').includes(e.code)) return;
      if (!KP.host.current && !modalOpen()) { e.preventDefault(); lookNow(); }
    });

    // Close the top modal with Esc (runs before the game's pause key handler).
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && modals.length && !KP.input.capturing()) {
        e.preventDefault();
        e.stopPropagation();
        modals[modals.length - 1].close(undefined);
      }
    });

    document.addEventListener('keydown', (e) => { // (K6-S) the favourite key
      const t = e.target, typing = t && t.closest && t.closest('input:not([type=range]), textarea, select, [contenteditable]');
      if (e.repeat || typing || e.ctrlKey || e.altKey || e.metaKey || KP.input.capturing() || !KP.input.keysFor('fav', 'global').includes(e.code)) return;
      if (!KP.host.current && !modalOpen() && (current === 'games' || current === 'apps')) { e.preventDefault(); favKey(); }
    });

    // Button sounds for every button, in one place.
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b && !b.disabled) KP.audio.ui(b.dataset.sound || 'click');
    });
    document.addEventListener('pointerover', (e) => {
      const b = e.target.closest('button');
      if (b && !b.disabled && !(e.relatedTarget && b.contains(e.relatedTarget))) KP.audio.ui('hover');
    });

    // Library games opened from here share this browser's storage. If one of them wipes or changes the
    // Kingdom Projects save while this window is open, put our save straight back.
    // (K4-J) Two Kingdom Projects windows used to fight: each put its own save back whenever the other saved, forever,
    // with a message each time. Now a save written by another Kingdom Projects window is taken in (no fight), and
    // each message shows only once.
    let warnedTwin = false, warnedPut = false;
    const warnTwin = () => { if (!warnedTwin) { warnedTwin = true; toast('Kingdom Projects is open in another window too. They share one save, so play in one window at a time.', 'warn', 8000); } };
    // (K4-J) both windows say so: a new window says hello, any open one answers, and each shows the message once
    const PRESENCE = 'kingdomProjects.presence', me = Math.random().toString(36).slice(2);
    const announce = (kind) => { try { localStorage.setItem(PRESENCE, JSON.stringify({ id: me, kind, t: Date.now() })); } catch (err) { /* no storage */ } };
    announce('hello');
    window.addEventListener('storage', (e) => {
      if (e.key !== PRESENCE || !e.newValue) return;
      let p = null; try { p = JSON.parse(e.newValue); } catch (err) { return; }
      if (!p || p.id === me) return;
      if (p.kind === 'hello') announce('here');
      warnTwin();
    });
    window.addEventListener('storage', (e) => {
      const key = KP.store.dev ? KP.store.DEV_KEY : KP.store.KEY;
      if (!KP.store.data || (e.key !== null && e.key !== key)) return;
      if (e.key !== null && e.newValue === JSON.stringify(KP.store.data)) return;
      let other = null;
      try { other = e.newValue ? JSON.parse(e.newValue) : null; } catch (err) { other = null; }
      if (other && typeof other === 'object' && Number.isFinite(other.version) && other.savedAt > 0 && other.games && typeof other.games === 'object') {
        KP.store.load(); updateBread();
        if (current && current !== 'settings') refresh();
        warnTwin();
        return;
      }
      // something else (a Library game) wiped or broke it: put ours back
      KP.store.save();
      if (!warnedPut) { warnedPut = true; toast('Another window changed the Kingdom Projects save, so it was put back.', 'warn', 6000); }
    });

    for (const ev of ['shop', 'achievement', 'game:exit']) KP.on(ev, updateBread);
    // (K4-R) the save was swapped (reset, import, restore): the Bread at the top and the Shop both show the new amount
    KP.on('save:replaced', () => { updateBread(); newBadge(); if (current === 'shop') refresh(); });
    KP.on('games:changed', () => { if (current && current !== 'settings') refresh(); });
    KP.on('game:exit', () => { if (current !== 'settings') refresh(); });
    KP.on('achievement', () => { if (current === 'achievements' || current === 'shop') refresh(); });
    KP.on('shop', () => { if (current === 'shop') refresh(); });

    showTab(KP.store.data.ui.lastTab);
  }

  const closeAll = () => { while (modals.length) modals[modals.length - 1].close(undefined); }; // (K9-Z)
  KP.ui = { init, showTab, refresh, keepScroll, modal, confirm, alert, ask, keys, toast, modalOpen, closeAll, get tab() { return current; } };
})(globalThis.KP);
