{
const API = 'https://script.google.com/macros/s/AKfycbxO38l1CFiLfHNx28PEmzGtEHJiLCpSx9UhboyiSTAOXkU-R3qPhBMcE0OafclbM8d_/exec';                                // the album's own Apps Script web app, not the RSVP one
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const URLAPI = LOCAL ? '/album-api' : API;
const OPENS = Date.parse('2027-02-06T00:00:00+05:30');
const MB = 1024 * 1024, UNIT = 256 * 1024;
const BIG = 2560, ONE_GO = 3 * MB, MAX_PHOTO = 20 * MB, MAX_VIDEO = 300 * MB;
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const keep = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('hp-album-' + k)); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hp-album-' + k, JSON.stringify(v)); } catch (e) {} },
};

/* ---------- who may look: the code comes with the QR link and stays on this phone ---------- */
let code = keep.get('code', ''), host = keep.get('host', '');
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('k')) code = h.get('k');
  if (h.get('h')) { host = h.get('h'); keep.set('host', host); history.replaceState(null, '', location.pathname + '#k=' + encodeURIComponent(code)); }   // never leave the host key in the address bar
}
readHash();

class Stop extends Error { constructor(err) { super(err); this.err = err; } }
/** One question to the album. Anything that isn't a clear answer counts as "try again". */
async function call(body, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 30000);
  let r;
  try { r = await (await fetch(URLAPI, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ k: code }, body)), signal: ctl.signal })).json(); }
  catch (e) { throw new Stop('net'); }
  finally { clearTimeout(t); }
  if (!r || !r.ok) throw new Stop(r && r.err || 'net');
  return r;
}
const passing = err => ['net', 'busy', 'server'].includes(err);

/* ---------- where pictures come from ---------- */
const thumb = (i, w, n) => LOCAL ? `/album-thumb?id=${i}&w=${w}${n ? '&n=' + n : ''}` : (n || 0) % 2 ? `https://lh3.googleusercontent.com/d/${i}=w${w}` : `https://drive.google.com/thumbnail?id=${i}&sz=w${w}`;
const saveUrl = i => LOCAL ? `/album-file?id=${i}&save=1` : `https://drive.google.com/uc?export=download&id=${i}`;
const px = w => [320, 480, 640, 960].find(s => s >= w * Math.min(devicePixelRatio || 1, 2.5)) || 960;
/** Loads a picture, and if Google is slow or busy tries again a few times, a little later each time. */
function picture(img, i, w, ok, gone) {
  let n = 0;
  img.referrerPolicy = 'no-referrer'; img.decoding = 'async'; img.alt = ''; img.draggable = false;
  img.onload = () => ok && ok();
  img.addEventListener('load', () => img.classList.remove('dud'));
  img.onerror = () => { img.classList.add('dud'); if (++n > 6) { if (gone) gone(); return; } setTimeout(() => { if (img.isConnected || n < 3) img.src = thumb(i, w, n); }, [600, 1500, 4000, 9000, 20000, 45000][n - 1] * (.8 + Math.random() * .5)); };
  img.src = thumb(i, w, 0);
}

