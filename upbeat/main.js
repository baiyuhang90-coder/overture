/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang */
import { Hall, VOICES } from './stage3d.js?v=5';
import { Body, Judge } from './track.js?v=5';
import { Band, GROUPS } from './band.js?v=5';
const { Tempo, makeCues, BPM, LAST } = window.UpbeatCore;
const $ = id => document.getElementById(id), clock = () => performance.now() / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const showErr = m => { $('err').textContent = m; };
const tempo = new Tempo(), LEAD = 4 * 60 / BPM, GNAME = {str:'弦乐', ww:'木管', br:'铜管'}, INBAND = {vln1:'str', vln2:'str', vla:'str', vc:'str', cb:'str', fl:'ww', cl:'ww', hn:'br', tpt:'br', tbn:'br', timp:'br'};
const Q = new URLSearchParams(location.search), SIM = Q.has('sim');

const hall = new Hall($('hall')), body = new Body(), band = new Band(), S = hall.S; let judge = new Judge();
const hud = $('hud'), cx = hud.getContext('2d'); let W = 1, H = 1, port = true, u = 1;
function resize(){ W = innerWidth; H = innerHeight; port = H > W * 1.05; u = Math.min(W, H * (port ? .56 : .9)); const D = Math.min(devicePixelRatio || 1, 2); hud.width = W * D; hud.height = H * D; cx.setTransform(D, 0, 0, D, 0, 0); if (hall.U) hall.resize(W, H); }
addEventListener('resize', resize);

/* ================= where the camera is ================= */
const VIEW = {        // eye, looking at, field of view: [upright phone, wide screen]
  title:[[0, 7.6, 25, 0, 5.4, -6, 62], [0, 6.6, 22, 0, 4.6, -6, 50]], seat:[[0, 3.55, 5.2, 0, 2.15, -4.2, 58], [0, 3.35, 5.4, 0, 1.9, -4.6, 47]],
  play:[[0, 3.62, 4.05, 0, 2.02, -3.7, 62], [0, 3.35, 4.9, 0, 1.75, -4.4, 46]], near:[[0, 3.35, 3.75, 0, 2.0, -4.2, 60], [0, 3.1, 4.5, 0, 1.75, -4.8, 44]],
  open:[[0, 4.5, 5.6, 0, 2.7, -4.0, 66], [0, 4.2, 6.6, 0, 2.3, -4.6, 50]], grand:[[0, 5.4, 7.4, 0, 3.5, -4.6, 68], [0, 5.0, 8.6, 0, 2.9, -4.8, 54]],
  bow:[[0, 2.5, -4.4, 0, 3.6, 12, 70], [0, 2.4, -4.6, 0, 3.4, 12, 58]]};
let view = 'title', vt = 0, vfrom = null, vdur = 1; const vnow = VIEW.title[0].slice();
function go(v, dur){ if (view === v && vt < 1) return; view = v; vfrom = vnow.slice(); vt = 0; vdur = dur; }
function camera(dt){
  const g = VIEW[view][port ? 0 : 1]; if (vt < 1 && vfrom) { vt = Math.min(1, vt + dt / vdur); const e = vt * vt * vt * (vt * (6 * vt - 15) + 10); if (view === 'bow' || vfrom[5] > 5 !== g[5] > 5) { const a0 = Math.atan2(vfrom[3] - vfrom[0], -(vfrom[5] - vfrom[2])), a1 = view === 'bow' ? Math.PI : 0, s0 = view === 'bow' ? 0 : Math.PI, a = mix(s0, a1, e); for (const i of [0, 1, 2, 4, 6]) vnow[i] = mix(vfrom[i], g[i], e); const R = 14; vnow[3] = vnow[0] + Math.sin(a) * R; vnow[5] = vnow[2] - Math.cos(a) * R; } else for (let i = 0; i < 7; i++) vnow[i] = mix(vfrom[i], g[i], e); } else for (let i = 0; i < 7; i++) vnow[i] += (g[i] - vnow[i]) * (1 - Math.exp(-dt * 2));
  const L = hall.look, px = clamp(body.alive ? body.head.x : 0, -.35, .35); par += (px - par) * (1 - Math.exp(-dt * 3)); const k = view === 'title' ? 0 : 1; L.eye.set(vnow[0] + par * 1.5 * k + (view === 'title' ? Math.sin(clock() * .07) * 2.6 : 0), vnow[1], vnow[2]); L.at.set(vnow[3], vnow[4], vnow[5]); L.fov = vnow[6];
}
let par = 0;

