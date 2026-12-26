// A backup the reader keeps: one plain file with their plans, check marks, notes, constellations, settings and place.
// It never leaves the device by itself. A file coming back is checked piece by piece, and anything that isn't
// what this site writes is dropped, since a file can come from anywhere.

const MAGIC = 'Bible Sphere backup';
const isInt = (x, a, z) => Number.isInteger(x) && x >= a && x <= z;
const word = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
const list = x => Array.isArray(x) ? x : [];
const okId = x => typeof x === 'string' && /^[a-z0-9]{1,20}$/i.test(x);
const okDay = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(Date.parse(x + 'T00:00Z'));

// what a file holds, cleaned; null when it isn't a backup of this site. K: { verses, chapters, plans: names of the built-in plans, uid }
export function readBackup(text, K) {
  let j; try { j = JSON.parse(text); } catch (e) { return null; }
  if (!j || j.what !== MAGIC || !j.state || typeof j.state !== 'object') return null;
  const s = j.state, V = K.verses - 1, C = K.chapters - 1;
  const span = r => list(r).length >= 2 && r.length % 2 === 0 && r.length <= 60 && r.every((x, k) => isInt(x, 0, V) && (k % 2 === 0 || x >= r[k - 1])) ? r.slice() : null;
  const seen = new Set(), id = x => { let i = okId(x) && !seen.has(x) ? x : K.uid(); seen.add(i); return i; };
  const plans = list(s.plans).slice(0, 60).map(p => {
    if (!p || typeof p !== 'object' || !okDay(p.start)) return null;
    const own = Array.isArray(p.days); if (!own && !K.plans.includes(p.src)) return null;
    const o = { id: id(p.id), start: p.start, wk: isInt(p.wk, 1, 127) ? p.wk : 127, done: [...new Set(list(p.done).filter(k => typeof k === 'string' && /^[0-9a-z~-]{3,400}$/.test(k)))] };
    if (own) {
      o.name = word(p.name, 60) || 'My reading plan'; if (p.unit === 'week') o.unit = 'week';
      const dated = p.days.every(d => d && isInt(d.at, -200000, 200000));
      o.days = p.days.slice(0, 5000).map(d => { d = d && typeof d === 'object' ? d : {}; const e = { r: list(d.r).slice(0, 60).map(span).filter(Boolean) }, m = span(d.m); if (m) e.m = m; if (isInt(d.w, 0, 9999)) e.w = d.w; if (isInt(d.n, 0, 9999)) e.n = d.n; if (word(d.x, 300)) e.x = word(d.x, 300); if (word(d.t, 300)) e.t = word(d.t, 300); if (dated) e.at = d.at; return e; });
      if (!o.days.length) return null;
    } else o.src = p.src;
    if (isInt(p.off, -200000, 200000) && p.off) o.off = p.off; if (isInt(p.skip, 1, 5000)) o.skip = p.skip;
    if (p.part && typeof p.part === 'object') for (const [k, l] of Object.entries(p.part).slice(0, 500)) if (/^[0-9a-z~-]{3,400}$/.test(k) && list(l).every(c => isInt(c, 0, C)) && l.length) (o.part ||= {})[k] = [...new Set(l)];
    return o;
  }).filter(Boolean);
  const cons = list(s.cons).slice(0, 2000).filter(c => c && typeof c === 'object').map(c => ({ id: id(c.id), name: word(c.name, 60) || 'Verses', v: list(c.v).filter(i => isInt(i, 0, V)), t: Number.isFinite(c.t) ? c.t : 0 }));
  const notes = {}; for (const [k, t] of Object.entries(s.notes && typeof s.notes === 'object' ? s.notes : {})) if (/^\d+$/.test(k) && +k <= V && word(t, 20000).trim()) notes[+k] = word(t, 20000);
  const rc = {}; for (const [k, n] of Object.entries(s.rc && typeof s.rc === 'object' ? s.rc : {})) if (/^\d+$/.test(k) && +k <= C && isInt(n, 1, 100000)) rc[+k] = n;
  const prefs = {}; for (const [k, x] of Object.entries(s.prefs && typeof s.prefs === 'object' ? s.prefs : {})) if (/^[a-z]{1,16}$/i.test(k) && (typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x)) || (typeof x === 'string' && x.length < 200))) prefs[k] = x;
  if (typeof prefs.fs !== 'number' || prefs.fs < 0.5 || prefs.fs > 3) delete prefs.fs; if (!['auto', 'high', 'low'].includes(prefs.quality)) delete prefs.quality;
  return { made: typeof j.made === 'string' && !isNaN(Date.parse(j.made)) ? j.made : null, place: isInt(j.place?.read, 0, V) ? j.place.read : null,
    listen: ((l = j.place?.listen) => l && ['souer', 'hays', 'gilbert'].includes(l.k) && isInt(l.ci, 0, C) && Number.isFinite(l.t) && l.t >= 0 && l.t < 1e5 ? { k: l.k, ci: l.ci, t: l.t } : null)(),
    state: { read: [...new Set(list(s.read).filter(c => isInt(c, 0, C)))], days: [...new Set(list(s.days).filter(okDay))].sort(), rc, plans, cons, notes, prefs } };
}