/* ---------- the wires ---------- */
const wires = $('#wires'), say = $('#say');
const known = new Map();                              // id -> item
const prints = new Map();                             // id -> its element, reused whenever a wire is rearranged
const mine = new Map();                               // id -> small preview of a photo added from this phone
let rows = [], step = 0, W = 0, total = 0, version = '', more = false, loading = false;
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const newer = (a, b) => b.t - a.t || (a.i < b.i ? -1 : a.i > b.i ? 1 : 0);
const mark = x => x.t + '.' + x.i;
const flat = () => rows.flatMap(r => r.ids);
/** How many prints the next wire takes. Now and then one hangs alone, larger. */
function size() {
  const n = step++;
  if (W < 560) return n % 4 === 2 ? 1 : 2;
  const fit = Math.max(3, Math.min(6, Math.floor(W / 225)));
  return n % 3 === 1 ? fit - 1 : fit;
}
function lamp(cls) { const f = el('figure', 'hung ' + (cls || '')); f.append(el('i', 'glow'), el('i', 'cord'), el('i', 'bulb')); return f; }
function print(x) {
  if (prints.has(x.i)) return prints.get(x.i);
  const f = lamp(), b = el('button', 'print'), box = el('span', 'in'), img = el('img');
  f.setAttribute('role', 'listitem');
  b.type = 'button'; b.dataset.i = x.i;
  b.setAttribute('aria-label', (x.v ? 'Video' : 'Photo') + (x.n ? ' from ' + x.n : '') + ', open');
  if (x.c) b.style.setProperty('--c', '#' + x.c);
  box.append(img); b.append(box);
  if (x.v) {
    const p = el('span', 'play');
    p.innerHTML = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M0 0l12 7-12 7z" fill="currentColor"/></svg>';
    p.append(x.d ? Math.floor(x.d / 60) + ':' + String(Math.round(x.d) % 60).padStart(2, '0') : 'Video');
    b.append(p);
  }
  f.append(el('i', 'peg'), el('i', 'peg'), b);
  const on = () => f.classList.add('on');
  img.loading = 'lazy';
  if (mine.has(x.i)) { img.alt = ''; img.onload = on; img.src = mine.get(x.i); }
  else picture(img, x.i, 480, on, x.v ? on : null);
  prints.set(x.i, f);
  return f;
}
const ratio = x => Math.max(.6, Math.min(1.9, x.w && x.h ? x.w / x.h : x.v ? 1.6 : .8));
const LIFT = 88;                                      // room above a wire for its light, overlapping the wire before
function curve(k) { const a = k % 2 ? 26 : 6, b = k % 2 ? 6 : 26, sag = 17 + W * .014; return { a, b, sag, y: u => LIFT + a + (b - a) * u + 4 * sag * u * (1 - u) }; }
const wirePath = c => `M-4 ${LIFT + c.a}Q${W / 2} ${LIFT + (c.a + c.b) / 2 + 2 * c.sag} ${W + 4} ${LIFT + c.b}`;
function string(cls) { const r = el('div', 'wire ' + (cls || '')); r.innerHTML = '<svg aria-hidden="true"><path/></svg>'; return r; }
/** Works out where everything on one wire goes, once. */
function arrange(row) {
  if (!row.el) row.el = string();
  const xs = row.ids.map(i => known.get(i)), c = curve(row.k), pad = W < 560 ? 14 : Math.max(24, (W - 1320) / 2), room = W - 2 * pad, n = Math.max(xs.length, W < 560 ? 1 : Math.min(3, row.max));
  const S = xs.length === 1 && row.max === 1 ? Math.min(W * .66, 300) : W < 560 ? Math.min(W * .48, 210) : 214, gap = W < 560 ? 12 : 26;
  let ws = xs.map(x => S * Math.sqrt(ratio(x)));
  const k = Math.min(1, (room - gap * (xs.length - 1)) / ws.reduce((a, b) => a + b, 0));
  ws = ws.map(w => Math.round(w * k));
  const hs = xs.map((x, i) => Math.round((ws[i] - 14) / ratio(x)) + 14);
  const spare = room - ws.reduce((a, b) => a + b, 0) - gap * (n - 1), each = Math.max(0, spare) / (xs.length + (n > xs.length ? n - xs.length : 0));
  let x0 = pad + (xs.length < n ? (room - ws.reduce((a, b) => a + b, 0) - (gap + each) * (xs.length - 1)) / 2 - each / 2 : 0), low = 0;
  xs.forEach((x, i) => {
    const f = print(x), h = hash(x.i), cx = x0 + each / 2 + ws[i] / 2 + (each > 14 ? (h % 13) - 6 : 0), y = c.y(cx / W), w = ws[i], reach = Math.round(w * .3);
    f.style.cssText = `left:${cx.toFixed(1)}px;top:${y.toFixed(1)}px;transform:rotate(${((h >> 4) % 19 - 9) / 10}deg)`;
    const [, cord, , pa, pb, b] = f.children;
    cord.style.cssText = `left:${-reach}px;width:${reach * 2}px`;
    pa.style.left = -reach + 'px'; pb.style.left = reach + 'px';
    b.style.left = -w / 2 + 'px'; b.style.width = w + 'px'; b.style.height = hs[i] + 'px';
    if (f.parentNode !== row.el) row.el.append(f);
    low = Math.max(low, y + 43 + hs[i]);
    x0 += ws[i] + each + gap;
  });
  [...row.el.querySelectorAll('.hung')].forEach(f => { if (!row.ids.includes(f.querySelector('.print').dataset.i)) f.remove(); });
  row.ids.forEach(i => row.el.append(prints.get(i)));   // reading order for keyboards and screen readers
  const H = Math.ceil(Math.max(low + 24, c.y(.5) + 40));
  row.el.style.height = H + 'px';
  row.el.style.containIntrinsicSize = `auto ${W}px auto ${H}px`;
  row.el.querySelector('path').setAttribute('d', wirePath(c));
}
/** Older photos go on new wires at the bottom. */
function hangBelow(items, last) {
  const ids = items.map(x => x.i), end = rows[rows.length - 1];
  if (end && end.short) { while (ids.length && end.ids.length < end.max) end.ids.push(ids.shift()); end.short = end.ids.length < end.max; arrange(end); }
  while (ids.length) {
    const max = size(), row = { ids: ids.splice(0, max), max, k: (end ? end.k : -1) + 1 };
    row.k = rows.length ? rows[rows.length - 1].k + 1 : 0;
    row.short = row.ids.length < max;
    rows.push(row); arrange(row); wires.append(row.el);
  }
}
/** New photos go on the top wire, and when it is full a new wire goes up above it. */
function hangAbove(items, how) {
  for (const x of [...items].sort(newer).reverse()) {
    let top = rows[0];
    if (!top || top.ids.length >= top.max) { const max = size(); top = { ids: [], max, k: top ? top.k - 1 : 0 }; if (top.k < 0) top.k += 1e6; rows.unshift(top); top.el = string(); wires.prepend(top.el); }
    top.ids.unshift(x.i);
    const f = print(x);
    f.classList.add('new');
    if (how !== 'quiet' && !calm.matches) { f.classList.add('catch'); setTimeout(() => f.classList.remove('catch'), 2600); }
    top.dirty = true;
  }
  rows.forEach(r => { if (r.dirty) { r.dirty = false; arrange(r); } });
}
function rehang() {                                   // the screen turned, or the album changed too much to patch
  const ids = flat(); W = document.documentElement.clientWidth; step = 0; rows = []; wires.textContent = '';
  hangBelow(ids.map(i => known.get(i)));
}
function takeDown(id) {
  const r = rows.find(r => r.ids.includes(id));
  known.delete(id); const f = prints.get(id); if (f) f.remove(); prints.delete(id);
  if (!r) return;
  r.ids = r.ids.filter(i => i !== id);
  if (r.ids.length) arrange(r); else { r.el.remove(); rows = rows.filter(x => x !== r); }
}

