{
const W = window.WEDDING;
const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
if (!reduce.matches) document.documentElement.classList.add('motion');
const hero = $('#hero'), LAMPS = 8;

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

/* ---------- the lights: soft plucked notes as they come on ---------- */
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
function lightAll(how) {                              // 'tap' switches the bulbs on one by one, 'now' finds them already on
  if (started) return;
  started = true;
  if (how === 'tap') play(true, reduce.matches ? 0 : 2.3);
  else if (W.piano) paintSound();
  if (how === 'tap') { LENS.light(); for (let i = 0; i < LAMPS; i++) setTimeout(() => pluck(i), 120 + i * 270); } else LENS.now();
  hero.classList.add('lit');
  if (how === 'tap') setTimeout(() => $('#names').focus({ preventScroll: true }), 900);
}
$('#light').addEventListener('click', () => lightAll('tap'));
const onScroll = () => { if (scrollY > 60) lightAll('now'); hero.classList.toggle('gone', scrollY > innerHeight * .28); };
addEventListener('scroll', onScroll, { passive: true });

{
  const v = W.venue;
  $('#where').textContent = `${v.name}, Gholvad`;
  $('#notes').innerHTML = `<div><dt>Where</dt><dd>${esc(v.name)}<br>${esc(v.place)}<br><a href="${esc(v.map)}" target="_blank" rel="noopener">Open in Maps</a></dd></div>
    <div><dt>By road</dt><dd>Around three and a half hours from Mumbai. Leave by seven and you’ll be there in good time for lunch.</dd></div>
    <div><dt>By train</dt><dd>Gholvad station is a short walk from the resort.</dd></div>
    <div><dt>The weather</dt><dd>Warm by day, around 23 degrees in the evening. A light shawl is plenty.</dd></div>`;
}
}