/* ================= the state of things ================= */
let state = 'load', mode = 'cam', cues = null, ri = 0, li = 0, counts = [0, 0, 0], quality = 1, swell = 0, gdb = {}, entered = {}, holdT = 0, cutT = 0, endT = 0, pops = [], foundT = 0, upT = 0, stT = 0, lastSet = 0, pend = [], streak = 0;
const songT = () => band.now() - band.t0 - LEAD; let sync = null;      // audio clock minus page clock, so that a camera picture taken then can be placed in the music
function clocks(){ const d = band.now() - clock(); if (sync === null || Math.abs(d - sync) > .06) sync = d; else sync += (d - sync) * .05; }
const inSong = t => t + sync - band.t0 - LEAD;

/* your hands, brought to the size of the figure in front of the conductor */
const FIG = {x:.47, y:1.62, z:-.34, ax:.29, ay:.33}, me = {R:{x:FIG.x, y:FIG.y, t:-9}, L:{x:-.50, y:1.45, t:-9}}, span = {x:.95, y:.10, ax:.60, ay:.70, hist:[]};
const POINT = {1:[0, -1], 2:[-1, -.35], 3:[1, -.35], 4:[.05, 1]};
function learn(t, x, y){ const h = span.hist; h.push([t, x, y]); while (h.length && t - h[0][0] > 4.5) h.shift(); if (h.length < 12) return; let a = 9, b = -9, c = 9, d = -9; for (const p of h) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); c = Math.min(c, p[2]); d = Math.max(d, p[2]); } const k = state === 'play' ? .02 : .05; if (d - c > .35) { span.x += ((a + b) / 2 - span.x) * k; span.y += ((c + d) / 2 - span.y) * k; span.ax += (clamp((b - a) / 2, .35, 1.4) - span.ax) * k; span.ay += (clamp((d - c) / 2, .35, 1.4) - span.ay) * k; } }
body.on = (h, t, x, y, vx, vy) => { move(h, t, x, y, vx, vy); };
function move(h, t, x, y, vx, vy){
  const o = me[h]; o.t = t; o.vx = vx; o.vy = vy; o.rx = x; o.ry = y; if (h === 'R') learn(t, x, y);
  if ((state === 'play' || state === 'hold') && sync !== null) judge.feed(h, inSong(t), x, y, vx, vy);
  if (h === 'L' && cues && state === 'play') { const c = cues.L[li]; if (c && c.kind === 'swell' && songT() > c.t - .1) { if (c.y0 === undefined) c.y0 = y; c.y0 = c.dir < 0 ? Math.min(c.y0, y) : Math.max(c.y0, y); c.f = clamp((y - c.y0) * -c.dir / .85, 0, 1); } }
}
function pose(){                              // where the figure of the conductor holds his hands, right now (a little ahead of the camera)
  const t = clock(), fresh = o => t - o.t < .45, M = S.maestro || (S.maestro = {on:false, R:{x:.6, y:-1.3}, L:{x:-.6, y:-1.3}}); const ahead = mode === 'cam' ? clamp(body.lat, .02, .11) : 0; const any = fresh(me.R) || fresh(me.L); M.on = any || (state === 'play' && M.on);
  if (fresh(me.R)) { const x = me.R.rx + me.R.vx * ahead * .8, y = me.R.ry + me.R.vy * ahead * .8; const free = state === 'find' || state === 'ready' || state === 'end' ? 1 : 0; fr += (free - fr) * .06; const fx = (FIG.x + clamp((x - span.x) / span.ax, -1.5, 1.5) * FIG.ax) / .385, fy = (FIG.y - .26 - 1.458 + clamp((y - span.y) / span.ay, -1.5, 1.5) * FIG.ay) / .385; M.R.x = mix(fx, x, fr); M.R.y = mix(fy, y, fr); } else if (state !== 'play') { M.R.x += (.6 - M.R.x) * .08; M.R.y += (-1.3 - M.R.y) * .08; }
  if (fresh(me.L)) { M.L.x = me.L.rx + me.L.vx * ahead * .6; M.L.y = me.L.ry + me.L.vy * ahead * .6; } else { M.L.x += (-.62 - M.L.x) * .06; M.L.y += (-1.25 - M.L.y) * .06; }
}
let fr = 1;

