/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang
   The rules. One sentence: when the ring closes, your light should be in the circle.
   A tap is timed by the moment the finger lands. A moving light is in the middle of the circle on the beat (准), only just in it or a moment off (好), or not there (漏).
   Nothing here is guessed and nothing adapts while you play. No DOM, so it can be tested on its own. */
export const CORE = .52;      // the middle of the circle, as a share of its radius
export const WINDOW = {touch:{good:.170, best:.065, slack:.035}, cam:{good:.250, best:.120, slack:.060}};      // seconds either side of the beat
/* Places on the pad, in pad units from its centre (x right, y down). R: the figure of the bar. L: the left column. */
export const PLACE = {1:[0, 1], 2:[-1, .12], 3:[1, .12], 4:[0, -1]};
const { LAST } = globalThis.UpbeatCore || {LAST:192};

export function makeNotes(tempo, level){
  const N = [], R = (beat, p, kind = 'hit') => N.push({side:'R', kind, beat, t:tempo.sec(beat), at:PLACE[p], p});
  R(-1, 4, 'up'); for (let b = 0; b < LAST; b++) { const q = b % 4 + 1, four = level === 'four' && b >= 64; if (four) R(b, q); else if (q === 1) R(b, 1); else if (q === 3) R(b, 4); } R(LAST, 1, 'last');
  const call = (beat, grp) => N.push({side:'L', kind:'call', beat, t:tempo.sec(beat), at:[0, -1], grp}), slide = (a, b, up) => N.push({side:'L', kind:'slide', beat:a, t:tempo.sec(a), t2:tempo.sec(b), at:[0, up ? .85 : -.85], to:[0, up ? -.85 : .85], up});
  slide(32, 38, true); slide(40, 46, false); call(64, 'ww'); slide(96, 102, true); slide(104, 110, false); slide(118, 126, true); call(128, 'br'); slide(160, 166, false); slide(168, 175, true); call(176, 'br');
  N.sort((a, b) => a.t - b.t); N.forEach((n, i) => { n.i = i; n.g = null; }); return N;
}

