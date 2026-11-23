// @ts-nocheck
// PORTE FIEL de Stretch Pill Toggle (OriginKit, catálogo funcional). Gerado por scripts/port-stretch.mjs a partir de Runtime/public/stretch.js:
// mesma geometria, curvas, mola e shader de lente de vidro do original; só mudou a casca (módulo ES) e o token do texto sobre o acento (--on-accent).
// Anima todo <label class="switch"><input type="checkbox" role="switch"><span class="switch-ui"/></label> da página (ver <Switch/> em ui/Switch.tsx).
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ADV = { trackHeight: 45, knobWidth: 57, knobInset: 38, travelMs: 200, colorMs: 300, stretchLead: 70 };
const GLASS = { swell: 140, refraction: 60, highlight: 70, dispersion: 30 };
const STRETCH = 50, SPEED = 50;
const GLASS_OMEGA = 26, GLASS_ZETA_UP = 0.5, GLASS_ZETA_DOWN = 0.78, GLASS_LINGER_MS = 110, DRAG_SLOP = 4;

const GLASS_VS = `
attribute vec2 aPos;
uniform vec4 uBox;
uniform vec2 uSize;
varying vec2 vP;
void main() {
    vec2 p = uBox.xy + aPos * uBox.zw;
    vP = p;
    vec2 c = p / uSize * 2.0 - 1.0;
    gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}`;
const GLASS_FS = `
precision highp float;
varying vec2 vP;
uniform float uScale;
uniform vec4 uTrack;
uniform vec4 uTrackCol;
uniform vec4 uBg;
uniform vec4 uKnob;
uniform float uAlpha;
uniform float uRefr;
uniform float uHi;
uniform float uDisp;
float sdPill(vec2 p, vec2 b) {
    float r = min(b.x, b.y);
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// What lies behind the lens, premultiplied: the track capsule over the page colour.
vec4 scene(vec2 q) {
    float d = sdPill(q - (uTrack.xy + uTrack.zw * 0.5), uTrack.zw * 0.5);
    float a = clamp(0.5 - d * uScale, 0.0, 1.0) * uTrackCol.a;
    vec4 bg = vec4(uBg.rgb * uBg.a, uBg.a);
    return vec4(uTrackCol.rgb * a, a) + bg * (1.0 - a);
}
void main() {
    vec2 p = vP - uKnob.xy;
    vec2 hb = uKnob.zw;
    float kr = min(hb.x, hb.y);
    float d = sdPill(p, hb);
    float inside = clamp(0.5 - d * uScale, 0.0, 1.0);
    float ds = sdPill(p - vec2(0.0, kr * 0.16), hb * 0.98);
    float shadow = 0.16 * (1.0 - smoothstep(-kr * 0.2, kr * 0.55, ds));
    vec4 outc = vec4(0.0, 0.0, 0.0, shadow * (1.0 - inside));
    if (inside > 0.0) {
        float e = 0.5;
        vec2 n = vec2(sdPill(p + vec2(e, 0.0), hb) - sdPill(p - vec2(e, 0.0), hb),
                      sdPill(p + vec2(0.0, e), hb) - sdPill(p - vec2(0.0, e), hb));
        n = n / max(length(n), 1e-4);
        float t = max(-d, 0.0);
        // Rounded bevel: flat in the middle, curling down over the outer part of the radius.
        float u = clamp(1.0 - t / (kr * 0.42), 0.0, 1.0);
        float bend = 1.0 - sqrt(max(0.0, 1.0 - u * u));
        // The bevel pulls in what lies just past the edge (the iOS lens look); the middle magnifies
        // a touch and is otherwise clear.
        vec2 off = n * bend * uRefr * kr * 0.5;
        vec2 base = uKnob.xy + p * (1.0 - 0.04 * uRefr) + off;
        vec2 dv = off * uDisp * 0.35;
        vec4 sg = scene(base);
        vec3 col = vec3(scene(base + dv).r, sg.g, scene(base - dv).b);
        float a = sg.a;
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = max(mix(vec3(l), col, 1.08) * 1.03 + 0.02 * a, 0.0);
        // Light on the rim: key from the top left, a weaker kick from the bottom right, a hairline
        // all the way round and a faint fresnel lift toward the edge.
        vec2 ld = normalize(vec2(-0.55, -0.83));
        float rim = pow(u, 3.0);
        float spec = (pow(max(dot(n, ld), 0.0), 2.0) + 0.55 * pow(max(dot(n, -ld), 0.0), 2.0)) * rim;
        float line = clamp(1.0 - t * uScale / 1.4, 0.0, 1.0) * 0.35;
        float w = clamp(uHi * (spec * 0.8 + line + 0.06 * u * u), 0.0, 1.0);
        col = vec3(w) + col * (1.0 - w);
        a = w + a * (1.0 - w);
        outc = vec4(min(col, vec3(a)), a) * inside + outc * (1.0 - inside);
    }
    gl_FragColor = outc * uAlpha;
}`;