function begin(){
  cues = makeCues(tempo); let p = -9; for (const c of cues.R) { c.dir = [c.dir[0], -c.dir[1]]; c.room = Math.min(.36, (c.t - p) * .56); p = c.t; } for (const c of cues.L) if (c.kind === 'enter') c.dir = [0, 1];
  const old = judge; judge = new Judge(); judge.ref = {...old.ref}; judge.lag = old.lag; ri = li = 0; counts = [0, 0, 0]; quality = 1; swell = 0; gdb = {str:0, ww:-60, br:-60}; entered = {str:true}; pops = []; pend = []; wait.length = 0; holdT = cutT = endT = 0; streak = 0; for (const w of S.waves) w.y = 0;
  band.play(band.ctx.currentTime + .30); sync = null; clocks(); state = 'play'; stT = clock(); go('play', 3.2); $('end').classList.add('gone'); $('intro').classList.add('gone');
}
function find(){ state = 'find'; stT = clock(); foundT = upT = 0; go('seat', 5.5); $('intro').classList.add('gone'); $('end').classList.add('gone'); band.hush(); }

/** the beat was caught: let it fall exactly on the beat, in the light and in the sound */
function caught(c, g){ const w = Math.max(0, c.t - songT()), at = band.t0 + LEAD + c.t; pend.push({t:clock() + w, c, g}); if (g.grade) band.lean(at, c.p === 1 ? 1 : .55); }
function land(p){ const {c, g} = p; pops.push({t:clock(), c, g}); if (!g.grade) return; const k = 1, big = clamp(c.sz || 1, .6, 1.5); S.waves.push({x:0, y:(c.p === 1 ? 1.2 : c.room > .355 && c.t < tempo.sec(62) ? .75 : .38) * k * big, v:.80, k:.85, w:.055 + .02 * k}); hall.shake.y = -.012 * k * (c.p === 1 ? 1 : .4); }

