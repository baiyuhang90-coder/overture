/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang */
import { Hall, VOICES } from './stage3d.js?v=6';
import { Body } from './track.js?v=6';
import { Band, GROUPS } from './band.js?v=6';
import { Rules, makeNotes, measure, CORE, WINDOW } from './rules.js?v=6';
const { Tempo, BPM, LAST } = window.UpbeatCore, VER = 6;
const $ = id => document.getElementById(id), clock = () => performance.now() / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const showErr = m => { $('err').textContent = m; };
const tempo = new Tempo(), LEAD = 4 * 60 / BPM, BEAT = 60 / BPM, GNAME = {str:'弦乐', ww:'木管', br:'铜管'}, INBAND = {vln1:'str', vln2:'str', vla:'str', vc:'str', cb:'str', fl:'ww', cl:'ww', hn:'br', tpt:'br', tbn:'br', timp:'br'};
const QS = new URLSearchParams(location.search), SIM = QS.has('sim');
const keep = { get(k){ try { return localStorage.getItem('upbeat.' + k); } catch (e) { return null; } }, set(k, v){ try { localStorage.setItem('upbeat.' + k, v); } catch (e) {} } };

const hall = new Hall($('hall')), body = new Body(), band = new Band(), S = hall.S;
const hud = $('hud'), cx = hud.getContext('2d'); let W = 1, H = 1, port = true, u = 1;
/* The two pads never move: the circles stay where your eyes and hands expect them, whatever the camera does. */
const PAD = {R:{x:0, y:0, u:0, v:0}, L:{x:0, y:0, u:0, v:0}, r:40};
function resize(){
  W = innerWidth; H = innerHeight; port = H > W * 1.05; u = Math.min(W, H * (port ? .56 : .9)); const D = Math.min(devicePixelRatio || 1, 2); hud.width = W * D; hud.height = H * D; cx.setTransform(D, 0, 0, D, 0, 0); if (hall.U) hall.resize(W, H);
  if (port) { const q = Math.min(W * .25, H * .135); Object.assign(PAD.R, {x:W * .625, y:H * .665, u:q, v:q * 1.18}); Object.assign(PAD.L, {x:W * .135, y:H * .665, u:q * .5, v:q * 1.18}); PAD.r = q * .44; } else { const q = Math.min(W * .12, H * .22); Object.assign(PAD.R, {x:W * .72, y:H * .60, u:q, v:q * 1.05}); Object.assign(PAD.L, {x:W * .20, y:H * .60, u:q * .6, v:q * 1.05}); PAD.r = q * .42; }
}
addEventListener('resize', resize);
const REACH = () => PAD.r * (mode === 'cam' ? 1.28 : 1.15);      // your light has a size too: touching the ring counts
function geo(n, k){ const P = PAD[n.side], a = n.at, y = n.to && k !== undefined ? mix(a[1], n.to[1], k) : a[1]; return {x:P.x + a[0] * P.u, y:P.y + y * P.v, r:REACH()}; }

/* ================= where the camera is ================= */
const VIEW = {        // eye, looking at, field of view: [upright phone, wide screen]
  title:[[0, 7.6, 25, 0, 5.4, -6, 62], [0, 6.6, 22, 0, 4.6, -6, 50]], seat:[[0, 3.55, 5.2, 0, 2.15, -4.2, 58], [0, 3.35, 5.4, 0, 1.9, -4.6, 47]],
  play:[[0, 3.62, 4.05, 0, 2.02, -3.7, 62], [0, 3.35, 4.9, 0, 1.75, -4.4, 46]], near:[[0, 3.35, 3.75, 0, 2.0, -4.2, 60], [0, 3.1, 4.5, 0, 1.75, -4.8, 44]],
  open:[[0, 4.3, 5.2, 0, 2.5, -4.0, 65], [0, 4.0, 6.2, 0, 2.2, -4.6, 49]], grand:[[0, 4.9, 6.4, 0, 3.1, -4.6, 67], [0, 4.6, 7.6, 0, 2.6, -4.8, 52]],
  bow:[[0, 2.5, -4.4, 0, 3.6, 12, 70], [0, 2.4, -4.6, 0, 3.4, 12, 58]]};
let view = 'title', vt = 0, vfrom = null, vdur = 1, par = 0; const vnow = VIEW.title[0].slice();
function go(v, dur){ if (view === v && vt < 1) return; view = v; vfrom = vnow.slice(); vt = 0; vdur = dur; }
function camera(dt){
  const g = VIEW[view][port ? 0 : 1]; if (vt < 1 && vfrom) { vt = Math.min(1, vt + dt / vdur); const e = vt * vt * vt * (vt * (6 * vt - 15) + 10), turn = (vfrom[5] > vfrom[2]) !== (g[5] > g[2]); if (turn) { const s0 = view === 'bow' ? 0 : Math.PI, a = mix(s0, Math.PI - s0, e); for (const i of [0, 1, 2, 4, 6]) vnow[i] = mix(vfrom[i], g[i], e); vnow[3] = vnow[0] + Math.sin(a) * 14; vnow[5] = vnow[2] - Math.cos(a) * 14; } else for (let i = 0; i < 7; i++) vnow[i] = mix(vfrom[i], g[i], e); } else for (let i = 0; i < 7; i++) vnow[i] += (g[i] - vnow[i]) * (1 - Math.exp(-dt * 2));
  const L = hall.look, px = clamp(mode === 'cam' && body.alive ? body.head.x : 0, -.35, .35); par += (px - par) * (1 - Math.exp(-dt * 3)); L.eye.set(vnow[0] + par * (view === 'title' ? 0 : 1.2) + (view === 'title' ? Math.sin(clock() * .07) * 2.6 : 0), vnow[1], vnow[2]); L.at.set(vnow[3], vnow[4], vnow[5]); L.fov = vnow[6];
}

