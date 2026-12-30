/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang
   core: reading the hands from the picture, the tempo map, the cues, and the judging. No DOM in here, so it can be tested on its own. */
'use strict';

/* ---------- 1. what moved, and which way ----------
   No hand model: a fast hand is a blur, and a blur is exactly what this can see.
   In: small grey mirrored frames. Out, for each half of the picture: velocity, energy, centre of the moving part. */
class Motion {
  constructor(w, h){
    this.w = w; this.h = h; this.n = w * h; this.unit = Math.min(w, h);
    this.prev = null; this.b = new Float32Array(this.n); this.d = new Float32Array(this.n);
    this.noise = 1; this.t = 0; this.c = {L:null, R:null};
  }
  blur(src, dst){
    const {w, h, b} = this;
    for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) {
      const l2 = x > 1 ? x - 2 : 0, l1 = x > 0 ? x - 1 : 0, r1 = x < w - 1 ? x + 1 : w - 1, r2 = x < w - 2 ? x + 2 : w - 1;
      b[o + x] = (src[o + l2] + 4 * src[o + l1] + 6 * src[o + x] + 4 * src[o + r1] + src[o + r2]) / 16; } }
    for (let y = 0; y < h; y++) { const o = y * w, u2 = (y > 1 ? y - 2 : 0) * w, u1 = (y > 0 ? y - 1 : 0) * w, d1 = (y < h - 1 ? y + 1 : h - 1) * w, d2 = (y < h - 2 ? y + 2 : h - 1) * w;
      for (let x = 0; x < w; x++) dst[o + x] = (b[u2 + x] + 4 * b[u1 + x] + 6 * b[o + x] + 4 * b[d1 + x] + b[d2 + x]) / 16; }
  }
  step(gray, t){
    const {w, h, n, d} = this, cur = new Float32Array(n);
    this.blur(gray, cur); this.blur(cur, cur);
    const pv = this.prev, dt = t - this.t; this.prev = cur; this.t = t;
    if (!pv || dt <= 0 || dt > .5) { this.c = {L:null, R:null}; return null; }
    let g = 0, k = 0; for (let i = 0; i < n; i += 3) { g += cur[i] - pv[i]; k++; } g /= k;       // the camera re-exposing itself is not a gesture
    const q = []; for (let i = 0; i < n; i++) { d[i] = cur[i] - pv[i] - g; if (i % 17 === 0) q.push(Math.abs(d[i])); }
    q.sort((a, b) => a - b); this.noise += (q[q.length >> 1] - this.noise) * .1;
    const th = Math.max(2, this.noise * 4), mid = w >> 1;
    return {dt, L:this.side('L', 0, mid, th, dt, cur, pv), R:this.side('R', mid, w, th, dt, cur, pv)};
  }
  side(name, x0, x1, th, dt, cur, pv){
    const {w, h, d, unit} = this;
    let m = 0, mx = 0, my = 0, xx = 0, xy = 0, yy = 0, xt = 0, yt = 0, c = 0;
    for (let y = 1; y < h - 1; y++) for (let x = Math.max(1, x0); x < Math.min(w - 1, x1); x++) {
      const i = y * w + x, e = Math.abs(d[i]); if (e < th) continue; c++;
      m += e; mx += e * x; my += e * y;
      const gx = (cur[i+1] - cur[i-1] + pv[i+1] - pv[i-1]) / 4, gy = (cur[i+w] - cur[i-w] + pv[i+w] - pv[i-w]) / 4;
      xx += gx * gx; xy += gx * gy; yy += gy * gy; xt += gx * d[i]; yt += gy * d[i];
    }
    const old = this.c[name];
    if (c < this.n * .003) { if (old && ++old.idle > 2) this.c[name] = null; return {vx:0, vy:0, e:0, x:old ? old.x / w : null, y:old ? old.y / h : null}; }
    // slope method (good at small steps) + centre of the moving part (good at big steps and low frame rates)
    const reg = .06 * (xx + yy) + 1, A = xx + reg, B = yy + reg, det = A * B - xy * xy;
    const u = -(B * xt - xy * yt) / det, v = -(A * yt - xy * xt) / det, cx = mx / m, cy = my / m;
    let du = 0, dv = 0; if (old && old.idle < 2) { du = cx - old.x; dv = cy - old.y; }
    const lim = unit * .3, cl = z => Math.max(-lim, Math.min(lim, z));
    this.c[name] = {x:cx, y:cy, idle:0};
    return {vx:(cl(u) * 1.5 + cl(du) * .6) / dt / unit, vy:(cl(v) * 1.5 + cl(dv) * .6) / dt / unit, e:m / this.n, x:cx / w, y:cy / h};
  }
}

