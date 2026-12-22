{
const API = 'https://script.google.com/macros/s/AKfycbxaw34LLf5cztFsdomobpC2FdlSuIWxxdoMuzka7qJ7Quzjt-_6XmkbiaXW1fzvwBp8DA/exec';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const URLAPI = LOCAL ? '/api' : API;
const W = window.WEDDING, SKEY = 'hp-replies-v1';
const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
if (!reduce.matches) document.documentElement.classList.add('motion');
const hero = $('#hero'), scene = $('#scene');

/* ---------- replies kept on this phone: [{token, name}] with the current one last ---------- */
const mine = {
  get() { try { const v = JSON.parse(localStorage.getItem(SKEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && x.token) : []; } catch (e) { return []; } },
  put(token, name) { const v = this.get().filter(x => x.token !== token); v.push({ token, name }); this.set(v); },
  drop(token) { this.set(this.get().filter(x => x.token !== token)); },
  set(v) { try { localStorage.setItem(SKEY, JSON.stringify(v)); } catch (e) {} },
};
let linked = null;                                   // arrived through a private "change my reply" link
{
  const m = /^#r=([a-z0-9-]{36}\.[a-z0-9-]{36})$/.exec(location.hash);
  if (m) { linked = m[1]; history.replaceState(null, '', location.pathname + location.search); }
}

/* ---------- the drawn scenes ---------- */
const G = window.GARDEN, LAMPS = G.LAMPS;
let lit = 0, drawnW = 0, drawnH = 0;
function draw() {
  const w = hero.clientWidth, h = hero.clientHeight;
  if (w === drawnW && Math.abs(h - drawnH) < 90) return;    // ignore the address bar sliding away
  drawnW = w; drawnH = h;
  scene.setAttribute('viewBox', `0 0 ${w} ${h}`);
  scene.innerHTML = G.table(w, h, lit);
}
draw();
addEventListener('resize', draw);
document.querySelectorAll('[data-art]').forEach(el => { el.innerHTML = G[el.dataset.art](); });

/* ---------- soft piano: starts with the first lamp, stops when the page is hidden ---------- */
const sound = $('#sound');
let ac = null, pianoIn = false, wantMusic = false;
function audio() {                                    // must first run inside a tap, or phones refuse to play
  const C = window.AudioContext || window.webkitAudioContext;
  if (!ac && C) { try { ac = new C(); } catch (e) { ac = null; } }
  return ac;
}
async function piano(startAt) {
  if (pianoIn) return;
  pianoIn = true;
  for (const f of ['piano.m4a', 'piano.mp3']) {
    try {
      const r = await fetch(f); if (!r.ok) continue;
      const data = await r.arrayBuffer(), buf = await new Promise((y, n) => { const p = ac.decodeAudioData(data, y, n); if (p && p.catch) p.catch(n); });
      const s = ac.createBufferSource(), g = ac.createGain(), t = Math.max(startAt, ac.currentTime + .05);
      s.buffer = buf; s.loop = true; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.8, t + 1.2);
      s.connect(g); g.connect(ac.destination); s.start(t);
      return;
    } catch (e) {}
  }
  pianoIn = false; wantMusic = false; paintSound();     // could not load: the button shows it as off, a tap tries again
}
function paintSound() { sound.hidden = !W.piano; sound.setAttribute('aria-pressed', String(wantMusic)); }
function play(on, delay = 0) {
  if (!W.piano || !audio()) return;
  wantMusic = on;
  if (on) { ac.resume().catch(() => {}); piano(ac.currentTime + delay); } else ac.suspend().catch(() => {});
  paintSound();
}
sound.addEventListener('click', () => play(!wantMusic));
document.addEventListener('visibilitychange', () => { if (ac) (document.hidden || !wantMusic ? ac.suspend() : ac.resume()).catch(() => {}); });
let lastY = 0;                                       // the button steps aside while reading on, and returns on the way up
addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - lastY) < 12) return; sound.classList.toggle('away', y > lastY && y > innerHeight * .5); lastY = y; }, { passive: true });