/* ================= one clock =================
   Everything is measured on the page's own clock and placed in the music by what the loudspeaker is playing at that instant. */
let sync = null, trim = +(keep.get('trim') || 0), trimmed = keep.get('trim') !== null;
function readSync(){ const c = band.raw, now = performance.now(); try { const o = c.getOutputTimestamp && c.getOutputTimestamp(); if (o && o.performanceTime > 0 && o.contextTime > 0) { const d = o.contextTime - o.performanceTime / 1000, behind = c.currentTime - (d + now / 1000); if (behind > -.03 && behind < .6) return d; } } catch (e) {} return c.currentTime - Math.min(.35, c.outputLatency || c.baseLatency || .02) - now / 1000; }
function clocks(){ const d = readSync(); if (sync === null || Math.abs(d - sync) > .12) sync = d; else sync += (d - sync) * .06; }
const heard = t => t + sync - band.t0 - LEAD, songT = () => heard(clock()), mine = t => heard(t) - trim;      // mine: the same moment, as this person on this phone meets it

/* ================= the state of things ================= */
let state = 'load', mode = 'touch', level = keep.get('level') || 'two', notes = [], rules = null, counts = [0, 0, 0], quality = 1, swell = 0, gdb = {}, entered = {}, holdT = 0, cutT = 0, endT = 0, pops = [], stT = 0, foundT = 0, upT = 0, lastSet = 0, learnQ = [], cal = null, slideN = null;
const wait = t => new Promise(r => setTimeout(r, t)), flash = {str:0, ww:0, br:0};

/* ================= your hands: pointers on the glass, or wrists in the air ================= */
const ptr = {};                               // id -> {x, y, t, side}
function press(id, x, y, t, down, side){
  if (!down) { delete ptr[id]; if (rules) rules.point(id, 0, 0, mine(t), false); return; } const fresh = !ptr[id]; ptr[id] = {x, y, t, side:side || (ptr[id] ? ptr[id].side : x < W * .30 ? 'L' : 'R')};
  if (state === 'calib' && fresh) return tapped(t); if (state === 'learn') learned(id, fresh); if ((state === 'play' || state === 'hold') && rules) rules.point(id, x, y, mine(t)); if (state === 'hold' && !cutT && clock() - holdT > 1.5) { const c = {x:PAD.R.x, y:PAD.R.y}; if (Math.hypot(x - c.x, y - c.y) < REACH() * 1.15) cut(); }
  trace(x, y, t);
}
const stamp = e => { const t = e.timeStamp / 1000, n = clock(); return t > n - .5 && t <= n + .01 ? t : n; };
hud.addEventListener('pointerdown', e => { if (mode === 'cam' && state !== 'calib') return; e.preventDefault(); try { hud.setPointerCapture(e.pointerId); } catch (q) {} press('p' + e.pointerId, e.clientX, e.clientY, stamp(e), true); });
hud.addEventListener('pointermove', e => { if (mode === 'cam' || !ptr['p' + e.pointerId]) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of l.length ? l : [e]) press('p' + e.pointerId, q.clientX, q.clientY, stamp(q), true); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) hud.addEventListener(n, e => { const id = 'p' + e.pointerId; if (ptr[id]) press(id, 0, 0, stamp(e), false); });
let lastTap = 0; hud.addEventListener('pointerup', () => { const t = clock(); if (state === 'learn' && mode === 'cam' && t - lastTap < .35) begin(); lastTap = t; });

/* In the air: the place where you held your hands is the middle of the pad; from there it is a plain, fixed scale. */
const air = {R:null, L:null, c:{R:{x:.9, y:-.45}, L:{x:-.9, y:-.45}}, span:.62}, SIDE = {R:'L', L:'R'};
body.on = (h, t, x, y, vx, vy) => { air[h] = {t, x, y, vx, vy, sx:air[h] ? air[h].sx : undefined, sy:air[h] ? air[h].sy : undefined}; };
function hands(dt){ if (mode !== 'cam') return; const t = clock(); for (const h of ['R', 'L']) { const a = air[h], id = 'air' + h; if (!a || t - a.t > .40) { if (ptr[id]) press(id, 0, 0, t, false); if (a) a.sx = undefined; continue; }
    const ahead = clamp(t - a.t, 0, .13) * .92, P = PAD[h], k = 1 / air.span, X = P.x + (a.x + a.vx * ahead - air.c[h].x) * k * P.u * (h === 'L' ? 1.2 : 1), Y = P.y - (a.y + a.vy * ahead - air.c[h].y) * k * P.v, s = 1 - Math.exp(-dt / .018); a.sx = a.sx === undefined ? X : a.sx + (X - a.sx) * s; a.sy = a.sy === undefined ? Y : a.sy + (Y - a.sy) * s; if (state !== 'find' && state !== 'ready') press(id, a.sx, a.sy, t, true, h); } }