/* ---------- words ---------- */
/** Bare wires with bulbs: dark while the album loads, lit when it is open and waiting for its first photo. */
function bare(n, cls) {
  rows = []; wires.textContent = '';
  for (let k = 0; k < n; k++) {
    const r = string(cls), c = curve(k), m = Math.max(4, Math.round(W / 92));
    for (let i = 0; i < m; i++) { const u = (i + .5 + (k % 2 ? .22 : -.12)) / m, f = lamp(); f.style.cssText = `left:${(u * W).toFixed(1)}px;top:${c.y(u).toFixed(1)}px`; f.children[1].hidden = true; r.append(f); }
    r.style.height = c.y(.5) + (k < n - 1 ? 118 : 104) + 'px'; r.querySelector('path').setAttribute('d', wirePath(c));
    wires.append(r);
  }
}
let mood = '';                                        // what the page is showing: loading, empty, album, code, broken, closed
function tell(m, head, text, button) {
  mood = m; say.textContent = '';
  if (head) say.append(el('h2', '', head));
  if (text) say.append(el('p', '', text));
  if (button) { const b = el('button', 'btn', button[0]); b.type = 'button'; b.onclick = button[1]; say.append(b); }
}
function counted() {
  const n = Math.max(total, known.size);
  $('#count').textContent = n ? (n === 1 ? 'One photo so far' : n + ' photos and videos so far') : '';
}
function empty() {
  bare(1, 'lights'); counted();
  if (Date.now() < OPENS) tell('empty', 'The lights are up', 'Everyone’s photos from Saturday and Sunday, 6 and 7 February, will hang here. You can add one now if you like.');
  else tell('empty', 'The first photo is yours to add', 'Press Add photos and pick a few. Everyone here will see them.');
}
function askCode(wrong) {
  $('#dock').hidden = true; bare(1, 'waiting'); $('#count').textContent = '';
  tell('code', wrong ? 'That code doesn’t match' : 'This album is for our guests', wrong ? 'Scan the card on your table again, or type the code printed on it.' : 'Scan the card on your table with your phone’s camera. Or type the code printed on it here.');
  const f = el('form'), l = el('label', 'lab', 'Album code'), i = el('input', 'field'), b = el('button', 'btn', 'Open the album');
  l.htmlFor = i.id = 'codein'; i.autocomplete = 'off'; i.autocapitalize = 'characters'; i.spellcheck = false; i.enterKeyHint = 'go';
  f.append(l, i, b); say.append(f);
  f.onsubmit = e => { e.preventDefault(); if (!i.value.trim()) { i.focus(); return; } code = i.value.trim(); history.replaceState(null, '', location.pathname + '#k=' + encodeURIComponent(code)); open(); };
}

/* ---------- opening and keeping up ---------- */
let ticket = 0;
async function open() {
  const t = ++ticket;
  W = document.documentElement.clientWidth;
  known.clear(); prints.clear(); step = 0; version = ''; waiting = [];
  if (!LOCAL && API === 'PENDING') { bare(1, 'waiting'); tell('closed', 'The album isn’t open yet', 'Please come back a little later.'); return; }
  if (!code) { askCode(false); return; }
  bare(3, 'waiting');
  tell('loading', '', 'Switching on the lights');
  const slow = setTimeout(() => { if (mood === 'loading') tell('loading', '', 'The internet is slow here. Still trying, please keep this page open.'); }, 7000);
  for (let n = 0; ; n++) {
    try {
      const r = await call({ op: 'list' }, 40000);
      if (t !== ticket) return;
      clearTimeout(slow);
      keep.set('code', code);
      version = r.v; total = r.total; more = r.more;
      $('#dock').hidden = false;
      if (host) hostFoot();
      if (!r.items.length) empty();
      else { tell('album'); wires.textContent = ''; r.items.forEach(x => known.set(x.i, x)); hangBelow(r.items); counted(); }
      return;
    } catch (e) {
      if (t !== ticket) return;
      if (passing(e.err) && n < 3) { await sleep(1500 * 2 ** n * (.7 + Math.random() * .6)); if (t !== ticket) return; continue; }
      clearTimeout(slow); bare(1, 'waiting');
      if (e.err === 'code') { keep.set('code', ''); askCode(true); }
      else if (e.err === 'closed') tell('closed', 'The album isn’t open yet', 'Please come back a little later.');
      else tell('broken', 'We couldn’t open the album', 'Your internet may have dropped. Check it, then try again.', ['Try again', open]);
      return;
    }
  }
}
const seen = () => [...known.values()].filter(x => !x.local).sort(newer);
async function older() {
  if (loading || !more || mood !== 'album') return;
  loading = true;
  const last = seen().pop(), t = ticket;
  try {
    const r = await call({ op: 'list', after: mark(last) }, 40000), fresh = r.items.filter(x => !known.has(x.i));
    if (t !== ticket) return;
    r.items.forEach(x => { const h = known.get(x.i); if (h) delete h.local; });
    fresh.forEach(x => known.set(x.i, x));
    for (let i = 0; i < fresh.length; i += 10) {        // a few wires at a time, so scrolling never stutters
      hangBelow(fresh.slice(i, i + 10).filter(x => known.has(x.i))); await sleep(20);
      if (t !== ticket) return;
    }
    more = r.more; total = r.total; counted();
    if (say.firstChild) tell('album');
  } catch (e) { if (t !== ticket) return; tell('album', '', 'The older photos didn’t load.', ['Try again', () => { tell('album'); older(); }]); return; }
  finally { loading = false; }
  setTimeout(() => { if (more && $('#end').getBoundingClientRect().top < innerHeight + 1400) older(); }, 50);
}
let waiting = [];                                     // new photos that came while somebody is reading further down
async function look() {
  if (mood !== 'album' && mood !== 'empty') return;
  const had = seen(), last = had[had.length - 1], t = ticket;
  let r = await call(Object.assign({ op: 'list', v: version }, last && { last: mark(last) }));
  if (r.same || t !== ticket) return;
  const v = r.v, upto = r.upto, fresh = [];
  total = r.total;
  const take = items => { let meet = false; for (const x of items) { const h = known.get(x.i); if (h) { meet = true; delete h.local; } else if (!last || newer(x, last) < 0) fresh.push(x); else meet = true; } return meet; };
  let meet = take(r.items), at = r;
  for (let n = 0; !meet && last && at.more && n < 20; n++) { at = await call({ op: 'list', after: mark(at.items[at.items.length - 1]) }); meet = take(at.items); }
  if (t !== ticket) return;
  if (!last) more = r.more;
  if (last && upto !== seen().filter(x => newer(x, last) <= 0).length + fresh.length) await tidy(last, t);
  version = v;
  const add = fresh.filter(x => !known.has(x.i));
  add.forEach(x => known.set(x.i, x));
  if (add.length) arrive(add); else if (!known.size && mood === 'album') empty();
  counted();
}
/** Something further down was hidden or removed: compare everything on show with the album. */
async function tidy(last, t) {
  const there = new Set(); let after;
  for (let n = 0; n < 80; n++) {
    const r = await call(Object.assign({ op: 'list' }, after && { after }));
    r.items.forEach(x => there.add(x.i));
    if (!r.more) break;
    after = mark(r.items[r.items.length - 1]);
    if (newer(last, r.items[r.items.length - 1]) <= 0) break;
  }
  if (t !== ticket) return;
  seen().forEach(x => { if (!there.has(x.i)) takeDown(x.i); });
}
function arrive(items, own) {
  if (mood !== 'album') { tell('album'); wires.textContent = ''; rows = []; }
  if (!own && (scrollY > 420 || big.open)) { waiting.push(...items); pill(); return; }
  hangAbove(items); counted();
}
function pill() {
  const n = waiting.length; $('#pill').hidden = !n || big.open;
  $('#pill').textContent = n === 1 ? 'See the new photo' : `See ${n} new photos`;
}
function showNew() { const w = waiting; waiting = []; pill(); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); if (w.length) setTimeout(() => hangAbove(w.filter(x => known.has(x.i))), calm.matches ? 0 : 450); }
$('#pill').onclick = showNew;

