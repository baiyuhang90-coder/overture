/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang
   The sound: every section in its own seat, in a hall with walls. */
const Tone = window.Tone, db = x => Math.pow(10, x / 20), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FILES = {
  violin:'A3 A4 A5 A6 C4 C5 C6 C7 E4 E5 E6 G3 G4 G5 G6', cello:'A2 A3 A4 As2 As3 As4 B2 B3 B4 C2 C3 C4 C5 Cs3 Cs4 D2 D3 D4 Ds2 Ds3 Ds4 E2 E3 E4 F2 F3 F4 Fs3 Fs4 G2 G3 G4 Gs2 Gs3 Gs4', contrabass:'A2 As1 B3 C2 Cs3 D2 E2 E3 Fs1 Fs2 G1 Gs2 Gs3',
  flute:'A4 A5 A6 C4 C5 C6 C7 E4 E5 E6', clarinet:'As3 As4 As5 D3 D4 D5 D6 F3 F4 F5 Fs6', 'french-horn':'A1 A3 C2 C4 D3 D5 Ds2 F3 F5 G2', trumpet:'A3 A5 As3 C3 C6 D5 Ds4 F3 F4 F5 G4', trombone:'As1 As2 As3 C3 C4 Cs2 Cs4 D3 D4 Ds2 Ds3 Ds4 F2 F3 F4 Gs2 Gs3'};
// samples, section, level dB, pan, how far back (reverb send dB), players layered, where the bar peaks
export const VOICE = {
  vln1:['violin', 'str', 2.5, -.55, -9, 3, .55], vln2:['violin', 'str', -2.0, -.20, -8, 3, .48], vla:['cello', 'str', -3.5, .18, -8, 2, .42], vc:['cello', 'str', -0.5, .48, -9, 2, .40], cb:['contrabass', 'str', -1.5, .62, -8, 1, .34],
  fl:['flute', 'ww', -7.0, -.10, -6, 1, .60], cl:['clarinet', 'ww', -7.5, .12, -6, 1, .50], hn:['french-horn', 'br', -5.0, -.34, -4, 1, .62], tpt:['trumpet', 'br', -4.5, .06, -5, 1, .45], tbn:['trombone', 'br', -2.0, .32, -5, 1, .50], timp:['timp', 'br', -3.0, -.06, -4, 1, .30]};
const LAYER = [[0, 0, .72], [.0032, .013, .52], [-.0036, .021, .48]];
export const GROUPS = ['str', 'ww', 'br'];