function step(dt){
  const t = clock(); clocks0(); if (state === 'find') {
    const alive = mode === 'touch' ? true : body.alive; foundT = alive ? foundT + dt : 0; if (foundT > 1.0) { state = 'ready'; stT = t; go('play', 3.0); } S.ready += (0 - S.ready) * .05; return; }
  if (state === 'ready') {
    if (mode === 'cam' && !body.alive && t - stT > 1.5) { state = 'find'; foundT = 0; return; }
    const f = o => t - o.t < .5, hi = o => ss(-1.15, -.55, o.ry === undefined ? -3 : o.ry); let r = mode === 'touch' ? (finger.down ? 1 : 0) : f(me.R) && f(me.L) ? Math.min(hi(me.R), hi(me.L)) : 0; S.ready += (r - S.ready) * (1 - Math.exp(-dt * 5));
    const still = mode === 'touch' || (Math.hypot(me.R.vx, me.R.vy) < 2.0 && Math.hypot(me.L.vx, me.L.vy) < 2.0); upT = r > .7 && still ? upT + dt : Math.max(0, upT - dt * 2); if (upT > (mode === 'touch' ? .7 : .8) && t - stT > (mode === 'touch' ? .8 : 2.0)) begin(); return; }
  if (state !== 'play' && state !== 'hold') return;
  clocks(); const now = songT(), jn = inSong(t); S.ready += (1 - S.ready) * .1;
  const seen = jn - (mode === 'cam' ? body.lat : 0);          // how far into the music the camera has seen
  while (ri < cues.R.length) { const c = cues.R[ri]; if (now < c.t - .5) break; const g = judge.look(c, seen); if (!g) break; c.g = g; ri++; if (g.grade) { caught(c, g); wait.push(c); } else { counts[0]++; streak = 0; quality += (.08 - quality) * .17; pend.push({t, c, g}); } if (c.kind === 'last') { holdT = Math.max(t, t + c.t - now); state = 'hold'; } }
  while (wait.length) { const c = wait[0], r = judge.time(c, seen); if (!r || now < c.t) break; wait.shift(); counts[r.grade]++; streak++; c.sz = r.size; quality += ([.08, .84, 1][r.grade] - quality) * .17; pops.push({t, c, g:r, word:true}); }
  while (li < cues.L.length) { const c = cues.L[li];
    if (c.kind === 'swell') { if (now < c.t) break; if (c.base === undefined) c.base = swell; swell = clamp(mix(swell, c.base - c.dir * (c.f || 0) * 5.5, .12), -7, 5); if (now < c.t2 + .1) break; const g = (c.f || 0) > .8 ? 2 : (c.f || 0) > .3 ? 1 : 0; counts[g]++; pops.push({t, left:true, g:{grade:g}}); li++; }
    else { if (now < c.t - .7) break; const g = judge.look(c, seen); if (!g) break; counts[g.grade]++; pops.push({t, left:true, g, grp:c.grp}); if (g.grade) { gdb[c.grp] = Math.max(gdb[c.grp], 2.5); flash[c.grp] = 1; S.waves.push({x:.0, y:1.5, v:.62, k:.7, w:.10}); } else if (!entered[c.grp]) gdb[c.grp] = -14; entered[c.grp] = true; li++; } }
  for (let i = pend.length - 1; i >= 0; i--) if (t >= pend[i].t) land(pend.splice(i, 1)[0]);
  const b = tempo.beat(now); for (const g of GROUPS) { if (!entered[g] && b > 63.5 && g !== 'str') gdb[g] = Math.max(gdb[g], -9); if (entered[g]) gdb[g] += (0 - gdb[g]) * .006; } if (b > 129 && !(cues.L[li] && cues.L[li].base !== undefined)) swell *= .996;
  if (t - lastSet > .045) { lastSet = t; band.mix({...gdb, bus:-7 - 10 * (1 - quality) + swell, lp:900 * Math.pow(18, clamp(quality * 1.05, 0, 1))}); }
  // the camera leans in for the quiet start, opens up as the orchestra grows
  const v = b < 60 ? 'play' : b < 96 ? 'near' : b < 126 ? 'play' : b < 176 ? 'open' : 'grand'; if (v !== view && state === 'play') go(v, v === 'grand' ? 9 : 5.5);
  if (state === 'hold' && !cutT) { const s = t - holdT, m = judge.s.R; let tr = 0; for (const p of m) if (p.t > jn - .20) tr = Math.max(tr, Math.hypot(p.vx, p.vy)); if ((s > 1.6 && tr > judge.ref.R * 3.0) || s > 7.5) { cutT = t; band.quiet(); S.waves.push({x:0, y:2.2, v:1.0, k:.55, w:.09}); pops.push({t, cut:true}); } }
  if (cutT && !endT && t - cutT > 2.1) { endT = t; band.TR.stop(); band.bravo(); go('bow', 5.5); state = 'end'; setTimeout(result, 7600); }
}
const wait = [], flash = {str:0, ww:0, br:0}; function clocks0(){ if (state === 'play') return; }
function result(){ if (state !== 'end') return; const n = counts[0] + counts[1] + counts[2], pct = Math.round((counts[2] + counts[1] * .6) / n * 100); $('rank').textContent = pct >= 90 ? '大师' : pct >= 72 ? '指挥家' : pct >= 45 ? '助理指挥' : '初次登台'; $('nums').textContent = `准 ${counts[2]}　好 ${counts[1]}　漏 ${counts[0]}`; $('end').classList.remove('gone'); }