let nextLook = 0, misses = 0, touched = Date.now();
['pointerdown', 'scroll', 'keydown'].forEach(e => addEventListener(e, () => { touched = Date.now(); }, { passive: true }));
setInterval(() => {                                   // quietly, only while somebody has the page in front of them
  if (document.hidden || Date.now() < nextLook) return;
  nextLook = Infinity;
  look().then(() => { misses = 0; }, e => { misses++; if (e.err === 'code') { keep.set('code', ''); open(); } })
    .finally(() => { nextLook = Date.now() + Math.min(300000, (Date.now() - touched > 600000 ? 120000 : 35000) * 2 ** Math.min(misses, 3)) * (.85 + Math.random() * .3); });
}, 2000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) nextLook = Math.min(nextLook, Date.now() + 1500); });
if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) older(); }, { rootMargin: '1400px' }).observe($('#end'));
else addEventListener('scroll', () => { if ($('#end').getBoundingClientRect().top < innerHeight + 1400) older(); }, { passive: true });
let turn;
addEventListener('resize', () => { clearTimeout(turn); turn = setTimeout(() => {
  if (document.documentElement.clientWidth === W) return;
  if (mood === 'album') rehang(); else { W = document.documentElement.clientWidth; bare(mood === 'loading' ? 3 : 1, mood === 'empty' ? 'lights' : 'waiting'); }
}, 180); });
addEventListener('hashchange', () => { const was = code; readHash(); if (code !== was) open(); });