export class Band {
  constructor(){ this.sam = {}; this.ex = {}; this.gr = {}; this.log = null; }
  get ctx(){ return Tone.getContext().rawContext; }
  buffer(ch, sec, fill){ const c = Tone.getContext(), b = c.createBuffer(ch, Math.ceil(sec * c.sampleRate), c.sampleRate); for (let i = 0; i < ch; i++) fill(b.getChannelData(i), c.sampleRate, i); return b; }
  room(){                                       // first the walls answer, then the whole hall
    const taps = [[.013, .55], [.019, .48], [.027, .42], [.034, .36], [.043, .32], [.056, .26], [.071, .20]];
    return this.buffer(2, 2.9, (d, sr, ch) => { let s = 77 + ch * 31; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 * 2 - 1; let l1 = 0, l2 = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = rnd(), cut = .62 * Math.exp(-t * 1.5) + .05; l1 += (n - l1) * cut; l2 += (l1 - l2) * Math.min(1, cut * 1.6); d[i] = l2 * Math.exp(-t * 2.75) * Math.min(1, t / .055) * .34; } let e = 0; for (const v of d) e += v * v; const n = .84 / Math.sqrt(e); for (let i = 0; i < d.length; i++) d[i] *= n;      // the tail and the first walls together weigh one
      let q = 0; for (const [, g] of taps) q += g * g; for (const [t, g] of taps) { const k = Math.round((t * (1 + ch * .07) + ch * .0021) * sr), a = g / Math.sqrt(q) * .54; for (let j = 0; j < 22; j++) d[k + j] += a * .62 * rnd() * Math.exp(-j / 6); } });
  }
  kettle(f){ return this.buffer(1, 2.6, (d, sr) => { const M = [[1, 1, 1.5], [1.504, .62, 2.1], [1.98, .34, 2.8], [2.44, .20, 3.6], [2.89, .12, 4.6]]; let s = 5; for (let i = 0; i < d.length; i++) { const t = i / sr; let v = 0; for (const [r, a, k] of M) v += a * Math.sin(2 * Math.PI * f * r * (1 + .012 * Math.exp(-t * 30)) * t) * Math.exp(-t * k); s = (s * 16807) % 2147483647; v += (s / 1073741823 - 1) * .5 * Math.exp(-t * 95); d[i] = v * .42 * Math.min(1, t / .0015) * (1 - Math.max(0, (t - 2.3) / .3)); } }); }
  applause(){                                   // a hall full of hands, each at its own pace
    const L = 11, rs = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(99), C = []; for (let p = 0; p < 210; p++) C.push({rate:3.4 + rs() * 2.0, on:.15 + rs() * rs() * 1.6, pan:rs(), g:.25 + rs() * .75, f:900 + rs() * 1500, q:.9 + rs() * .8, off:7.4 + rs() * 3.2});
    const b = this.buffer(2, L, () => {}), A = b.getChannelData(0), B = b.getChannelData(1), sr = b.sampleRate; for (const c of C) { const w = 2 * Math.PI * c.f / sr, r = 1 - w / (2 * c.q), a1 = 2 * r * Math.cos(w), a2 = -r * r; for (let t = c.on; t < c.off; t += (1 / c.rate) * (.93 + rs() * .14)) { const i0 = Math.floor(t * sr), n = Math.floor(sr * .020), g = c.g * (.7 + rs() * .5) * .030 * Math.min(1, (c.off - t) / 1.5); let y1 = 0, y2 = 0; for (let j = 0; j < n && i0 + j < A.length; j++) { const x = (rs() * 2 - 1) * Math.exp(-j / (sr * .0032)), y = x + a1 * y1 + a2 * y2; y2 = y1; y1 = y; A[i0 + j] += y * g * (1 - c.pan * .8); B[i0 + j] += y * g * (.2 + c.pan * .8); } } } return b;
  }
  wire(){
    this.TR = Tone.getTransport(); const lim = this.lim = new Tone.Limiter(-1).toDestination(); this.bus = new Tone.Gain(db(-7)).connect(lim); this.tone = new Tone.Filter({type:'lowpass', frequency:16000, rolloff:-12, Q:.3}).connect(this.bus);
    this.beat = new Tone.Gain(1).connect(this.tone); this.rev = new Tone.Convolver({normalize:false}); this.rev.buffer = new Tone.ToneAudioBuffer(this.room()); this.rev.connect(this.beat);
    for (const g of GROUPS) this.gr[g] = new Tone.Gain(1).connect(this.beat); this.grr = {}; for (const g of GROUPS) this.grr[g] = new Tone.Gain(1).connect(this.rev);
    for (const v in VOICE) { const [, g, , pan, send] = VOICE[v], e = this.ex[v] = new Tone.Gain(1), p = new Tone.Panner(pan); e.connect(p); p.connect(this.gr[g]); const s = new Tone.Gain(db(send)); p.connect(s); s.connect(this.grr[g]); }
    this.hands = new Tone.Gain(0).connect(lim);
  }
  async load(on){
    this.wire(); const F = Object.keys(FILES); let done = 0, total = F.reduce((s, f) => s + FILES[f].split(' ').length, 0); const B = {};
    await Promise.all(F.map(async f => { B[f] = {}; await Promise.all(FILES[f].split(' ').map(async n => { const r = await fetch(`s/${f}/${n}.mp3`); if (!r.ok) throw new Error('有一件乐器没有加载出来'); B[f][n.replace('s', '#')] = await Tone.getContext().rawContext.decodeAudioData(await r.arrayBuffer()); on(++done / total); })); }));
    B.timp = {D2:this.kettle(73.4), A1:this.kettle(55)};
    for (const v in VOICE) this.sam[v] = new Tone.Sampler({urls:B[VOICE[v][0]], attack:v === 'timp' ? .001 : .035, release:v === 'timp' ? 1.4 : .75}).connect(this.ex[v]);
    this.clap = this.applause(); this.score = await (await fetch('score.json?v=2')).json();
  }
  /** every bar breathes; each voice peaks at its own moment, inside the four-bar phrase */
  arc(v, beat){ const bar = Math.floor(beat / 4), x = (beat % 4) / 4, pk = clamp(VOICE[v][6] + .1 * Math.sin(bar * 2.1 + v.length), .2, .8), a = x < pk ? x / pk : (1 - x) / (1 - pk), p = (beat % 16) / 16; return -3 + 2.6 * Math.sin(a * Math.PI / 2) + 1.7 * Math.sin(Math.PI * clamp(p * 1.08, 0, 1)); }
  compose(tempo, LEAD, LAST){
    const ev = this.score.events.map(e => ({time:LEAD + tempo.sec(e[0]), d:Math.max(.12, (tempo.sec(e[0] + e[1]) - tempo.sec(e[0])) * .985), v:e[2], m:e[3], vel:e[4], last:e[0] >= LAST}));
    new Tone.Part((time, n) => { const [, , lv, , , lay] = VOICE[n.v], f = Tone.Frequency(n.m, 'midi').toFrequency(), g = Math.min(1, n.vel * db(lv) * 1.15); for (let i = 0; i < lay; i++) { const [cent, late, k] = LAYER[i], a = [f * (1 + cent), time + late]; if (n.last && n.v !== 'timp') this.sam[n.v].triggerAttack(a[0], a[1], g * (lay > 1 ? k : 1)); else this.sam[n.v].triggerAttackRelease(a[0], n.d, a[1], g * (lay > 1 ? k : 1)); } }, ev).start(0);
    const arcs = []; for (let b = 0; b < LAST; b += .5) arcs.push({time:LEAD + tempo.sec(b), b, len:tempo.sec(b + .5) - tempo.sec(b)}); new Tone.Part((time, a) => { for (const v in this.ex) this.ex[v].gain.linearRampToValueAtTime(db(this.arc(v, a.b + .5)), time + a.len); }, arcs).start(0);
  }
  /** the browser's own audio clock: only this one knows how long the loudspeaker takes */
  get raw(){ const c = this.ctx; return c._nativeAudioContext || c._nativeContext || c; }
  play(at){ this.TR.stop(); this.TR.seconds = 0; this.quiet(); this.TR.start(at); this.t0 = at; }
  quiet(){ for (const v in this.sam) this.sam[v].releaseAll(); }
  stop(){ this.TR.stop(); this.quiet(); }
  /** a beat you caught leans in the sound as well; `at` is on the audio clock */
  lean(at, k){ const g = this.beat.gain, t = Math.max(this.ctx.currentTime + .004, at); g.cancelScheduledValues(t); g.setTargetAtTime(db(2.4 * k), t, .018); g.setTargetAtTime(1, t + .11, .16); }
  mix(o){ for (const g of GROUPS) { this.gr[g].gain.rampTo(db(o[g]), .07); this.grr[g].gain.rampTo(db(o[g] + (o[g] < -20 ? -20 : 0)), .07); } this.bus.gain.rampTo(db(o.bus), .08); this.tone.frequency.rampTo(o.lp, .1); }
  /** a wooden click, for finding the beat */
  click(at, soft){ const c = this.raw, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(soft ? 880 : 1320, at); o.frequency.exponentialRampToValueAtTime(soft ? 520 : 700, at + .05); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(soft ? .22 : .5, at + .002); g.gain.exponentialRampToValueAtTime(.0001, at + .11); o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + .13); }
  bravo(){ const s = this.ctx.createBufferSource(); const n = new Tone.ToneBufferSource({url:new Tone.ToneAudioBuffer(this.clap)}).connect(this.hands); this.hands.gain.cancelScheduledValues(0); this.hands.gain.value = .0001; this.hands.gain.rampTo(.9, .9); n.start(); this.cn = n; }
  hush(){ if (this.cn) { this.hands.gain.rampTo(0, .6); const n = this.cn; this.cn = null; setTimeout(() => { try { n.stop(); } catch (e) {} }, 900); } }
}
