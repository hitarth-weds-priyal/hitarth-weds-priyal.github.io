// Every picture on the page is drawn here: the table under the string lights, and the scenes the weekend moves through.
window.GARDEN = (() => {
const n = v => v.toFixed(1);
const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/* a coconut palm: trunk, and fronds built leaflet by leaflet */
function palm(x, y, h, lean, seed, trunk, leaf, spread = .5) {
  const q = rnd(seed), cx = x + lean, cy = y - h, L = h * spread, tw = h * .032;
  let spine = '', lf = '';
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = Math.PI * (-1.13 + 1.26 * i / (N - 1)) + (q() - .5) * .16, len = L * (.8 + q() * .3), drop = len * (.16 + .5 * Math.abs(Math.cos(a)) + q() * .12);
    const bend = (Math.cos(a) >= 0 ? 1 : -1) * len * .55 * (1 - Math.abs(Math.cos(a)));
    const P = t => [cx + Math.cos(a) * len * t + bend * t * t, cy + Math.sin(a) * len * t + drop * t * t];
    spine += `M${n(cx)} ${n(cy)}`;
    for (let t = .25; t <= 1.001; t += .25) { const p = P(t); spine += `L${n(p[0])} ${n(p[1])}`; }
    for (let t = .2; t < 1; t += .058) {
      const p = P(t), p2 = P(t + .02), th = Math.atan2(p2[1] - p[1], p2[0] - p[0]), l = len * .24 * Math.sin(Math.PI * (.08 + .84 * t));
      for (const s of [-1, 1]) { const b = th + s * .82; lf += `M${n(p[0])} ${n(p[1])}q${n(Math.cos(b) * l * .6)} ${n(Math.sin(b) * l * .6)} ${n(Math.cos(b) * l)} ${n(Math.sin(b) * l + l * .3)}`; }
    }
  }
  return `<path d="M${n(x - tw)} ${n(y)}Q${n(x + lean * .25 - tw * .7)} ${n(y - h * .55)} ${n(cx - tw * .42)} ${n(cy)}h${n(tw * .84)}Q${n(x + lean * .25 + tw * .9)} ${n(y - h * .55)} ${n(x + tw * 1.15)} ${n(y)}z" fill="${trunk}"/><g fill="none" stroke="${leaf}" stroke-linecap="round"><path d="${lf}" stroke-width="${n(Math.max(1, h * .0105))}"/><path d="${spine}" stroke-width="${n(Math.max(1, h * .011))}"/></g>`;
}

/* string lights hung in rows overhead, like the lawn in the couple's photograph */
function canopy(w, h, hy, f, seed, rows = 15) {
  const q = rnd(seed); let wires = '', bulbs = '';
  for (let k = 0; k < rows; k++) {
    const z = 2.35 * Math.pow(1.137, k), yT = 2.15 + q() * .25, sag = .5 + q() * .22, tilt = (q() - .5) * .5, X = 5.2, sx = v => w / 2 + f * v / z, sy = v => hy - f * (yT + tilt * v / X - sag * (1 - (v / X) ** 2)) / z;
    let d = '';
    for (let i = 0; i <= 24; i++) { const v = -X + 2 * X * i / 24; d += (i ? 'L' : 'M') + n(sx(v)) + ' ' + n(sy(v)); }
    wires += `<path d="${d}" stroke-width="${(1.5 / Math.sqrt(z)).toFixed(2)}"/>`;
    for (let v = -X + q() * .3; v < X; v += .27 + q() * .22) {
      const x = sx(v), y = sy(v); if (x < -10 || x > w + 10 || y < -10) continue;
      const r = Math.max(.9, h * .0062 / Math.sqrt(z)) * (.8 + q() * .5);
      bulbs += `<circle cx="${n(x)}" cy="${n(y + r)}" r="${r.toFixed(2)}" class="b${q() * 4 | 0}"/>`;
    }
  }
  return `<g stroke="#6d8176" fill="none" opacity=".5">${wires}</g><g class="bulbs">${bulbs}</g>`;
}

const LAMPS = 8;
/* the hero: a real perspective projection, drawn to fit any screen */
function table(w, h, lit) {
  const f = h * .62, cx = w / 2, hy = h * .485, eye = 1.5, top = .75;
  const X = (x, z) => cx + f * x / z, Y = (y, z) => hy + f * (eye - y) / z, pt = (x, y, z) => n(X(x, z)) + ' ' + n(Y(y, z));
  let o = `<defs><radialGradient id="hush" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(h * .25)}" r="1" gradientTransform="translate(${n(cx)} ${n(h * .25)}) scale(${n(Math.min(w * .52, h * .36))} ${n(h * .2)}) translate(${n(-cx)} ${n(-h * .25)})"><stop offset="0" stop-color="#000"/><stop offset=".62" stop-color="#1c1c1c"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="quiet" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="url(#hush)"/></mask></defs>`;
  const far = hy + h * .012;
  // the resort's long tiled roofs, far across the lawn
  const roof = (x, s) => `<path d="M${n(x)} ${n(far)}v${n(-17 * s)}l${n(-9 * s)} 0l${n(20 * s)} ${n(-17 * s)}h${n(76 * s)}l${n(20 * s)} ${n(17 * s)}h${n(-9 * s)}v${n(17 * s)}z" fill="#13291f"/><g class="win" fill="#e9bf73">${[14, 34, 54, 74].map(k => `<path d="M${n(x + k * s)} ${n(far - 3 * s)}v${n(-9 * s)}h${n(6 * s)}v${n(9 * s)}z"/>`).join('')}</g>`;
  const rs = h / 900;
  o += roof(cx - w * .5 + 26 * rs, rs * .95) + roof(cx + w * .5 - 124 * rs, rs * .95) + (w > 760 ? roof(cx - w * .29, rs * .8) + roof(cx + w * .24, rs * .8) : '');
  o += `<rect x="0" y="${n(hy)}" width="${w}" height="${n(h - hy)}" fill="#0e241c"/><g mask="url(#quiet)">${canopy(w, h, hy, f, 2702)}</g>`;
  const e = Math.max(0, w / 2 - h * .6);
  o += palm(e * .3 - w * .01, hy + h * .07, h * .3, 0, 5, '#142f25', '#193a2e', .44) + palm(w - e * .3 + w * .01, hy + h * .08, h * .335, 0, 9, '#142f25', '#193a2e', .42);
  if (w > 760) o += palm(e * .3 + w * .13, hy + h * .03, h * .24, h * .02, 21, '#142e25', '#193b2f', .5) + palm(w - e * .3 - w * .15, hy + h * .03, h * .22, -h * .02, 33, '#142e25', '#193b2f', .5);
  let chairs = '';
  for (let k = 13; k >= 0; k--) {
    const z = 1.32 + k * .66, z2 = z + .42, sw = Math.max(.7, 2.6 / z).toFixed(2);
    for (const s of [-1, 1]) {
      const x = s, xs = s * .72;
      if (Math.abs(X(x, z2) - cx) > w / 2 + 60) continue;
      let sl = '';
      for (let j = 1; j < 4; j++) { const zz = z + .42 * j / 4; sl += `M${pt(x, .5, zz)}L${pt(x * 1.02, .97, zz)}`; }
      chairs += `<g stroke="#87a294" stroke-width="${sw}" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M${pt(x, .02, z)}L${pt(x * 1.02, 1, z)}Q${pt(x * 1.03, 1.07, z + .21)} ${pt(x * 1.02, 1, z2)}L${pt(x, .02, z2)}" fill="#122c23" fill-opacity=".86"/><path d="${sl}" opacity=".7"/><path d="M${pt(x, .48, z)}L${pt(x, .48, z2)}L${pt(xs, .48, z2)}L${pt(xs, .48, z)}z" fill="#1b3a30"/><path d="M${pt(xs, .48, z)}L${pt(xs, .02, z)}"/></g>`;
    }
  }
  o += chairs;
  const zn = .8, zf = 13.5, q = x => `M${pt(-x, top, zn)}L${pt(-x, top, zf)}L${pt(x, top, zf)}L${pt(x, top, zn)}z`;
  o += `<path d="${q(.6)}" fill="#213f35"/><path d="M${pt(-.6, top, zn)}L${pt(-.6, top, zf)}M${pt(.6, top, zn)}L${pt(.6, top, zf)}" stroke="#a7bdb0" stroke-width="1.3"/><path d="${q(.225)}" fill="#17342a"/>`;
  for (let k = 12; k >= 0; k--) {
    const z = 1.02 + k * .66, u = f / z;
    for (const s of [-1, 1]) {
      const px = X(s * .42, z), py = Y(top, z), ry = f * .75 * .125 / (z * z);
      if (z > 7.5) { o += `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(.12 * u)}" ry="${n(ry)}" fill="#dfe2d4" opacity=".6"/>`; continue; }
      // a coupe for the toasts, a plate, a folded name card
      const gx = X(s * .285, z + .1), gy = Y(top, z + .1), g = f / (z + .1), a = v => n(v * g);
      o += `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(.128 * u)}" ry="${n(ry)}" fill="#d8dccd"/><ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(.088 * u)}" ry="${n(ry * .68)}" fill="#e9eade" stroke="#a9b5a3" stroke-width=".8"/>`
        + `<path d="M${n(px - .045 * u)} ${n(py)}l${n(.012 * u)} ${n(-.05 * u)}h${n(.066 * u)}l${n(.012 * u)} ${n(.05 * u)}z" fill="#fbfaf3" stroke="#a9b5a3" stroke-width=".6"/>`
        + `<g stroke="#cfe0d6" stroke-width=".9" fill="none"><path d="M${n(gx)} ${n(gy)}v${a(-.085)}M${n(gx - .022 * g)} ${n(gy)}h${a(.044)}"/><path d="M${n(gx - .038 * g)} ${n(gy - .135 * g)}q${a(.004)} ${a(.05)} ${a(.038)} ${a(.05)}q${a(.034)} 0 ${a(.038)} ${a(-.05)}z" fill="#e3c27a" fill-opacity=".3"/></g>`;
    }
  }
  let buds = ''; const c = rnd(8);
  for (let z = .86, i = 0; z < 11; z *= 1.021, i++) {
    const x = .055 * Math.sin(Math.log(z) * 9), u = f / z, s = i % 2 ? 1 : -1;
    buds += `<ellipse cx="${n(X(x, z) + s * .013 * u)}" cy="${n(Y(top + .008, z))}" rx="${n(.017 * u)}" ry="${n(.011 * u)}" transform="rotate(${s * (20 + c() * 30) | 0} ${n(X(x, z))} ${n(Y(top, z))})"/>`;
  }
  o += `<g fill="#f3f1e7">${buds}</g>`;
  let lamps = '';
  for (let i = LAMPS - 1; i >= 0; i--) {
    const z = 1.17 * Math.pow(1.38, i), u = f / z, x = X(i % 2 ? .165 : -.165, z), y = Y(top, z), lh = .33 * u, lw = lh * .6, fw = lw * .27, fh = fw * 44 / 30, fy = y - lh * .62;
    lamps += `<g class="lamp${i < lit ? ' on' : ''}" data-i="${i}"><ellipse class="pool" cx="${n(x)}" cy="${n(y)}" rx="${n(.5 * u)}" ry="${n(.17 * u)}" fill="url(#halo)"/><use href="#lampbody" x="${n(x - lw / 2)}" y="${n(y - lh)}" width="${n(lw)}" height="${n(lh)}"/><circle class="halo" cx="${n(x)}" cy="${n(fy - fh * .5)}" r="${n(.42 * u)}" fill="url(#halo)"/>${flame(x, fy, fw, fh, i)}</g>`;
  }
  return `<g id="room">${o}</g>${lamps}`;
}
/* position on the outer group, animation on the inner ones: a CSS transform would otherwise replace the placing */
const flame = (x, y, w, h, i = 0) => `<g transform="translate(${n(x)} ${n(y)})"><g class="flame"><g class="fl" style="animation-delay:-${(i * .7).toFixed(1)}s"><use href="#fl" x="${n(-w / 2)}" y="${n(-h)}" width="${n(w)}" height="${n(h)}"/></g></g></g>`;

/* Saturday, 11 am: the red-roofed reception among the palms, the sea behind it */
function arrival() {
  const tiles = (x1, x2, y1, y2, inset) => { let d = ''; for (let i = 1; i < 14; i++) { const t = i / 14; d += `M${n(x1 + inset + (x2 - x1 - 2 * inset) * t)} ${y1}L${n(x1 + (x2 - x1) * t)} ${y2}`; } return `<path d="${d}" stroke="#7d3327" stroke-width="1.2" opacity=".55"/>`; };
  const pil = x => `<path d="M${x} 300h13v92h-13z" fill="#4c5552"/><path d="M${x} 318h13M${x} 338h13M${x} 358h13M${x} 376h13" stroke="#68726e" stroke-width="1.5"/>`;
  let rail = ''; for (let x = 306; x < 494; x += 9) rail += `M${x} 270l9 18M${x + 9} 270l-9 18`;
  return `<svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0 262h800v60H0z" fill="#8db8b0"/><path d="M0 262h800" stroke="#f3f1e7" stroke-width="1.5" opacity=".8"/><path d="M60 278h90M210 290h60M560 276h80M690 292h70" stroke="#f3f1e7" stroke-width="1.5" opacity=".55"/>
    <path d="M0 330c60-34 100-20 150-28s80-22 140-10 160 4 230-6 120 10 170 4 70-8 110 6v90H0z" fill="#5f8f76"/>
    ${palm(74, 400, 215, 18, 3, '#5b5a45', '#3e7359')}${palm(176, 392, 150, -14, 14, '#6a6750', '#4f836a')}${palm(640, 392, 168, 12, 8, '#6a6750', '#4f836a')}${palm(732, 402, 232, -22, 6, '#5b5a45', '#3e7359')}
    <path d="M0 372c120-16 250-10 400-10s290-6 400 10v148H0z" fill="#2f5a45"/>
    <path d="M362 392h76l70 128H292z" fill="#d6ddcf"/>
    <path d="M250 296h300v96H250z" fill="#efe9d6"/><path d="M300 216h200v82H300z" fill="#f5f0e0"/>
    <path d="M362 300h76v92h-76z" fill="#24443a"/><path d="M400 300v92M362 330h76" stroke="#efe9d6" stroke-width="2.500"/><path d="M372 392v-56h22v56M406 392v-56h22v56" fill="#e9bf73" opacity=".7"/>
    <path d="M376 266v-20a24 24 0 0 1 48 0v20z" fill="#5a3b28"/><path d="M400 222v44M376 246h48" stroke="#efe9d6" stroke-width="2"/>
    <path d="M318 232h34v34h-34zM448 232h34v34h-34z" fill="#3a5b50"/><path d="M335 232v34M465 232v34" stroke="#f5f0e0" stroke-width="2"/>
    <path d="M268 322h40v36h-40zM492 322h40v36h-40z" fill="#3a5b50"/><path d="M288 322v36M512 322v36" stroke="#efe9d6" stroke-width="2"/>
    <path d="M302 270h196M302 288h196" stroke="#1f2b27" stroke-width="2.500"/><path d="${rail}" stroke="#1f2b27" stroke-width="1.200"/>
    <path d="M228 302l34-32h40v18h196v-18h40l34 32z" fill="#a5493a"/>${tiles(228, 302, 270, 302, 30)}${tiles(498, 572, 270, 302, 30)}
    <path d="M280 220l62-58h116l62 58z" fill="#b05340"/>${tiles(280, 520, 162, 220, 62)}<path d="M340 162h120" stroke="#7d3327" stroke-width="4" stroke-linecap="round"/>
    <path d="M342 160v-12M400 160v-16M458 160v-12" stroke="#7d3327" stroke-width="3" stroke-linecap="round"/><circle cx="342" cy="146" r="3" fill="#7d3327"/><circle cx="400" cy="142" r="3.500" fill="#7d3327"/><circle cx="458" cy="146" r="3" fill="#7d3327"/>
    ${pil(330)}${pil(457)}<path d="M322 298h156v8H322z" fill="#e2dac3"/>
    ${palm(236, 420, 128, -10, 25, '#4c4b39', '#2f6049', .52)}${palm(566, 424, 138, 14, 18, '#4c4b39', '#2f6049', .52)}
    <g fill="#24493a"><ellipse cx="268" cy="396" rx="34" ry="15"/><ellipse cx="318" cy="399" rx="24" ry="11"/><ellipse cx="532" cy="396" rx="36" ry="15"/><ellipse cx="482" cy="399" rx="24" ry="11"/></g>
  </svg>`;
}

/* 11:30: a thali seen from above, on a banana leaf */
function lunch() {
  let ribs = ''; for (let i = 0; i < 26; i++) { const x = 34 + i * 20.5; ribs += `M${x} 150q-4-50 12-${Math.round(96 - Math.abs(i - 12) * 3.2)}M${x} 150q-4 50 12 ${Math.round(96 - Math.abs(i - 12) * 3.2)}`; }
  const bowl = (a, fill, extra = '') => { const x = 300 + Math.cos(a) * 71, y = 150 + Math.sin(a) * 71; return `<circle cx="${n(x)}" cy="${n(y)}" r="24" fill="#cdd5cc"/><circle cx="${n(x)}" cy="${n(y)}" r="19.500" fill="${fill}"/><path d="M${n(x - 12)} ${n(y - 9)}q6-7 14-6" stroke="#fff" stroke-width="2" opacity=".55" fill="none" stroke-linecap="round"/>${extra}`; };
  return `<svg viewBox="0 0 600 300" aria-hidden="true"><path d="M8 150C90 52 190 34 320 36s220 48 272 114c-52 66-142 112-272 114S90 248 8 150z" fill="#4b8464"/><path d="${ribs}" stroke="#5f9a78" stroke-width="1.500" fill="none"/><path d="M8 150h584" stroke="#8fbf9c" stroke-width="4"/>
    <circle cx="300" cy="150" r="114" fill="#b3beb4"/><circle cx="300" cy="150" r="107" fill="#e4e9e0"/><circle cx="300" cy="150" r="98" fill="#d5dcd2"/>
    ${bowl(-2.75, '#d99a2b')}${bowl(-2.05, '#7a9a3a')}${bowl(-1.35, '#f7f3e3')}${bowl(-.65, '#b5502f')}${bowl(.05, '#e9c46a')}
    <circle cx="270" cy="184" r="33" fill="#e6c78c"/><circle cx="279" cy="178" r="33" fill="#efd6a2"/><path d="M262 166q9-7 16-3M284 190q9 2 14-4M271 186q4 3 8 1" stroke="#c89a56" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="341" cy="196" rx="27" ry="20" fill="#fbfaf3"/><path d="M326 192l6 2M338 187l5 3M348 196l6-2M334 203l6-1M345 205l5-3" stroke="#d8d9c9" stroke-width="2" stroke-linecap="round"/><path d="M305 222a12 12 0 0 1 22 0z" fill="#e8d24e" stroke="#b79f28" stroke-width="1.500"/></svg>`;
}

/* 5:30: the sun going down into the sea */
function sunset() {
  let gl = ''; for (let i = 0; i < 9; i++) gl += `M${400 - 74 + i * 7 + (i % 2) * 8} ${262 + i * 11}h${148 - i * 13}`;
  return `<svg viewBox="0 0 800 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="400" cy="214" r="66" fill="#fbe3a6"/><path d="M0 250h800v210H0z" fill="#54405a"/><path d="M0 250h800v26H0z" fill="#8f5a63"/><path d="M0 276h800v26H0z" fill="#6e4b60"/><path d="${gl}" stroke="#fbe3a6" stroke-width="3" stroke-linecap="round" opacity=".75"/>
    ${palm(168, 430, 262, 30, 6, '#132019', '#132019', .46)}${palm(246, 436, 190, -16, 12, '#132019', '#132019', .5)}${palm(642, 432, 240, -26, 4, '#132019', '#132019', .47)}${palm(28, 432, 214, 18, 31, '#132019', '#132019')}${palm(768, 436, 205, 8, 23, '#132019', '#132019')}
    <path d="M0 376c100-22 220-8 330-4s180-16 280-10 140 10 190 0v98H0z" fill="#0b1c17"/></svg>`;
}

/* late: the lights keep time */
function lights(w = 800, h = 260) {
  let wires = '', b = ''; const q = rnd(77);
  for (let k = 0; k < 6; k++) {
    const y0 = 6 + k * 30, sag = 46 + q() * 26; wires += `<path d="M-10 ${n(y0)}Q${w / 2} ${n(y0 + sag * 2)} ${w + 10} ${n(y0 + 8)}"/>`;
    for (let i = 0; i < 34; i++) { const t = (i + .5) / 34, x = (1 - t) ** 2 * -10 + 2 * t * (1 - t) * w / 2 + t * t * (w + 10), y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (y0 + sag * 2) + t * t * (y0 + 8); b += `<circle cx="${n(x)}" cy="${n(y + 4)}" r="${n(3 + q() * 1.600)}" style="animation-delay:${(((i + k * 2) % 8) * .24).toFixed(2)}s"/>`; }
  }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g stroke="#6d8176" fill="none" opacity=".6">${wires}</g><g class="beat" fill="#ffe3a1">${b}</g></svg>`;
}

/* Sunday: chai */
function chai() {
  const cup = (x, y) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="66" rx="58" ry="10" fill="#c3d2c7"/><ellipse cx="0" cy="63" rx="52" ry="8" fill="#f9f8f1"/><path d="M-30-6h60l-7 56q-1 10-11 10h-24q-10 0-11-10z" fill="#e8efe6" fill-opacity=".75" stroke="#8fa79a" stroke-width="1.500"/><path d="M-28.500 8h57l-5.500 42q-1 8-9 8h-28q-8 0-9-8z" fill="#b87842"/><ellipse cx="0" cy="8" rx="28.500" ry="4.500" fill="#cf9159"/><path d="M-24-2l5 48" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/></g>`;
  return `<svg viewBox="0 0 400 230" aria-hidden="true"><g class="steam" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M138 106c-14-18 12-28 0-48s10-26 2-42"/><path d="M262 112c-14-18 12-28 0-48s10-26 2-42"/></g>${cup(138, 132)}${cup(262, 138)}</svg>`;
}
const sky = (w, h) => canopy(w, h, h * .56, h * .62, 613, 13);
return { table, sky, flame, arrival, lunch, sunset, lights, chai, LAMPS };
})();