/* ---------- getting a file ready ---------- */
function kind(b) {
  const at = (i, s) => { for (let j = 0; j < s.length; j++) if (b[i + j] !== s.charCodeAt(j)) return false; return true; };
  if (at(0, '\xff\xd8\xff')) return 'image/jpeg';
  if (at(0, '\x89PNG')) return 'image/png';
  if (at(0, 'GIF8')) return 'image/gif';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(0, '\x1a\x45\xdf\xa3')) return 'video/webm';
  if (at(4, 'ftyp')) {
    if (['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'].some(s => at(8, s))) return 'image/heic';
    if (at(8, 'avif')) return 'image/avif';
    if (at(8, 'M4A') || at(8, 'M4B')) return '';
    return at(8, 'qt') ? 'video/quicktime' : at(8, '3g') ? 'video/3gpp' : 'video/mp4';
  }
  return ['moov', 'mdat', 'wide', 'free'].some(s => at(4, s)) ? 'video/quicktime' : '';
}
const wait = (thing, yes, no, ms) => new Promise((ok, bad) => { const t = setTimeout(() => bad(new Error('slow')), ms); thing.addEventListener(yes, () => { clearTimeout(t); ok(); }, { once: true }); thing.addEventListener(no, () => { clearTimeout(t); bad(new Error('unreadable')); }, { once: true }); });
const toBlob = (c, q) => new Promise((ok, bad) => c.toBlob(b => (b ? ok(b) : bad(new Error('blob'))), 'image/jpeg', q));
function paint(src, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
function tint(c) {
  const s = document.createElement('canvas'); s.width = s.height = 1; const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 1, 1);
  return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
}
/** Photos are redrawn at most 2560 px wide or tall, the right way up; that also leaves the place they were taken behind. */
async function ready(job) {
  const f = job.file, type = kind(new Uint8Array(await f.slice(0, 32).arrayBuffer())), film = type.startsWith('video/');
  if (!type && !/^image\//.test(f.type)) throw new Stop('type');
  if (film && f.size > MAX_VIDEO) throw new Stop('long');
  job.film = film; job.blob = f; job.mime = type;
  const url = URL.createObjectURL(f);
  try {
    if (film) {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
      const known = wait(v, 'loadeddata', 'error', 6000); v.src = url;
      try { await known; job.w = v.videoWidth; job.h = v.videoHeight; if (isFinite(v.duration)) job.d = Math.max(1, Math.round(v.duration)); const c = paint(v, job.w, job.h, 640); job.c = tint(c); job.small = URL.createObjectURL(await toBlob(c, .8)); } catch (e) {}
      v.removeAttribute('src'); v.load();
      return;
    }
    const img = new Image(), done = wait(img, 'load', 'error', 45000); img.src = url;
    try {
      await done;
      const c = paint(img, img.naturalWidth, img.naturalHeight, BIG);
      job.w = c.width; job.h = c.height;
      const s = paint(c, c.width, c.height, 640);
      job.c = tint(s); job.small = URL.createObjectURL(await toBlob(s, .82));
      if (type !== 'image/gif') { job.blob = await toBlob(c, .86); job.mime = 'image/jpeg'; }
      c.width = s.width = 0;                          // hand the memory back at once; phones have little
    } catch (e) { if (!type || type === 'image/avif') throw new Stop('type'); }   // e.g. HEIC on Android: send it as it is, Drive can read it
    if (job.blob.size > MAX_PHOTO) throw new Stop('large');
  } finally { URL.revokeObjectURL(url); }
}

/* ---------- sending ---------- */
const base64 = blob => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => bad(new Stop('gone')); r.readAsDataURL(blob); });
const online = () => navigator.onLine !== false ? Promise.resolve() : new Promise(r => { addEventListener('online', r, { once: true }); setTimeout(r, 30000); });
let jobs = [], picked = [], running = 0, batch = { up: 0, all: 0 };
const PAUSE = [2000, 4000, 9000, 18000, 30000];
const sent = keep.get('sent', {});                    // what this phone has added, so picking it again doesn't add it twice
const print_ = f => [f.name, f.size, f.lastModified].join('|');
function remember(job, up) { sent[job.key] = [job.id, up ? 1 : 0]; const ks = Object.keys(sent); if (ks.length > 1500) delete sent[ks[0]]; keep.set('sent', sent); }

