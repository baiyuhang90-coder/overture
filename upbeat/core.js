/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang
   the tempo map and what the conductor is asked to do. No DOM in here, so it can be tested on its own. */
'use strict';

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

const UpbeatCore = {Tempo, makeCues, POINT, DIR, BPM, LAST};
if (typeof module !== 'undefined') module.exports = UpbeatCore; if (typeof window !== 'undefined') window.UpbeatCore = UpbeatCore;