/* the figure on the podium reaches for the same points */
const v0 = hall.cam.position.clone(), v1 = v0.clone(), off = v0.clone().set(.06, .26, -.34);
function world(px, py, z){ v0.set(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(hall.cam).sub(hall.cam.position); return v1.copy(hall.cam.position).addScaledVector(v0, (z - hall.cam.position.z) / v0.z); }
function pose(){
  const M = S.maestro || (S.maestro = {on:false, R:{x:.6, y:-1.3}, L:{x:-.6, y:-1.3}}), t = clock(); let r = null, l = null; for (const id in ptr) { const p = ptr[id]; if (p.side === 'R') r = p; else l = p; }
  if (state === 'find' || state === 'ready') { const f = h => air[h] && t - air[h].t < .5 ? air[h] : null, R = f('R'), L = f('L'); M.on = !!(R || L); if (R) { M.R.x = R.x; M.R.y = R.y; } if (L) { M.L.x = L.x; M.L.y = L.y; } if (mode === 'touch') M.on = false; return; }
  const busy = state === 'play' || state === 'learn' || (state === 'hold' && !cutT); M.on = busy; if (!busy) return; const idle = {R:{x:PAD.R.x, y:PAD.R.y}, L:{x:PAD.L.x + PAD.R.u * .6, y:PAD.L.y + PAD.L.v * .5}}; if (!r && mode === 'touch' && rules && state === 'play') { const n = nextNote('R'); if (n) { const c = geo(n), f = ss(1, .15, n.t - mine(t)); idle.R.x = mix(PAD.R.x, c.x, f); idle.R.y = mix(PAD.R.y, c.y, f); } }
  const set = (o, p, side, tip) => { const w = world(p.x, p.y, -.34), sx = side * .192, sy = 1.718; let X = w.x - (tip ? off.x : 0) - sx, Y = w.y - (tip ? off.y : .05) - sy; const d = Math.hypot(X, Y), m = .46; if (d > m) { X *= m / d; Y *= m / d; } const k = p.t ? .75 : .16; o.x += ((X + sx) / .385 - o.x) * k; o.y += (Y / .385 - o.y) * k; };
  set(M.R, r || idle.R, 1, true); set(M.L, l || idle.L, -1, false);
}
const nextNote = side => { const t = mine(clock()); for (let i = rules.first; i < notes.length; i++) { const n = notes[i]; if (!n.g && n.side === side && n.t > t - .3) return n; } return null; };

/* ================= before the music ================= */
async function calibrate(){                   // eight taps with the click: how late the sound really is on this phone, and how you sit on a beat
  state = 'calib'; stT = clock(); go('seat', 5.5); $('intro').classList.add('gone'); for (let k = 0; k < 2; k++) { cal = {e:[], n:0, t0:0}; const c = band.ctx, at = c.currentTime + 1.4; cal.at = []; for (let i = 0; i < 12; i++) { cal.at.push(at + i * BEAT); band.click(at + i * BEAT, i < 4); } sync = null; clocks(); await wait((1.4 + 12 * BEAT + .35) * 1000); const m = measure(cal.e); if (m !== null) { trim = m; trimmed = true; keep.set('trim', m.toFixed(4)); cal.ok = true; await wait(1100); break; } cal.bad = true; await wait(1500); } cal = null; next();
}
function tapped(t){ if (!cal) return; const a = t + sync; let b = null; for (let i = 0; i < cal.at.length; i++) { const e = a - cal.at[i]; if (b === null || Math.abs(e) < Math.abs(b)) b = e; } if (Math.abs(b) < .32) { cal.e.push(b); cal.n++; } cal.hit = clock(); }
function next(){ if (mode === 'cam') { state = 'find'; stT = clock(); foundT = upT = 0; go('seat', 4); } else learn(); $('intro').classList.add('gone'); $('end').classList.add('gone'); band.hush(); }
function learn(){ state = 'learn'; stT = clock(); go('play', 3); learnQ = [[0, 1], [0, -1], ...(level === 'four' ? [[-1, .12], [1, .12]] : [])].map(at => ({side:'R', at})); learnQ.push({side:'L', at:[0, -1]}); for (const n of learnQ) n.t = 0; }
function learned(id, fresh){ const n = learnQ[0], p = ptr[id]; if (!n || clock() - stT < .5) return; const c = geo(n); if (Math.hypot(p.x - c.x, p.y - c.y) > c.r) { n.away = true; return; } if (mode === 'touch' && !fresh && !n.away) return; learnQ.shift(); pops.push({t:clock(), x:c.x, y:c.y, g:2, quiet:true}); S.waves.push({x:0, y:.7, v:.8, k:.9, w:.07}); band.click(band.ctx.currentTime + .005, true); stT = clock() - .3; if (!learnQ.length) setTimeout(() => { if (state === 'learn') begin(); }, 700); }

function begin(){
  notes = makeNotes(tempo, level); rules = new Rules(notes, mode, geo); counts = [0, 0, 0]; quality = 1; swell = 0; gdb = {str:0, ww:-60, br:-60}; entered = {str:true}; pops = []; slideN = null; holdT = cutT = endT = 0; for (const w of S.waves) w.y = 0; log = newLog();
  band.play(band.ctx.currentTime + .30); sync = null; clocks(); state = 'play'; stT = clock(); go('play', 3.2); $('end').classList.add('gone'); $('intro').classList.add('gone');
}

/* ================= while it plays ================= */
function settle(n){
  const G = n.g.grade, t = clock(), c = geo(n, n.kind === 'slide' ? 1 : undefined); counts[G]++; quality += ([.10, .86, 1][G] - quality) * (n.kind === 'slide' ? .3 : .15); pops.push({t, x:c.x, y:c.y, g:G, e:n.g.err, side:n.side}); log.n.push([n.i, G, Math.round(n.g.err * 1000)]);
  if (G && n.side === 'R') { const down = n.p === 1, k = G === 2 ? 1 : .6; S.waves.push({x:0, y:(level === 'four' && n.beat >= 64 ? (down ? 1.0 : .36) : down ? 1.2 : .75) * k, v:.80, k:.85, w:.075}); band.lean(Math.max(band.ctx.currentTime, band.t0 + LEAD + n.t), (down ? 1 : .55) * k); hall.shake.y = -.010 * k * (down ? 1 : .4); }
  if (n.kind === 'call') { if (G) { gdb[n.grp] = Math.max(gdb[n.grp], 2.5); flash[n.grp] = 1; S.waves.push({x:0, y:1.4, v:.62, k:.7, w:.10}); } else if (!entered[n.grp]) gdb[n.grp] = -14; entered[n.grp] = true; }
  if (n.kind === 'last') { state = 'hold'; holdT = t; }
}
function cut(){ cutT = clock(); band.quiet(); S.waves.push({x:0, y:2.0, v:1.0, k:.55, w:.09}); pops.push({t:cutT, cut:true, x:PAD.R.x, y:PAD.R.y}); }
function step(dt){
  const t = clock(); if (state === 'calib') { clocks(); S.ready += (0 - S.ready) * .05; return; }
  if (state === 'find') { foundT = body.alive ? foundT + dt : 0; if (foundT > .8) { state = 'ready'; stT = t; go('play', 3.0); } S.ready += (0 - S.ready) * .05; return; }
  if (state === 'ready') { if (!body.alive && t - stT > 1.5) { state = 'find'; foundT = 0; return; } const f = a => a && t - a.t < .5, up = a => ss(-1.7, -1.05, a.y), A = air.R, B = air.L, r = f(A) && f(B) ? Math.min(up(A), up(B)) : 0; S.ready += (r - S.ready) * (1 - Math.exp(-dt * 5)); const still = r > 0 && Math.hypot(A.vx, A.vy) < 1.5 && Math.hypot(B.vx, B.vy) < 1.5;
    if (r > .8 && still) { if (upT === 0) air.m = {n:0, R:[0, 0], L:[0, 0]}; upT += dt; const m = air.m; m.n++; m.R[0] += A.x; m.R[1] += A.y; m.L[0] += B.x; m.L[1] += B.y; if (upT > 1.0 && t - stT > 1.8) { air.c = {R:{x:m.R[0] / m.n, y:m.R[1] / m.n}, L:{x:m.L[0] / m.n, y:m.L[1] / m.n}}; learn(); } } else upT = Math.max(0, upT - dt * 3), upT < .02 && (upT = 0); return; }
  if (state === 'learn') { S.ready += (1 - S.ready) * (1 - Math.exp(-dt * 3)); return; }
  if (state !== 'play' && state !== 'hold') return;
  clocks(); const now = songT(), me = mine(t); S.ready += (1 - S.ready) * .1; for (const n of rules.tick(me)) settle(n);
  slideN = null; for (let i = rules.first; i < notes.length && notes[i].t < me + .1; i++) { const n = notes[i]; if (n.kind !== 'slide' || n.g || me < n.t) continue; slideN = n; if (n.base === undefined) n.base = swell; const k = (n.held || 0) / (n.t2 - n.t); swell = clamp(mix(swell, n.base + (n.up ? 1 : -1) * k * 6.5, .12), -7, 5); }
  const b = tempo.beat(now); for (const g of GROUPS) { if (!entered[g] && b > 63.5 && g !== 'str') gdb[g] = Math.max(gdb[g], -9); if (entered[g]) gdb[g] += (0 - gdb[g]) * .006; } if (b > 129 && !slideN) swell *= .996;
  if (t - lastSet > .045) { lastSet = t; band.mix({...gdb, bus:-7 - 9 * (1 - quality) + swell, lp:1100 * Math.pow(15, clamp(quality * 1.05, 0, 1))}); }
  const v = b < 60 ? 'play' : b < 96 ? 'near' : b < 126 ? 'play' : b < 176 ? 'open' : 'grand'; if (v !== view && state === 'play') go(v, v === 'grand' ? 9 : 6);
  if (state === 'hold' && !cutT && t - holdT > 7.5) cut(); if (cutT && !endT && t - cutT > 2.1) { endT = t; band.TR.stop(); band.bravo(); go('bow', 5.5); state = 'end'; setTimeout(result, 7400); }
}
function result(){
  if (state !== 'end') return; const n = counts[0] + counts[1] + counts[2], pct = Math.round((counts[2] + counts[1] * .6) / n * 100), E = notes.filter(q => q.g && q.g.grade && q.g.err).map(q => q.g.err * 1000), avg = E.length > 7 ? Math.round(E.reduce((a, q) => a + q, 0) / E.length) : 0;
  $('rank').textContent = pct >= 90 ? '大师' : pct >= 72 ? '指挥家' : pct >= 45 ? '助理指挥' : '初次登台'; $('nums').innerHTML = `准 ${counts[2]}　好 ${counts[1]}　漏 ${counts[0]}` + (Math.abs(avg) > 25 ? `<br>整体偏${avg < 0 ? '早' : '晚'}一点` : ''); $('copy').textContent = '复制判定记录'; $('end').classList.remove('gone');
}

/* ================= a record of what happened, for finding faults: times and positions, never pictures ================= */
let log = null, lastTr = 0; function newLog(){ return {v:VER, mode, level, trim:Math.round(trim * 1000), scr:[W, H, devicePixelRatio], ua:navigator.userAgent.replace(/Mozilla\/5.0 /, '').slice(0, 90), gpu:bench, n:[], tr:[], ms:[]}; }
function trace(x, y, t){ if (state !== 'play' || !log || log.tr.length > 330) return; if (t - lastTr < (mode === 'cam' ? .066 : .033)) return; lastTr = t; log.tr.push([Math.round(mine(t) * 100), Math.round((x - PAD.R.x) / PAD.R.u * 50), Math.round((y - PAD.R.y) / PAD.R.v * 50)]); }
function report(){ const L = log || newLog(), f = [...L.ms].sort((a, b) => a - b), q = p => f.length ? Math.round(f[Math.floor(f.length * p)]) : 0; return '起拍判定记录 ' + JSON.stringify({v:L.v, mode:L.mode, level:L.level, trim:L.trim, scr:L.scr, gpu:L.gpu, q:hall.q, ms:[q(.5), q(.95), q(.99)], cam:mode === 'cam' ? [Math.round(body.fps), Math.round(body.ms), Math.round(body.lat * 1000), body.kind, +body.sw.toFixed(2)] : 0, c:mode === 'cam' ? [air.c.R.x, air.c.R.y, air.c.L.x, air.c.L.y].map(x => +x.toFixed(2)) : 0, out:[Math.round((band.raw.outputLatency || 0) * 1000), Math.round((band.raw.baseLatency || 0) * 1000), Math.round((band.raw.currentTime - (clock() + (sync || 0))) * 1000)], sum:counts, n:L.n.map(x => x.join(',')).join(' '), tr:L.tr.map(x => x.join(',')).join(' '), ua:L.ua}); }
$('copy').onclick = async () => { const s = report(); try { await navigator.clipboard.writeText(s); $('copy').textContent = '已复制'; } catch (e) { const a = document.createElement('textarea'); a.value = s; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); $('copy').textContent = '已复制'; } catch (q) { $('copy').textContent = '没能复制'; } a.remove(); } };