// ── cores ──
let probeEl = null;
const probe = () => { if (!probeEl || !probeEl.isConnected) { probeEl = document.createElement('i'); probeEl.setAttribute('aria-hidden', 'true'); probeEl.style.cssText = 'position:fixed;left:-9px;top:-9px;width:1px;height:1px;pointer-events:none'; document.body.append(probeEl); } return probeEl; };
const parseCss = (str) => { // rgb()/rgba()/color(srgb r g b / a) → [r,g,b,a] (0–255, a 0–1)
  str = String(str).trim(); let m = /^rgba?\(([^)]+)\)$/i.exec(str);
  if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); return [p[0] || 0, p[1] || 0, p[2] || 0, p[3] ?? 1]; }
  m = /^color\(srgb\s+([^)]+)\)$/i.exec(str);
  if (m) { const p = m[1].split(/[\s/]+/).filter(Boolean).map(parseFloat); return [(p[0] || 0) * 255, (p[1] || 0) * 255, (p[2] || 0) * 255, p[3] ?? 1]; }
  return [0, 0, 0, 1];
};
const cssColor = (expr) => { const p = probe(); p.style.background = expr; return parseCss(getComputedStyle(p).backgroundColor); };
const mixC = (a, b, t) => { const k = clamp01(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; };
const rgbaS = (c) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${c[3].toFixed(3)})`;
const pageBg = (el) => { for (let n = el; n; n = n.parentElement) { const c = parseCss(getComputedStyle(n).backgroundColor); if (c[3] >= 0.9) return c; } return cssColor('var(--bg)'); };

// ── curvas do original ──
function makeBezier(x1, y1, x2, y2) {
  const sample = (u, a, b) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;
  const deriv = (u, a, b) => 3 * a * (1 - u) * (1 - u) + 6 * (b - a) * u * (1 - u) + 3 * (1 - b) * u * u;
  return (t) => { if (t <= 0) return 0; if (t >= 1) return 1; let u = t; for (let i = 0; i < 8; i++) { const d = deriv(u, x1, x2); if (Math.abs(d) < 1e-6) break; u = clamp01(u - (sample(u, x1, x2) - t) / d); } return sample(u, y1, y2); };
}
const EASE = makeBezier(0.45, 0, 0.55, 1);
const evalTween = (tw, now) => (tw.dur <= 0 ? tw.to : tw.from + (tw.to - tw.from) * EASE(clamp01((now - tw.start) / tw.dur)));
// Bordas do botão: a da frente corre na frente (ease-out), a de trás vem atrasada (ease-in).
function evalMove(m, now, stretch, leadFrac) {
  const t = m.dur <= 0 ? 1 : clamp01((now - m.start) / m.dur), e = EASE(t), k = m.stretchy ? clamp01(stretch) : 0, a = Math.min(1, Math.max(0.3, leadFrac));
  const uL = clamp01(t / a), lead = 1 - (1 - uL) * (1 - uL), uT = clamp01((t - (1 - a)) / a), trail = uT * uT;
  const lw = e + (lead - e) * k, tw = e + (trail - e) * k, d = m.to - m.from;
  return d >= 0 ? { pL: m.from + d * tw, pR: m.from + d * lw } : { pL: m.from + d * lw, pR: m.from + d * tw };
}
function geometry(W, H) {
  const inset = (W * ADV.knobInset) / 1000, kw = Math.min(W - 2 * inset, (W * ADV.knobWidth) / 100), kh = Math.max(4, H - 2 * inset), travel = Math.max(0, W - 2 * inset - kw);
  return { H, inset, kw, kh, travel };
}

// ── lente: um único canvas compartilhado ──
let shared = null, sharedTried = false, owner = null;
function glassGL() {
  if (shared || sharedTried) return shared; sharedTried = true;
  const canvas = document.createElement('canvas'); canvas.id = 'swgl'; canvas.setAttribute('aria-hidden', 'true');
  let gl = null; try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false }); } catch (e) { /* sem WebGL */ }
  if (!gl) return null;
  const compile = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
  const prog = gl.createProgram(); gl.attachShader(prog, compile(gl.VERTEX_SHADER, GLASS_VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, GLASS_FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = {}; for (const n of ['uBox', 'uSize', 'uScale', 'uTrack', 'uTrackCol', 'uBg', 'uKnob', 'uAlpha', 'uRefr', 'uHi', 'uDisp']) u[n] = gl.getUniformLocation(prog, n);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); shared = null; canvas.remove(); });
  shared = { canvas, gl, u }; return shared;
}
function hideShared() { if (shared && shared.canvas.isConnected) { shared.gl.clearColor(0, 0, 0, 0); shared.gl.clear(shared.gl.COLOR_BUFFER_BIT); shared.canvas.style.display = 'none'; } owner = null; }

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';
const active = new Set(); let raf = 0, last = -1;

function durations() { const rate = SPEED / 50, tr = Math.max(0.2, rate); return reduced() ? { travel: 0, color: 0 } : { travel: ADV.travelMs / tr, color: ADV.colorMs / tr }; }

function palette(s) { // lido a cada movimento: o tema pode mudar a qualquer momento
  s.pal = { tOff: cssColor('color-mix(in srgb, var(--text) 22%, transparent)'), tOn: cssColor('var(--accent)'), kOff: [255, 255, 255, 1], kOn: cssColor('var(--on-accent)'), eOff: [158, 163, 170, 1], eOn: cssColor('color-mix(in srgb, var(--accent) 55%, #000)'), bg: pageBg(s.el) };
}
function begin(s, on, now, drag) {
  if (!s.pal || !active.has(s)) palette(s);
  const cur = (s.last.pL + s.last.pR) / 2, d = durations();
  s.on = on;
  if (!drag) { s.move = { from: s.anim ? cur : (on ? 0 : 1), to: on ? 1 : 0, start: now, dur: d.travel, stretchy: true }; s.col = { from: s.anim ? s.last.c : (on ? 0 : 1), to: on ? 1 : 0, start: now, dur: d.color }; }
  s.anim = true; active.add(s); if (!raf) { last = -1; raf = requestAnimationFrame(tick); }
}
function release(s) { // volta ao desenho em repouso (CSS): sem estilos inline
  s.anim = false; s.el.classList.remove('sw-run'); s.ui.style.background = ''; s.knob.style.cssText = '';
  active.delete(s); if (owner === s) hideShared();
}

// um quadro de um interruptor
function step(s, now, dt) {
    const W = s.W, H = s.H, G = GLASS, P = s.pal;
    const mv = evalMove(s.move, now, STRETCH / 100, ADV.stretchLead / 100), c = evalTween(s.col, now);
    s.last = { pL: mv.pL, pR: mv.pR, c };
    const { inset, kw, kh, travel } = geometry(W, H);
    let L = inset + travel * mv.pL, R = inset + kw + travel * mv.pR;
    L = Math.max(inset * 0.35, L); R = Math.min(W - inset * 0.35, R); if (R - L < kh) R = L + kh;
    // vidro: sobe numa mola subamortecida e assenta sem passar do ponto
    const rd = reduced(), moving = s.move.dur > 0 && now < s.move.start + s.move.dur + GLASS_LINGER_MS, want = !rd && (s.pressed || moving) ? 1 : 0;
    if (rd) { s.g = want; s.gv = 0; } else {
      const z = want === 1 ? GLASS_ZETA_UP : GLASS_ZETA_DOWN; let rem = dt;
      while (rem > 1e-6) { const h = Math.min(rem, 1 / 240); s.gv += (-2 * z * GLASS_OMEGA * s.gv - GLASS_OMEGA * GLASS_OMEGA * (s.g - want)) * h; s.g += s.gv * h; rem -= h; }
      if (Math.abs(s.g - want) < 1e-3 && Math.abs(s.gv) < 1e-2) { s.g = want; s.gv = 0; }
    }
    let ga = 0;
    const gl = !rd && (s.g > 0.003 || s.pressed) ? glassGL() : null;
    if (gl && (owner === null || owner === s)) ga = clamp01(s.g);
    const sz = 1 + (Math.max(100, G.swell) / 100 - 1) * s.g;
    const cx = (L + R) / 2, cy = inset + kh / 2, kw2 = (R - L) * sz, kh2 = kh * sz;
    s.el.classList.add('sw-run');
    s.ui.style.background = rgbaS(mixC(P.tOff, P.tOn, c));
    Object.assign(s.knob.style, { left: cx - kw2 / 2 + 'px', top: cy - kh2 / 2 + 'px', width: kw2 + 'px', height: kh2 + 'px', borderRadius: kh2 / 2 + 'px', background: rgbaS(mixC(P.kOff, P.kOn, c)), borderColor: rgbaS(mixC(P.eOff, P.eOn, c)), opacity: String(1 - ga) });
    if (ga > 0.003 && gl) {
      owner = s;
      const M = Math.max(0.6 * H, 0.35 * W), scale = Math.min(Math.min(2, window.devicePixelRatio || 1), 3), cvW = W + 2 * M, cvH = H + 2 * M, r = s.ui.getBoundingClientRect(), cv = gl.canvas;
      if (!cv.isConnected) document.body.append(cv);
      const bw = Math.max(1, Math.round(cvW * scale)), bh = Math.max(1, Math.round(cvH * scale)); if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
      Object.assign(cv.style, { display: 'block', left: r.left - M + 'px', top: r.top - M + 'px', width: cvW + 'px', height: cvH + 'px' });
      const hw = ((R - L) / 2) * sz, hh = (kh / 2) * sz, tc = mixC(P.tOff, P.tOn, c), U = gl.u, g = gl.gl;
      g.viewport(0, 0, cv.width, cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      g.uniform4f(U.uBox, 0, 0, cvW, cvH); g.uniform2f(U.uSize, cvW, cvH); g.uniform1f(U.uScale, scale);
      g.uniform4f(U.uTrack, M, M, W, H); g.uniform4f(U.uTrackCol, tc[0] / 255, tc[1] / 255, tc[2] / 255, tc[3]);
      g.uniform4f(U.uBg, P.bg[0] / 255, P.bg[1] / 255, P.bg[2] / 255, P.bg[3]);
      g.uniform4f(U.uKnob, M + cx, M + cy, hw, hh); g.uniform1f(U.uAlpha, ga);
      g.uniform1f(U.uRefr, clamp01(G.refraction / 100)); g.uniform1f(U.uHi, clamp01(G.highlight / 100)); g.uniform1f(U.uDisp, clamp01(G.dispersion / 100));
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    } else if (owner === s) hideShared();
    const done = !s.pressed && !s.dragging && now >= s.move.start + s.move.dur && now >= s.col.start + s.col.dur && s.g === 0 && s.gv === 0;
    if (done) release(s);
}
function tick(now) {
  raf = 0;
  const dt = last < 0 ? 0 : Math.min((now - last) / 1000, 1 / 20); last = now;
  for (const s of [...active]) {
    if (!s.el.isConnected) { active.delete(s); if (owner === s) hideShared(); continue; }
    step(s, now, dt);
  }
  if (active.size) raf = requestAnimationFrame(tick); else last = -1;
}
// As janelas do app redesenham tudo a cada mudança (o <label> é trocado por um novo): a animação passa do elemento velho para o novo, sem salto.
const recent = new Map(); // aria-label do interruptor → { s, at }

function enhance(el) {
  const input = el.querySelector('input'), ui = el.querySelector('.switch-ui');
  if (!input || !ui || el.dataset.sp) return;
  el.dataset.sp = '1';
  const knob = document.createElement('span'); knob.className = 'sw-knob'; ui.append(knob);
  const s = { el, input, ui, knob, on: input.checked, anim: false, pressed: false, dragging: false, g: 0, gv: 0, W: 44, H: 20, last: { pL: input.checked ? 1 : 0, pR: input.checked ? 1 : 0, c: input.checked ? 1 : 0 }, move: { from: 0, to: 0, start: 0, dur: 0 }, col: { from: 0, to: 0, start: 0, dur: 0 } };
  const measure = () => { s.W = ui.offsetWidth || 44; s.H = ui.offsetHeight || 20; };
  const key = input.getAttribute('aria-label') || '';
  input.addEventListener('change', () => { if (input.checked === s.on && s.anim) { if (key) recent.set(key, { s, at: performance.now() }); return; } measure(); begin(s, input.checked, performance.now(), false); if (key) recent.set(key, { s, at: performance.now() }); });
  const r = key && recent.get(key);
  if (r && r.s !== s && performance.now() - r.at < 600 && r.s.anim && r.s.on === input.checked && !r.s.el.isConnected) {
    recent.delete(key); const o = r.s;
    Object.assign(s, { move: o.move, col: o.col, last: o.last, g: o.g, gv: o.gv, pal: o.pal, W: o.W, H: o.H, pressed: false, anim: true, on: input.checked });
    active.delete(o); if (owner === o) owner = null; active.add(s);
    step(s, performance.now(), 0); // já no primeiro quadro: nada de piscar no estado final
    if (!raf) { last = -1; raf = requestAnimationFrame(tick); }
  }
  // segurar e arrastar o botão (vidro): soltar assenta no lado mais próximo
  let drag = null, suppress = false;
  el.addEventListener('click', (e) => { if (suppress) { suppress = false; e.preventDefault(); e.stopPropagation(); } }, true);
  el.addEventListener('pointerdown', (e) => {
    if (input.disabled || e.button > 0 || reduced()) return;
    measure(); const r = ui.getBoundingClientRect(); s.pressed = true; suppress = false;
    drag = { id: e.pointerId, x0: e.clientX, k: r.width / s.W || 1, p0: input.checked ? 1 : 0, moved: false };
    if (!s.anim) { s.move = { from: drag.p0, to: drag.p0, start: 0, dur: 0 }; s.col = { from: drag.p0, to: drag.p0, start: 0, dur: 0 }; s.last = { pL: drag.p0, pR: drag.p0, c: drag.p0 }; }
    begin(s, input.checked, performance.now(), true);
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ponteiro simulado */ }
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || !s.pressed) return;
    const { travel } = geometry(s.W, s.H), dx = (e.clientX - drag.x0) / drag.k;
    if (!drag.moved && Math.abs(dx) < DRAG_SLOP) return;
    drag.moved = true; s.dragging = true;
    const p = clamp01(drag.p0 + (travel > 0 ? dx / travel : 0));
    s.move = { from: p, to: p, start: 0, dur: 0 };
    const on = p > 0.5; if (on !== s.on) { s.on = on; s.col = { from: s.last.c, to: on ? 1 : 0, start: performance.now(), dur: durations().color }; }
  });
  const up = (e) => {
    s.pressed = false; const d = drag; drag = null; s.dragging = false;
    if (!d || d.id !== e.pointerId || !d.moved) return;
    suppress = true; // o click que vem depois do arraste não é um toque
    const now = performance.now(), p = (s.last.pL + s.last.pR) / 2, to = s.on ? 1 : 0;
    s.move = { from: p, to, start: now, dur: durations().travel * Math.max(0.35, Math.abs(to - p)) };
    if (input.checked !== s.on) { input.checked = s.on; input.dispatchEvent(new Event('change', { bubbles: true })); }
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', (e) => { s.pressed = false; s.dragging = false; drag = null; });
}

let pend = 0;
const scan = () => { pend = 0; document.querySelectorAll('.switch:not([data-sp])').forEach(enhance); };
const schedule = () => { if (!pend) pend = requestAnimationFrame(scan); };
// só reage quando entra um nó que é (ou contém) um interruptor: o quadro e o card mudam o DOM o tempo todo e isto não pode pesar
new MutationObserver((recs) => { for (let i = 0; i < recs.length; i++) { const add = recs[i].addedNodes; for (let j = 0; j < add.length; j++) { const n = add[j]; if (n.nodeType === 1 && ((n.classList && n.classList.contains('switch')) || (n.firstElementChild && n.querySelector('.switch')))) { schedule(); return; } } } }).observe(document.body, { childList: true, subtree: true });
schedule();
export const KBStretch = { enhance, scan, active: () => active.size, canvas: () => (shared ? shared.canvas : null) };