// adds a backup to what is here and loses nothing: check marks join, and a note that differs is kept below the one here
export function join(S, B) {
  const max = (a, b) => { const o = { ...a }; for (const k in b) o[k] = Math.max(o[k] || 0, b[k]); return o; };
  const plans = S.plans.map(p => ({ ...p })), cons = S.cons.map(c => ({ ...c })), notes = { ...S.notes };
  for (const b of B.plans) { const p = plans.find(q => q.id === b.id && !!q.days === !!b.days); if (p) p.done = [...new Set([...p.done, ...b.done])]; else plans.push(plans.some(q => q.id === b.id) ? { ...b, id: b.id + 'b' } : b); }
  for (const b of B.cons) { const c = cons.find(q => q.id === b.id); if (c) c.v = [...new Set([...c.v, ...b.v])]; else cons.push(b); }
  for (const k in B.notes) { const a = (notes[k] || '').trim(), b = B.notes[k].trim(); if (!a) notes[k] = B.notes[k]; else if (!a.includes(b)) notes[k] = b.includes(a) ? B.notes[k] : `${a}\n\n${b}`; }
  return { read: [...new Set([...S.read, ...B.read])], days: [...new Set([...S.days, ...B.days])].sort(), rc: max(S.rc || {}, B.rc), plans, cons, notes, prefs: S.prefs };
}

