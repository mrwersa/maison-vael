(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
try { history.scrollRestoration = 'manual'; } catch (e) {}
const body = document.body;

/* ---------- DATA ---------- */
const F = [
  { name: 'Nuit Blanche', g: 'elle', desc: 'A white flower that only opens after dark.', n: [['Tête', 'Pink pepper, pear blossom'], ['Cœur', 'Tuberose, jasmine sambac'], ['Fond', 'White musk, ambrette']], A: '#e6cfd8', B: '#6c5a8e', shape: 0, cap: 'cyl' },
  { name: 'Rosa Umbra', g: 'elle', desc: 'Damask rose in the shade of an old stone wall.', n: [['Tête', 'Saffron, bergamot'], ['Cœur', 'Damask rose, peony'], ['Fond', 'Oud, patchouli']], A: '#d04a68', B: '#4a1226', shape: 1, cap: 'orb' },
  { name: 'Fleur de Sel', g: 'tous', desc: 'Jasmine on skin that is still wet from the sea.', n: [['Tête', 'Sea salt, mandarin'], ['Cœur', 'Jasmine, driftwood'], ['Fond', 'Ambergris, cedar']], A: '#9fd0d0', B: '#1f4a52', shape: 4, cap: 'slab' },
  { name: 'Cendre Fumée', g: 'lui', desc: 'What remains once the fire has understood.', n: [['Tête', 'Black pepper, juniper'], ['Cœur', 'Smoked birch, vetiver'], ['Fond', 'Leather, ash']], A: '#d98a3d', B: '#2a2320', shape: 2, cap: 'cone' },
  { name: 'Santal Noir', g: 'lui', desc: 'A cathedral built from warm wood and quiet.', n: [['Tête', 'Cardamom, elemi'], ['Cœur', 'Mysore sandalwood, iris'], ['Fond', 'Tonka, dark amber']], A: '#dba65c', B: '#4a2a14', shape: 3, cap: 'cyl' },
  { name: 'Mer Obscure', g: 'tous', desc: 'The sea, at the hour when no one is watching.', n: [['Tête', 'Bergamot, aldehydes'], ['Cœur', 'Iris, violet leaf'], ['Fond', 'Ambergris, vetiver']], A: '#5589d6', B: '#0f2144', shape: 5, cap: 'orb' }
];
const GL = { elle: 'Pour Elle', lui: 'Pour Lui', tous: 'Pour Tous' };
const N = F.length;
const HOURS = [
  { t: 'Before the city speaks. Cool linen, salt on skin, first light across the water.', pick: [2, 5], A: '#e8bfa6', B: '#7d97b3' },
  { t: 'The sun at its most honest. Warm stone, bare shoulders, nothing left to hide.', pick: [5, 1], A: '#e9d27c', B: '#c4733a' },
  { t: 'The hour of confessions. Skin still warm from the day, rooms turning amber.', pick: [4, 1], A: '#cf5a85', B: '#4b2a72' },
  { t: 'When names are dropped and masks loosen. Smoke, velvet, and everything unsaid.', pick: [0, 3], A: '#4a6fc0', B: '#1a2250' }
];

/* ---------- BOTTLE SVG ---------- */
const SHAPES = [
  { d: 'M46 122H154Q160 122 160 128V322Q160 330 152 330H48Q40 330 40 322V128Q40 122 46 122Z', top: 122, bot: 330 },
  { d: 'M72 112H128L132 130Q168 142 168 192V316Q168 332 152 332H48Q32 332 32 316V192Q32 142 68 130Z', top: 112, bot: 332 },
  { d: 'M58 120H142V320Q142 332 130 332H70Q58 332 58 320Z', top: 120, bot: 332 },
  { d: 'M64 120H136L170 328Q171 332 166 332H34Q29 332 30 328Z', top: 120, bot: 332 },
  { d: 'M54 152H146Q172 152 172 178V304Q172 330 146 330H54Q28 330 28 304V178Q28 152 54 152Z', top: 152, bot: 330 },
  { d: 'M44 332V192Q44 118 100 118Q156 118 156 192V332Z', top: 118, bot: 332 }
];
function bottle(f, i) {
  const s = SHAPES[f.shape], id = 'b' + i, cy = (s.top + s.bot) / 2;
  const fill = s.top + (s.bot - s.top) * .1;
  const capDefs = `
    <linearGradient id="${id}br" x1="0" x2="1"><stop offset="0" stop-color="#6b5530"/><stop offset=".22" stop-color="#e9d19b"/><stop offset=".5" stop-color="#a98a54"/><stop offset=".8" stop-color="#e2c78b"/><stop offset="1" stop-color="#5b4724"/></linearGradient>
    <linearGradient id="${id}ob" x1="0" x2="1"><stop offset="0" stop-color="#0c0b0b"/><stop offset=".25" stop-color="#3b3733"/><stop offset=".45" stop-color="#14120f"/><stop offset="1" stop-color="#050505"/></linearGradient>
    <radialGradient id="${id}or" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#4b4640"/><stop offset=".5" stop-color="#15130f"/><stop offset="1" stop-color="#030303"/></radialGradient>`;
  let cap = '';
  if (f.cap === 'cyl') cap = `<rect x="76" y="34" width="48" height="68" rx="3" fill="url(#${id}br)"/><rect x="76" y="34" width="48" height="2" fill="#fff" opacity=".35"/><rect x="76" y="92" width="48" height="1" fill="#000" opacity=".4"/>`;
  if (f.cap === 'orb') cap = `<rect x="86" y="86" width="28" height="16" fill="url(#${id}br)"/><circle cx="100" cy="62" r="36" fill="url(#${id}or)"/><ellipse cx="88" cy="46" rx="11" ry="6" fill="#fff" opacity=".16" transform="rotate(-30 88 46)"/>`;
  if (f.cap === 'slab') cap = `<rect x="66" y="42" width="68" height="60" rx="2" fill="url(#${id}ob)"/><rect x="66" y="94" width="68" height="8" fill="url(#${id}br)"/><rect x="66" y="42" width="68" height="1.5" fill="#fff" opacity=".25"/>`;
  if (f.cap === 'cone') cap = `<path d="M82 102L91 38Q100 26 109 38L118 102Z" fill="url(#${id}br)"/><path d="M91 38Q100 26 109 38" fill="none" stroke="#fff" opacity=".4"/>`;
  const label = `<g opacity=".9"><rect x="${100 - 24}" y="${cy - 6}" width="48" height="40" fill="none" stroke="#e9e1d3" stroke-opacity=".5" stroke-width=".6"/><text x="100" y="${cy + 12}" text-anchor="middle" font-family="Bodoni Moda,serif" font-size="9" letter-spacing="4" fill="#e9e1d3" fill-opacity=".92">VAEL</text><text x="100" y="${cy + 26}" text-anchor="middle" font-family="Hanken Grotesk,sans-serif" font-size="3.6" letter-spacing="1.6" fill="#e9e1d3" fill-opacity=".7">${f.name.toUpperCase()}</text></g>`;
  return `<svg viewBox="0 0 200 360" role="img" aria-label="Flacon of ${f.name}">
  <defs>${capDefs}
    <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".18" stop-color="#fff" stop-opacity=".04"/><stop offset=".7" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
    <linearGradient id="${id}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${f.A}" stop-opacity=".95"/><stop offset="1" stop-color="${f.B}" stop-opacity=".98"/></linearGradient>
    <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff" stop-opacity=".7"/><stop offset=".8" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="${id}c"><path d="${s.d}" transform="translate(100 ${cy - 6}) scale(.87) translate(-100 ${-cy})"/></clipPath>
  </defs>
  <ellipse cx="100" cy="338" rx="74" ry="6" fill="#000" opacity=".5"/>
  <rect x="85" y="98" width="30" height="30" fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".25" stroke-width=".8"/>
  <path d="${s.d}" fill="url(#${id}g)" stroke="#fff" stroke-opacity=".38" stroke-width="1" stroke-linejoin="round"/>
  <g clip-path="url(#${id}c)"><rect x="0" y="${fill}" width="200" height="360" fill="url(#${id}l)"/><rect x="0" y="${fill}" width="200" height="1.6" fill="#fff" opacity=".6"/></g>
  <path d="${s.d}" fill="none" stroke="${f.A}" stroke-opacity=".35" stroke-width="1" transform="translate(100 ${cy - 6}) scale(.87) translate(-100 ${-cy})" stroke-linejoin="round"/>
  ${label}
  <rect x="${f.shape === 3 ? 62 : 54}" y="${s.top + 24}" width="2.4" height="${(s.bot - s.top) * .55}" rx="1.2" fill="url(#${id}h)"/>
  <rect x="${f.shape === 3 ? 72 : 63}" y="${s.top + 40}" width="1.2" height="${(s.bot - s.top) * .32}" fill="url(#${id}h)" opacity=".6"/>
  ${cap}
</svg>`;
}

/* ---------- BUILD COLLECTION ---------- */
const rail = $('#rail'), namesEl = $('#names'), bottlesEl = $('#bottles'), info = $('#info'), drawn = $('#drawn');
$('.collection').style.setProperty('--n', N);
F.forEach((f, i) => {
  const num = String(i + 1).padStart(2, '0');
  rail.insertAdjacentHTML('beforeend', `<li><button data-i="${i}" aria-label="${f.name}"><b>${num}</b><span>${f.name}</span><i></i></button></li>`);
  const [w1, ...rest] = f.name.split(' ');
  let ci = 0; const sp = t => [...t].map(c => `<span class="c" style="--i:${ci++}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  namesEl.insertAdjacentHTML('beforeend', `<div class="name" data-i="${i}"><span class="l1">${sp(w1)}</span><span class="l2">${sp(rest.join(' '))}</span></div>`);
  bottlesEl.insertAdjacentHTML('beforeend', `<div class="bottle" data-i="${i}">${bottle(f, i)}</div>`);
  info.insertAdjacentHTML('beforeend', `<article class="card" data-i="${i}" aria-label="${f.name}">
    <div><span class="tag">${num} — ${GL[f.g]}</span><p class="desc">${f.desc}</p></div>
    <dl class="notes">${f.n.map(n => `<div><dt>${n[0]}</dt><dd>${n[1]}</dd></div>`).join('')}</dl>
    <div class="buy"><span class="price">€240<small>50 ML</small></span><a class="btn" href="#cercle" data-sample="${i}"><span>Request a sample</span><i></i></a></div></article>`);
  drawn.insertAdjacentHTML('beforeend', `<option value="${i}">${f.name} — ${GL[f.g]}</option>`);
});
const railB = $$('button', rail), nameEls = $$('.name', namesEl), botEls = $$('.bottle', bottlesEl), cardEls = $$('.card', info);
let cur = -1;
function setFrag(i) {
  if (i === cur) return;
  const prev = cur; cur = i;
  [nameEls, botEls].forEach(list => list.forEach((el, k) => {
    el.classList.toggle('on', k === i);
    el.classList.toggle('out', k === prev && k !== i);
    if (k !== prev && k !== i) el.classList.remove('out');
  }));
  cardEls.forEach((el, k) => el.classList.toggle('on', k === i));
  railB.forEach((el, k) => { el.classList.toggle('on', k === i); k === i ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current'); });
}

/* ---------- SHADER ---------- */
const canvas = $('#smoke');
let gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
let U = {}, glLost = false;
function setupGL() {
  document.documentElement.dataset.gl = 'ok';
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 uRes,uMouse;uniform float uTime,uBloom,uInt,uImpact;uniform vec3 uA,uB;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  vec2 mo=(uMouse-.5*uRes)/uRes.y;
  float t=uTime*.045;
  vec2 p=uv*1.5+vec2(0.,t*1.5);
  vec2 d=uv-mo;float md=exp(-dot(d,d)*7.);
  p+=d*md*.4;
  vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t));
  vec2 r=vec2(fbm(p+3.2*q+vec2(1.7,9.2)+t*1.6),fbm(p+3.2*q+vec2(8.3,2.8)-t*1.2));
  float f=fbm(p+3.4*r);
  float wisp=smoothstep(.32,.92,f);
  float core=pow(smoothstep(.5,1.,f*1.15+r.x*.25),2.2);
  float dist=length(uv*vec2(.9,.75));
  float bloom=uBloom*1.5;
  float mask=1.-smoothstep(bloom-.55,bloom,dist);
  mask*=smoothstep(0.,.05,uBloom);
  vec3 col=vec3(.032,.028,.025);
  col+=uB*wisp*.55*uInt;
  col+=mix(uB,uA,r.y)*core*.95*uInt;
  col+=uA*md*.07*uInt;
  col=mix(vec3(.032,.028,.025),col,mask);
  if(uImpact>=0.){
    float r=length(uv);
    float core=exp(-r*r*(520./(1.+uImpact*5.)))*exp(-uImpact*2.4)*1.5;
    float halo=exp(-r*2.6)*exp(-uImpact*3.)*.28;
    float ring=exp(-pow((r-uImpact*.5)*11.,2.))*exp(-uImpact*1.5)*.45;
    col+=vec3(1.,.87,.6)*(core+halo+ring);
  }
  float v=smoothstep(1.35,.25,length(uv*vec2(.8,1.)));
  col*=.45+.55*v;
  col+=(h(gl_FragCoord.xy+uTime)-.5)*.018;
  gl_FragColor=vec4(col,1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(pr)); }
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  ['uRes', 'uMouse', 'uTime', 'uBloom', 'uInt', 'uImpact', 'uA', 'uB'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
}
if (gl) setupGL();
else { document.documentElement.dataset.gl = 'none'; body.classList.add('nogl'); canvas.style.display = 'none'; document.documentElement.style.background = 'radial-gradient(120% 90% at 50% 20%,#2a1f18,#0a0908 70%)'; }
// Mobile browsers drop the GL context when the tab is backgrounded: survive it.
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); glLost = true; document.documentElement.dataset.gl = 'lost'; });
canvas.addEventListener('webglcontextrestored', () => { try { setupGL(); glLost = false; resize(true); } catch (err) { document.documentElement.dataset.gl = 'lost'; } });

// Adaptive resolution: start sharp, step down only if this device can't hold ~45fps.
const fixq = parseFloat(new URLSearchParams(location.search).get('fixq'));
let scale = fixq || (innerWidth < 860 ? .85 : .75), slow = 0, fcount = 0, tAcc = 0;
const MAXPX = 1.1e6;
let lastW = 0, lastH = 0;
function resize(force) {
  const W = innerWidth, H = innerHeight;
  // A soft keyboard or collapsing URL bar only changes the height: don't reallocate (it flashes and wastes GPU).
  if (!force && coarse && W === lastW && H < lastH && H > lastH * .45) return;
  lastW = W; lastH = H;
  let s = scale; const px = W * H * s * s;
  if (px > MAXPX) s *= Math.sqrt(MAXPX / px);
  const w = Math.max(2, Math.floor(W * s)), hh = Math.max(2, Math.floor(H * s));
  canvas.width = w; canvas.height = hh; canvas.dataset.q = s.toFixed(2); canvas.dataset.px = w + 'x' + hh;
  if (gl && !glLost) gl.viewport(0, 0, w, hh);
}
function adapt(dt) {
  // very slow frames (250ms+) must count: that is exactly when we need to step down. Hidden tabs reset the clock instead.
  if (fixq || dt > 5000 || (!introDone && performance.now() - startT < 1500)) return;
  tAcc += dt; fcount++;
  if (fcount < 20) return;
  const avg = tAcc / fcount; fcount = 0; tAcc = 0;
  if (avg > 24 && scale > .45) { scale = Math.max(.45, scale - .15); resize(true); }
}
addEventListener('resize', () => { resize(); if (innerWidth > 860) closeMenu(); });
resize(true);

/* ---------- STATE ---------- */
const PAL = {
  hero: { A: '#c9ad7c', B: '#4a3220', i: .72 },
  manifesto: { A: '#9a7a62', B: '#2e2438', i: .6 },
  hours: { A: HOURS[0].A, B: HOURS[0].B, i: .42 },
  atelier: { A: '#c9ad7c', B: '#3a2a20', i: .5 },
  cercle: { A: '#c9ad7c', B: '#4a2430', i: .36 }
};
const col = { A: hex('#c9ad7c'), B: hex('#4a3220'), i: .9 };
let hourIdx = 0, bloom = reduce ? 1 : 0, mouse = { x: innerWidth / 2, y: innerHeight / 2, sx: innerWidth / 2, sy: innerHeight / 2 }, startT = performance.now(), introDone = reduce;
const sections = $$('[data-palette]');
const collection = $('.collection'), manifesto = $('.manifesto');
const words = [];
(() => {
  const el = $('#manifestoText'), txt = el.textContent.trim().split(/\s+/); el.textContent = '';
  const ital = new Set(['remembered', 'warmth', 'night.']);
  txt.forEach(w => { const s = document.createElement('span'); s.className = 'w' + (ital.has(w) ? ' it' : ''); s.textContent = w; el.append(s, ' '); words.push(s); });
})();

function activePalette() {
  const vh = innerHeight; let name = 'hero';
  for (const s of sections) { const r = s.getBoundingClientRect(); if (r.top <= vh * .5 && r.bottom > vh * .5) { name = s.dataset.palette; break; } }
  if (name === 'collection') { const f = F[Math.max(cur, 0)]; return { A: f.A, B: f.B, i: 1 }; }
  return PAL[name];
}

/* ---------- SCROLL ---------- */
function onScroll() {
  const vh = innerHeight;
  // manifesto words
  const mr = manifesto.getBoundingClientRect(), mp = clamp(-mr.top / (mr.height - vh) * 1.15, 0, 1);
  const on = Math.floor(mp * words.length * 1.02);
  words.forEach((w, k) => w.classList.toggle('on', k < on));
  // collection
  const cr = collection.getBoundingClientRect(), tot = cr.height - vh;
  const p = clamp(-cr.top / tot, 0, .9999);
  if (cr.top < vh * .6 && cr.bottom > vh * .4) setFrag(Math.min(N - 1, Math.floor(p * N)));
  else if (cr.top >= vh * .6) setFrag(0);
  $('#bar').style.transform = `scaleX(${clamp(-cr.top / tot, 0, 1)})`;
}
addEventListener('scroll', onScroll, { passive: true });

let veiling = false, veilTarget = 0;
const veil = document.createElement('div'); veil.className = 'veil'; veil.setAttribute('aria-hidden', 'true'); body.appendChild(veil);
// One transition for every in-page navigation, so timing is always identical:
// fade out 300ms -> jump unseen -> fade in 500ms. A new click mid-fade just retargets.
let focusAfter = null;
function landFocus() { const el = focusAfter; focusAfter = null; if (el) { if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } }
function glide(y, focusEl) {
  y = Math.max(0, Math.round(y));
  if (focusEl) focusAfter = focusEl;
  if (reduce) { closeMenu(); scrollTo(0, y); landFocus(); return; }
  veilTarget = y;
  if (veiling) return; // the running transition re-checks veilTarget when it finishes
  if (Math.abs(y - scrollY) < 2) { closeMenu(); landFocus(); return; }
  veiling = true; syncLock();
  veil.classList.add('on');
  setTimeout(() => {
    const to = veilTarget;
    closeMenu(); scrollTo(0, to); onScroll(); landFocus();
    setTimeout(() => {
      veil.classList.remove('on');
      setTimeout(() => { veiling = false; syncLock(); if (Math.abs(veilTarget - scrollY) > 2) glide(veilTarget); }, 500);
    }, 100);
  }, 300);
}
function toFrag(i) {
  const cr = collection.getBoundingClientRect(), tot = cr.height - innerHeight;
  const y = scrollY + cr.top + ((i + .5) / N) * tot;
  glide(y, collection);
}
railB.forEach(b => b.addEventListener('click', () => toFrag(+b.dataset.i)));
$$('[data-gender]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); toFrag(a.dataset.gender === 'elle' ? 0 : 3); }));
$$('a[href^="#"]:not([data-gender])').forEach(a => a.addEventListener('click', e => {
  const s = a.dataset.sample;
  if (s !== undefined) $('#drawn').value = s;
  const t = $(a.getAttribute('href')); if (!t) { closeMenu(); return; } e.preventDefault();
  const y = a.getAttribute('href') === '#top' ? 0 : t.getBoundingClientRect().top + scrollY;
  glide(y, t);
}));

/* ---------- LOOP ---------- */
let last = performance.now(), vis = true;
document.addEventListener('visibilitychange', () => { vis = !document.hidden; last = performance.now(); fcount = 0; tAcc = 0; });
function frame(now) {
  requestAnimationFrame(frame);
  if (!vis) return;
  const t = (now - startT) / 1000;
  adapt(now - last); last = now;
  if (!introDone) bloom = clamp((t - 1.85) / 3.2, 0, 1), bloom = 1 - Math.pow(1 - bloom, 3);
  const pal = activePalette(), a = hex(pal.A), b = hex(pal.B), k = .045;
  for (let j = 0; j < 3; j++) { col.A[j] = lerp(col.A[j], a[j], k); col.B[j] = lerp(col.B[j], b[j], k); }
  col.i = lerp(col.i, pal.i, k);
  mouse.sx = lerp(mouse.sx, mouse.x, .06); mouse.sy = lerp(mouse.sy, mouse.y, .06);
  if (gl && !glLost) {
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uMouse, mouse.sx * canvas.width / innerWidth, (innerHeight - mouse.sy) * canvas.height / innerHeight);
    gl.uniform1f(U.uTime, reduce ? 20 : now / 1000 + 20);
    gl.uniform1f(U.uImpact, (!reduce && t > 1.95 && t < 7) ? t - 1.95 : -1);
    gl.uniform1f(U.uBloom, bloom); gl.uniform1f(U.uInt, col.i);
    gl.uniform3fv(U.uA, col.A); gl.uniform3fv(U.uB, col.B);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // bottle tilt
  if (cur >= 0) {
    const mx = mouse.sx / innerWidth - .5, my = mouse.sy / innerHeight - .5;
    const sv = botEls[cur].querySelector('svg');
    // 2D only: 3D/perspective transforms make browsers rasterise the SVG at low resolution
    sv.style.transform = `translate(${(mx * 14).toFixed(2)}px,${(my * 8 + Math.sin(now / 1800) * 5).toFixed(2)}px) rotate(${(mx * 2.2).toFixed(3)}deg)`;
  }
  // cursor
  cursorX = lerp(cursorX, mouse.x, .25); cursorY = lerp(cursorY, mouse.y, .25);
  cursorEl.style.transform = `translate(${cursorX}px,${cursorY}px)`;
}
const cursorEl = $('.cursor'); let cursorX = 0, cursorY = 0;
addEventListener('pointermove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (e.pointerType === 'mouse') { cursorEl.classList.add('on'); body.classList.add('has-cursor'); }
}, { passive: true });
document.addEventListener('pointerover', e => cursorEl.classList.toggle('big', !!e.target.closest('a,button,select,input')));
document.addEventListener('mouseleave', () => cursorEl.classList.remove('on'));

/* ---------- INTRO ---------- */
function endIntro() {
  if (introDone && !body.classList.contains('is-intro')) return;
  introDone = true; body.classList.remove('is-intro'); syncLock(); onScroll();
  setTimeout(() => body.classList.add('ready'), 1500);   // after the slow reveal, nav transitions become snappy
  // honour a deep link such as /#cercle once the intro has played
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) {}
  const el = h && document.getElementById(h);
  if (el) setTimeout(() => glide(el.getBoundingClientRect().top + scrollY, el), 250);
}
document.fonts && document.fonts.ready ? document.fonts.ready.then(startIntro) : startIntro();
let started = false;
function startIntro() {
  if (started) return; started = true;
  startT = performance.now();
  $$('.wordmark__row span').forEach((s, i) => s.style.setProperty('--i', i));
  body.classList.add('go');
  if (reduce) { endIntro(); return; }
  setTimeout(endIntro, 5200);
}
setTimeout(startIntro, 2500);
// allow fast-forward
['wheel', 'touchmove', 'keydown'].forEach(ev => addEventListener(ev, () => { if (!introDone && performance.now() - startT > 3600) endIntro(); }, { passive: true }));

/* ---------- SCROLL LOCK (intro, open menu, mid-transition) ---------- */
// Done with CSS (overflow + touch-action) rather than preventDefault() on wheel/touchmove:
// non-passive listeners force the browser off its fast scrolling path on phones.
const menu = $('#menu'), menuBtn = $('#menuBtn');
const locked = () => !introDone || veiling || !menu.hidden;
function syncLock() { document.documentElement.classList.toggle('is-locked', locked()); }
const interactive = el => el && el.closest && el.closest('a,button,input,select,textarea,summary,[role=tab]');
addEventListener('keydown', e => {
  if (!locked() || e.defaultPrevented) return;
  // never swallow Space/Enter on a control: that would stop the Menu button from closing the menu
  if (e.key === ' ' && interactive(e.target)) return;
  if ([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home'].includes(e.key) && !interactive(e.target)) e.preventDefault();
});

/* ---------- MENU ---------- */
function closeMenu(restoreFocus) {
  if (menu.hidden) return;
  menu.hidden = true; body.classList.remove('menu-open'); syncLock();
  menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.firstElementChild.textContent = 'Menu';
  if (restoreFocus) menuBtn.focus();
}
function openMenu() {
  menu.hidden = false; body.classList.add('menu-open'); syncLock();
  menuBtn.setAttribute('aria-expanded', 'true'); menuBtn.firstElementChild.textContent = 'Close';
  const first = menu.querySelector('a'); if (first) first.focus({ preventScroll: true });
}
menuBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu(true)));
addEventListener('keydown', e => {
  if (menu.hidden) return;
  if (e.key === 'Escape') { closeMenu(true); return; }
  if (e.key === 'Tab') {   // keep keyboard focus inside the open menu
    const f = [menuBtn, ...menu.querySelectorAll('a')], i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
  }
});
menuBtn.style.zIndex = 55; menuBtn.style.position = 'relative';

/* ---------- HOURS ---------- */
const ans = $('#hoursAnswer'), hb = $$('.hours__list button');
function setHour(i, focus) {
  hourIdx = i; PAL.hours.A = HOURS[i].A; PAL.hours.B = HOURS[i].B;
  hb.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
  ans.setAttribute('aria-labelledby', hb[i].id);
  const H = HOURS[i];
  ans.innerHTML = `<p>${H.t}</p><div class="hours__links">${H.pick.map(k => `<a href="#collection" data-go="${k}"><span>${F[k].name}</span><small>${GL[F[k].g]}</small></a>`).join('')}</div>`;
  $$('[data-go]', ans).forEach(a => a.addEventListener('click', e => { e.preventDefault(); toFrag(+a.dataset.go); }));
  if (focus) hb[i].focus();
}
hb.forEach((b, i) => {
  b.addEventListener('click', () => setHour(i));
  b.addEventListener('keydown', e => {
    const n = hb.length; let k = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') k = (i + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') k = (i + n - 1) % n;
    else if (e.key === 'Home') k = 0; else if (e.key === 'End') k = n - 1;
    if (k !== null) { e.preventDefault(); setHour(k, true); }
  });
});
setHour(0);

/* ---------- FORM ---------- */
const EMAIL = /^[\p{L}\p{N}._%+'-]+@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,}$/u;
let lastSent = 0;
const form = $('#form'), nameIn = form.elements.name, mailIn = form.elements.email, msg = $('#formMsg');
function mark(el, bad) { el.classList.toggle('bad', bad); bad ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'); }
[nameIn, mailIn].forEach(el => el.addEventListener('input', () => { if (el.classList.contains('bad')) mark(el, false); }));
nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); mailIn.focus(); } });
form.addEventListener('submit', e => {
  e.preventDefault();
  const n = nameIn.value.trim(), m = mailIn.value.trim();
  if (!n && !m && Date.now() - lastSent < 2500) return;   // an accidental double-tap on the emptied form must not replace the success message
  const okN = n.length > 0, okM = EMAIL.test(m) && m.length <= 254;
  mark(nameIn, !okN); mark(mailIn, !okM);
  if (!okN || !okM) { msg.textContent = 'Please share your name and a valid email.'; (okN ? mailIn : nameIn).focus(); return; }
  const first = n.split(/\s+/)[0], short = first.length > 24 ? first.slice(0, 24) + '…' : first;
  msg.textContent = `Merci, ${short}. Your invitation will find you.`;
  lastSent = Date.now(); form.reset();
});
// Phones: while the on-screen keyboard is up, step the fixed nav out of the way.
// Based on the viewport actually shrinking (Android resizes the page, iOS shrinks the visual viewport),
// NOT on focus alone: Android's Back button hides the keyboard but leaves the field focused.
if (coarse) {
  const isField = el => el && el.matches && el.matches('input,select,textarea');
  let maxH = innerHeight, seenW = innerWidth;
  const kbOpen = () => {
    if (!isField(document.activeElement)) return false;
    if (innerWidth !== seenW) { seenW = innerWidth; maxH = innerHeight; }
    maxH = Math.max(maxH, innerHeight);
    const vv = window.visualViewport;
    return innerHeight < maxH * .8 || !!(vv && vv.height < innerHeight * .8);
  };
  const sync = () => body.classList.toggle('kb', kbOpen());
  document.addEventListener('focusin', () => setTimeout(sync, 60));
  document.addEventListener('focusout', () => setTimeout(sync, 60));
  addEventListener('resize', sync);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', sync);
}

/* ---------- REVEAL ---------- */
$$('.eyebrow, .hours__title, .atelier__title, .atelier__p, .atelier__list li, .cercle__title, .cercle__p, .form .field, .form .btn').forEach(el => el.classList.add('rv'));
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .15 }) : null;
$$('.rv').forEach((el, i) => { el.style.transitionDelay = (el.matches('.atelier__list li,.field') ? (i % 6) * 70 : 0) + 'ms'; io ? io.observe(el) : el.classList.add('in'); });

/* ---------- SOUND ---------- */
let ac, master, on = false;
const sb = $('#sound');
sb.addEventListener('click', () => {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 3;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07; lg.gain.value = 260; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    [55, 82.4, 110, 164.8, 220.5].forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 2) * 6;
      g.gain.value = .22 / (i + 1); o.connect(g); g.connect(lp); o.start();
    });
    lp.connect(master); master.connect(ac.destination);
  }
  on = !on; ac.resume();
  master.gain.cancelScheduledValues(ac.currentTime); master.gain.linearRampToValueAtTime(on ? .5 : 0, ac.currentTime + 2.5);
  sb.setAttribute('aria-pressed', String(on));
});

onScroll();
requestAnimationFrame(frame);
})();