/** Asks again until it gets an answer that means something. */
async function stubborn(job, make, ms) {
  for (let n = 0; ; n++) {
    await online();
    try { const r = await call(await make(), ms); return r; }
    catch (e) {
      if (!passing(e.err) || n >= PAUSE.length) throw e;
      job.state = 'again'; draw();
      await sleep(PAUSE[n] * (.7 + Math.random() * .6));
      job.state = 'sending'; draw();
      if (job.slower) job.slower();
    }
  }
}
let giving = null;
async function newId(job) {
  while (!newId.pool.length) {
    if (!giving) giving = stubborn(job, () => ({ op: 'ids', n: Math.min(40, jobs.filter(j => !j.id).length || 1) })).then(r => { newId.pool.push(...r.ids); }).finally(() => { giving = null; });
    await giving;
  }
  job.id = newId.pool.shift(); remember(job, false);
}
newId.pool = [];
async function send(job) {
  if (!job.id) await newId(job);
  const about = { id: job.id, n: job.name, w: job.w, h: job.h, c: job.c, d: job.d }, size = job.blob.size;
  if (size <= ONE_GO) { const b64 = await base64(job.blob); return (await stubborn(job, () => Object.assign({ op: 'add', b64 }, about), 150000)).item; }
  // a big file goes up piece by piece: larger pieces while the internet is good, smaller when it isn't
  let piece = MB / 2, at = 0;
  job.slower = () => { piece = Math.max(UNIT, Math.floor(piece / 2 / UNIT) * UNIT); };
  const begin = () => stubborn(job, () => Object.assign({ op: 'start', mime: job.mime, size }, about), 60000);
  let r = await begin(), lost = 0;
  while (!r.item) {
    at = r.at; job.part = at / size; draw();
    const t = Date.now();
    try {
      r = await stubborn(job, async () => { const end = Math.min(size, at + piece); return { op: 'part', id: job.id, at, b64: await base64(job.blob.slice(at, end)) }; }, 150000);
      if (r.at !== undefined && r.at <= at && ++lost > 6) throw new Stop('net');
      const took = Date.now() - t; if (took < 6000) piece = Math.min(4 * MB, piece * 2); else if (took > 25000) job.slower();
    } catch (e) { if (e.err !== 'lost' || ++lost > 6) throw e; r = await begin(); }
  }
  return r.item;
}
async function work() {
  running++;
  let job;
  while ((job = jobs.find(j => j.state === 'waiting') || jobs.find(j => j.state === 'failed' && passing(j.err) && !j.twice && batch.up && (j.twice = true)))) {
    try {
      job.state = 'ready'; draw();
      if (!job.done) { job.done = true; await ready(job); }
      job.state = 'sending'; draw();
      let item;
      try { item = await send(job); }
      catch (e) { if (e.err !== 'id') throw e; job.id = ''; item = await send(job); }
      remember(job, true); batch.up++;
      jobs = jobs.filter(j => j !== job);
      if (job.small) mine.set(item.i, job.small);
      if (!known.has(item.i)) { item.local = 1; known.set(item.i, item); total = Math.max(total + 1, known.size); arrive([item], true); }
    } catch (e) { job.state = 'failed'; job.err = e.err || 'net'; if (['type', 'long', 'large'].includes(job.err)) job.final = true; if (!(e instanceof Stop)) console.error(e); }
    draw();
  }
  if (--running === 0) { awake(false); nextLook = Math.min(nextLook, Date.now() + 25000); draw(); }
}
function go() { awake(true); while (running < Math.min(2, jobs.filter(j => j.state === 'waiting').length + running)) work(); draw(); }
let lock = null;
async function awake(on) { try { if (on) { if (!lock) lock = await navigator.wakeLock.request('screen'); } else if (lock) { const l = lock; lock = null; await l.release(); } } catch (e) { lock = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && running) { lock = null; awake(true); } });
addEventListener('online', () => { const back = jobs.filter(j => j.state === 'failed' && passing(j.err)); back.forEach(j => { j.state = 'waiting'; }); if (back.length) go(); });
addEventListener('beforeunload', e => { if (running) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- the dock ---------- */
const sheet = $('#sheet'), dock = $('#dock');
const things = (n, films) => films === n ? (n === 1 ? 'video' : 'videos') : films ? 'photos and videos' : n === 1 ? 'photo' : 'photos';
const count = (n, films) => `${n} ${things(n, films)}`;
const isFilm = f => /^video\//.test(f.type) || /\.(mov|mp4|m4v|3gp|webm)$/i.test(f.name);
const WORDS = {
  waiting: () => 'Waiting its turn', ready: () => 'Getting it ready', again: () => 'The internet dropped. Trying again',
  sending: j => (j.part ? `Sending, ${Math.round(j.part * 100)}% there` : j.film ? 'Sending the video' : 'Sending'),
};
const WHY = {
  type: 'This isn’t a photo or video we can show.', long: 'This video is too big. Trim it to about two minutes and add it again.', large: 'This photo is too big to send.',
  full: 'The album is full. Please tell the family.', code: 'The album code has changed. Scan the card on your table again.', gone: 'Your phone couldn’t open this one. Pick it again.',
};
$('#add').onclick = () => $('#files').click();
$('#files').onchange = e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length) return;
  if (!jobs.length && !picked.length) batch = { up: 0, all: 0, films: 0 };
  const have = new Set(jobs.concat(picked).map(j => j.key));
  let twice = 0;
  for (const f of files) {
    const key = print_(f), old = sent[key];
    if (have.has(key) || (old && old[1])) { twice++; continue; }
    have.add(key);
    picked.push({ file: f, key, id: old ? old[0] : '', state: 'waiting', film: isFilm(f) });
  }
  batch.twice = twice;
  draw();
};
let shown = '', finished = 0;
/** Redraws the sheet from what is going on. Typing in the name field is never interrupted: that part is only built once. */
function draw() {
  const failed = jobs.filter(j => j.state === 'failed'), active = jobs.filter(j => j.state !== 'failed');
  dock.classList.toggle('busy', picked.length > 0 || active.length > 0);
  $('#add').lastChild.textContent = picked.length || jobs.length ? 'Add more' : 'Add photos';
  const view = picked.length ? 'pick' : jobs.length ? 'send' : batch.up ? 'done' : batch.twice ? 'twice' : '';
  if (view !== 'pick' || shown !== 'pick') sheet.textContent = '';
  shown = view; sheet.hidden = !view;
  if (view === 'pick') {
    let h = sheet.querySelector('h2');
    if (!h) {
      h = el('h2'); const f = el('form'), l = el('label', 'lab', 'Your name, if you like'), i = el('input', 'field'), b = el('button', 'btn'), no = el('button', 'text', 'Not now');
      l.htmlFor = i.id = 'nm'; i.maxLength = 40; i.autocomplete = 'name'; i.autocapitalize = 'words'; i.enterKeyHint = 'done'; i.value = keep.get('name', ''); no.type = 'button';
      f.append(l, i, b, no); sheet.append(h, el('p', 'hint'), f);
      no.onclick = () => { picked = []; batch.twice = 0; draw(); };
      f.onsubmit = e => {
        e.preventDefault();
        const name = i.value.trim(); keep.set('name', name);
        picked.forEach(j => { j.name = name; }); batch.all += picked.length; batch.films += picked.filter(j => j.film).length;
        jobs = jobs.concat(picked.filter(j => !j.film), picked.filter(j => j.film));   // photos first, they are quick
        picked = []; i.blur(); go();
      };
    }
    const n = picked.length, films = picked.filter(j => j.film).length;
    h.textContent = count(n, films) + ' ready to add';
    const hint = sheet.querySelector('.hint'); hint.textContent = batch.twice ? `${batch.twice} more ${batch.twice === 1 ? 'is' : 'are'} already in the album.` : ''; hint.hidden = !batch.twice;
    sheet.querySelector('.btn').textContent = n === 1 ? 'Add it to the album' : 'Add them to the album';
    return;
  }
  if (view === 'send') {
    const h = el('h2'), hint = el('p', 'hint'), ul = el('ul', 'jobs');
    h.setAttribute('role', 'status');
    if (active.length) { h.textContent = batch.all === 1 ? `Adding your ${batch.films ? 'video' : 'photo'}` : `${batch.up} of ${batch.all} are up`; hint.textContent = 'Keep this page open until ' + (batch.all === 1 ? 'it’s up.' : 'they’re all up.'); }
    else { h.textContent = failed.length === 1 ? (batch.up ? `${batch.up} ${batch.up === 1 ? 'is' : 'are'} up. One didn’t go through` : 'That one didn’t go through') : `${batch.up ? batch.up + (batch.up === 1 ? ' is up. ' : ' are up. ') : ''}${failed.length} didn’t go through`; hint.textContent = failed.some(j => !j.final && !WHY[j.err]) ? 'Check your internet, then press Try again. Nothing will be added twice.' : ''; }
    const list = active.filter(j => j.state !== 'waiting').concat(failed.slice(0, 3)), idle = active.filter(j => j.state === 'waiting');
    if (list.length < 3) list.push(...idle.splice(0, 3 - list.length));
    for (const j of list) {
      const li = el('li'), pic = el('span', 'pic'), words = el('span');
      if (j.small) pic.style.backgroundImage = `url(${j.small})`; if (j.c) pic.style.setProperty('--c', '#' + j.c);
      if (j.state === 'failed') { words.className = 'bad'; words.textContent = WHY[j.err] || 'Didn’t go through.'; }
      else words.textContent = WORDS[j.state](j);
      if (j.part && j.state !== 'failed') { const t = el('span', 'track'), i = el('i'); t.style.display = 'block'; i.style.transform = `scaleX(${j.part})`; t.append(i); words.append(t); }
      li.append(pic, words); ul.append(li);
      if (j.state === 'failed') { const b = el('button', 'btn', j.final ? 'OK' : 'Try again'); b.type = 'button'; b.onclick = () => { if (j.final) { jobs = jobs.filter(x => x !== j); batch.all--; draw(); } else { j.state = 'waiting'; if (!j.blob || j.err === 'gone') j.done = false; go(); } }; li.append(b); }
    }
    const rest = idle.length + failed.length - Math.min(3, failed.length);
    if (rest) ul.append(el('li', 'more', `and ${rest} more ${idle.length ? 'waiting' : ''}`));
    sheet.append(h, hint, ul); hint.hidden = !hint.textContent;
    const again = failed.filter(j => !j.final);
    if (again.length > 1 && !active.length) { const b = el('button', 'btn', 'Try them all again'); b.type = 'button'; b.onclick = () => { again.forEach(j => { j.state = 'waiting'; }); go(); }; sheet.append(b); }
    return;
  }
  if (view) {
    const h = el('h2', '', view === 'twice' ? (batch.twice === 1 ? 'That one is already in the album' : 'Those are already in the album') : batch.up === 1 ? 'It’s up. Thank you.' : batch.up === 2 ? 'Both are up. Thank you.' : `All ${batch.up} are up. Thank you.`);
    h.setAttribute('role', 'status'); sheet.append(h);
    if (view === 'done' && scrollY > 300) { const b = el('button', 'btn', 'See ' + (batch.up === 1 ? 'it' : 'them')); b.type = 'button'; b.onclick = () => { batch = { up: 0, all: 0 }; draw(); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); }; sheet.append(b); }
    clearTimeout(finished); finished = setTimeout(() => { if (shown === view) { batch = { up: 0, all: 0 }; draw(); } }, 7000);
  }
}