/* ---------- the dance: scrolling turns the couple ---------- */
if (W.danceFrames) {
  const box = $('#dance'), cv = $('#turn'), cx = cv.getContext('2d'), line = $('#line'), N = W.danceFrames, im = [];
  const sky = $('#sky');
  const paintSky = () => { const w = sky.clientWidth || innerWidth, h = sky.clientHeight || innerHeight; sky.setAttribute('viewBox', `0 0 ${w} ${h}`); sky.innerHTML = G.sky(w, h); };
  box.hidden = false; paintSky(); addEventListener('resize', paintSky);
  if (reduce.matches) { box.style.height = 'auto'; const i = new Image(); i.src = 'dance/still.webp'; i.alt = cv.getAttribute('aria-label'); cv.replaceWith(i); line.textContent = ''; }
  else {
    let at = -1, queued = false, begun = false;
    const show = k => { let j = k; while (j > 0 && !(im[j] && im[j].complete && im[j].naturalWidth)) j--; if (j === at || !(im[j] && im[j].naturalWidth)) return; at = j; cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(im[j], 0, 0, cv.width, cv.height); };
    const frame = () => { queued = false; const r = box.getBoundingClientRect(), t = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); show(Math.round(t * (N - 1))); line.style.opacity = t > .06 && t < .9 ? 0 : 1; line.textContent = t > .5 ? 'And then the toasts begin.' : 'Keep scrolling. They’ll dance.'; };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    const begin = () => { if (begun) return; begun = true; for (let i = 0; i < N; i++) { im[i] = new Image(); im[i].onload = ask; im[i].src = `dance/f${String(i).padStart(2, '0')}.webp`; } };
    if ('IntersectionObserver' in window) new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { begin(); io.disconnect(); } }, { rootMargin: '2400px 0px' }).observe(box); else begin();
    addEventListener('scroll', ask, { passive: true });
  }
}

/* ---------- lighting: the flame travels down the table, one soft plucked note per lamp ---------- */
function pluck(i) {
  if (!ac) return;
  const hz = [220, 277.18, 329.63, 369.99, 440, 554.37, 659.26, 880][i], t = ac.currentTime + .01;
  [[1, .13, 1.9], [2, .05, 1.1], [3.01, .02, .6]].forEach(([m, v, d]) => {
    const s = ac.createOscillator(), g = ac.createGain();
    s.type = m === 1 ? 'triangle' : 'sine'; s.frequency.value = hz * m;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(g); g.connect(ac.destination); s.start(t); s.stop(t + d + .05);
  });
}
let started = false;
function lightOne(i, sound) {
  lit = Math.max(lit, i + 1);
  const g = scene.querySelector(`.lamp[data-i="${i}"]`);
  if (g) g.classList.add('on');
  if (sound) pluck(i);
}
function lightAll(how) {                              // 'tap' plays the ceremony, 'now' is already lit
  if (started) return;
  started = true;
  if (how === 'tap' && !reduce.matches) {
    play(true, 2.3);
    lightOne(0, true);
    setTimeout(() => hero.classList.add('lit'), 500);
    for (let i = 1; i < LAMPS; i++) setTimeout(() => lightOne(i, true), 420 + i * 260);
  } else {
    if (how === 'tap') play(true); else sound.hidden = !W.piano;
    if (how !== 'tap') hero.classList.add('now');
    for (let i = 0; i < LAMPS; i++) lightOne(i, false);
    hero.classList.add('lit');
  }
  if (how === 'tap') setTimeout(() => $('#names').focus({ preventScroll: true }), 900);
}
$('#light').addEventListener('click', () => lightAll('tap'));
scene.addEventListener('click', () => lightAll('tap'));
addEventListener('scroll', () => { if (scrollY > 60) lightAll('now'); }, { passive: true });

{
  const v = W.venue;
  $('#where').textContent = `${v.name}, Gholvad`;
  $('#notes').innerHTML = `<div><dt>Where</dt><dd>${esc(v.name)}<br>${esc(v.place)}<br><a href="${esc(v.map)}" target="_blank" rel="noopener">Open in Maps</a></dd></div>
    <div><dt>By road</dt><dd>Around three and a half hours from Mumbai. Leave by seven and you’ll be there for eleven.</dd></div>
    <div><dt>By train</dt><dd>Gholvad station is a short walk from the resort.</dd></div>
    <div><dt>The weather</dt><dd>Warm by day, around 23 degrees after dinner. A light shawl is plenty.</dd></div>`;
}

/* ---------- the reply ---------- */
const sheet = $('#reply');
const ANSWERS = { yes: 'Yes, we’ll be there', maybe: 'Maybe, still working it out', no: 'Sadly, we can’t' };
const NET = 'That didn’t go through. Check your internet and press Send again.';
const ERR = { name: 'Please tell us your name.', answer: 'Please choose Yes, Maybe or Can’t.', events: 'Pick at least one thing you’ll join us for.', count: 'Please check how many of you are coming.', jain: 'Jain meals can’t be more than the number coming.', full: 'Our list is full. Please message the family directly.' };
async function call(body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
  try { return await (await fetch(URLAPI, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal })).json(); }
  finally { clearTimeout(t); }
}
const HEAD = (t, s) => `<p class="guj" lang="gu">પધારજો</p><h2 id="rh" tabindex="-1">${t}</h2>${s ? `<p class="lead">${s}</p>` : ''}`;