/* Two readers take turns (each compares pictures about 1/15 s apart: a clear step, still 30 answers a second),
   and a slow third one watches for a hand that rises or sinks over whole bars. */
class Eyes {
  constructor(w, h){ this.f = [new Motion(w, h), new Motion(w, h)]; this.k = 0; this.slow = new Motion(w, h); this.t = null; this.ts = -1; this.gap = .033; }
  see(gray, t){
    const dt = this.t === null ? .033 : Math.min(.2, t - this.t); this.t = t; this.gap += (dt - this.gap) * .1;
    const slowRate = this.gap > .05;                                       // a slow phone: one reader is enough
    const m = this.f[slowRate ? 0 : (this.k ^= 1)], r = m.step(gray, t);
    let s = null; if (t - this.ts >= .19) { s = this.slow.step(gray, t); this.ts = t; }
    return {dt, now:r, slow:s, map:m.d, th:Math.max(2, m.noise * 4)};
  }
}

/* ---------- 2. the tempo map (beats -> seconds) ---------- */
const BPM = 92, LAST = 192;                  // LAST: the held chord
class Tempo {
  constructor(){ this.tab = [0]; for (let i = 0; i < 205 * 8; i++) this.tab.push(this.tab[i] + 60 / Tempo.bpm((i + .5) / 8) / 8); }
  static bpm(b){ return b < 184 ? BPM : b < LAST ? BPM - (b - 184) / 8 * 30 : 62; }        // a broad ritardando into the last chord
  sec(b){ if (b <= 0) return b * 60 / BPM; const i = Math.min(this.tab.length - 2, Math.floor(b * 8)), f = b * 8 - i; return this.tab[i] + (this.tab[i+1] - this.tab[i]) * f; }
  beat(s){ if (s <= 0) return s * BPM / 60; let a = 0, z = this.tab.length - 1; while (z - a > 1) { const m = (a + z) >> 1; if (this.tab[m] <= s) a = m; else z = m; } return (a + (s - this.tab[a]) / (this.tab[z] - this.tab[a])) / 8; }
}

/* ---------- 3. what the conductor is asked to do ----------
   Points of the beat, as you see yourself in a mirror: 1 down, 2 in, 3 out, 4 up. First time through in two (down, up), then in four. */
const POINT = {1:[0, 1], 2:[-1, .25], 3:[1, .25], 4:[.06, -1]};
const DIR = {1:[0, 1], 2:[-1, 0], 3:[1, 0], 4:[0, -1]};
function makeCues(tm){
  const R = [], L = [];
  R.push({beat:-1, p:4, dir:[0, -1], kind:'up'});                                         // 起拍: the breath before the music
  for (let b = 0; b < LAST; b++) {
    const q = b % 4 + 1;
    if (b < 64) { if (q === 1) R.push({beat:b, p:1, dir:DIR[1], kind:'beat'}); else if (q === 3) R.push({beat:b, p:4, dir:DIR[4], kind:'beat'}); }
    else R.push({beat:b, p:q, dir:DIR[q], kind:'beat'});
  }
  R.push({beat:LAST, p:1, dir:DIR[1], kind:'last'});
  L.push({beat:32, end:40, kind:'swell', dir:-1}, {beat:40, end:48, kind:'swell', dir:1},
         {beat:64, kind:'enter', grp:'ww'}, {beat:80, kind:'enter', grp:'str'},
         {beat:96, end:104, kind:'swell', dir:-1}, {beat:104, end:112, kind:'swell', dir:1}, {beat:118, end:127, kind:'swell', dir:-1},
         {beat:128, kind:'enter', grp:'br'}, {beat:144, kind:'enter', grp:'br'},
         {beat:160, end:167, kind:'swell', dir:1}, {beat:168, end:176, kind:'swell', dir:-1}, {beat:176, kind:'enter', grp:'br'});
  for (const c of R) { c.hand = 'R'; c.t = tm.sec(c.beat); }
  for (const c of L) { c.hand = 'L'; c.t = tm.sec(c.beat); if (c.end) c.t2 = tm.sec(c.end); }
  return {R, L};
}