/** Pointers move, circles wait. xy are pixels; the caller says where each circle is and how big it is. */
export class Rules {
  constructor(notes, mode, geo){ this.N = notes; this.W = WINDOW[mode]; this.geo = geo; this.p = {}; this.first = 0; this.out = []; this.tap = mode === 'touch'; }
  /** a pointer was seen at (x, y) at song time t. down=false: it has been lifted */
  point(id, x, y, t, down = true){
    const o = this.p[id]; if (!down) { delete this.p[id]; for (let i = this.first; i < this.N.length && this.N[i].t - 3 < t; i++) { const v = this.N[i].v; if (v && v.id === id && v.open) { v.open = false; v.b = t; } } return; }
    const fresh = !o || t - o.t > .30; this.p[id] = {x, y, t}; const x0 = fresh ? x : o.x, y0 = fresh ? y : o.y, t0 = fresh ? t : o.t; let used = false;
    for (let i = this.first; i < this.N.length; i++) { const n = this.N[i]; if (n.t - 1.4 > t) break; if (n.g || n.kind === 'slide') continue; const c = this.geo(n), h = through(x0, y0, x, y, c.x, c.y, c.r), v = n.v;
      if (!h) { if (v && v.id === id && v.open) { v.open = false; v.b = t0; } continue; }
      const a = t0 + (t - t0) * h[0], b = t0 + (t - t0) * h[1], open = h[1] >= 1;
      if (this.tap && fresh && t >= n.t - this.W.good && !used) { used = true; const e = t - n.t; if (e <= this.W.good) { this.settle(n, Math.abs(e) <= this.W.best ? 2 : 1, e, t); continue; } }
      if (v && v.id === id && v.open) { v.b = b; v.open = open; } else if (!v || b >= v.b) n.v = {id, a, b, open, d:1e9, dt:a};
      const w = n.v, m = near(x0, y0, x, y, c.x, c.y); if (w.id === id && m.d < w.d) { w.d = m.d; w.dt = t0 + (t - t0) * m.f; }
      const k = through(x0, y0, x, y, c.x, c.y, c.r * CORE); if (k) { const ka = t0 + (t - t0) * k[0], kb = t0 + (t - t0) * k[1]; if (n.k && n.k.id === id && ka <= n.k.b + .001) n.k.b = kb; else if (!n.k || kb > n.k.b) n.k = {id, a:ka, b:kb}; n.k.open = k[1] >= 1; } else if (n.k && n.k.id === id) n.k.open = false;
      this.weigh(n, t); }
  }
  /** what the visit so far is worth; settles as soon as nothing better can still come */
  weigh(n, t){
    const v = n.v, k = n.k, W = this.W; if (!v || t < n.t) return; const S = W.slack, kend = k ? (k.open ? Math.max(k.b, t) : k.b) : -9, end = v.open ? Math.max(v.b, t) : v.b;
    if (k && k.a <= n.t + S && kend >= n.t - S) return this.settle(n, this.tap && n.t - v.a > 1.0 ? 1 : 2, 0, t);          // in the middle, on the beat
    if (t < n.t + S) return; if (v.a <= n.t + S && end >= n.t - S) return this.settle(n, 1, v.dt > n.t ? Math.max(.03, v.dt - n.t) : Math.min(-.03, v.dt - n.t), t);
    const e = v.a > n.t ? v.a - n.t : end - n.t; if (e < -W.good) { n.v = null; return; } if (e > W.good || (e < 0 && t < n.t - e)) return; this.settle(n, 1, e, t);
  }
  settle(n, g, err, t){ n.g = {grade:g, err, t}; this.out.push(n); }
  /** once a frame */
  tick(t){
    for (let i = this.first; i < this.N.length; i++) { const n = this.N[i]; if (n.t - this.W.good > t) break; if (n.g) { if (i === this.first) this.first++; continue; }
      if (n.kind === 'slide') { if (t < n.t) continue; const dt = Math.min(.1, Math.max(0, Math.min(t, n.t2) - (n.last || n.t))); n.last = Math.min(t, n.t2); const k = Math.min(1, (t - n.t) / (n.t2 - n.t)), c = this.geo(n, k); let on = false; for (const id in this.p) { const p = this.p[id]; if (t - p.t < .5 && Math.hypot(p.x - c.x, p.y - c.y) <= c.r * 1.7) on = true; } n.on = on; n.held = (n.held || 0) + (on ? dt : 0); if (t >= n.t2) { const h = n.held / (n.t2 - n.t); this.settle(n, h >= .70 ? 2 : h >= .35 ? 1 : 0, 0, t); } continue; }
      if (n.v) this.weigh(n, t); if (n.g) continue;
      if (t > n.t + this.W.good) this.settle(n, 0, 0, t); }
    const o = this.out; this.out = []; return o;
  }
}
function near(x0, y0, x1, y1, cx, cy){ const dx = x1 - x0, dy = y1 - y0, A = dx * dx + dy * dy, f = A < 1e-9 ? 1 : Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / A)); return {f, d:Math.hypot(x0 + dx * f - cx, y0 + dy * f - cy)}; }
/** which part of the way from one sighting to the next lies inside the circle: [from, to] in 0..1, or null. A fast hand cannot jump over it. */
function through(x0, y0, x1, y1, cx, cy, r){ const ax = x0 - cx, ay = y0 - cy, dx = x1 - x0, dy = y1 - y0, A = dx * dx + dy * dy, C = ax * ax + ay * ay - r * r; if (A < 1e-9) return C <= 0 ? [0, 1] : null; const B = ax * dx + ay * dy, D = B * B - A * C; if (D < 0) return null; const q = Math.sqrt(D), a = (-B - q) / A, b = (-B + q) / A; return b < 0 || a > 1 ? null : [Math.max(0, a), Math.min(1, b)]; }

/** eight taps with a click: how far this person on this phone sits from the beat. Only believed if they agree with each other. */
export function measure(errs){ if (errs.length < 5) return null; const s = [...errs].sort((a, b) => a - b), m = s[s.length >> 1], d = errs.map(e => Math.abs(e - m)).sort((a, b) => a - b)[errs.length >> 1]; return d < .07 ? Math.max(-.12, Math.min(.30, m)) : null; }