function form(token, was) {
  const d = was || { name: '', answer: '', events: W.ask.map(e => e.id), count: 1, jain: 0, note: '' };
  let count = d.count || 1, jain = d.jain || 0;
  const evs = d.events && d.events.length ? d.events : W.ask.map(e => e.id);
  sheet.innerHTML = HEAD(token ? 'Change your reply' : 'Will you join us?', W.replyBy && !token ? `Please reply by ${esc(W.replyBy)}.` : '') + `<form novalidate>
    <div class="f"><label class="lab" for="nm">Your name</label><input class="in1" id="nm" type="text" maxlength="60" autocomplete="name" autocapitalize="words" enterkeyhint="done" value="${esc(d.name)}"></div>
    <fieldset class="f"><legend class="lab">Can you come?</legend><div class="opts">${Object.keys(ANSWERS).map(k => `<label class="opt"><input type="radio" name="answer" value="${k}"${d.answer === k ? ' checked' : ''}><span class="bx"><svg viewBox="0 0 20 20" aria-hidden="true"><use href="#tick"/></svg></span><span>${ANSWERS[k]}</span></label>`).join('')}</div></fieldset>
    <div class="more" id="more" hidden>
      <fieldset class="f"><legend class="lab">What will you join us for?</legend><span class="hint">Everything is ticked. Tap anything you’ll miss.</span><div class="opts">${W.ask.map(e => `<label class="opt"><input type="checkbox" name="ev" value="${esc(e.id)}"${evs.includes(e.id) ? ' checked' : ''}><span class="bx"><svg viewBox="0 0 20 20" aria-hidden="true"><use href="#tick"/></svg></span><span>${esc(e.short)}<small>${esc(e.when)}</small></span></label>`).join('')}</div></fieldset>
      <div class="f"><span class="lab" id="cl">How many of you, including you?</span><div class="stepper" role="group" aria-labelledby="cl"><button type="button" data-s="count" data-d="-1" aria-label="One fewer">−</button><output id="count" aria-live="polite"></output><button type="button" data-s="count" data-d="1" aria-label="One more">+</button></div></div>
      <div class="f"><span class="lab" id="jl">How many Jain meals?</span><div class="stepper" role="group" aria-labelledby="jl"><button type="button" data-s="jain" data-d="-1" aria-label="One fewer Jain meal">−</button><output id="jain" aria-live="polite"></output><button type="button" data-s="jain" data-d="1" aria-label="One more Jain meal">+</button></div></div>
    </div>
    <div class="f" id="notef" hidden><label class="lab" for="note">Anything you’d like to tell us?</label><span class="hint" id="nh"></span><textarea class="in1" id="note" maxlength="300" rows="3" aria-describedby="nh">${esc(d.note || '')}</textarea></div>
    <p class="err" id="err" role="alert"></p>
    <button class="btn send" id="send" type="submit">Send my reply</button>${token ? '<button class="text" id="keep" type="button">Keep my reply as it was</button>' : ''}
  </form>`;
  const fm = sheet.querySelector('form'), err = $('#err');
  const ans = () => (fm.querySelector('[name=answer]:checked') || {}).value || '';
  const paint = () => {
    const a = ans();
    $('#more').hidden = !(a === 'yes' || a === 'maybe');
    $('#notef').hidden = !a;
    $('#nh').textContent = a === 'no' ? 'A few words for the couple, if you like.' : 'Names of the others, allergies, help you’ll need. Leave it empty if there’s nothing.';
    $('#count').textContent = count; $('#jain').textContent = jain;
    fm.querySelectorAll('[data-s]').forEach(b => { const v = b.dataset.s === 'count' ? count : jain, lo = b.dataset.s === 'count' ? 1 : 0, hi = b.dataset.s === 'count' ? 12 : count; b.disabled = b.dataset.d === '1' ? v >= hi : v <= lo; });
  };
  paint();
  fm.addEventListener('change', () => { err.textContent = ''; paint(); });
  fm.addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    if (b.dataset.s === 'count') { count += +b.dataset.d; jain = Math.min(jain, count); } else jain += +b.dataset.d;
    paint();
  });
  if (token) $('#keep').onclick = () => done(token, was, false);
  fm.addEventListener('submit', async e => {
    e.preventDefault();
    const a = ans(), body = { op: 'rsvp', token: token || undefined, name: $('#nm').value.trim(), answer: a, events: a === 'no' ? [] : [...fm.querySelectorAll('[name=ev]:checked')].map(x => x.value), count, jain, note: $('#note').value };
    const bad = body.name.length < 2 ? 'name' : !a ? 'answer' : a !== 'no' && !body.events.length ? 'events' : '';
    if (bad) { err.textContent = ERR[bad]; if (bad === 'name') $('#nm').focus(); return; }
    const s = $('#send'); s.disabled = true; s.textContent = 'Sending'; err.textContent = '';
    try {
      const r = await call(body);
      if (r.ok) { if (token && r.token !== token) mine.drop(token); mine.put(r.token, r.rsvp.name); done(r.token, r.rsvp, true); return; }
      err.textContent = ERR[r.err] || NET;
    } catch (x) { err.textContent = NET; }
    s.disabled = false; s.textContent = 'Send my reply';
  });
}

