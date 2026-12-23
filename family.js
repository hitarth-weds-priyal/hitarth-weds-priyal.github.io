{
const API = 'https://script.google.com/macros/s/AKfycbxaw34LLf5cztFsdomobpC2FdlSuIWxxdoMuzka7qJ7Quzjt-_6XmkbiaXW1fzvwBp8DA/exec';
const URLAPI = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? '/api' : API;
const W = window.WEDDING, KEY = 'hp-family-key', $ = s => document.querySelector(s), app = $('#app');
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SAY = { yes: 'Coming', maybe: 'Maybe', no: 'Can’t come' };
let key = '', rows = [], q = '';
try { key = localStorage.getItem(KEY) || ''; } catch (e) {}
const m = /^#k=([A-Za-z0-9]+)$/.exec(location.hash);
if (m) { key = m[1]; history.replaceState(null, '', location.pathname); }
async function call(extra) {
  const r = await fetch(URLAPI, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ op: 'host', key, do: 'list', ...extra }) });
  return r.json();
}
const when = t => new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const evs = r => W.ask.filter(e => r.events.includes(e.id));
const live = () => rows.filter(r => !r.removed);
const sum = (a, f) => a.reduce((n, r) => n + f(r), 0);
const same = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function ask(msg) {
  app.innerHTML = `<h1>Guest list</h1><form><label for="k" style="display:block;margin-top:22px">Family key</label><input class="in" id="k" autocomplete="off" autocapitalize="off" spellcheck="false"><p class="err" role="alert">${esc(msg || '')}</p><div class="row"><button class="btn">Open</button></div></form>`;
  app.querySelector('form').onsubmit = e => { e.preventDefault(); key = $('#k').value.trim(); load(); };
}
async function load(extra) {
  if (!key) return ask();
  if (!rows.length) app.innerHTML = '<h1>Guest list</h1><p style="margin-top:20px">Opening the list</p>';
  let r; try { r = await call(extra); } catch (e) { r = { err: 'net' }; }
  if (r.err === 'key') { key = ''; rows = []; try { localStorage.removeItem(KEY); } catch (e) {} return ask('That key didn’t open the list. Please check it.'); }
  if (!r.ok) { if (rows.length) { alert('Couldn’t reach the list. Check your internet and try again.'); return; } app.innerHTML = '<h1>Guest list</h1><p class="err">Couldn’t reach the list. Check your internet.</p><div class="row"><button class="btn" id="re">Try again</button></div>'; $('#re').onclick = () => load(); return; }
  try { localStorage.setItem(KEY, key); } catch (e) {}
  rows = r.rows; view();
}
function view() {
  const L = live(), by = a => L.filter(r => r.answer === a), y = by('yes'), mb = by('maybe'), no = by('no');
  app.innerHTML = `<h1>Guest list</h1>
    <div class="tot"><div><b>${sum(y, r => r.count)}</b>people coming</div><div><b>${sum(mb, r => r.count)}</b>people maybe</div><div><b>${no.length}</b>can’t come</div></div>
    <div class="row"><button class="btn" id="xl" type="button">Download Excel</button><button class="btn line" id="re" type="button">Refresh</button></div>
    <h2>People at each event</h2><table><thead><tr><th scope="col">Event</th><th scope="col">Coming</th><th scope="col">Maybe</th></tr></thead><tbody>${W.ask.map(e => `<tr><td>${esc(e.short)}</td><td>${sum(y.filter(r => r.events.includes(e.id)), r => r.count)}</td><td>${sum(mb.filter(r => r.events.includes(e.id)), r => r.count)}</td></tr>`).join('')}<tr><td>Jain meals</td><td>${sum(y, r => r.jain || 0)}</td><td>${sum(mb, r => r.jain || 0)}</td></tr></tbody></table>
    <h2>${L.length} ${L.length === 1 ? 'reply' : 'replies'}</h2><input class="in" id="q" type="search" placeholder="Find a name or number" aria-label="Find a name or number" value="${esc(q)}"><ul id="list"></ul>`;
  $('#re').onclick = () => load(); $('#xl').onclick = excel; $('#q').oninput = e => { q = e.target.value; list(); }; list();
}
function list() {
  const n = {}; live().forEach(r => { n[same(r.name)] = (n[same(r.name)] || 0) + 1; });
  const f = rows.filter(r => !q || same(r.name).includes(same(q)) || (r.phone || '').includes(q.replace(/\D/g, '') || 'none')).sort((a, b) => (a.removed ? 1 : 0) - (b.removed ? 1 : 0) || b.edited - a.edited);
  $('#list').innerHTML = f.map(r => `<li class="g${r.removed ? ' gone' : ''}"><div class="n"><b>${esc(r.name)}</b><span class="a">${SAY[r.answer]}${r.count ? ', ' + r.count : ''}</span></div>
    ${r.phone ? `<p><a href="tel:+91${esc(r.phone)}">${esc(r.phone)}</a></p>` : ''}${r.events.length ? `<p>${esc(evs(r).length === W.ask.length ? 'Everything' : evs(r).map(e => e.short).join(', '))}${r.jain ? `. Jain meals: ${r.jain}` : ''}</p>` : ''}${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
    <p>${when(r.edited)}${r.was && r.was !== r.answer ? `. Earlier said: ${SAY[r.was].toLowerCase()}` : ''}</p>${!r.removed && n[same(r.name)] > 1 ? '<p class="dup">Same name replied more than once. Check and remove the extra one.</p>' : ''}
    <button class="txt" type="button" data-id="${esc(r.id)}" data-do="${r.removed ? 'restore' : 'remove'}">${r.removed ? 'Put back' : 'Remove from the count'}</button></li>`).join('') || `<li class="g">${rows.length ? 'No one by that name yet.' : 'No replies yet. They’ll appear here as guests answer.'}</li>`;
  $('#list').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { b.disabled = true; load({ do: b.dataset.do, id: b.dataset.id }); } };
}
function excel() {
  const L = live(), head = ['Name', 'Phone', 'Answer', 'People', ...W.ask.map(e => e.short), 'Jain meals', 'Note', 'Replied (IST)', 'Earlier answer'];
  const body = L.slice().sort((a, b) => a.name.localeCompare(b.name)).map(r => [r.name, r.phone || '', SAY[r.answer], r.count, ...W.ask.map(e => r.events.includes(e.id) ? r.count : 0), r.jain || 0, r.note || '', when(r.edited), r.was && r.was !== r.answer ? SAY[r.was] : '']);
  const y = L.filter(r => r.answer === 'yes'), mb = L.filter(r => r.answer === 'maybe'), c = (a, id) => sum(a.filter(r => r.events.includes(id)), r => r.count);
  const blob = window.xlsx([{ name: 'Replies', widths: [28, 15, 14, 10, ...W.ask.map(() => 18), 12, 46, 20, 16], rows: [head, ...body] },
    { name: 'Headcount', widths: [26, 12, 12], rows: [['Event', 'Coming', 'Maybe'], ['Everyone', sum(y, r => r.count), sum(mb, r => r.count)], ...W.ask.map(e => [e.short, c(y, e.id), c(mb, e.id)]), ['Jain meals', sum(y, r => r.jain || 0), sum(mb, r => r.jain || 0)]] }]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'guest-list.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
load();
}
