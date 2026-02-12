// ================================================================
//  Fractal Explorer — WebGL2 Interactive Fractal Viewer
//  GPU-accelerated Mandelbrot, Julia, Burning Ship & Tricorn
// ================================================================

'use strict';

// ───────── Shader Sources ─────────

const VS = `#version 300 es
in vec2 a_pos;
void main(){ gl_Position = vec4(a_pos, 0, 1); }`;

const FS = `#version 300 es
precision highp float;

uniform vec2  u_res;
uniform vec2  u_center;
uniform float u_zoom;
uniform int   u_maxIter;
uniform int   u_type;      // 0 mandelbrot  1 julia  2 burning-ship  3 tricorn
uniform vec2  u_juliaC;
uniform vec3  u_palA, u_palB, u_palC, u_palD;
uniform float u_colorOff;
uniform float u_colorDen;
uniform int   u_smooth;

out vec4 fragColor;

vec3 pal(float t){
  return clamp(u_palA + u_palB * cos(6.2831853 * (u_palC * t + u_palD)), 0.0, 1.0);
}

void main(){
  float scale = 4.0 / (u_zoom * u_res.y);
  vec2 pos = u_center + (gl_FragCoord.xy - u_res * 0.5) * scale;

  float cr, ci, zr, zi;
  if(u_type == 1){ zr = pos.x; zi = pos.y; cr = u_juliaC.x; ci = u_juliaC.y; }
  else           { cr = pos.x; ci = pos.y; zr = 0.0;        zi = 0.0; }

  int n = 0;
  for(int i = 0; i < 4096; i++){
    if(i >= u_maxIter) break;
    float zr2 = zr * zr, zi2 = zi * zi;
    if(zr2 + zi2 > 256.0) break;

    float nzr, nzi;
    if(u_type == 2){                              // Burning Ship
      float ar = abs(zr), ai = abs(zi);
      nzr = ar * ar - ai * ai + cr;
      nzi = 2.0 * ar * ai + ci;
    } else if(u_type == 3){                       // Tricorn
      nzr = zr2 - zi2 + cr;
      nzi = -2.0 * zr * zi + ci;
    } else {                                      // Mandelbrot / Julia
      nzr = zr2 - zi2 + cr;
      nzi = 2.0 * zr * zi + ci;
    }
    zr = nzr; zi = nzi; n++;
  }

  if(n >= u_maxIter){ fragColor = vec4(0,0,0,1); return; }

  float t;
  if(u_smooth == 1){
    float sl = float(n) - log2(max(1.0, log2(zr*zr + zi*zi))) + 4.0;
    t = sl * u_colorDen + u_colorOff;
  } else {
    t = float(n) * u_colorDen + u_colorOff;
  }
  fragColor = vec4(pal(fract(t)), 1);
}`;

// ───────── Palettes (cosine gradient) ─────────

const PALETTES = {
  classic:   { a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1],   d:[.00,.10,.20] },
  fire:      { a:[.5,.5,.5], b:[.5,.5,.5], c:[1,.7,.4],  d:[.00,.15,.20] },
  ocean:     { a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,.5],   d:[.80,.90,.30] },
  neon:      { a:[.5,.5,.5], b:[.5,.5,.5], c:[2,1,0],    d:[.50,.20,.25] },
  pastel:    { a:[.8,.5,.4], b:[.2,.4,.2], c:[2,1,1],    d:[.00,.25,.25] },
  grayscale: { a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1],    d:[.00,.00,.00] },
  rainbow:   { a:[.5,.5,.5], b:[.5,.5,.5], c:[1,1,1],    d:[.00,.33,.67] },
  ice:       { a:[.0,.5,.5], b:[.0,.5,.5], c:[0,.5,.33],  d:[.00,.50,.67] },
};

// ───────── Presets ─────────