/* ================= the light ================= */
const L0 = {house:.9, stage:.30, led:.42, lamp:.55, exp:1};
function light(dt){
  const t = clock(), k = 1 - Math.exp(-dt * 1.6), T = L0; let a = {house:.62, stage:.30, led:.50, lamp:.6, exp:1.05};
  const now = state === 'play' || state === 'hold' ? songT() : -99, b = tempo.beat(Math.max(0, now));
  if (state === 'find') a = {house:.40, stage:.42, led:.42, lamp:.8, exp:1.05}; else if (state === 'ready') a = {house:mix(.30, .05, S.ready), stage:mix(.46, .62, S.ready), led:mix(.40, .26, S.ready), lamp:1, exp:1.05};
  else if (state === 'play') { const g = ss(0, 190, b), q = .62 + .38 * quality; a = {house:.012, stage:(.52 + .16 * g + swell * .020) * q, led:(.16 + .17 * g + Math.max(0, swell) * .02) * q, lamp:1.05, exp:1.05}; } else if (state === 'hold') a = cutT ? {house:.02, stage:.16, led:.10, lamp:.5, exp:1} : {house:.03, stage:.82, led:.52, lamp:1.1, exp:1.05};
  else if (state === 'end') a = {house:1.0, stage:.42, led:.70, lamp:.6, exp:1.0};
  for (const i in a) T[i] += (a[i] - T[i]) * (state === 'hold' && cutT ? 1 - Math.exp(-dt * 5) : k); Object.assign(S, {house:T.house, stage:T.stage, led:T.led, lamp:T.lamp, exp:T.exp});
  const et = state === 'end' ? t - endT : -1; S.turn = clamp((S.turn || 0) + (state === 'end' ? dt / 2.4 : -dt / 2.0), 0, 1); S.bow = et > 3.0 && et < 6.6 ? Math.sin(Math.PI * clamp((et - 3.0) / 3.6, 0, 1)) ** .7 : 0;
  S.rise += ((state === 'end' ? 1 : 0) - S.rise) * (1 - Math.exp(-dt * .9)); S.dark += (1 - S.dark) * (1 - Math.exp(-dt * 1.2));
  const c = cues && state === 'play' ? cues.L[li] : null, call = c && c.kind === 'enter' && now > c.t - 2.4 ? c.grp : null, pulse = call ? .5 + .5 * Math.cos((b - Math.round(b)) * 2 * Math.PI) : 0; for (const g in flash) flash[g] *= Math.exp(-dt * .9);
  VOICES.forEach((v, i) => { const g = INBAND[v]; let l = state === 'play' ? (v === 'maestro' ? .75 : entered[g] ? .86 : .34) : .85; if (call === g) l = .55 + .75 * pulse; else if (call) l *= .62; l += (flash[g] || 0) * .8; S.lit[i] += (l - S.lit[i]) * (1 - Math.exp(-dt * (call ? 9 : 3.5))); });
  const base = state === 'play' ? .15 + .17 * ss(60, 150, b) : state === 'ready' ? .22 * S.ready : state === 'hold' && !cutT ? .55 : .05, G = ['str', 'str', 'str', 'str', 'ww', 'br']; for (let i = 0; i < 6; i++) { let l = base * (entered[G[i]] || state !== 'play' ? 1 : .12); if (call === G[i]) l = .55 + .9 * pulse; else if (call) l *= .35; l += (flash[G[i]] || 0) * 1.3; S.beams[i] += (l - S.beams[i]) * (1 - Math.exp(-dt * (call ? 8 : 2.6))); }
  hall.shake.multiplyScalar(Math.exp(-dt * 9));
}