/* ---------- one photo, large ---------- */
const big = $('#big'), slides = $('#slides'), stage = $('#stage');
let seq = [], at = 0, back = false;
const DAY = new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'Asia/Kolkata' }), CLOCK = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const when = x => `Added ${DAY.format(x.t * 1000)}, ${CLOCK.format(x.t * 1000)}`;
function slide(k) {
  const x = known.get(seq[k]), s = el('div', 'slide'); s.style.left = (k - at) * 100 + '%';
  if (!x) return s;
  const small = el('img'), p = prints.get(x.i), have = p && p.querySelector('img');
  if (have && have.src && have.complete && have.naturalWidth) { small.alt = ''; small.src = have.src; s.append(small); }
  if (x.v) {
    if (!small.src) { picture(small, x.i, 960); s.prepend(small); }
    const b = el('button', 'btn'); b.type = 'button'; b.innerHTML = '<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M0 0l12 7-12 7z" fill="currentColor"/></svg>Play';
    b.onclick = () => { const v = el(LOCAL ? 'video' : 'iframe'); if (LOCAL) { v.controls = true; v.autoplay = true; v.playsInline = true; v.src = `/album-file?id=${x.i}`; } else { v.allow = 'autoplay; fullscreen'; v.allowFullscreen = true; v.title = 'Video'; v.src = `https://drive.google.com/file/d/${x.i}/preview`; } s.textContent = ''; s.append(v); };
    s.append(b);
  } else {
    const full = el('img', 'full'), note = el('p', 'wait', small.src ? '' : 'Bringing it closer');
    s.append(note, full);
    picture(full, x.i, 1600, () => { full.classList.add('in'); note.remove(); }, () => { note.textContent = 'This photo isn’t loading. Swipe on and come back to it.'; });
    full.alt = 'Photo' + (x.n ? ' from ' + x.n : '');
  }
  return s;
}
function place() {
  slides.className = 'slides'; slides.style.transform = ''; slides.textContent = '';
  for (const k of [at, at + 1, at - 1]) if (k >= 0 && k < seq.length) slides.append(slide(k));
  const x = known.get(seq[at]); if (!x) return;
  $('#from').textContent = x.n ? 'From ' + x.n : ''; $('#at').textContent = when(x);
  $('#pos').textContent = `${at + 1} of ${Math.max(total, seq.length)}`;
  $('#save').href = saveUrl(x.i); $('#save').textContent = x.v ? 'Save video' : 'Save photo';
  $('#prev').disabled = at === 0; $('#next').disabled = at >= seq.length - 1;
  $('#tip').textContent = /iPhone|iPad/.test(navigator.userAgent) && !x.v ? 'Or press and hold the photo to keep it in Photos.' : '';
  $('#hide').hidden = !host;
  if (at > seq.length - 6 && more) older().then(() => { if (big.open) { seq = flat(); $('#next').disabled = at >= seq.length - 1; if (!slides.children[2] && at < seq.length - 1) slides.append(slide(at + 1)); } });
}
function move(d) {
  const to = at + d;
  if (to < 0 || to >= seq.length) { slides.className = 'slides go'; slides.style.transform = ''; return; }
  if (moving) { finish(); return move(d); }
  moving = d;
  if (calm.matches) { finish(); return; }
  slides.className = 'slides go'; slides.style.transform = `translate3d(${-d * 100}%,0,0)`;
  timer = setTimeout(finish, 330);
}
let moving = 0, timer = 0;
function finish() { clearTimeout(timer); if (!moving) return; at += moving; moving = 0; place(); }
function show(id) {
  seq = flat(); at = Math.max(0, seq.indexOf(id)); place();
  big.showModal(); pill(); history.pushState({ big: 1 }, ''); back = true;
}
big.addEventListener('close', () => {
  finish(); slides.textContent = ''; document.documentElement.style.overflow = '';
  if (back) { back = false; history.back(); }
  const p = prints.get(seq[at]); if (p) { const b = p.querySelector('.print'); p.scrollIntoView({ block: 'nearest' }); b.scrollIntoView({ block: 'nearest' }); b.focus({ preventScroll: true }); }
  pill();
});
addEventListener('popstate', () => { if (big.open) { back = false; big.close(); } });
wires.addEventListener('click', e => { const b = e.target.closest('.print'); if (b) { document.documentElement.style.overflow = 'hidden'; show(b.dataset.i); } });
$('#shut').onclick = () => big.close();
$('#prev').onclick = () => move(-1); $('#next').onclick = () => move(1);
big.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') move(-1); if (e.key === 'ArrowRight') move(1); });
{
  let x0 = 0, y0 = 0, dx = 0, t0 = 0, on = null;
  const zoomed = () => window.visualViewport && visualViewport.scale > 1.05;
  stage.addEventListener('pointerdown', e => { if (!e.isPrimary || zoomed() || e.target.closest('button,video,iframe') || e.button) { on = null; return; } finish(); on = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; t0 = e.timeStamp; });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId !== on) return;
    dx = e.clientX - x0;
    if (Math.abs(dx) > 6) { try { stage.setPointerCapture(on); } catch (x) {} const edge = (dx > 0 && at === 0) || (dx < 0 && at === seq.length - 1); slides.className = 'slides'; slides.style.transform = `translate3d(${edge ? dx * .25 : dx}px,0,0)`; }
  });
  const up = e => { if (e.pointerId !== on) return; on = null; const fast = Math.abs(dx) / Math.max(1, e.timeStamp - t0) > .45; if (e.type === 'pointerup' && (Math.abs(dx) > stage.clientWidth * .22 || (fast && Math.abs(dx) > 24))) move(dx < 0 ? 1 : -1); else if (dx) { slides.className = 'slides go'; slides.style.transform = ''; } };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
}