const PRESETS = [
  // Mandelbrot
  { name:'🌀 Full Mandelbrot',   t:0, cx:-0.5,     cy:0,        z:0.8 },
  { name:'🐴 Seahorse Valley',   t:0, cx:-0.747,    cy:0.1,      z:50,   i:512 },
  { name:'🐘 Elephant Valley',   t:0, cx:0.282,     cy:0.0085,   z:200,  i:512 },
  { name:'🌊 Double Spiral',     t:0, cx:-0.0986,   cy:0.6534,   z:300,  i:512 },
  { name:'🔮 Mini Mandelbrot',   t:0, cx:-1.768,    cy:0.001,    z:80,   i:512 },
  { name:'⚡ Lightning',         t:0, cx:-0.170337, cy:-1.06506, z:200,  i:512 },
  { name:'🌸 Starfish',          t:0, cx:-0.235125, cy:0.827215, z:500,  i:1024 },
  { name:'💎 Crystal',           t:0, cx:-0.0452,   cy:0.9868,   z:150,  i:512 },
  // Julia
  { name:'❄️ Julia Dendrite',    t:1, cx:0, cy:0, z:0.8, jr:-0.1,    ji:0.651 },
  { name:'🏝️ Julia Island',     t:1, cx:0, cy:0, z:0.8, jr:-0.7269, ji:0.1889 },
  { name:'🐉 Julia Dragon',      t:1, cx:0, cy:0, z:0.8, jr:-0.8,    ji:0.156 },
  { name:'🌙 Julia Rabbit',      t:1, cx:0, cy:0, z:0.8, jr:-0.123,  ji:0.745 },
  { name:'🔥 Julia Flame',       t:1, cx:0, cy:0, z:0.8, jr:-0.4,    ji:0.6 },
  // Burning Ship
  { name:'🚢 Burning Ship',      t:2, cx:-0.4,   cy:-0.6,   z:0.8 },
  { name:'⚓ Ship Armada',       t:2, cx:-1.755,  cy:-0.028, z:40,  i:512 },
  // Tricorn
  { name:'🦏 Tricorn',           t:3, cx:-0.3, cy:0, z:0.8 },
];

// ───────── State ─────────

const S = {
  centerX: -0.5,
  centerY:  0.0,
  zoom:     0.8,
  maxIter:  256,
  type:     0,
  juliaRe: -0.7269,
  juliaIm:  0.1889,
  palette: 'classic',
  colorOff: 0.0,
  colorDen: 0.02,
  smooth:   true,
  crosshair: false,
};

// ───────── Globals ─────────

let canvas, gl, program, uniforms;
let dpr = 1;

// Interaction
let dragging = false, lastX = 0, lastY = 0;
let touches = new Map();
let pinchDist0 = 0, pinchZoom0 = 0, pinchCX0 = 0, pinchCY0 = 0, pinchMX0 = 0, pinchMY0 = 0;

// Julia animation
let juliaAnim = false, juliaRAF = 0;

// FPS
let frameCount = 0, lastFPSTime = 0, fps = 0;

// ───────── WebGL helpers ─────────

function compileShader(src, type) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function initGL() {
  canvas = document.getElementById('canvas');
  gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) {
    document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;color:#ccc;font-size:18px">WebGL2 is not supported in this browser.</div>';
    return false;
  }

  const vs = compileShader(VS, gl.VERTEX_SHADER);
  const fs = compileShader(FS, gl.FRAGMENT_SHADER);
  program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    return false;
  }
  gl.useProgram(program);

  // Fullscreen quad
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  // Cache uniform locations
  uniforms = {};
  const names = ['u_res','u_center','u_zoom','u_maxIter','u_type','u_juliaC',
                 'u_palA','u_palB','u_palC','u_palD','u_colorOff','u_colorDen','u_smooth'];
  for (const n of names) uniforms[n] = gl.getUniformLocation(program, n);

  return true;
}

// ───────── Resize ─────────

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width  = window.innerWidth  * dpr;
  canvas.height = window.innerHeight * dpr;
  gl.viewport(0, 0, canvas.width, canvas.height);
  render();
}

// ───────── Render ─────────

function render() {
  const p = PALETTES[S.palette];
  gl.uniform2f(uniforms.u_res, canvas.width, canvas.height);
  gl.uniform2f(uniforms.u_center, S.centerX, S.centerY);
  gl.uniform1f(uniforms.u_zoom, S.zoom);
  gl.uniform1i(uniforms.u_maxIter, S.maxIter);
  gl.uniform1i(uniforms.u_type, S.type);
  gl.uniform2f(uniforms.u_juliaC, S.juliaRe, S.juliaIm);
  gl.uniform3fv(uniforms.u_palA, p.a);
  gl.uniform3fv(uniforms.u_palB, p.b);
  gl.uniform3fv(uniforms.u_palC, p.c);
  gl.uniform3fv(uniforms.u_palD, p.d);
  gl.uniform1f(uniforms.u_colorOff, S.colorOff);
  gl.uniform1f(uniforms.u_colorDen, S.colorDen);
  gl.uniform1i(uniforms.u_smooth, S.smooth ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);

  updateInfo();
  frameCount++;
}

// ───────── Coordinate conversion ─────────

