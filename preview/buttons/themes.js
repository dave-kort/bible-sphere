// Themes: the topics of The New Topical Text Book (1897) under William Evans's ten headings, with four shelves of our own for topics that aren't
// doctrine. Which heading a topic sits under is our own sorting, and the pages below say so. Everything is in this file, themes.json and the few
// lines in app.js marked "themes". Only topic names and references come from that book; every verse shown is the site's own Berean text.
const CSS = `
#sTabs{overflow-x:auto;scrollbar-width:none}
#sTabs button{flex:none;white-space:nowrap}
.lb.th.tp{font-size:14px;width:130px;margin-left:-65px;color:#e2d8c3}
.lb.th.tp small{font-size:11.5px;margin-top:1px}
.tops{display:flex;flex-wrap:wrap;gap:6px}
.tops .tag{height:auto;min-height:38px;padding:5px 12px;text-align:left}
.own{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:99px;border:1px solid var(--line);font-size:12px;color:var(--mute);white-space:nowrap}
.tv{display:block;width:calc(100% + 20px);margin:0 -10px;padding:9px 10px;border-radius:10px;text-align:left;font:500 17px/1.45 var(--serif);color:#e6dfcf}
@media (hover:hover) and (pointer:fine){.tv:hover{background:rgba(255,255,255,.06)}}
.tv .rf{display:block;margin-bottom:2px;font:600 13px/1.3 var(--sans)}`;
const BOOK = 'The New Topical Text Book (1897)';