/* ---------- the host's two buttons (the link with the host key) ---------- */
function toast(text, act, run) {
  const t = $('#toast'); t.textContent = text; t.hidden = false;
  if (act) { const b = el('button', 'text', act); b.type = 'button'; b.onclick = () => { t.hidden = true; run(); }; t.append(b); }
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 9000);
}
const asHost = (what, id) => call({ op: 'host', key: host, do: what, id }, 60000);
async function putBack(id, then) { try { await asHost('show', id); toast('It’s back in the album.'); version = ''; await look(); if (then) then(); } catch (e) { toast('That didn’t work. Try once more.', 'Try again', () => putBack(id, then)); } }
$('#hide').onclick = async () => {
  const id = seq[at], b = $('#hide'); b.disabled = true; b.textContent = 'Hiding';
  try { await asHost('hide', id); back && big.close(); takeDown(id); total = Math.max(0, total - 1); if (!known.size) empty(); counted(); toast('Hidden from everyone.', 'Undo', () => putBack(id)); }
  catch (e) { b.textContent = 'Didn’t work. Press again'; b.disabled = false; return; }
  b.disabled = false; b.textContent = 'Hide from everyone';
};
function hostFoot() {
  const f = $('#foot'); f.hidden = false; f.textContent = '';
  const b = el('button', 'text', 'Photos you have hidden'); b.type = 'button'; f.append(b);
  b.onclick = async () => {
    b.textContent = 'Looking';
    try {
      const r = await asHost('hidden'); hostFoot(); const ul = el('ul'); f.append(ul);
      if (!r.items.length) ul.append(el('li', '', 'None are hidden.'));
      r.items.forEach(x => { const li = el('li', '', `${x.v ? 'Video' : 'Photo'}${x.n ? ' from ' + x.n : ''}, ${when(x).toLowerCase().replace(/^added (\w)/, (m, c) => 'added ' + c.toUpperCase())}`), p = el('button', 'text', 'Put back'); p.type = 'button'; p.onclick = () => putBack(x.i, () => li.remove()); li.append(p); ul.append(li); });
    } catch (e) {
      if (e.err === 'key') { host = ''; keep.set('host', ''); f.hidden = true; toast('That host link is no longer right.'); } else b.textContent = 'Didn’t load. Press again';
    }
  };
}

open();
}