function screen2fractal(cx, cy) {
  const scale = 4.0 / (S.zoom * canvas.height);
  const bx = cx * dpr;
  const by = (window.innerHeight - cy) * dpr;
  return {
    x: S.centerX + (bx - canvas.width  / 2) * scale,
    y: S.centerY + (by - canvas.height / 2) * scale,
  };
}

// ───────── Mouse interaction ─────────

function onWheel(e) {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 1 / 1.12 : 1.12;
  zoomAt(e.clientX, e.clientY, factor);
}

function zoomAt(cx, cy, factor) {
  const before = screen2fractal(cx, cy);
  S.zoom *= factor;
  S.zoom = Math.max(0.1, Math.min(S.zoom, 1e15));
  const after = screen2fractal(cx, cy);
  S.centerX += before.x - after.x;
  S.centerY += before.y - after.y;
  render();
  syncHash();
}

function onMouseDown(e) {
  if (e.button !== 0) return;
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.style.cursor = 'grabbing';
}

function onMouseMove(e) {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  const scale = 4.0 / (S.zoom * canvas.height);
  S.centerX -= dx * dpr * scale;
  S.centerY += dy * dpr * scale;
  lastX = e.clientX;
  lastY = e.clientY;
  render();
}

function onMouseUp() {
  dragging = false;
  canvas.style.cursor = 'crosshair';
  syncHash();
}

function onDblClick(e) {
  e.preventDefault();
  zoomAt(e.clientX, e.clientY, 3);
}

// ───────── Touch interaction ─────────