/* ================= the light ================= */
const L0 = {house:.9, stage:.30, led:.42, lamp:.55, exp:1};
function light(dt){
  const t = clock(), k = 1 - Math.exp(-dt * 1.6), T = L0; let a = {house:.62, stage:.30, led:.50, lamp:.6, exp:1.05}; const now = state === 'play' || state === 'hold' ? songT() : -99, b = tempo.beat(Math.max(0, now));
  if (state === 'find' || state === 'calib') a = {house:.40, stage:.42, led:.42, lamp:.8, exp:1.05}; else if (state === 'ready' || state === 'learn') a = {house:mix(.30, .05, S.ready), stage:mix(.46, .60, S.ready), led:mix(.40, .24, S.ready), lamp:1, exp:1.05};
  else if (state === 'play') { const g = ss(0, 190, b), q = .66 + .34 * quality; a = {house:.012, stage:(.52 + .16 * g + swell * .020) * q, led:(.16 + .17 * g + Math.max(0, swell) * .02) * q, lamp:1.05, exp:1.05}; } else if (state === 'hold') a = cutT ? {house:.02, stage:.16, led:.10, lamp:.5, exp:1} : {house:.03, stage:.82, led:.52, lamp:1.1, exp:1.05}; else if (state === 'end') a = {house:1.0, stage:.42, led:.70, lamp:.6, exp:1.0};
  for (const i in a) T[i] += (a[i] - T[i]) * (state === 'hold' && cutT ? 1 - Math.exp(-dt * 5) : k); Object.assign(S, {house:T.house, stage:T.stage, led:T.led, lamp:T.lamp, exp:T.exp});
  const et = state === 'end' ? t - endT : -1; S.turn = clamp((S.turn || 0) + (state === 'end' ? dt / 2.4 : -dt / 2.0), 0, 1); S.bow = et > 3.0 && et < 6.6 ? Math.sin(Math.PI * clamp((et - 3.0) / 3.6, 0, 1)) ** .7 : 0; S.rise += ((state === 'end' ? 1 : 0) - S.rise) * (1 - Math.exp(-dt * .9)); S.dark += (1 - S.dark) * (1 - Math.exp(-dt * 1.2));
  const c = state === 'play' ? nextNote('L') : null, call = c && c.kind === 'call' && now > c.t - 2.4 ? c.grp : null, pulse = call ? .5 + .5 * Math.cos((b - Math.round(b)) * 2 * Math.PI) : 0; for (const g in flash) flash[g] *= Math.exp(-dt * .9);
  VOICES.forEach((v, i) => { const g = INBAND[v]; let l = state === 'play' ? (v === 'maestro' ? .75 : entered[g] ? .86 : .34) : .85; if (call === g) l = .55 + .75 * pulse; else if (call) l *= .62; l += (flash[g] || 0) * .8; S.lit[i] += (l - S.lit[i]) * (1 - Math.exp(-dt * (call ? 9 : 3.5))); });
  const base = state === 'play' ? .15 + .17 * ss(60, 150, b) : state === 'ready' || state === 'learn' ? .22 * S.ready : state === 'hold' && !cutT ? .4 : .05, G = ['str', 'str', 'str', 'str', 'ww', 'br']; for (let i = 0; i < 6; i++) { let l = base * (entered[G[i]] || state !== 'play' ? 1 : .12); if (call === G[i]) l = .55 + .9 * pulse; else if (call) l *= .35; l += (flash[G[i]] || 0) * 1.3; S.beams[i] += (l - S.beams[i]) * (1 - Math.exp(-dt * (call ? 8 : 2.6))); } hall.shake.multiplyScalar(Math.exp(-dt * 9));
}