/* ================= what is drawn over the picture ================= */
const WARM = '255,228,188', PALE = '240,240,245', FONT = '"Upbeat Serif","Noto Serif SC","Songti SC","STSong","Hiragino Mincho ProN",serif';
const text = (s, x, y, size, a, col = PALE, sp = .08) => { size = Math.min(size, W * .90 / (s.length * (1 + sp))); cx.font = `300 ${size}px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; if ('letterSpacing' in cx) cx.letterSpacing = size * sp + 'px'; cx.fillStyle = `rgba(${col},${a})`; cx.fillText(s, x + size * sp / 2, y); };
function glow(x, y, r, a, col = WARM){ const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.18, `rgba(${col},${a * .55})`); g.addColorStop(.5, `rgba(${col},${a * .13})`); g.addColorStop(1, `rgba(${col},0)`); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); }
const ring = (x, y, r, a, w = 1.5, col = WARM) => { cx.strokeStyle = `rgba(${col},${a})`; cx.lineWidth = w; cx.beginPath(); cx.arc(x, y, Math.max(.5, r), 0, 6.2832); cx.stroke(); };
const vec = hall.cam.position.clone(), off = hall.cam.position.clone().set(.06, .26, -.34), P2 = {}, path = [], mine = [];
function at(px, py){ vec.set(FIG.x + px * FIG.ax, FIG.y + py * FIG.ay, FIG.z).add(off); const o = hall.project(vec, {}); return [o.x, o.y]; }
function guide(now){ const c = cues.R[ri] && now < cues.R[ri].t ? cues.R[ri] : cues.R.find((c, i) => i >= ri && now < c.t); if (!c) return null; const i = cues.R.indexOf(c), o = cues.R[i - 1], p1 = POINT[c.p], p0 = o ? POINT[o.p] : [0, -.2], T = Math.min(o ? c.t - o.t : 1.2, 1.3), f = clamp(1 - (c.t - now) / T, 0, 1), e = Math.pow(f, 2.15), hop = .34 * Math.sin(Math.PI * Math.min(1, f * 1.15)); return {c, f, p0, p1, x:mix(p0[0], p1[0], e), y:mix(p0[1], p1[1], e) + hop * (c.p === 4 ? .15 : 1)}; }
let said = '', saidT = 0, saidA = 0;
function say(s){ if (s !== said) { if (saidA < .04 || !said) { said = s; saidT = clock(); } else { saidA *= .72; return; } } saidA += ((s ? 1 : 0) - saidA) * .12; }
function draw2d(t, dt){
  cx.clearRect(0, 0, W, H); if (state === 'load' || state === 'title') return; cx.globalCompositeOperation = 'lighter'; const fs = u * .070, ty = port ? H * .115 : H * .10; let line = '', sub = '';
  // your baton: always there, always where your hand is
  const tip = hall.project(hall.tip, P2), on = S.maestro && S.maestro.on; if (on && view !== 'bow') { mine.push([tip.x, tip.y, t]); } while (mine.length && t - mine[0][2] > .30) mine.shift(); off.x += (hall.tip.x - hall.handR.x - off.x) * .04; off.y += (hall.tip.y - hall.handR.y - off.y) * .04; off.z += (hall.tip.z - hall.handR.z - off.z) * .04;
  if (view !== 'bow' && state !== 'end') { cx.lineCap = 'round'; for (let i = 1; i < mine.length; i++) { const p = mine[i - 1], q = mine[i], a = 1 - (t - q[2]) / .30; cx.strokeStyle = `rgba(255,250,240,${a * a * .85})`; cx.lineWidth = 1 + a * u * .010; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke(); } if (on) { glow(tip.x, tip.y, u * .060, .9, '255,250,240'); } }
  if (state === 'find') { line = mode === 'cam' ? '退后一步，让上半身进到画面里' : ''; }
  else if (state === 'ready') { if (mode === 'cam') { line = t - stT < 3.2 && upT < .1 ? '他就是你' : S.ready > .6 ? '停住' : '双手举起'; if (S.ready > .05) { const p = at(0, 0); arcs(W / 2, ty + fs * 1.5, u * .045, upT / .8); } } else { line = '按住屏幕，举起指挥棒'; if (upT > 0) arcs(W / 2, ty + fs * 1.5, u * .045, upT / .7); } }
  else if (state === 'play' || state === 'hold') {
    const now = songT(), b = tempo.beat(now), g = state === 'play' ? guide(now) : null, four = b > 62;
    if (state === 'play') { const q = at(0, 0), e = at(1, 1), rr = Math.max(Math.abs(e[0] - q[0]), Math.abs(e[1] - q[1])) * 1.9; cx.globalCompositeOperation = 'source-over'; shade(q[0], q[1], rr, rr, .40); cx.globalCompositeOperation = 'lighter'; }
    for (const p of four ? [1, 2, 3, 4] : [1, 4]) { const q = at(...POINT[p]); ring(q[0], q[1], u * .016, .40, 1.3); }
    if (g) { const q = at(...g.p1), a = ss(0, .5, g.f); ring(q[0], q[1], u * (.034 + .12 * (1 - g.f)), .12 + .78 * g.f * g.f, 1.2 + 1.6 * g.f); const s = at(g.x, g.y); path.push([s[0], s[1], t]);
      const d = g.c.dir, r = u * .042, n = Math.atan2(-d[1], d[0]); cx.save(); cx.translate(q[0], q[1]); cx.rotate(n); cx.strokeStyle = `rgba(${WARM},${.25 + .7 * a})`; cx.lineWidth = 2.6; cx.lineCap = cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(-r * .28, -r * .55); cx.lineTo(r * .32, 0); cx.lineTo(-r * .28, r * .55); cx.stroke(); cx.restore(); glow(s[0], s[1], u * .092, 1); }
    while (path.length && t - path[0][2] > .42) path.shift(); for (let i = 1; i < path.length; i++) { const p = path[i - 1], q = path[i], a = 1 - (t - q[2]) / .42; cx.strokeStyle = `rgba(${WARM},${a * a * .7})`; cx.lineWidth = 1 + a * u * .011; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke(); }
    const c = cues.L[li]; if (c && state === 'play' && now > c.t - 2.4 && now < (c.t2 || c.t + .5)) { const hl = hall.project(hall.handL, {}), f = clamp(1 - (c.t - now) / 2.4, 0, 1);
      if (c.kind === 'enter') { line = `左手抬起　${GNAME[c.grp]}进来`; glow(hl.x, hl.y, u * .10, .25 + .55 * f); ring(hl.x, hl.y, u * (.035 + .13 * (1 - f)), .2 + .7 * f, 1.6); }
      else { const up = c.dir < 0, x = hl.x - u * .085, y0 = H * (port ? .74 : .80), y1 = H * (port ? .50 : .40), a = up ? y0 : y1, z = up ? y1 : y0, k = clamp((now - c.t) / (c.t2 - c.t), 0, 1), al = now < c.t ? f : 1; cx.lineCap = 'round'; cx.strokeStyle = `rgba(${WARM},${.20 * al})`; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, a); cx.lineTo(x, z); cx.stroke(); if (c.f > .01) { cx.strokeStyle = `rgba(${WARM},.85)`; cx.lineWidth = 3.5; cx.beginPath(); cx.moveTo(x, a); cx.lineTo(x, mix(a, z, c.f)); cx.stroke(); } glow(x, mix(a, z, k), u * .055, .9 * al); line = up ? '左手慢慢抬起　渐强' : '左手慢慢压下　渐弱'; } }
    if (b < 0) line = b > -1.6 ? '起' : '跟着光'; else if (state === 'hold') line = cutT ? '' : t - holdT < 1.6 ? '保持住' : '由你来收'; else if (!line) line = b < 9 ? '下　上' : b > 57 && b < 62.5 ? '接下来，四拍' : b >= 62.5 && b < 71 ? '下　内　外　上' : '';
    cx.globalCompositeOperation = 'source-over'; cx.fillStyle = `rgba(${WARM},.55)`; cx.fillRect(0, H - 2, W * clamp(b / LAST, 0, 1), 2); cx.globalCompositeOperation = 'lighter'; }
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i], a = (t - p.t) / (p.cut ? 1.3 : .62); if (a >= 1) { pops.splice(i, 1); continue; } const e = 1 - Math.pow(1 - a, 3);
    if (p.cut) { ring(tip.x, tip.y, u * (.05 + e * 1.1), (1 - a) * .5, 1.5); continue; } const G = p.g.grade; let x, y; if (p.left) { const h = hall.project(hall.handL, {}); x = h.x; y = h.y; } else { const q = at(...POINT[p.c.p]); x = q[0]; y = q[1]; }
    if (p.word) { const w = G === 2 ? '准' : p.g.err < 0 ? '早' : '晚'; if (G === 2) ring(x, y, u * (.05 + e * .20), (1 - a) * .55, 1.3); text(w, x + u * .13, y - u * .01 - e * u * .012, fs * .80, (1 - a * a) * (G === 2 ? .95 : .62), G === 2 ? WARM : PALE); }
    else if (G) { glow(x, y, u * (.10 + .08 * e), (1 - a) * .62); ring(x, y, u * (.03 + e * .13), (1 - a) * .85, 2); if (p.left) text(G === 2 ? '准' : '好', x - u * .13, y, fs * .80, (1 - a * a) * .9, WARM); }
    else ring(x, y, u * .02, (1 - a) * .25, 1, PALE); }
  if (state === 'find' && mode === 'cam' && t - stT > 9) sub = '光线亮一点，会更稳'; say(line); cx.globalCompositeOperation = 'source-over'; if (saidA > .01) { shade(W / 2, ty, Math.min(W * .62, fs * (said.length * .75 + 3)), fs * 1.8, saidA * .68); text(said, W / 2, ty, fs, saidA, '255,250,242', .16); } if (sub) text(sub, W / 2, ty + fs * 1.6, fs * .62, .6);
}
function shade(x, y, rx, ry, a){ cx.save(); cx.translate(x, y); cx.scale(1, ry / rx); const g = cx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.55, `rgba(0,0,0,${a * .72})`); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(-rx, -rx, rx * 2, rx * 2); cx.restore(); }
function arcs(x, y, r, f){ ring(x, y, r, .2, 1.5); cx.strokeStyle = `rgba(${WARM},.95)`; cx.lineWidth = 2; cx.lineCap = 'round'; cx.beginPath(); cx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + clamp(f, 0, 1) * 6.2832 + .001); cx.stroke(); }

/* ================= a finger instead of a camera ================= */
const finger = {down:false, id:null, x0:0, y0:0, l:null}; const fe = {R:[0, 0, 0], L:[0, 0, 0]};
$('hall').addEventListener('webglcontextlost', e => { e.preventDefault(); showErr('画面被系统回收了，请刷新一次'); });
hud.addEventListener('pointerdown', e => { if (mode !== 'touch') return; if (e.clientX < W * .26 && finger.down) { finger.l = {id:e.pointerId}; fe.L = [0, 0, 0]; put('L', e); return; } if (!finger.down) { finger.down = true; finger.id = e.pointerId; const k = 1 / (Math.min(W, H) * .20), on = state === 'play' && me.R.rx !== undefined; finger.x0 = e.clientX - (on ? (me.R.rx - .95) / (k * .6) : 0); finger.y0 = e.clientY + (on ? (me.R.ry - .10) / (k * .7) : 0); fe.R = [0, 0, 0]; put('R', e); } });
hud.addEventListener('pointermove', e => { if (mode !== 'touch') return; if (finger.l && e.pointerId === finger.l.id) put('L', e); else if (finger.down && e.pointerId === finger.id) put('R', e); });
for (const n of ['pointerup', 'pointercancel']) hud.addEventListener(n, e => { if (finger.l && e.pointerId === finger.l.id) finger.l = null; else if (e.pointerId === finger.id) finger.down = false; });
function put(h, e){ const t = clock(), k = 1 / (Math.min(W, H) * .20), o = fe[h], x = h === 'R' ? .95 + (e.clientX - finger.x0) * k * .6 : -.75, y = h === 'R' ? .10 - (e.clientY - finger.y0) * k * .7 : (H * .72 - e.clientY) / (H * .30); const dt = Math.max(.004, t - o[0]), vx = dt > .12 ? 0 : (x - o[1]) / dt, vy = dt > .12 ? 0 : (y - o[2]) / dt; fe[h] = [t, x, y]; move(h, t, x, y, vx, vy); }

/* ================= frames ================= */
let prev = 0; function frame(ms){ requestAnimationFrame(frame); const raw = ms - prev, dt = clamp(raw / 1000, .001, .05); prev = ms; if (state === 'load') return; const t = clock();
  if (mode === 'touch' && finger.down) for (const h of ['R']) if (t - me[h].t > .05) move(h, t, me[h].rx, me[h].ry, 0, 0);
  pose(); step(dt); light(dt); camera(dt); S.song = state === 'play' || state === 'hold' ? (cutT ? 999 : songT()) : -99; S.beat = S.song > -9 && S.song < 900 ? tempo.beat(S.song) : t * .4; if (state === 'end') { S.ready += (0 - S.ready) * .02; S.song = 999; } hall.update(dt); hall.draw(); draw2d(t, dt); if (document.visibilityState === 'visible' && raw < 400 && !SIM) hall.pace(raw); }

/* ================= opening ================= */
let sound = null; const lock = b => { for (const i of ['go', 'goTouch']) $(i).disabled = b; };
async function start(m){
  lock(true); mode = m; showErr(''); try { await Tone.start(); if (Tone.getContext().rawContext.state !== 'running') await Tone.getContext().rawContext.resume();
    const bar = f => { $('msg').textContent = f < 1 ? `乐手正在入场　${Math.round(f * 100)}%` : ''; }; sound = sound || band.load(bar).then(() => { band.compose(tempo, LEAD, LAST); hall.score(band.score.events, b => tempo.sec(b)); }); let bad = null;
    if (m === 'cam' && !SIM) { try { await body.open($('cam')); await body.boot(); } catch (e) { bad = e; } } await sound;
    if (bad) { lock(false); $('msg').textContent = (({NotAllowedError:'摄像头没有被允许，请在浏览器设置里打开', NotFoundError:'没有找到摄像头', NotReadableError:'摄像头正被别的程序占用'})[bad.name] || bad.message) + '。也可以先用手指指挥'; return; }
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {} $('msg').textContent = ''; lock(false); find(); }
  catch (e) { sound = null; lock(false); $('msg').textContent = '没能启动：' + (e && e.message || e); }
}
$('go').onclick = () => start('cam'); $('goTouch').onclick = () => start('touch'); $('again').onclick = () => find();
document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'hold')) { band.stop(); find(); } });
(async () => { resize(); await hall.load(f => { $('load').style.transform = `scaleX(${f})`; }); hall.resize(W, H); if (Q.has('q')) hall.setQ(+Q.get('q')); S.dark = 0; state = 'title'; S.song = -99; resize(); requestAnimationFrame(frame); $('loading').classList.add('gone'); $('intro').classList.remove('gone'); body.boot().catch(() => {}); })().catch(e => showErr('音乐厅没有加载出来，请刷新一次（' + (e && e.message || e) + '）'));
window.__up = { hall, body, band, S, move, find, begin, get state(){ return state; }, get judge(){ return judge; }, get counts(){ return counts; }, get cues(){ return cues; }, get songT(){ return songT(); }, get quality(){ return quality; }, get swell(){ return swell; }, get gdb(){ return gdb; }, tempo, guide, clock, get view(){ return view; }, me, span, set mode(m){ mode = m; }, get ri(){ return ri; }, get li(){ return li; }, at, POINT };