/* ---------- 4. was it a gesture, and was it in time? ----------
   Generous on purpose: any clear movement around the beat counts; right way and in time counts more. */
class Judge {
  constructor(){ this.s = {L:[], R:[]}; this.lag = .10; this.ref = {L:.12, R:.12}; this.errs = []; }
  feed(hand, t, vx, vy, dt){ const a = this.s[hand], o = a[a.length - 1];
    if (o && dt < .05) { const rx = vx, ry = vy; vx = (vx + o.rx) / 2; vy = (vy + o.ry) / 2; a.push({t, vx, vy, dt, rx, ry}); } else a.push({t, vx, vy, dt, rx:vx, ry:vy});   // the two readers, evened out
    while (a.length && t - a[0].t > 2.5) a.shift(); }
  travel(hand, t0, t1){ let s = 0; for (const p of this.s[hand]) if (p.t > t0 && p.t <= t1) s += Math.hypot(p.vx, p.vy) * p.dt; return s; }
  /** null = too early to say; otherwise {grade: 2 准 / 1 好 / 0 漏, size, err} */
  look(c, now){
    const early = .34, late = .24, lag = this.lag, a = this.s[c.hand].filter(p => p.t > c.t - early + lag && p.t <= c.t + late + lag);
    const D = c.dir && c.dir.length ? c.dir : null, need = this.ref[c.hand] * .38;
    let along = 0, all = 0, pk = 0, pi = -1;
    a.forEach((p, i) => { const s = Math.hypot(p.vx, p.vy), z = D ? p.vx * D[0] + p.vy * D[1] : s; all += s * p.dt; if (z > 0) along += z * p.dt; if (z > pk) { pk = z; pi = i; } });
    const ok = along >= need || all >= need * 1.25;
    let arrive = null; if (pi >= 0) for (let i = pi + 1; i < a.length; i++) { const p = a[i], z = D ? p.vx * D[0] + p.vy * D[1] : Math.hypot(p.vx, p.vy); if (z < pk * .4) { arrive = p.t; break; } }
    const over = now > c.t + late + lag;
    if (!ok) { if (!over) return null; if (all > .03) this.ref[c.hand] += (Math.max(.1, all * 2) - this.ref[c.hand]) * .15; return {grade:0, size:0, err:0}; }   // asked too much? ask less next time
    if (arrive === null && !over) return null;
    if (!over && now < c.t - .12 + lag) return null;                                       // let an early swing finish first
    const err = (arrive === null ? c.t + lag : arrive) - c.t - lag, straight = along / (all + 1e-6);
    const size = all / this.ref[c.hand];
    this.ref[c.hand] += (Math.min(.6, Math.max(.1, all)) - this.ref[c.hand]) * .06;       // gets to know how big this person beats
    if (arrive !== null && straight > .4) { this.errs.push(err + lag); if (this.errs.length > 14) this.errs.shift();   // and how late this camera is
      if (this.errs.length >= 4) { const m = [...this.errs].sort((x, y) => x - y)[this.errs.length >> 1]; this.lag += (Math.min(.32, Math.max(-.05, m)) - this.lag) * .3; } }
    return {grade:straight > .45 && Math.abs(err) < .14 ? 2 : 1, size, err};
  }
}
if (typeof module !== 'undefined') module.exports = {Motion, Eyes, Tempo, makeCues, Judge, POINT, DIR, BPM, LAST};