const THANKS = {
  yes: ['Your lamp is lit', 'We can’t wait to have you at the table.'],
  maybe: ['We’ve kept a place for you', 'Your lamp is burning low until you know. Come back and tell us when you do.'],
  no: ['We’ll miss you', 'We’ll light a lamp for you that evening.'],
};
function ownLamp(a) {                                 // yes: full flame on the table; maybe: low flame; no: a lamp on the windowsill
  const s = { yes: 1, maybe: .55, no: .85 }[a], fw = 22 * s, fh = 32 * s;
  const back = a === 'no'
    ? '<path d="M110 0v214M290 0v214M200 0v214M110 92h180" stroke="#3c5a4d" stroke-width="3" fill="none"/><path d="M84 214h232v12H84z" fill="#2a4a3e"/>'
    : '<path d="M-200 214h800v200h-800z" fill="#1b372d"/><path d="M-200 214h800" stroke="#a7bdb0" stroke-width="1.300"/>';
  return `<svg viewBox="0 0 400 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${back}<circle cx="200" cy="128" r="${190 * s}" fill="url(#halo)"/><ellipse cx="200" cy="222" rx="${150 * s}" ry="${20 * s}" fill="url(#halo)"/><use href="#lampbody" x="152" y="60" width="96" height="160"/><g class="on">${G.flame(200, 121, fw, fh)}</g></svg>`;
}
function done(token, r, fresh) {
  const [t, s] = THANKS[r.answer], evs = W.ask.filter(e => r.events.includes(e.id)), others = mine.get().filter(x => x.token !== token);
  const link = location.origin + location.pathname + '#r=' + token;
  const wa = 'https://wa.me/?text=' + encodeURIComponent(`My reply for Hitarth and Priyal, 6 and 7 February. I can change it here: ${link}`);
  sheet.innerHTML = `<div class="own">${ownLamp(r.answer)}<p class="nm">${esc(r.name)}</p></div><h2 id="rh" tabindex="-1">${t}</h2><p class="lead">${s}</p>
    ${r.answer === 'no' ? '' : `<ul class="sum"><li>${r.count === 1 ? 'Just you' : r.count + ' of you'}${r.jain ? `, ${r.jain} Jain ${r.jain === 1 ? 'meal' : 'meals'}` : ''}</li>${evs.map(e => `<li>${esc(e.short)}</li>`).join('')}</ul>`}
    <div class="after"><button class="btn" id="chg" type="button">Change my reply</button>
    <a class="text" href="${esc(wa)}" target="_blank" rel="noopener">Send myself a private link to change it later</a>
    <button class="text" id="new" type="button">Reply for someone else</button>
    ${others.map(x => `<button class="text" data-o="${esc(x.token)}" type="button">See ${esc(x.name)}’s reply</button>`).join('')}</div>`;
  $('#goreply').textContent = 'My reply';
  $('#chg').onclick = () => { form(token, r); toTop(); };
  $('#new').onclick = () => { form(null); toTop(); };
  sheet.querySelectorAll('[data-o]').forEach(b => { b.onclick = () => load(b.dataset.o); });
  if (fresh) toTop();
}
function toTop() { sheet.scrollIntoView({ block: 'start', behavior: reduce.matches ? 'auto' : 'smooth' }); const h = $('#rh'); if (h) h.focus({ preventScroll: true }); }
async function load(token) {
  sheet.innerHTML = HEAD('Finding your reply');
  try {
    const r = await call({ op: 'me', token });
    if (r.ok) { mine.put(token, r.rsvp.name); done(token, r.rsvp, false); return; }
    if (r.err === 'token') { mine.drop(token); form(null); return; }
  } catch (e) {}
  sheet.innerHTML = HEAD('We couldn’t load your reply', 'Your reply is safe. Check your internet and try again.') + '<div class="after"><button class="btn" id="again" type="button">Try again</button></div>';
  $('#again').onclick = () => load(token);
}
const last = linked || (mine.get().slice(-1)[0] || {}).token;
if (last) { lightAll('now'); load(last).then(() => { if (linked) toTop(); }); } else form(null);
}