export function init(App, { load, labels }) {
  const { N, T, esc, ref, bColor, vb } = App, $ = s => document.querySelector(s);
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const num = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  let M = null, V = [], under = [], long = null, byName = [], unlisted = [];
  let tab = '', head = -1, topic = -1, filter = '', all = false;

  function ready(t) {                                                    // once, when themes.json has arrived
    M = t; V = t.topics.map(() => []); long = new Set(t.long);
    for (let i = 0; i < N; i++) { for (const n of t.of[i]) V[n].push(i); if (!t.of[i].length && T[i]) unlisted.push(i); }
    const key = n => t.topics[n].t.replace(/^The /, '').toLowerCase();
    byName = t.topics.map((_, n) => n).sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
    under = t.names.map((_, h) => byName.filter(n => t.topics[n].h === h));
    t.verses = V;
  }
  const get = quiet => load(quiet);
  const name = n => M.topics[n].t, own = h => M.ours[h] ? '<span class="own">our own shelf</span>' : '';

  // ---------- on the sphere ----------
  // a verse the book doesn't list is still there, only dimmer
  let base = null;
  App.on('layoutStart', to => {
    if (!M || (to !== 'theme') === !base) return;
    const { col, changed } = labels;
    if (to === 'theme') { base = col.slice(); for (let i = 0; i < N; i++) if (!M.of[i].length) for (let q = 0; q < 3; q++) col[i * 3 + q] *= 0.38; }
    else { col.set(base); base = null; }
    changed();
  });
  App.topicTip = i => { const o = M?.of[i]; return !M ? '' : !o.length ? 'not in the topic book' : o.slice(0, 2).map(n => esc(name(n))).join(', ') + (o.length > 2 ? ` and ${o.length - 2} more` : ''); };
  const place = ([lo, la]) => [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)];
  // the room a two-part label takes, so names sit as close as they can without touching
  const room = (a, b, ca, cb, max) => { const lines = (s, c) => Math.ceil(s.length * c / max); return [Math.min(max, Math.max(a.length * ca, b.length * cb)) + 10, lines(a, ca) * (ca > 8 ? 19 : 16) + lines(b, cb) * 15 + 6]; };
  // heading names from afar; a topic's name once its patch is wide enough on screen to hold it
  App.themeLabels = ({ pool, set, free, proj, cp, cd, W, H, fov, op }) => {
    let k = 0; M._ord ||= M.names.map((_, h) => h).sort((a, b) => M.count[b] - M.count[a]); M._at ||= M.topics.map(t => place(t.c));
    if (op > 0) for (const h of M._ord) {
      const [x0, y0, z0] = place(M.center[h]), f = x0 * cp.x + y0 * cp.y + z0 * cp.z; if (f < 1.08 || k >= pool.length) continue;
      const [x, y] = proj(x0 * 1.02, y0 * 1.02, z0 * 1.02); const sub = num(M.count[h], 'verse') + (M.ours[h] && h < M.names.length - 1 ? ' · our shelf' : ''), [w, tall] = room(M.names[h], sub, 8.6, 6.4, 150);
      if (x < w / 2 || x > W - w / 2 || y < 20 || y > H - 30 || !free(x - w / 2, y - 12, w, tall)) continue;
      const el = pool[k++]; el.classList.remove('tp');
      set(el, 'k' + h, x, y - 12, op * Math.min(1, (f - 1.08) * 5), null, `${esc(M.names[h])}<small>${sub}</small>`);
    }
    const px = H / 2 / Math.tan(fov / 2) / Math.max(0.05, cd - 1), cand = [], near = Math.max(0, Math.min(1, (2.2 - cd) / 0.35));   // from afar only the headings
    if (near) M.topics.forEach((t, n) => {
      const wide = 4 * Math.sqrt(t.p / N) * px; if (wide < 60) return;
      const [x0, y0, z0] = M._at[n]; if (x0 * cp.x + y0 * cp.y + z0 * cp.z < 1.02) return;
      const [x, y] = proj(x0 * 1.01, y0 * 1.01, z0 * 1.01); if (x < 30 || x > W - 30 || y < 40 || y > H - 40) return;
      cand.push([wide, n, x, y]);
    });
    cand.sort((a, b) => b[0] - a[0]);
    for (const [wide, n, x, y] of cand) {
      if (k >= pool.length) break; const sub = num(V[n].length, 'verse'), [w, tall] = room(name(n), sub, 7.4, 6.2, 130); if (x < w / 2 || x > W - w / 2 || !free(x - w / 2, y - 10, w, tall)) continue;
      const el = pool[k++]; el.classList.add('tp');
      set(el, 't' + n, x, y - 10, near * Math.min(1, (wide - 60) / 25), null, `${esc(name(n))}<small>${sub}</small>`);
    }
    return k;
  };
  function light(n) { const t = M.topics[n]; App.setFocus({ key: 'topic', set: V[n], label: `<b>${esc(t.t)}</b> · ${esc(M.names[t.h])} · ${num(V[n].length, 'verse')}` }); }
  App.on('openTopic', async n => { try { await get(true); } catch (e) { App.toast('Could not load the topics'); return; } if (!M.topics[n]) return; topic = n; head = M.topics[n].h; all = false; light(n); App.openSide('explore', { tab: 'topics' }); });

  // ---------- in a verse's study notes ----------
  const inside = i => {
    const o = [...M.of[i]].sort((a, b) => byName.indexOf(a) - byName.indexOf(b));
    if (!T[i]) return '';
    if (!o.length) return `<div class="sec"><span><b>Topics</b></span></div><div class="empty">${BOOK} doesn’t list this verse.</div>`;
    return `<div class="sec"><span><b>Topics</b> · ${o.length}${long.has(i) ? ' · listed as part of a longer passage' : ''}</span></div><div class="tops">${o.map(n => `<button class="tag" data-topic="${n}">${esc(name(n))} <i>${V[n].length}</i></button>`).join('')}</div>`;
  };
  App.topicsHtml = i => {
    if (!M) get(true).then(() => { const b = $('#rTopics'); if (b && App.sel === i) b.innerHTML = inside(i); }).catch(() => {});
    return `<div id="rTopics">${M ? inside(i) : ''}</div>`;
  };
  $('#reader').addEventListener('click', e => { const t = e.target.closest('[data-topic]'); if (t) App.emit('openTopic', +t.dataset.topic); });

  // ---------- in search ----------
  App.topicSearch = q => {
    const s = q.trim().toLowerCase(); if (s.length < 3 || /\d/.test(s)) return '';
    if (!M) { const box = $('#q'); get(true).then(() => { if (box && box.value.trim().toLowerCase() === s) box.dispatchEvent(new Event('input', { bubbles: true })); }).catch(() => {}); return ''; }
    const hit = byName.filter(n => name(n).toLowerCase().split(/[^a-z’'-]+/).some((_, k, w) => w.slice(k).join(' ').startsWith(s))).sort((a, b) => (name(b).toLowerCase() === s) - (name(a).toLowerCase() === s) || V[b].length - V[a].length);
    return hit.slice(0, 3).map(n => `<button class="ri go" data-topic="${n}"><span>Topic · ${num(V[n].length, 'verse')}</span>${esc(name(n))}</button>`).join('');
  };

  // ---------- in Explore ----------
  const TABS = [['people', 'People'], ['places', 'Places'], ['topics', 'Topics'], ['quotes', 'Old in the New']];
  const credit = () => `<p class="credit">Topics and references: ${BOOK}, introduction by R. A. Torrey. Headings: the ten doctrines of William Evans, The Great Doctrines of the Bible (1912). Which heading each topic sits under is our own sorting, and so are the four extra shelves. References the book misprints, where the right one isn’t certain, are left out. Verses: Berean Standard Bible.</p>`;
  const row = n => `<button class="li" data-n="${n}"><span>${esc(name(n))}${filter ? `<span class="sub">${esc(M.names[M.topics[n].h])}</span>` : ''}</span><small>${V[n].length.toLocaleString()}</small></button>`;
  function view(o) {
    if (!M) { get(true).then(() => App.sideName === 'explore' && tab === 'topics' && App.renderSide()).catch(() => { const e = $('#sBody .empty'); if (e) e.textContent = 'The topics could not be loaded.'; }); return { grp: 'Explore', title: 'Topics', tabs: TABS, html: '<div class="empty">Gathering the topics…</div>' }; }
    if (topic >= 0) {
      const t = M.topics[topic], v = V[topic], some = all ? v : v.slice(0, 40), on = App.focus?.key === 'topic';
      return { grp: esc(M.names[t.h]), title: t.t, tabs: TABS, back: () => { topic = -1; App.clearFocus('topic'); App.renderSide(); },
        html: `<div class="prof"><div class="lm">${num(v.length, 'verse')}${own(t.h)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin:12px 0"><button class="chip${on ? ' on' : ''}" data-act="tlight">${on ? 'Put the lights out' : 'Light them on the sphere'}</button></div>
          ${some.map(i => `<button class="tv" data-i="${i}"><span class="rf" style="color:${bColor(vb[i])}">${esc(ref(i))}</span>${T[i] ? esc(T[i]) : 'Verse omitted in the BSB.'}</button>`).join('')}
          ${some.length < v.length ? `<button class="xmore" data-act="tall">Show all ${v.length.toLocaleString()}</button>` : ''}${credit()}</div>` };
    }
    const find = `<input class="fin" id="tf" placeholder="Find a topic, e.g. Prayer" value="${esc(filter)}" aria-label="Find a topic">`;
    const after = b => { if (o.focusInput) { const i = b.querySelector('#tf'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
    if (filter) { const hit = byName.filter(n => name(n).toLowerCase().includes(filter)); return { grp: 'Explore', title: 'Topics', tabs: TABS, html: find + (hit.map(row).join('') || '<div class="empty">No topic by that name.</div>'), after }; }
    if (head >= 0) return { grp: 'Topics', title: M.names[head], tabs: TABS, back: () => { head = -1; App.renderSide(); },
      html: `<div class="prof"><div class="lm">${num(under[head].length, 'topic')}${own(head)}</div></div>${under[head].map(row).join('')}${credit()}` };
    const heads = own => M.names.map((n, h) => h).filter(h => h < M.names.length - 1 && !!M.ours[h] === own).map(h => `<button class="li" data-h="${h}"><span>${esc(M.names[h])}</span><small>${num(under[h].length, 'topic')}</small></button>`).join('');
    return { grp: 'Explore', title: 'Topics', tabs: TABS, after,
      html: `${find}<div class="sec"><span><b>Bible doctrine</b> · William Evans’s ten headings</span></div>${heads(false)}
        <div class="sec"><span><b>Everything else</b> · four shelves of our own</span></div>${heads(true)}
        <div class="sec"><span><b>Not in the topic book</b></span></div><p class="empty" style="margin-top:0">${num(unlisted.length, 'verse')} appear under no topic. On the sphere they keep a region of their own, dimmed.</p><button class="chip${App.focus?.key === 'untopic' ? ' on' : ''}" data-act="tnone">${App.focus?.key === 'untopic' ? 'Put the lights out' : 'Light them on the sphere'}</button>${credit()}` };
  }
  function wrap() {                                                       // Explore belongs to extra.js; this adds one tab to it
    const X = App.SIDES.explore, was = { ...X };
    X.render = (o, t = 'people') => { tab = t; if (t === 'topics') return view(o); const r = was.render(o, t); r.tabs = TABS; return r; };
    X.click = e => {
      if (tab !== 'topics') return was.click(e);
      const at = s => e.target.closest(s), n = at('[data-n]'), h = at('[data-h]'), a = at('[data-act]')?.dataset.act, i = at('[data-i]');
      if (n) { topic = +n.dataset.n; all = false; light(topic); App.renderSide(); }
      else if (h) { head = +h.dataset.h; App.renderSide(); }
      else if (a === 'tall') { all = true; App.renderSide({ keepScroll: true }); }
      else if (a === 'tlight') { if (App.focus?.key === 'topic') App.clearFocus('topic'); else light(topic); App.renderSide({ keepScroll: true }); }
      else if (a === 'tnone') { if (App.focus?.key === 'untopic') App.clearFocus('untopic'); else App.setFocus({ key: 'untopic', set: unlisted, label: `<b>Not in the topic book</b> · ${num(unlisted.length, 'verse')}` }); App.renderSide({ keepScroll: true }); }
      else if (i) { App.emit('userSelect'); App.select(+i.dataset.i); }
    };
    X.input = e => { if (e.target.id === 'tf') { filter = e.target.value.trim().toLowerCase(); App.renderSide({ focusInput: true }); } else was.input(e); };
    App.on('focusChanged', ({ key: k, was }) => { if (tab === 'topics' && App.sideName === 'explore' && [k, was].some(x => x === 'topic' || x === 'untopic') && document.activeElement?.id !== 'tf') App.renderSide({ keepScroll: true }); });
  }
  return { ready, wrap };
}