export function initBackup(App, { S, readSet, save, today, uid, plans, redo }) {
  const { esc, toast, CH, N, SOURCE } = App;
  const K = { verses: N, chapters: CH.length, plans: plans.builtIn, uid };
  const PLACE = 'bsb-place', BEFORE = 'bsb-before-restore';
  const place = () => { try { const i = parseInt(localStorage.getItem(PLACE) ?? '-1', 10); return i >= 0 && i < N ? i : null; } catch (e) { return null; } };
  const own = () => ({ read: [...readSet], days: S.days, rc: S.rc || {}, plans: S.plans, cons: S.cons, notes: S.notes, prefs: S.prefs });
  const make = () => JSON.stringify({ what: MAGIC, v: 1, made: new Date().toISOString(), bible: `Berean Standard Bible, release ${SOURCE.version}`, place: { read: place(), listen: App.voices?.place() || undefined }, state: own() });
  const day = iso => iso ? new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'an unknown day';
  const count = s => { const k = Object.keys(s.notes).length, f = (n, a, b) => n ? `${n.toLocaleString()} ${n === 1 ? a : b}` : ''; return [f(s.plans.length, 'plan', 'plans'), f(s.read.length, 'chapter read', 'chapters read'), f(k, 'note', 'notes'), f(s.cons.length, 'constellation', 'constellations')].filter(Boolean).join(', ') || 'nothing yet'; };
  let got = null, sure = false, undone = false;

  async function saveFile() {
    const name = `Bible Sphere backup ${today()}.json`, file = new File([make()], name, { type: 'application/json' });
    // on a phone the share sheet offers "Save to Files"; everywhere else it is an ordinary download
    const phone = matchMedia('(pointer: coarse)').matches; let shared = false;
    if (phone && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); shared = true; } catch (e) { if (e?.name === 'AbortError') return; } }
    if (!shared) { const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
    S.saved = today(); S.asked = 1; save(); again();
  }
  const again = () => { if (App.sideName === 'backup' || App.sideName === 'mine') App.renderSide({ keepScroll: true }); };
  function put(s, at, listen) {
    readSet.clear(); for (const c of s.read) readSet.add(c);
    S.days = s.days; S.rc = s.rc; S.plans = s.plans; S.cons = s.cons; S.notes = s.notes; S.prefs = s.prefs;
    if (at != null) try { localStorage.setItem(PLACE, at); } catch (e) {}
    if (listen) try { localStorage.setItem('bsb-listen', JSON.stringify(listen)); } catch (e) {}
    save(); redo();
  }
  function restore(all) {
    try { localStorage.setItem(BEFORE, make()); undone = true; } catch (e) { undone = false; }
    const s = got.state; put(all ? s : join(own(), s), all || place() == null ? got.place : null, all || !App.voices?.place() ? got.listen : null);
    got = null; sure = false; App.renderSide(); toast(all ? 'Your backup is back' : 'Added to what was here');
  }

  App.SIDES.backup = {
    render() {
      const back = () => { got = null; sure = false; App.openSide('mine', { tab: 'plan' }); };
      if (got) return { grp: 'Backup', title: 'Bring back a backup', back: () => { got = null; sure = false; App.renderSide(); }, html: `
        <p class="sum">This backup is from <b>${esc(day(got.made))}</b>. It holds ${esc(count(got.state))}.</p>
        <p class="px">Here now: ${esc(count(own()))}.</p>
        <button class="li" data-b="add"><span>Add it to what’s here<span class="sub">Nothing here is lost. Check marks and notes are joined.</span></span></button>
        <button class="li" data-b="all"><span>${sure ? 'Tap again to replace everything here' : 'Replace what’s here'}<span class="sub">Best on a new phone or a fresh start</span></span></button>` };
      return { grp: 'My path', title: 'Backup', back, html: `
        <p class="sum">Your plans, check marks, notes and settings live only in this browser. A browser can clear them, so keep a copy.</p>
        <div class="plc"><button class="chip gold" data-b="save">Save a backup</button><label class="chip" for="bFile">Bring one back</label><input type="file" id="bFile" class="sr" accept=".json,application/json"></div>
        <p class="px" style="margin-top:14px">Here now: ${esc(count(own()))}.${S.saved ? ` Last saved ${esc(day(S.saved + 'T12:00'))}.` : ''}</p>
        ${undone ? '<button class="chip" data-b="undo" style="margin-top:8px">Put back what was here before</button>' : ''}
        <p class="credit">The file is plain text and can hold private notes, so keep it somewhere you trust. Nothing is sent anywhere unless you send it.</p>` };
    },
    click(e) {
      const b = e.target.closest('[data-b]')?.dataset.b; if (!b) return;
      if (b === 'save') saveFile();
      if (b === 'add') restore(false);
      if (b === 'all') { if (sure) restore(true); else { sure = true; App.renderSide({ keepScroll: true }); } }
      if (b === 'undo') { let o = null; try { o = readBackup(localStorage.getItem(BEFORE) || '', K); localStorage.removeItem(BEFORE); } catch (err) {} undone = false; if (o) { put(o.state, o.place, o.listen); toast('Back to how it was'); } App.renderSide(); }
    },
    change(e) {
      const f = e.target.id === 'bFile' && e.target.files[0]; if (!f) return;
      if (f.size > 2e7) { toast('That isn’t a whole Bible Sphere backup. Look for a file called “Bible Sphere backup” and a date.', 6000); return; }
      f.text().then(t => { got = readBackup(t, K); sure = false; if (!got) toast('That isn’t a whole Bible Sphere backup. Look for a file called “Bible Sphere backup” and a date.', 6000); App.renderSide(); }, () => toast('That file couldn’t be opened. Save it on this device first, then choose it again.', 6000));
    }
  };
  // one quiet offer, after the first few check marks
  const offer = () => S.asked || S.plans.reduce((n, p) => n + p.done.length, 0) < 5 ? '' : `<div class="today"><p class="sum" style="margin:0 0 4px">Keep your check marks safe. They live only in this browser, and a browser can clear them.${App.keep?.offer ? ' On an iPhone they’re safer when you open Bible Sphere from the Home Screen.' : ''}</p><div class="plc"><button class="chip gold" data-act="backup">Save a backup</button>${App.keep?.offer ? '<button class="chip" data-act="home">Home Screen</button>' : ''}<button class="chip" data-act="nobackup">Not now</button></div></div>`;
  return { make, offer, open: () => { got = null; App.openSide('backup'); }, dismiss: () => { S.asked = 1; save(); again(); }, look: t => { got = readBackup(t, K); return got; }, restore };
}
