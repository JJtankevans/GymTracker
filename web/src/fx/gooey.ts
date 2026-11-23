// @ts-nocheck
// PORTE FIEL de Gooey Delete Confirm (OriginKit, catálogo funcional). Gerado por scripts/port-gooey.mjs a partir de Runtime/public/gooey.js:
// mesmo shader, curvas, tempos e física do original; só mudou a casca (módulo ES) e os tokens de cor (--surface, --danger, --accent do GymTracker).
export interface GooeyOptions { open?: string; confirm?: string; cancel?: string; kind?: 'danger' | 'accent'; size?: number; autoOpen?: boolean; onConfirm?: () => void; onCancel?: () => void }
export interface GooeyHandle { el: HTMLDivElement; focus: () => void; destroy: () => void }
const BASE = {
  pillRatio: 217, gap: 46, offsetY: 0, collapseMs: 500, expandMs: 900, easeX1: 30, easeY1: 40, easeX2: 20, restGoo: 25, bulge: 3,
  pillColor: '#F9F9F9', topColor: '#FFFFFF', edgeColor: '#D4D4D4', borderWidth: 1, shade: 30, highlight: 60,
  shadowAlpha: 8, shadowY: 5, shadowBlur: 14, cancelColor: '#111111', cancelHoverColor: '#DADADA',
  circleTint: 25, confirmTint: 8, iconSize: 62, iconStroke: 7, squash: 3, pull: 4, hover: 50,
};
const SPEED = 50, GOO = 50, BLUR = 50, DESIGN_SIZE = 196;
const VERT = 'attribute vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }';
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform vec4 uA; uniform vec4 uB; uniform float uK;
uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uTop; uniform vec3 uTopB; uniform vec3 uEdge;
uniform vec4 uBg; uniform float uBorder; uniform vec3 uShadow; uniform vec2 uLook;
float sdStadium(vec2 p, vec4 s) {
    float r = min(s.z, s.w);
    vec2 q = abs(p - s.xy) - s.zw + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec2 field(vec2 p) {
    float d1 = sdStadium(p, uA);
    float d2 = sdStadium(p, uB);
    float k = max(uK, 0.001);
    float h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0);
    float d = mix(d2, d1, h) - k * h * (1.0 - h);
    return vec2(d, h);
}
void main() {
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    vec2 f = field(p);
    float d = f.x;
    vec3 base = mix(uColB, uColA, f.y);
    vec3 topC = mix(uTopB, uTop, f.y);
    float hh = max(mix(uB.w, uA.w, f.y), 1.0);
    float cy = mix(uB.y, uA.y, f.y);
    float ny = (p.y - cy) / hh;
    vec3 col = mix(base, topC, (1.0 - smoothstep(-0.95, 0.1, ny)) * 0.6);
    float rim = 1.0 - smoothstep(0.0, 0.35 * hh, -d);
    float lower = smoothstep(-0.2, 1.0, ny);
    col *= 1.0 - uLook.x * 0.16 * rim * lower;
    float band = uBorder + 2.0 * max(uBorder, 1.0);
    float hl = (1.0 - smoothstep(uBorder, band, -d)) * (1.0 - smoothstep(-0.8, 0.0, ny));
    col = mix(col, vec3(1.0), clamp(hl * uLook.y * 0.8, 0.0, 1.0));
    float bm = 1.0 - smoothstep(uBorder - 0.5, uBorder + 0.5, -d);
    col = mix(col, uEdge, bm * step(0.01, uBorder));
    float a = clamp(0.5 - d, 0.0, 1.0);
    float ds = field(p - vec2(0.0, uShadow.x)).x;
    float blurR = max(uShadow.y, 1.0);
    float sh = uShadow.z * (1.0 - smoothstep(-blurR * 0.5, blurR, ds));
    float bga = uBg.a;
    vec3 bgPre = uBg.rgb * (1.0 - sh) * bga;
    float bgOut = bga + (1.0 - bga) * sh;
    gl_FragColor = vec4(col * a + bgPre * (1.0 - a), a + bgOut * (1.0 - a));
}`;
const UNIFORMS = ['uRes', 'uA', 'uB', 'uK', 'uColA', 'uColB', 'uTop', 'uTopB', 'uEdge', 'uBg', 'uBorder', 'uShadow', 'uLook'];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cssOf = (c) => `rgba(${Math.round(clamp(c[0], 0, 1) * 255)},${Math.round(clamp(c[1], 0, 1) * 255)},${Math.round(clamp(c[2], 0, 1) * 255)},${c.length > 3 ? clamp(c[3], 0, 1) : 1})`;
function hex(s) { const n = parseInt(s.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
// qualquer cor CSS (var(--p3), #hex, rgb()) → [r,g,b] 0..1, lida pelo navegador
function cssColor(v, fb) {
  try {
    const e = document.createElement('span'); e.style.color = v; document.body.appendChild(e);
    const c = getComputedStyle(e).color; e.remove();
    const m = c.match(/[\d.]+/g); if (m && m.length >= 3) return [m[0] / 255, m[1] / 255, m[2] / 255];
  } catch (e) { /* ok */ }
  return fb;
}
const lum = (c) => { const f = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function inkOn(c, bg, min) { let k = 1, o = c; while (ratio(o, bg) < min && k > 0) { k -= 0.04; o = [c[0] * k, c[1] * k, c[2] * k]; } return o; }

function makeBezier(x1, y1, x2, y2) {
  const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; } return by((lo + hi) / 2); };
}
const openState = (u, fa, fb, E) => ({ pa: fa + (1 - fa) * E(seg(u, 0.15, 1)), pb: fb + (1 - fb) * E(seg(u, 0, 0.8)) });
const closeState = (u, fa, fb, E) => ({ pa: fa * (1 - E(seg(u, 0.05, 1))), pb: fb * (1 - E(seg(u, 0, 0.45))) });

function sdStadium(px, py, s) {
  const r = Math.min(s.hw, s.hh), qx = Math.abs(px - s.cx) - s.hw + r, qy = Math.abs(py - s.cy) - s.hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function stadiumPath(ctx, s) {
  const r = Math.min(s.hw, s.hh), x = s.cx - s.hw, y = s.cy - s.hh, w = s.hw * 2, h = s.hh * 2;
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2); ctx.closePath();
}
function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + rr, y); ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr); ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
}
function initGL(canvas) {
  try {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) return null;
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const loc = {}; for (const n of UNIFORMS) { const l = gl.getUniformLocation(prog, n); if (l === null) throw new Error('uniform ' + n); loc[n] = l; }
    return { gl, loc };
  } catch (e) { return null; }
}
// lixeira sólida: alça + tampa + corpo cônico com três frestas recortadas (evenodd)
function drawTrash(ctx, x, y, s, color, alpha, blurPx, slat) {
  if (alpha <= 0.003 || s < 1) return;
  ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1); ctx.filter = blurPx > 0.3 ? `blur(${blurPx.toFixed(2)}px)` : 'none'; ctx.fillStyle = color;
  const w = s * 0.84, top = y - s / 2, hw = w * 0.38, hh = s * 0.12, t = s * 0.075;
  ctx.beginPath(); ctx.rect(x - hw / 2, top, hw, hh + t); ctx.rect(x - hw / 2 + t, top + t, hw - 2 * t, hh); ctx.fill('evenodd');
  const lidY = top + hh, lidH = s * 0.13;
  ctx.beginPath(); roundRectPath(ctx, x - w / 2, lidY, w, lidH, lidH * 0.35); ctx.fill();
  const bTop = lidY + lidH + s * 0.05, bBot = y + s / 2, tw = w * 0.8, bw = w * 0.66, r = s * 0.08;
  ctx.beginPath(); ctx.moveTo(x - tw / 2, bTop); ctx.lineTo(x + tw / 2, bTop); ctx.lineTo(x + bw / 2, bBot - r);
  ctx.quadraticCurveTo(x + bw / 2, bBot, x + bw / 2 - r, bBot); ctx.lineTo(x - bw / 2 + r, bBot);
  ctx.quadraticCurveTo(x - bw / 2, bBot, x - bw / 2, bBot - r); ctx.closePath();
  const sw = Math.max(0.5, s * slat), sTop = bTop + s * 0.1, sH = Math.max(0, bBot - bTop - s * 0.2);
  for (const dx of [-w * 0.17, 0, w * 0.17]) ctx.rect(x + dx - sw / 2, sTop, sw, sH);
  ctx.fill('evenodd'); ctx.restore();
}
// rótulo centrado na altura real das maiúsculas; encolhe para caber na pílula; desfoque na entrada/saída
function drawLabel(ctx, text, x, y, px, color, alpha, blurPx, family, weight, spacing, maxW) {
  if (alpha <= 0.003 || px < 1 || !text) return;
  ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1); ctx.filter = blurPx > 0.3 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
  ctx.font = `${weight} ${px}px ${family}`; try { ctx.letterSpacing = spacing; } catch (e) { /* ok */ }
  const w = ctx.measureText(text).width;
  if (w > maxW && maxW > 0) { px *= maxW / w; ctx.font = `${weight} ${px}px ${family}`; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  const m = ctx.measureText('H'), asc = m.actualBoundingBoxAscent || px * 0.72, desc = m.actualBoundingBoxDescent || 0;
  ctx.fillText(text, x, y + (asc - desc) / 2); ctx.restore();
}

// opts: { open, confirm, cancel (textos), kind:'danger'|'accent', size (px da lixeira, padrão 64), autoOpen, onConfirm(), onCancel() }
export function createGooey(opts: GooeyOptions = {}): GooeyHandle {
  // janela clara: a pílula do original (quase branca, feita para fundo preto) some no branco; no claro ela ganha um cinza um pouco mais fundo, borda e sombra mais firmes (o miolo não muda)
  const lightPop = lum(cssColor('var(--surface)', [1, 1, 1])) > 0.5;
  const ADV = lightPop ? { ...BASE, pillColor: '#EDEDF0', topColor: '#FAFAFB', edgeColor: '#B4B4BB', shadowAlpha: 18, cancelHoverColor: '#D3D3D9' } : BASE;
  const T = { open: opts.open || 'Excluir', confirm: opts.confirm || opts.open || 'Confirmar', cancel: opts.cancel || 'Cancelar' };
  const root = document.createElement('div'); root.className = 'gooey';
  const ui = document.createElement('canvas'); ui.setAttribute('aria-hidden', 'true');
  const btn = (cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'gy-btn ' + cls; return b; };
  const bB = btn('gy-cancel'), bA = btn('gy-main');   // Cancelar vem antes na ordem de Tab: o foco inicial da janela cai nele, nunca em "excluir"
  bB.textContent = T.cancel; bA.textContent = T.open;
  root.append(ui, bB, bA);
  const ctx = ui.getContext('2d'), glCanvas = document.createElement('canvas'), glr = initGL(glCanvas);
  const reducedMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const E = makeBezier(ADV.easeX1 / 100, ADV.easeY1 / 100, ADV.easeX2 / 100, 1);
  const S0 = opts.size || 64;
  const sim = { pa: 0, pb: 0, hc: 0, hconf: 0, hb: 0, dA: 0, dB: 0, px: 0, py: 0, live: { open: false, u: 1, fa: 0, fb: 0 }, ptr: { x: 0, y: 0, inside: false, down: false }, gA: null, gB: null };
  let W = 1, H = 1, dpr = 1, raf = 0, last = -1, visible = true, dead = false, timer = 0;
  const wake = () => { if (!raf && !dead && visible) { last = -1; raf = requestAnimationFrame(frame); } };

  const still = () => !!(reducedMq && reducedMq.matches) || document.documentElement.dataset.anim === 'off' || document.documentElement.dataset.motion === 'off';
  const resize = () => {
    W = Math.max(1, root.offsetWidth); H = Math.max(1, root.offsetHeight); dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [glCanvas, ui]) { c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr)); }
    wake();
  };
  const ro = new ResizeObserver(resize); ro.observe(root); resize();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }) : null; io && io.observe(root);

  // cores: acento (perigo ou destaque do tema), tintas escurecidas até 7:1 sobre a pílula clara
  const pill = hex(ADV.pillColor), accRaw = cssColor(opts.kind === 'accent' ? 'var(--accent)' : 'var(--danger)', [0.86, 0.15, 0.15]);
  const circlePink = mix3([1, 1, 1], accRaw, ADV.circleTint / 100);
  const ink = inkOn(accRaw, mix3(pill, accRaw, ADV.circleTint / 100), 7), inkCss = cssOf(ink), cancelCss = ADV.cancelColor;
  const fam = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';

  function startTween(open, delay) {
    sim.live = { open, u: delay ? -delay : 0, fa: sim.pa, fb: sim.pb };
    if (still()) { sim.live.u = 1; }
    wake();
  }
  const finishCancel = () => { if (opts.onCancel) opts.onCancel(); };
  bA.addEventListener('click', () => { if (!sim.live.open) startTween(true); else if (opts.onConfirm) opts.onConfirm(); });
  bB.addEventListener('click', () => {
    if (!sim.live.open) return; startTween(false);
    clearTimeout(timer); timer = setTimeout(finishCancel, still() ? 0 : 420);
  });
  const hit = (x, y) => { if (!sim.gA) return null; if (sim.pb > 0.5 && sim.gB && sdStadium(x, y, sim.gB) < 0) return 'B'; return sdStadium(x, y, sim.gA) < 0 ? 'A' : null; };
  const rel = (e) => { const r = root.getBoundingClientRect(); sim.ptr.x = e.clientX - r.left; sim.ptr.y = e.clientY - r.top; };
  const onMove = (e) => { rel(e); sim.ptr.inside = true; wake(); };
  const onLeave = () => { sim.ptr.inside = false; wake(); };
  const onDown = (e) => { rel(e); sim.ptr.down = true; wake(); };
  const onUp = () => { if (sim.ptr.down) { sim.ptr.down = false; wake(); } };
  root.addEventListener('pointerenter', onMove); root.addEventListener('pointermove', onMove); root.addEventListener('pointerleave', onLeave); root.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);

  function place(el, g, on) {   // botão real sobre a pílula (sem desenhar nada: só área de clique, foco e leitor de tela)
    const w = Math.max(2, g.hw * 2), h = Math.max(2, g.hh * 2);
    el.style.transform = `translate(${(g.cx - w / 2).toFixed(1)}px, ${(g.cy - h / 2).toFixed(1)}px)`; el.style.width = w.toFixed(1) + 'px'; el.style.height = h.toFixed(1) + 'px';
    el.style.pointerEvents = on ? '' : 'none';
  }

  function frame(now) {
    if (dead) return;
    if (!visible) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const dt = last < 0 ? 0 : Math.min(1 / 20, (now - last) / 1000); last = now;
    const rate = SPEED / 50, hk = ADV.hover / 50, ms = dt * 1000 * rate, st0 = still();
    const L = sim.live, dur = L.open ? ADV.expandMs : ADV.collapseMs;
    L.u = st0 ? 1 : Math.min(1, L.u + ms / Math.max(1, dur));
    const st = L.open ? openState(L.u, L.fa, L.fb, E) : closeState(L.u, L.fa, L.fb, E);
    sim.pa = st.pa; sim.pb = st.pb;
    const h = sim.ptr.inside ? hit(sim.ptr.x, sim.ptr.y) : null, kk = 1 - Math.exp(-dt * 14), kd = 1 - Math.exp(-dt * 24);
    sim.hc += ((h === 'A' && !L.open ? 1 : 0) - sim.hc) * kk;
    sim.hconf += ((h === 'A' && L.open ? 1 : 0) - sim.hconf) * kk;
    sim.hb += ((h === 'B' && L.open ? 1 : 0) - sim.hb) * kk;
    sim.dA += ((sim.ptr.down && h === 'A' ? 1 : 0) - sim.dA) * kd;
    sim.dB += ((sim.ptr.down && h === 'B' ? 1 : 0) - sim.dB) * kd;

    const S = Math.max(8, S0), k = S / DESIGN_SIZE, half = S / 2, pw = Math.max(S, (S * ADV.pillRatio) / 100), sep = (pw + Math.max(0, ADV.gap) * k) / 2;
    const tx = sim.ptr.inside && !st0 ? clamp((sim.ptr.x - W / 2) / Math.max(1, W / 2), -1, 1) : 0, ty = sim.ptr.inside && !st0 ? clamp((sim.ptr.y - H / 2) / Math.max(1, H / 2), -1, 1) : 0;
    const kp = 1 - Math.exp(-dt * 5); sim.px += (tx - sim.px) * kp; sim.py += (ty - sim.py) * kp;
    const pullPx = (Math.max(0, ADV.pull) / 100) * S * 0.5 * hk, cx = W / 2 + sim.px * pullPx, cy = H / 2 + ADV.offsetY * k + sim.py * pullPx * 0.6;
    const pa = clamp(sim.pa, 0, 1), pb = clamp(sim.pb, 0, 1), wA = Math.sin(Math.PI * pa), wB = Math.sin(Math.PI * pb), sq = ADV.squash / 100, bu = ADV.bulge / 100, pressA = 1 - 0.04 * sim.dA, pressB = 1 - 0.04 * sim.dB;
    const A = { cx: cx - sep * pa, cy, hw: lerp(half, pw / 2, pa) * (1 + bu * wA) * pressA, hh: half * (1 - sq * wA) * pressA };
    const B = { cx: lerp(A.cx, cx + sep, pb), cy, hw: lerp(half * 0.4, pw / 2, pb) * (1 + bu * wB) * pressB, hh: half * lerp(0.4, 1, pb) * (1 - sq * wB) * pressB };
    sim.gA = A; sim.gB = B;
    const motion = Math.max(wA, wB), gooK = S * ((ADV.restGoo / 100) * 0.3 + (Math.max(0, GOO) / 50) * 0.4 * motion);

    const hcE = clamp(sim.hc, 0, 1), hconfE = clamp(sim.hconf, 0, 1), hbE = clamp(sim.hb, 0, 1);
    const confirmPink = mix3(pill, accRaw, ADV.confirmTint / 100);
    const colA = mix3(mix3(pill, circlePink, hcE), confirmPink, hconfE).map((c) => c * (1 - 0.06 * sim.dA));
    const colB = mix3(pill, hex(ADV.cancelHoverColor), hbE).map((c) => c * (1 - 0.06 * sim.dB));
    const top0 = hex(ADV.topColor), topA = mix3(top0, colA, Math.max(hcE, hconfE) * 0.85), topB = mix3(top0, colB, hbE * 0.85), edge = hex(ADV.edgeColor);

    if (glr) {
      const { gl, loc } = glr;
      gl.viewport(0, 0, glCanvas.width, glCanvas.height); gl.uniform2f(loc.uRes, glCanvas.width, glCanvas.height);
      gl.uniform4f(loc.uA, A.cx * dpr, A.cy * dpr, A.hw * dpr, A.hh * dpr); gl.uniform4f(loc.uB, B.cx * dpr, B.cy * dpr, B.hw * dpr, B.hh * dpr);
      gl.uniform1f(loc.uK, gooK * dpr); gl.uniform3f(loc.uColA, colA[0], colA[1], colA[2]); gl.uniform3f(loc.uColB, colB[0], colB[1], colB[2]);
      gl.uniform3f(loc.uTop, topA[0], topA[1], topA[2]); gl.uniform3f(loc.uTopB, topB[0], topB[1], topB[2]); gl.uniform3f(loc.uEdge, edge[0], edge[1], edge[2]);
      gl.uniform4f(loc.uBg, 0, 0, 0, 0);   // fundo transparente: a sombra vira véu preto sobre a janela
      gl.uniform1f(loc.uBorder, Math.max(0, ADV.borderWidth) * dpr);
      gl.uniform3f(loc.uShadow, ADV.shadowY * k * dpr, Math.max(0, ADV.shadowBlur) * k * dpr, clamp(ADV.shadowAlpha / 100, 0, 1));
      gl.uniform2f(loc.uLook, ADV.shade / 30, ADV.highlight / 60);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ui.width, ui.height);
    if (glr) ctx.drawImage(glCanvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.filter = 'none';
    if (!glr) { ctx.fillStyle = cssOf(colB); stadiumPath(ctx, B); ctx.fill(); ctx.fillStyle = cssOf(colA); stadiumPath(ctx, A); ctx.fill(); }

    const blurMax = (Math.max(0, BLUR) / 50) * 0.07 * S, fontPx = 48 * k * 1.0, padX = half * 0.5;
    const iconOut = smooth(0, 0.55, pa);
    drawTrash(ctx, A.cx - (A.hw - half) * 0.85, A.cy, Math.max(1, ADV.iconSize) * k * (A.hh / half), inkCss, 1 - iconOut, blurMax * iconOut, Math.max(1, ADV.iconStroke) / 100);
    const confIn = smooth(0.3, 1, pa);
    drawLabel(ctx, T.confirm, A.cx, A.cy, fontPx * lerp(0.85, 1, confIn), inkCss, confIn, blurMax * (1 - confIn), fam, 600, '-0.01em', pw - padX * 2);
    const canIn = smooth(0.35, 1, pb);
    drawLabel(ctx, T.cancel, B.cx, B.cy, fontPx * lerp(0.7, 1, canIn), cancelCss, canIn, blurMax * (1 - canIn), fam, 600, '-0.01em', pw - padX * 2);

    const openNow = L.open;
    place(bA, A, true); place(bB, B, openNow && pb > 0.5);
    bA.textContent !== (openNow ? T.confirm : T.open) && (bA.textContent = openNow ? T.confirm : T.open);
    bB.tabIndex = openNow ? 0 : -1; bB.setAttribute('aria-hidden', openNow ? 'false' : 'true');

    const settled = L.u >= 1 && !sim.ptr.inside && !sim.ptr.down && Math.abs(sim.hc) + Math.abs(sim.hconf) + Math.abs(sim.hb) + Math.abs(sim.dA) + Math.abs(sim.dB) < 0.004 && Math.abs(sim.px) + Math.abs(sim.py) < 0.004;
    if (settled && !(sim.hc || sim.hconf || sim.hb)) { sim.hc = sim.hconf = sim.hb = sim.dA = sim.dB = 0; cancelAnimationFrame(raf); raf = 0; }
  }
  if (opts.autoOpen) startTween(true, 0.16); else wake();
  return {
    el: root,
    focus: () => { (sim.live.open ? bB : bA).focus({ preventScroll: true }); },
    destroy() { dead = true; clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io && io.disconnect(); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); },
  };
}