function touchDist(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }
function touchMid(a, b)  { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

function onTouchStart(e) {
  e.preventDefault();
  for (const t of e.changedTouches)
    touches.set(t.identifier, { x: t.clientX, y: t.clientY });

  if (touches.size === 1) {
    const [t] = touches.values();
    lastX = t.x; lastY = t.y;
  } else if (touches.size >= 2) {
    const pts = [...touches.values()];
    pinchDist0 = touchDist(pts[0], pts[1]);
    pinchZoom0 = S.zoom;
    pinchCX0 = S.centerX;
    pinchCY0 = S.centerY;
    const mid = touchMid(pts[0], pts[1]);
    pinchMX0 = mid.x;
    pinchMY0 = mid.y;
  }
}

function onTouchMove(e) {
  e.preventDefault();
  for (const t of e.changedTouches)
    touches.set(t.identifier, { x: t.clientX, y: t.clientY });

  if (touches.size === 1) {
    const [t] = touches.values();
    const dx = t.x - lastX, dy = t.y - lastY;
    const scale = 4.0 / (S.zoom * canvas.height);
    S.centerX -= dx * dpr * scale;
    S.centerY += dy * dpr * scale;
    lastX = t.x; lastY = t.y;
    render();
  } else if (touches.size >= 2) {
    const pts = [...touches.values()];
    const dist = touchDist(pts[0], pts[1]);
    const ratio = dist / pinchDist0;

    // Zoom
    const before = screen2fractal(pinchMX0, pinchMY0);
    S.zoom = Math.max(0.1, Math.min(pinchZoom0 * ratio, 1e15));
    const after = screen2fractal(pinchMX0, pinchMY0);
    S.centerX = pinchCX0 + (before.x - after.x);
    S.centerY = pinchCY0 + (before.y - after.y);

    // Pan
    const mid = touchMid(pts[0], pts[1]);
    const scale = 4.0 / (S.zoom * canvas.height);
    S.centerX -= (mid.x - pinchMX0) * dpr * scale;
    S.centerY += (mid.y - pinchMY0) * dpr * scale;

    render();
  }
}

function onTouchEnd(e) {
  for (const t of e.changedTouches) touches.delete(t.identifier);
  if (touches.size < 2) syncHash();
}

// ───────── Keyboard ─────────

function onKeyDown(e) {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const panAmt = 0.1 / S.zoom * (canvas.height / dpr);
  const scale = 4.0 / (S.zoom * canvas.height) * dpr;

  switch (e.key.toLowerCase()) {
    case 'r': resetView(); break;
    case 's': screenshot(); break;
    case 'f': toggleFullscreen(); break;
    case 'c': toggleCrosshair(); break;
    case '1': setType(0); break;
    case '2': setType(1); break;
    case '3': setType(2); break;
    case '4': setType(3); break;
    case '+': case '=': zoomAt(window.innerWidth/2, window.innerHeight/2, 1.5); break;
    case '-':           zoomAt(window.innerWidth/2, window.innerHeight/2, 1/1.5); break;
    case 'arrowleft':  S.centerX -= 50 * scale; render(); syncHash(); break;
    case 'arrowright': S.centerX += 50 * scale; render(); syncHash(); break;
    case 'arrowup':    S.centerY += 50 * scale; render(); syncHash(); break;
    case 'arrowdown':  S.centerY -= 50 * scale; render(); syncHash(); break;
    default: return;
  }
  e.preventDefault();
}

// ───────── UI Binding ─────────

const $ = id => document.getElementById(id);

function bindUI() {
  // Toggle panel
  $('btn-toggle').onclick = () => {
    $('controls').classList.toggle('collapsed');
  };

  // Type
  $('sel-type').onchange = function() { setType(+this.value); };

  // Presets
  const sel = $('sel-preset');
  for (let i = 0; i < PRESETS.length; i++) {
    const o = document.createElement('option');
    o.value = i; o.textContent = PRESETS[i].name;
    sel.appendChild(o);
  }
  sel.onchange = function() {
    if (this.value === '') return;
    applyPreset(PRESETS[+this.value]);
    this.value = '';
  };

  // Julia sliders
  $('julia-re').oninput = function() {
    S.juliaRe = +this.value;
    updateJuliaDisplay();
    render();
  };
  $('julia-im').oninput = function() {
    S.juliaIm = +this.value;
    updateJuliaDisplay();
    render();
  };
  $('julia-re').onchange = syncHash;
  $('julia-im').onchange = syncHash;

  // Julia animate
  $('btn-julia-anim').onclick = toggleJuliaAnim;

  // Iterations
  $('rng-iter').oninput = function() {
    S.maxIter = +this.value;
    $('iter-val').textContent = S.maxIter;
    render();
  };
  $('rng-iter').onchange = syncHash;

  // Palette
  $('sel-palette').onchange = function() {
    S.palette = this.value;
    render(); syncHash();
  };

  // Color offset
  $('rng-offset').oninput = function() {
    S.colorOff = +this.value;
    $('offset-val').textContent = S.colorOff.toFixed(2);
    render();
  };
  $('rng-offset').onchange = syncHash;

  // Color density
  $('rng-density').oninput = function() {
    S.colorDen = +this.value;
    $('density-val').textContent = S.colorDen.toFixed(3);
    render();
  };
  $('rng-density').onchange = syncHash;

  // Smooth
  $('chk-smooth').onchange = function() {
    S.smooth = this.checked;
    render(); syncHash();
  };

  // Crosshair
  $('chk-cross').onchange = function() {
    S.crosshair = this.checked;
    $('crosshair').hidden = !S.crosshair;
  };

  // Buttons
  $('btn-reset').onclick = resetView;
  $('btn-screenshot').onclick = screenshot;
  $('btn-share').onclick = share;
  $('btn-fs').onclick = toggleFullscreen;
}

function setType(t) {
  S.type = t;
  $('sel-type').value = t;
  document.querySelectorAll('.julia-only').forEach(el => el.hidden = t !== 1);
  render(); syncHash();
}

function updateJuliaDisplay() {
  const sign = S.juliaIm >= 0 ? '+' : '−';
  $('julia-display').textContent = `${S.juliaRe.toFixed(3)} ${sign} ${Math.abs(S.juliaIm).toFixed(3)}i`;
}

function applyPreset(p) {
  S.centerX = p.cx;
  S.centerY = p.cy;
  S.zoom    = p.z;
  if (p.i) { S.maxIter = p.i; $('rng-iter').value = p.i; $('iter-val').textContent = p.i; }
  if (p.t !== undefined) setType(p.t);
  if (p.jr !== undefined) { S.juliaRe = p.jr; $('julia-re').value = p.jr; }
  if (p.ji !== undefined) { S.juliaIm = p.ji; $('julia-im').value = p.ji; }
  updateJuliaDisplay();
  render(); syncHash();
}

// ───────── Julia animation ─────────

function toggleJuliaAnim() {
  juliaAnim = !juliaAnim;
  $('btn-julia-anim').textContent = juliaAnim ? '⏸ Stop' : '▶ Animate';
  if (juliaAnim) {
    if (S.type !== 1) setType(1);
    juliaRAF = requestAnimationFrame(stepJulia);
  } else {
    cancelAnimationFrame(juliaRAF);
  }
}

function stepJulia(ts) {
  if (!juliaAnim) return;
  const t = ts * 0.0004;
  S.juliaRe = 0.7885 * Math.cos(t);
  S.juliaIm = 0.7885 * Math.sin(t);
  $('julia-re').value = S.juliaRe;
  $('julia-im').value = S.juliaIm;
  updateJuliaDisplay();
  render();
  juliaRAF = requestAnimationFrame(stepJulia);
}

// ───────── Actions ─────────

function resetView() {
  const defaults = { 0: { cx:-0.5, cy:0 }, 1: { cx:0, cy:0 }, 2: { cx:-0.4, cy:-0.6 }, 3: { cx:-0.3, cy:0 } };
  const d = defaults[S.type] || defaults[0];
  S.centerX = d.cx; S.centerY = d.cy; S.zoom = 0.8;
  render(); syncHash();
  toast('View reset');
}

function screenshot() {
  render(); // ensure fresh
  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fractal-${Date.now()}.png`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Screenshot saved');
  });
}

function share() {
  const url = location.origin + location.pathname + '#' + buildHash();
  navigator.clipboard.writeText(url).then(() => toast('Link copied!')).catch(() => toast('Copy failed'));
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}

function toggleCrosshair() {
  S.crosshair = !S.crosshair;
  $('chk-cross').checked = S.crosshair;
  $('crosshair').hidden = !S.crosshair;
}

// ───────── Info display ─────────

function updateInfo() {
  $('info-coords').textContent = `(${S.centerX.toPrecision(8)}, ${S.centerY.toPrecision(8)})`;

  let zoomStr;
  if (S.zoom >= 1e9)      zoomStr = (S.zoom / 1e9).toFixed(1) + 'B×';
  else if (S.zoom >= 1e6) zoomStr = (S.zoom / 1e6).toFixed(1) + 'M×';
  else if (S.zoom >= 1e3) zoomStr = (S.zoom / 1e3).toFixed(1) + 'K×';
  else                     zoomStr = S.zoom.toFixed(1) + '×';
  $('info-zoom').textContent = `Zoom: ${zoomStr}`;
}

// FPS counter
function updateFPS(ts) {
  if (ts - lastFPSTime >= 1000) {
    fps = frameCount;
    frameCount = 0;
    lastFPSTime = ts;
    $('info-fps').textContent = juliaAnim ? `${fps} fps` : '';
  }
  requestAnimationFrame(updateFPS);
}

// ───────── URL hash state ─────────

function buildHash() {
  const p = [];
  p.push(`cx=${S.centerX}`, `cy=${S.centerY}`, `z=${S.zoom}`, `t=${S.type}`, `i=${S.maxIter}`);
  p.push(`p=${S.palette}`, `co=${S.colorOff}`, `cd=${S.colorDen}`, `s=${S.smooth?1:0}`);
  if (S.type === 1) p.push(`jr=${S.juliaRe}`, `ji=${S.juliaIm}`);
  return p.join('&');
}

function parseHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  const m = {};
  for (const pair of h.split('&')) {
    const [k, v] = pair.split('=');
    m[k] = v;
  }
  if (m.cx) S.centerX = +m.cx;
  if (m.cy) S.centerY = +m.cy;
  if (m.z)  S.zoom    = +m.z;
  if (m.t)  S.type    = +m.t;
  if (m.i)  { S.maxIter = +m.i; $('rng-iter').value = S.maxIter; $('iter-val').textContent = S.maxIter; }
  if (m.p)  { S.palette = m.p; $('sel-palette').value = m.p; }
  if (m.co) { S.colorOff = +m.co; $('rng-offset').value = S.colorOff; $('offset-val').textContent = (+m.co).toFixed(2); }
  if (m.cd) { S.colorDen = +m.cd; $('rng-density').value = S.colorDen; $('density-val').textContent = (+m.cd).toFixed(3); }
  if (m.s !== undefined) { S.smooth = m.s === '1'; $('chk-smooth').checked = S.smooth; }
  if (m.jr) { S.juliaRe = +m.jr; $('julia-re').value = S.juliaRe; }
  if (m.ji) { S.juliaIm = +m.ji; $('julia-im').value = S.juliaIm; }
  setType(S.type);
  updateJuliaDisplay();
}

let hashTimer = 0;
function syncHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    history.replaceState(null, '', '#' + buildHash());
  }, 300);
}

// ───────── Toast ─────────

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
}

// ───────── Init ─────────

function init() {
  if (!initGL()) return;

  bindUI();
  parseHash();

  // Events
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('dblclick', onDblClick);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);
  canvas.addEventListener('touchcancel', onTouchEnd);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', resize);
  window.addEventListener('hashchange', () => { parseHash(); render(); });

  // Prevent context menu on canvas
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  resize();
  requestAnimationFrame(updateFPS);

  // Register SW
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
