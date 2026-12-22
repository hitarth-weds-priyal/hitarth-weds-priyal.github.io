// The camera. One full-screen canvas holds the photographs; scrolling throws the focus from one to the next, so the lights
// swell into soft discs and settle as the following scene. The opening switches on the real bulbs in the couple's photo.
window.LENS = (() => {
const cv = document.getElementById('lens'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
const secs = [...document.querySelectorAll('[data-scene]')];
const wide = () => innerWidth / innerHeight > .8;
const src = s => s.dataset.scene === 'hero' ? 'img/hero.jpg' : `img/${s.dataset.scene}-${wide() ? 'w' : 't'}.jpg?2`;
if (!gl) {                                             // no WebGL: plain photographs behind the words
  document.documentElement.classList.add('nolens');
  secs.forEach(s => { s.style.backgroundImage = `url(${src(s)})`; });
  return { light: () => {}, now: () => {} };
}
const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D A, B, M, N; uniform vec2 res, sa, sb, oa, ob, px; uniform float ma, mb, into; uniform vec4 ga, gb; uniform vec2 ra, rb;
uniform float gone, t, lit, time, heroA, zoom, dim, lod;
float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898,78.233)))*43758.5453); }
vec2 cover(vec2 u, vec2 s, vec2 off, float z){ return off + (u-.5)*s/z; }
// the opening photograph: dark, then lit bulb by bulb
vec3 hero(vec2 u, float l){
  vec2 q = u;
  vec4 m = texture(M, q);
  vec3 c = textureLod(A, q, l).rgb, soft = textureLod(A, q, 6.).rgb;
  float on = smoothstep(0., .010, lit*1.12 - m.r);
  float amb = smoothstep(0., 1., clamp(lit*1.25 - .2 - .22*q.y, 0., 1.));
  float tw = 1. + .16*sin(time*(1.1+m.r*2.3) + m.r*90.)*m.g;
  float pop = on*(1.-smoothstep(.012,.12,lit*1.12-m.r));
  vec3 base = mix(mix(c, soft, m.g)*vec3(.15,.185,.225), c, amb);
  vec3 bulbs = mix(base, c*tw*(1.+pop*1.5), m.g*on);
  return mix(bulbs, bulbs + vec3(.10,.065,.025)*(1.-amb)*on*smoothstep(.55,.0,q.y), 1.);
}
vec3 one(int w, vec2 u, float l){ return w==0 ? (heroA>.5 ? hero(u,l) : textureLod(A,u,l).rgb) : textureLod(B,u,l).rgb; }
// a round lens: 44 samples on a sunflower disc, bright points weigh more, so lights become discs instead of smears
vec3 lens(int w, vec2 u, vec2 s, float r){
  if (r < .0008) return one(w,u,0.);
  vec3 a = vec3(0.); float n = 0., j = h(gl_FragCoord.xy)*6.283;
  vec2 asp = vec2(s.x/(res.x/res.y), s.y);
  for (int i=0;i<44;i++){
    float f=(float(i)+.5)/44., an=float(i)*2.39996+j*.035, rr=sqrt(f)*r;
    vec3 c = one(w, u+vec2(cos(an),sin(an))*rr*asp, lod+log2(1.+r*230.));
    float k = 1.+pow(max(c.r,max(c.g,c.b)),4.)*26.;
    a += c*k; n += k;
  }
  return a/n;
}
float reach(float e, vec2 r){ return smoothstep(r.x, r.y, e); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
vec3 look(vec3 c, vec2 u, float m, float s){
  float asp = res.x/res.y, L = dot(c, vec3(.3,.59,.11)); vec2 a = vec2(u.x*asp, u.y);
  if (m < .5) return c;
  if (m < 1.5) {                                        // 11 am: clear sun coming through the trees
    c = pow(c, vec3(.90)) * vec3(1.02,1.03,1.04);
    float ray = n2(vec2((a.x - a.y*.55)*5. + time*.05, time*.07));
    return c + vec3(1.,.96,.82)*smoothstep(.45,.95,ray)*.20*(1.-u.y);
  }
  if (m < 2.5) {                                        // 11:30 am: leaf shade moving over the table
    float leaf = n2(a*5.5 + vec2(time*.10, sin(time*.35)*.25))*.65 + n2(a*13. - vec2(time*.08,0.))*.35;
    return c * mix(.80, 1.14, smoothstep(.34,.62,leaf)) * vec3(1.05,1.,.93);
  }
  if (m < 3.5) {                                        // 5:30 pm: the light turns from gold to rose as you scroll
    c *= mix(vec3(1.10,1.,.84), vec3(1.02,.80,.88), s);
    return c + mix(vec3(1.,.62,.22), vec3(.95,.34,.34), s)*exp(-3.2*length(a - vec2(.5*asp, .34+.20*s)))*.42;
  }
  if (m < 4.5) {                                        // dinner: candles
    float f = .94 + .07*n2(vec2(time*3.1, 1.)) + .04*n2(vec2(time*7.7, 5.));
    return c * f * vec3(1.08,.97,.82);
  }
  if (m < 5.5) {                                        // the toast: bubbles rising
    vec3 g = mix(c, vec3(L)*vec3(1.30,.92,.50), .30)*.92;
    for (int i=0;i<3;i++){
      float z = 9.+float(i)*7.; vec2 p = a*z + vec2(0., time*(.35+.16*float(i))), id = floor(p); p = fract(p)-.5;
      float rn = h(id+float(i)*17.); vec2 o = (vec2(h(id+3.),h(id+7.))-.5)*.6;
      float q = length(p-o), rad = .05+.09*rn;
      g += vec3(1.,.84,.50)*step(.72,rn)*(smoothstep(rad,rad*.55,q)*.22 + smoothstep(.035,.0,abs(q-rad))*.35);
    }
    return g;
  }
  if (m < 6.5) {                                        // the dance floor: slow sweeps of coloured light, never a strobe
    vec3 g = c*vec3(.92,.82,1.10);
    for (int i=0;i<4;i++){
      float k = float(i); vec2 o = vec2((.12+.25*k)*asp, -.06), e = a-o;
      float an = atan(e.x,e.y) - sin(time*(.32+.07*k)+k*1.9)*.62;
      vec3 q = i==0?vec3(1.,.16,.52):i==1?vec3(.22,.36,1.):i==2?vec3(1.,.55,.14):vec3(.62,.18,1.);
      g += q*exp(-an*an*95.)*exp(-length(e)*1.15)*(.50+.45*L);
    }
    return g;
  }
  float mist = n2(a*2.2 + vec2(time*.05,0.))*.6 + n2(a*4.6 - vec2(time*.04,0.))*.4;   // Sunday: haze lifting
  c = pow(c, vec3(.96)) * vec3(1.05,1.01,.95);
  return mix(c, vec3(.96,.93,.88), (.01+.09*mist)*(1.-s*.75));
}
void main(){
  vec2 u = vec2(v.x, 1.-v.y);
  float d = sin(3.14159*t); d *= d; float da = heroA > .5 ? 0. : d;
  vec3 c = vec3(0.); float k = heroA > .5 ? smoothstep(.08,.50,t) : smoothstep(.36,.64,t);
  if (k < 1.) c += (1.-k)*look(lens(0, cover(u,sa,oa,zoom*(1.+.10*t)), sa, da*.085), u, ma, into);
  if (k > 0.) c += k*look(lens(1, cover(u,sb,ob,1.10-.10*t), sb, d*.085), u, mb, 0.);
  c *= 1.+d*.35;
  vec4 g = mix(ga, gb, k); float ea = ga.a > .5 ? 1.-u.y : u.y, eb = gb.a > .5 ? 1.-u.y : u.y;
  float foot = mix(reach(ea,ra), reach(eb,rb), k);
  c = mix(c, g.rgb, foot*dim*.93);
  if (heroA > .5) {                                    // the names, standing behind the couple
    vec2 q = cover(u,sa,oa,zoom*(1.+.10*t));
    float man = texture(M, q).b; vec4 pen = texture(N, u + px*vec2(.004)); float ink = pen.a;
    c = mix(c, mix(vec3(.027,.043,.035), vec3(1.,.975,.92), smoothstep(.03,1.,pen.r)), ink*(1.-smoothstep(.35,.65,man))*smoothstep(.45,.95,lit)*(1.-gone));
  }
  c += (h(gl_FragCoord.xy+fract(time)*61.)-.5)*.022;   // a little film grain
  o = vec4(c,1.);
}`;
const mk = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const U = {}; for (const k of ['A', 'B', 'M', 'N', 'res', 'sa', 'sb', 'oa', 'ob', 'px', 't', 'lit', 'time', 'heroA', 'zoom', 'gone', 'dim', 'lod', 'ma', 'mb', 'into', 'ga', 'gb', 'ra', 'rb']) U[k] = gl.getUniformLocation(pr, k);
['A', 'B', 'M', 'N'].forEach((k, i) => gl.uniform1i(U[k], i));

const tex = {};
function put(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
function make(img, mip) {
  const t = gl.createTexture(); put(7, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
const blank = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; const x = c.getContext('2d'); x.fillStyle = '#0a0f0d'; x.fillRect(0, 0, 2, 2); return { t: make(c, true), w: 2, h: 2 }; })();
function want(url, mip = true) {
  if (tex[url]) return tex[url];
  const e = tex[url] = { t: null, w: 1, h: 1 }, i = new Image();
  i.decoding = 'async'; i.onload = () => { e.t = make(i, mip); e.w = i.naturalWidth; e.h = i.naturalHeight; dirty = true; };
  i.onerror = () => { setTimeout(() => { delete tex[url]; dirty = true; }, 4000); };
  i.src = url; return e;
}

let W = 0, H = 0, dirty = true, lit = 0, lighting = 0, names = null, px = [0, 0], aim = [0, 0], tops = [], endY = Infinity;
function measure() { reachOf = secs.map(REACH); tops = secs.map(s => s.getBoundingClientRect().top + scrollY); const r = document.querySelector('.reply'); endY = r ? r.getBoundingClientRect().top + scrollY + 40 : Infinity; dirty = true; }
function size() {
  const w = innerWidth, h = Math.max(innerHeight, cv.clientHeight), d = Math.min(devicePixelRatio || 1, wide() ? 1.5 : 2);
  if (Math.abs(w * d - W) > 1 || Math.abs(h * d - H) > 1) { W = cv.width = Math.round(w * d); H = cv.height = Math.round(h * d); gl.viewport(0, 0, W, H); paintNames(); }
  measure();
}
function paintNames() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
  const put2 = (s, size, cx, y, al) => {
    x.font = `${size}px Bellefair, "Times New Roman", serif`; x.textAlign = al;
    x.fillStyle = '#070b09'; x.shadowColor = '#070b09';
    for (const b of [.42, .42, .14]) { x.shadowBlur = size * b; x.fillText(s, cx, y); }
    later.push(() => { x.font = `${size}px Bellefair, "Times New Roman", serif`; x.textAlign = al; x.fillText(s, cx, y); });
  }, later = [];
  if (wide()) { const s = Math.min(H * .27, W * .165); put2('Hitarth', s, W * .055, H * .37, 'left'); put2('and', s * .3, W * .062, H * .37 + s * .34, 'left'); put2('Priyal', s, W * .055, H * .37 + s * 1.16, 'left'); }
  else {                                               // his hair starts at 28% of the height: every letter, tails included, ends above it
    x.font = '100px Bellefair, "Times New Roman", serif'; const s = Math.min(W * .80 / x.measureText('and Priyal').width * 100, H * .098);
    put2('Hitarth', s, W * .5, H * .262 - s * 1.12, 'center'); put2('and Priyal', s, W * .5, H * .262 - s * .22, 'center');
  }
  x.shadowColor = 'transparent'; x.shadowBlur = 0; x.fillStyle = '#fff'; later.forEach(f => f());
  if (names) gl.deleteTexture(names); names = make(c, false);
}
document.fonts && document.fonts.load('40px Bellefair').then(() => { paintNames(); measure(); }, () => {});
// how much of the photo fills the screen (cover), and which part
function fit(e, focus) {
  const ra = W / H, ri = e.w / e.h, s = ra > ri ? [1, ri / ra] : [ra / ri, 1];
  return { s, o: [Math.min(1 - s[0] / 2, Math.max(s[0] / 2, focus[0])), Math.min(1 - s[1] / 2, Math.max(s[1] / 2, focus[1]))] };
}
const MOOD = { hero: 0, arrival: 1, lunch: 2, golden: 3, table: 4, toast: 5, dance: 6, morning: 7 };
const GROUND = s => { const h = s.dataset.ground || '0a0f0d'; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).concat('top' in s.dataset ? 1 : 0); };
// How far up (or down) the shade behind the words has to reach: always at least past the words themselves, on any screen.
const REACH = s => {
  const top = 'top' in s.dataset, r = top ? [.34, .61] : [.42, .80], say = s.querySelector('.say'); if (!say) return r;
  const box = say.getBoundingClientRect(), h = cv.clientHeight || innerHeight, a = say.firstElementChild.getBoundingClientRect(), b = say.lastElementChild.getBoundingClientRect();
  const edge = top ? 1 - (b.bottom - box.top) / h : (a.top - box.top) / h, want = top ? [edge - .24, edge + .03] : [edge - .28, edge + .10];
  return want[0] < r[0] ? want : r;
};
let reachOf = [];
const focus = s => (s.dataset[wide() ? 'fw' : 'ft'] || '.5,.5').split(',').map(Number);
function frame(ms) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const y = scrollY, vh = innerHeight; let i = 0;
  while (i < secs.length - 1 && y >= tops[i + 1] - vh * .12) i++;
  const next = secs[i + 1], t = next ? Math.min(1, Math.max(0, (y - (tops[i + 1] - vh * .86)) / (vh * .74))) : 0;
  if (y > endY) return;                                     // the reply sheet covers everything
  // counted in frames actually shown, so a phone that stutters while the piano loads never skips the lights
  const step = Math.min(50, ms - (frame.last || ms)); frame.last = ms;
  px = px.map((p, k) => p + (aim[k] - p) * .06);
  const hero = i === 0;
  if (lighting && tex['img/hero.jpg']?.t && tex['img/heromap.png']?.t) { lighting = Math.min(6400, lighting + step); lit = 1.15 * Math.pow(lighting / 6400, 2.3); if (lighting === 6400) lighting = 0; dirty = true; }
  if (!dirty && reduce && y === frame.y) return;
  if (!dirty && y === frame.y && ms - (frame.ms || 0) < 32) return;       // twinkle at 30 frames a second
  frame.y = y; frame.ms = ms; dirty = false;
  const a = want(src(secs[i])), b = next ? want(src(next)) : null; if (secs[i + 2] && t > .2) want(src(secs[i + 2]));
  const M = hero ? want('img/heromap.png', false) : null, ready = a.t && (!hero || M.t);
  const A = ready ? a : blank, B = b && b.t ? b : blank, fa = fit(A, focus(secs[i])), fb = fit(B, next ? focus(next) : [.5, .5]);
  put(0, A.t); put(1, B.t); put(2, M && M.t ? M.t : blank.t); put(3, names || blank.t);
  const into = Math.min(1, Math.max(0, (y - tops[i]) / (vh * .9)));
  gl.uniform2f(U.res, W, H); gl.uniform2f(U.sa, ...fa.s); gl.uniform2f(U.sb, ...fb.s); gl.uniform2f(U.oa, ...fa.o); gl.uniform2f(U.ob, ...fb.o);
  gl.uniform2f(U.px, reduce ? 0 : px[0], reduce ? 0 : px[1]); gl.uniform1f(U.t, reduce ? (t > .5 ? 1 : 0) : t); gl.uniform1f(U.lit, lit); gl.uniform1f(U.ma, MOOD[secs[i].dataset.scene]); gl.uniform1f(U.mb, next ? MOOD[next.dataset.scene] : 0); gl.uniform1f(U.into, Math.min(1, into)); gl.uniform2f(U.ra, ...(reachOf[i] || [.42, .8])); gl.uniform2f(U.rb, ...(reachOf[i + 1] || [.42, .8])); gl.uniform4f(U.ga, ...GROUND(secs[i])); gl.uniform4f(U.gb, ...GROUND(next || secs[i])); gl.uniform1f(U.gone, Math.min(1, Math.max(0, (y / vh - .22) / .38))); gl.uniform1f(U.time, reduce ? 0 : ms / 1000 % 600);
  gl.uniform1f(U.heroA, hero && ready ? 1 : 0); gl.uniform1f(U.zoom, 1 + (reduce ? 0 : .05 * into)); gl.uniform1f(U.lod, Math.max(0, Math.log2(A.h / H))); 
  gl.uniform1f(U.dim, hero ? .55 + .45 * Math.min(1, Math.max(t, y / vh)) : 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
addEventListener('resize', size); addEventListener('load', size); addEventListener('scroll', () => { dirty = true; }, { passive: true });
if (window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
addEventListener('deviceorientation', e => { if (e.gamma == null) return; aim = [Math.max(-1, Math.min(1, e.gamma / 25)), Math.max(-1, Math.min(1, (e.beta - 45) / 30))]; }, { passive: true });
cv.addEventListener('webglcontextlost', () => { document.documentElement.classList.add('nolens'); secs.forEach(s => { s.style.backgroundImage = `url(${src(s)})`; }); });
// fetch the later scenes quietly once the opening is ready, so nobody scrolls into a dark screen
const ahead = setInterval(() => { if (!(tex['img/hero.jpg']?.t && tex['img/heromap.png']?.t)) return; const n = secs.map(src).find(u => !tex[u]?.t); if (n) want(n); else clearInterval(ahead); }, 300);
size(); want('img/heromap.png', false); requestAnimationFrame(frame);
return { light: () => { lighting = 1; lit = 0; }, now: () => { lit = 1.15; lighting = 0; dirty = true; } };
})();