/* ================= what is drawn over the picture ================= */
const WARM = '255,224,176', PALE = '244,244,248', FONT = '"Upbeat Serif","Noto Serif SC","Songti SC","STSong","Hiragino Mincho ProN",serif';
const text = (s, x, y, size, a, col = PALE, sp = .08) => { size = Math.min(size, W * .90 / (s.length * (1 + sp))); cx.font = `300 ${size}px ${FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; if ('letterSpacing' in cx) cx.letterSpacing = size * sp + 'px'; cx.fillStyle = `rgba(${col},${a})`; cx.fillText(s, x + size * sp / 2, y); };
function glow(x, y, r, a, col = WARM){ const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.20, `rgba(${col},${a * .5})`); g.addColorStop(.5, `rgba(${col},${a * .12})`); g.addColorStop(1, `rgba(${col},0)`); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); }
const ring = (x, y, r, a, w = 1.5, col = WARM) => { cx.strokeStyle = `rgba(${col},${clamp(a, 0, 1)})`; cx.lineWidth = w; cx.beginPath(); cx.arc(x, y, Math.max(.5, r), 0, 6.2832); cx.stroke(); }, disc = (x, y, r, a, col = WARM) => { cx.fillStyle = `rgba(${col},${a})`; cx.beginPath(); cx.arc(x, y, Math.max(.5, r), 0, 6.2832); cx.fill(); };
function shade(x, y, rx, ry, a){ cx.save(); cx.translate(x, y); cx.scale(1, ry / rx); const g = cx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.6, `rgba(0,0,0,${a * .72})`); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(-rx, -rx, rx * 2, rx * 2); cx.restore(); }
const arc = (x, y, r, f, w = 2.5) => { ring(x, y, r, .2, w); cx.strokeStyle = `rgba(${WARM},.95)`; cx.lineWidth = w; cx.lineCap = 'round'; cx.beginPath(); cx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + clamp(f, 0, 1) * 6.2832 + .001); cx.stroke(); };
let said = '', saidA = 0, tails = {}; function say(s){ if (s !== said) { if (saidA < .04 || !said) said = s; else { saidA *= .72; return; } } saidA += ((s ? 1 : 0) - saidA) * .14; }
function circle(n, wait, al, first){           // wait: seconds until the beat. The outer ring lands on the circle exactly then
  const c = geo(n), r = PAD.r, a = al * (first ? 1 : .55); disc(c.x, c.y, r, .16 * a); disc(c.x, c.y, r * CORE, .20 * a); ring(c.x, c.y, r, .95 * a, first ? 3 : 2); const k = clamp(wait / 1.15, 0, 1); if (wait > 0 && wait < 1.15) ring(c.x, c.y, r * (1 + 1.75 * k), (1 - k) * .9 * al + .06, 1.6 + 1.8 * (1 - k));
  if (n.kind === 'call') text(GNAME[n.grp], c.x, c.y - r * 1.75, u * .050, a, PALE, .06);
}
function rail(n, me){ const a = geo(n, 0), z = geo(n, 1), r = PAD.r, al = ss(1.4, .7, n.t - me), k = clamp((me - n.t) / (n.t2 - n.t), 0, 1), c = geo(n, k); cx.lineCap = 'round'; cx.strokeStyle = `rgba(${WARM},${.16 * al})`; cx.lineWidth = r * 2; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(z.x, z.y); cx.stroke(); cx.strokeStyle = `rgba(${WARM},${.4 * al})`; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(z.x, z.y); cx.stroke(); disc(c.x, c.y, r * .62, (n.on ? .75 : .32) * al); ring(c.x, c.y, r, .95 * al, 3); const w = n.t - me; if (w > 0) ring(c.x, c.y, r * (1 + 1.75 * clamp(w / 1.15, 0, 1)), .8 * al, 2.4); text(n.up ? '渐强' : '渐弱', a.x, (n.up ? z.y : a.y) - r * 1.75, u * .050, al, PALE, .06); }
function draw2d(t){
  cx.globalCompositeOperation = 'source-over'; cx.clearRect(0, 0, W, H); if (state === 'load' || state === 'title') return; const fs = u * .070, ty = port ? H * .115 : H * .10; let line = '', sub = ''; const me = state === 'play' || state === 'hold' ? mine(t) : 0, b = tempo.beat(me);
  if (state === 'calib') { line = cal && cal.ok ? '好了' : cal && cal.bad ? '再来一次' : '听到「嗒」就点一下屏幕'; const x = W / 2, y = H * .62, r = u * .17, h = cal && cal.hit ? clamp(1 - (t - cal.hit) / .25, 0, 1) : 0; shade(x, y, r * 2.4, r * 2.4, .5); disc(x, y, r, .10 + .4 * h); ring(x, y, r, .9, 3); arc(x, y, r * 1.18, cal ? cal.n / 8 : 0); }
  if (state === 'find') { line = '退后一步，让上半身进到画面里'; if (t - stT > 9) sub = '光线亮一点，会更稳'; }
  if (state === 'ready') { line = upT > .05 ? '停住' : '双手抬到胸前'; if (upT > .02) arc(W / 2, ty + fs * 1.7, u * .05, upT); }
  const busy = state === 'learn' || state === 'play' || (state === 'hold' && !cutT); if (busy) { shade(PAD.R.x, PAD.R.y, PAD.R.u * 2.1, PAD.R.v * 2.0, .46); }
  if (state === 'learn' && learnQ.length) { const n = learnQ[0]; line = mode === 'touch' ? '点一下亮起的圈' : n.side === 'L' ? '左手抬进圈里' : '右手，把光移进圈里'; if (n.side === 'L') shade(PAD.L.x, PAD.L.y - PAD.L.v, PAD.r * 2.6, PAD.r * 2.6, .4); circle(n, .5 + .5 * Math.sin(t * 4), 1, true); }
  if (state === 'play') {
    const vis = []; for (let i = rules.first; i < notes.length && notes[i].t < me + 1.7; i++) if (!notes[i].g) vis.push(notes[i]); const R = vis.filter(n => n.side === 'R' && n.t > me - WINDOW[mode].good), Lf = vis.filter(n => n.side === 'L');
    if (Lf.length) shade(PAD.L.x, PAD.L.y, PAD.r * 2.8, PAD.L.v + PAD.r * 2.2, .42 * ss(1.6, 1, Lf[0].t - me)); if (R[1]) { const p = geo(R[0]), q = geo(R[1]), d = Math.hypot(q.x - p.x, q.y - p.y), r = PAD.r; cx.strokeStyle = `rgba(${WARM},.30)`; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(mix(p.x, q.x, r / d), mix(p.y, q.y, r / d)); cx.lineTo(mix(q.x, p.x, r / d), mix(q.y, p.y, r / d)); cx.stroke(); }
    if (R[1]) circle(R[1], R[1].t - me, ss(1.6, .9, R[1].t - me), false); if (R[0]) circle(R[0], R[0].t - me, ss(1.7, 1.2, R[0].t - me), true); for (const n of Lf) n.kind === 'slide' ? rail(n, me) : circle(n, n.t - me, ss(1.6, 1.0, n.t - me), true);
    const n = Lf[0]; if (b < 0) line = b > -1.6 ? '起' : '圈合上的时候，' + (mode === 'touch' ? '点它' : '光在圈里'); else if (n && n.t - me < 1.6) line = n.kind === 'call' ? `左边　叫${GNAME[n.grp]}进来` : n.up ? '左边　跟着往上，渐强' : '左边　跟着往下，渐弱'; else if (level === 'four' && b > 58 && b < 66) line = '接下来，四拍'; }
  if (state === 'hold' && !cutT) { if (t - holdT < 1.5) line = '保持住'; else { line = '碰一下圈，收'; const r = PAD.r; disc(PAD.R.x, PAD.R.y, r, .2); ring(PAD.R.x, PAD.R.y, r * (1.1 + .08 * Math.sin(t * 5)), .95, 3); } }
  // your light: exactly where it is judged
  cx.globalCompositeOperation = 'lighter'; if (busy) { const tip = hall.project(hall.tip, {}); for (const id in ptr) { const p = ptr[id], tl = tails[id] || (tails[id] = []); if (t - p.t > .6 && mode === 'cam') continue; tl.push([p.x, p.y, t]); if (p.side === 'R') { const d = Math.hypot(p.x - tip.x, p.y - tip.y); if (d > 6) { const g = cx.createLinearGradient(tip.x, tip.y, p.x, p.y); g.addColorStop(0, 'rgba(255,248,235,.15)'); g.addColorStop(1, 'rgba(255,248,235,.75)'); cx.strokeStyle = g; cx.lineWidth = 2; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(tip.x, tip.y); cx.lineTo(p.x, p.y); cx.stroke(); } } disc(p.x, p.y, PAD.r * .15, 1, '255,252,244'); glow(p.x, p.y, PAD.r * .95, .85, '255,248,235'); } }
  for (const id in tails) { const tl = tails[id]; while (tl.length && t - tl[0][2] > .24) tl.shift(); cx.lineCap = 'round'; for (let i = 1; i < tl.length; i++) { const p = tl[i - 1], q = tl[i]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > W * .5) continue; const a = 1 - (t - q[2]) / .24; cx.strokeStyle = `rgba(255,248,235,${a * a * .7})`; cx.lineWidth = 1 + a * PAD.r * .16; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke(); } if (!tl.length && !ptr[id]) delete tails[id]; }
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i], a = (t - p.t) / (p.cut ? 1.3 : .60); if (a >= 1) { pops.splice(i, 1); continue; } const e = 1 - Math.pow(1 - a, 3), r = PAD.r; if (p.cut) { ring(p.x, p.y, r + e * u, (1 - a) * .5, 2); continue; }
    if (p.g) { glow(p.x, p.y, r * (1.5 + e * .6), (1 - a) * (p.g === 2 ? .75 : .35)); ring(p.x, p.y, r * (1 + e * (p.g === 2 ? .9 : .4)), (1 - a) * (p.g === 2 ? .95 : .5), p.g === 2 ? 3 : 1.6); } if (p.quiet) continue;
    cx.globalCompositeOperation = 'source-over'; const w = p.g === 2 ? '准' : p.g === 0 ? '漏' : !p.e ? '好' : p.e < 0 ? '早' : '晚'; const up = p.y < PAD.R.y + PAD.R.v * .5; text(w, p.x, p.y + (up ? -1 : 1) * r * (1.52 + e * .14), r * .84, (1 - a * a) * (p.g ? 1 : .65), p.g === 2 ? '255,236,200' : PALE, 0); cx.globalCompositeOperation = 'lighter'; }
  cx.globalCompositeOperation = 'source-over'; if (state === 'play' || state === 'hold') { cx.fillStyle = `rgba(${WARM},.55)`; cx.fillRect(0, H - 2, W * clamp(b / LAST, 0, 1), 2); }
  say(line); if (saidA > .01) { shade(W / 2, ty, Math.min(W * .62, fs * (said.length * .75 + 3)), fs * 1.8, saidA * .68); text(said, W / 2, ty, fs, saidA, '255,250,242', .12); } if (sub) text(sub, W / 2, ty + fs * 1.6, fs * .62, .7);
}

/* ================= frames ================= */
let prev = 0; function frame(ms){ requestAnimationFrame(frame); const raw = ms - prev, dt = clamp(raw / 1000, .001, .05); prev = ms; if (state === 'load') return; const t = clock(); if (state === 'play' && log && raw < 500) log.ms.push(raw);
  hands(dt); step(dt); pose(); light(dt); camera(dt); S.song = state === 'play' || state === 'hold' ? (cutT ? 999 : songT()) : -99; S.beat = S.song > -9 && S.song < 900 ? tempo.beat(S.song) : t * .4; if (state === 'end') { S.ready += (0 - S.ready) * .02; S.song = 999; }
  off.x += (hall.tip.x - hall.handR.x - off.x) * .1; off.y += (hall.tip.y - hall.handR.y - off.y) * .1; hall.update(dt); hall.draw(); draw2d(t); if (document.visibilityState === 'visible' && raw < 400 && !SIM) hall.pace(raw); }

/* ================= opening ================= */
let sound = null, bench = null; const lock = b => { for (const i of ['go', 'goTouch']) $(i).disabled = b; };
async function start(m){
  lock(true); mode = m; showErr(''); try { await Tone.start(); if (band.ctx.state !== 'running') await band.ctx.resume();
    const bar = f => { $('msg').textContent = f < 1 ? `乐手正在入场　${Math.round(f * 100)}%` : ''; }; sound = sound || band.load(bar).then(() => { band.compose(tempo, LEAD, LAST); hall.score(band.score.events, b => tempo.sec(b)); }); let bad = null;
    if (m === 'cam' && !SIM) { try { await body.open($('cam')); await body.boot(); } catch (e) { bad = e; } } await sound;
    if (bad) { lock(false); $('msg').textContent = (({NotAllowedError:'摄像头没有被允许，请在浏览器设置里打开', NotFoundError:'没有找到摄像头', NotReadableError:'摄像头正被别的程序占用'})[bad.name] || bad.message) + '。也可以先用手指指挥'; return; }
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {} $('msg').textContent = ''; lock(false); trimmed && !recal ? next() : (recal = false, calibrate()); }
  catch (e) { sound = null; lock(false); $('msg').textContent = '没能启动：' + (e && e.message || e); }
}
let recal = false; $('go').onclick = () => start('cam'); $('goTouch').onclick = () => start('touch'); $('again').onclick = () => { mode === 'cam' ? next() : (band.hush(), begin()); }; $('home').onclick = () => { band.hush(); recal = true; state = 'title'; go('title', 5); $('end').classList.add('gone'); $('intro').classList.remove('gone'); };
function pick(l){ level = l; keep.set('level', l); $('two').classList.toggle('on', l === 'two'); $('four').classList.toggle('on', l === 'four'); } $('two').onclick = () => pick('two'); $('four').onclick = () => pick('four'); pick(level);
document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'hold')) { band.stop(); mode === 'cam' ? next() : learn(); } }); $('hall').addEventListener('webglcontextlost', e => { e.preventDefault(); showErr('画面被系统回收了，请刷新一次'); });
/** before anyone plays: the best picture this phone can draw with time to spare */
function choose(){ const g = hall.gl.getContext(), px = new Uint8Array(4), v = VIEW.play[port ? 0 : 1]; hall.look.eye.set(v[0], v[1], v[2]); hall.look.at.set(v[3], v[4], v[5]); hall.look.fov = v[6]; bench = []; const cost = q => { hall.setQ(q); hall.update(.016); hall.draw(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < 4; i++) hall.draw(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const c = (performance.now() - a) / 4; bench.push(+c.toFixed(1)); return c; }; let c = 0; for (const q of [3, 2, 1, 0]) { c = cost(q); if (c < 11.5) break; } if (c > 19) hall.lite = true; }
(async () => { resize(); await hall.load(f => { $('load').style.transform = `scaleX(${f})`; }); hall.resize(W, H); if (QS.has('q')) hall.setQ(+QS.get('q')); else if (!SIM) choose(); S.dark = 0; state = 'title'; S.song = -99; resize(); requestAnimationFrame(frame); $('loading').classList.add('gone'); $('intro').classList.remove('gone'); body.boot().catch(() => {}); })().catch(e => showErr('音乐厅没有加载出来，请刷新一次（' + (e && e.message || e) + '）'));
window.__up = { hall, body, band, S, press, begin, next, learn, geo, PAD, air, tempo, clock, report, get state(){ return state; }, get rules(){ return rules; }, get notes(){ return notes; }, get counts(){ return counts; }, get songT(){ return songT(); }, mine, get trim(){ return trim; }, get quality(){ return quality; }, get swell(){ return swell; }, get gdb(){ return gdb; }, get learnQ(){ return learnQ; }, get view(){ return view; }, get cal(){ return cal; }, get sync(){ return sync; }, get bench(){ return bench; }, set mode(m){ mode = m; } };
