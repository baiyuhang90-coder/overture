/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang
   The Ripple Hall: the room, the orchestra that really plays, the conductor who is you, and the light. */
import * as T from './lib/three/three.js';
import * as G from './shaders.js?v=6';

const V3 = T.Vector3, PI = Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, f) => a + (b - a) * f, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const VOICES = ['vln1', 'vln2', 'vla', 'vc', 'cb', 'fl', 'cl', 'hn', 'tpt', 'tbn', 'timp', 'maestro'];
const VI = Object.fromEntries(VOICES.map((v, i) => [v, i]));
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);

/* ---------- where everybody sits: arcs around the podium ---------- */
function seating(){
  const P = [], D = PI / 180, arc = (voice, r, a0, a1, n, h, body, inst) => { for (let i = 0; i < n; i++) { const a = (n === 1 ? (a0 + a1) / 2 : a0 + (a1 - a0) * i / (n - 1)) * D; P.push({voice, inst, h, x:r * Math.cos(a), z:-r * Math.sin(a), body:body[Math.floor(rnd() * body.length)]}); } };
  const A = ['m1', 'm2', 'f1', 'f2'], C = ['c1', 'c2'];
  arc('vln1', 2.75, 172, 148, 2, 0, A, 'violin'); arc('vln2', 2.75, 122, 101, 2, 0, A, 'violin'); arc('vla', 2.75, 79, 58, 2, 0, A, 'viola'); arc('vc', 2.75, 34, 9, 2, 0, C, 'cello');
  arc('vln1', 4.05, 176, 143, 3, 0, A, 'violin'); arc('vln2', 4.05, 125, 97, 3, 0, A, 'violin'); arc('vla', 4.05, 83, 58, 3, 0, A, 'viola'); arc('vc', 4.05, 40, 5, 3, 0, C, 'cello');
  arc('vln1', 5.35, 178, 140, 4, 0, A, 'violin'); arc('vln2', 5.35, 127, 95, 4, 0, A, 'violin'); arc('vla', 5.35, 85, 60, 3, 0, A, 'viola'); arc('vc', 5.35, 45, 12, 4, 0, C, 'cello');
  arc('cb', 6.95, 34, 8, 4, 0, ['st'], 'bass');
  arc('fl', 6.75, 106, 93.5, 2, .22, A, 'flute'); arc('cl', 6.75, 84, 71, 2, .22, A, 'clarinet');
  arc('hn', 8.05, 126, 104, 4, .46, A, 'horn'); arc('tpt', 8.05, 91, 82.5, 2, .46, A, 'trumpet'); arc('tbn', 8.05, 71, 52, 3, .46, A, 'trombone');
  arc('timp', 9.25, 97, 97, 1, .72, ['st'], 'timpani');
  for (const p of P) { p.yaw = Math.atan2(-p.x, .35 - p.z) + (rnd() - .5) * .10; p.skin = rnd() ** 1.7; p.hair = rnd() ** 3; p.ph = rnd() * 6.28; p.k = .85 + rnd() * .3; p.lag = (rnd() - .5) * .03; p.up = rnd(); p.f = p.body[0] === 'f' || p.body === 'c2'; }
  return P;
}

/* ---------- small frame helpers ---------- */
const _x = new V3(), _y = new V3(), _z = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _m = new T.Matrix4(), _n = new T.Matrix4(), _q = new T.Quaternion();
/** a frame from its Y axis (along) and Z axis (out) */
const frameYZ = (o, y, z) => { _y.set(...y).normalize(); _z.set(...z); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z); return new T.Matrix4().makeBasis(_x, _y, _z).setPosition(...o); };
const frameZY = (o, z, y) => { _z.set(...z).normalize(); _y.set(...y); _y.addScaledVector(_z, -_y.dot(_z)).normalize(); _x.crossVectors(_y, _z); return new T.Matrix4().makeBasis(_x, _y, _z).setPosition(...o); };
class Pose { constructor(m){ this.p = new V3(); this.q = new T.Quaternion(); m.decompose(this.p, this.q, _a); } }
const _pp = new V3(), _pq = new T.Quaternion(), ONE = new V3(1, 1, 1);
const blend = (A, B, f, out) => { _pp.lerpVectors(A.p, B.p, f); _pq.slerpQuaternions(A.q, B.q, f); return out.compose(_pp, _pq, ONE); };

/* How each instrument is held: [resting, playing]. The player's own frame: he looks along +Z, his left is +X. */
const HOLD = {
  violin:[frameYZ([.150, .555, .30], [-.06, 1, -.10], [-.35, .05, 1]), frameYZ([.055, 1.190, .045], [.60, .02, .80], [-.32, .94, .10])],
  viola:[frameYZ([.150, .555, .30], [-.06, 1, -.10], [-.35, .05, 1]), frameYZ([.055, 1.185, .045], [.62, -.01, .78], [-.30, .94, .10])],
  cello:[frameYZ([.02, .315, .46], [.085, .885, -.36], [-.06, .30, 1]), frameYZ([.02, .315, .46], [.085, .885, -.36], [-.06, .30, 1])],
  bass:[frameYZ([.10, .17, .42], [.06, .97, -.20], [-.25, .18, 1]), frameYZ([.10, .17, .42], [.06, .97, -.20], [-.25, .18, 1])],
  flute:[frameYZ([-.16, .64, .24], [0, .97, .1], [.3, 0, 1]), frameYZ([-.004, 1.338, .108], [-.08, .99, .05], [-.12, .05, -1])],
  clarinet:[frameZY([.05, 1.02, .26], [0, -1, .10], [0, .1, 1]), frameZY([0, 1.328, .102], [0, -.80, .60], [0, .60, .80])],
  trumpet:[frameZY([-.10, .70, .30], [-.05, .98, .10], [0, 0, -1]), frameZY([0, 1.335, .108], [0, -.10, 1], [0, 1, .10])],
  trombone:[frameZY([-.05, .62, .30], [.05, .75, .60], [-.2, .6, -.7]), frameZY([0, 1.335, .108], [-.04, -.16, 1], [-.1, 1, .16])],
  horn:[frameYZ([-.05, .74, .30], [0, 1, .1], [-.3, 0, 1]), frameYZ([.055, 1.10, .245], [.05, .97, -.18], [-.42, .16, .90])],
};
for (const k in HOLD) HOLD[k] = HOLD[k].map(m => new Pose(m));
const BOWED = {violin:{c:.182, z:.0655, L:.74, bow:'bow', tilt:.10}, viola:{c:.208, z:.073, L:.74, bow:'bow', tilt:.10}, cello:{c:.385, z:.152, L:.71, bow:'bowc', tilt:.06}, bass:{c:.56, z:.245, L:.71, bow:'bowc', tilt:.05}};
const DRUM = {38:1, 33:0, 45:2, 40:2};
const DRUMP = [[-.88, .81, .34], [-.33, .81, .62], [.33, .81, .62], [.86, .81, .34]];

export class Hall {
  constructor(canvas){
    this.gl = new T.WebGLRenderer({canvas, antialias:false, powerPreference:'high-performance', alpha:false}); this.gl.outputColorSpace = T.LinearSRGBColorSpace; this.gl.toneMapping = T.NoToneMapping; this.gl.autoClear = false; this.gl.info.autoReset = false;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(60, 1, .08, 90); this.q = 3; this.W = 1; this.H = 1; this.t = 0;
    this.look = {eye:new V3(0, 9, 20), at:new V3(0, 3, -6), fov:50}; this.shake = new V3();
    this.S = {song:-99, ready:0, house:.8, stage:.25, led:.35, lamp:.6, lit:new Float32Array(12).fill(.6), waves:[], rise:0, dark:1, exp:1, maestro:null, beams:new Float32Array(6)};
    this.fps = 60; this.slow = 0;
  }
  async load(on){
    const base = new URL('./hall3d/', import.meta.url).href, V = '?v=6';
    const [J, buf] = await Promise.all([fetch(base + 'hall.json' + V).then(r => r.json()), grab(base + 'hall.bin' + V, on)]);
    const env = await new Promise(res => new T.TextureLoader().load(base + 'env.png' + V, t => { t.flipY = false; t.colorSpace = T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; res(t); }, undefined, () => res(null)));
    this.J = J; this.buf = buf;
    const u = this.U = {uCam:{value:new V3()}, uHouse:{value:1}, uStage:{value:1}, uLed:{value:1}, uTime:{value:0}, uWave:{value:Array.from({length:5}, () => new T.Vector4(-9, 0, .1, 0))}, uEnv:{value:env}, uEnvOn:{value:env ? 1 : 0},
      uShadow:{value:null}, uShadowM:{value:new T.Matrix4()}, uShadowOn:{value:1}, uLit:{value:new Float32Array(12)}, uGlow:{value:new Float32Array(12)}, uStandLamp:{value:1}, uFade:{value:1}, uPx:{value:1000}, uBeam:{value:Array.from({length:6}, () => new T.Vector4())}, uBeamI:{value:new Float32Array(6)}};
    this.buildShadow(); this.buildHall(); this.buildOrchestra(); this.buildAudience(); this.buildAir(); this.buildLens();
  }
  mat(vs, fs, uni = {}, o = {}){ return new T.ShaderMaterial({vertexShader:vs, fragmentShader:fs, uniforms:Object.assign({}, this.U, uni), side:T.DoubleSide, ...o}); }
  attr(geo, M, extra){ const b = this.buf, n = M.n, set = (k, A, o, norm) => geo.setAttribute(k, new T.BufferAttribute(new A(b, o, n * 4), 4, norm)); set('aP', Int16Array, M.p, true); set('aN', Int8Array, M.nr, true); set('aC', Uint8Array, M.col, true); if (M.x !== undefined) set('aX', Uint8Array, M.x, true); if (M.b !== undefined) set('aB', Uint16Array, M.b, true); }

  buildShadow(){
    const rt = this.sRT = new T.WebGLRenderTarget(1536, 1536); rt.depthTexture = new T.DepthTexture(1536, 1536, T.UnsignedIntType); rt.depthTexture.format = T.DepthFormat; rt.depthTexture.compareFunction = T.LessEqualCompare; rt.depthTexture.minFilter = rt.depthTexture.magFilter = T.LinearFilter;
    this.sCam = new T.PerspectiveCamera(66, 1, 4, 22); this.sCam.position.set(1.0, 12.6, 1.2); this.sCam.lookAt(0, 0, -4.4); this.sCam.updateMatrixWorld(); this.sCam.updateProjectionMatrix();
    this.U.uShadow.value = rt.depthTexture; this.U.uShadowM.value.multiplyMatrices(this.sCam.projectionMatrix, this.sCam.matrixWorldInverse);
    this.sMat = new T.ShaderMaterial({uniforms:{uC:{value:new V3()}, uS:{value:1}}, vertexShader:'attribute vec4 aP; uniform vec3 uC; uniform float uS; void main(){ gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(aP.xyz*uS+uC,1.); }', fragmentShader:'void main(){ gl_FragColor=vec4(1.); }', side:T.DoubleSide, colorWrite:false});
  }
  buildHall(){
    const h = this.J.hallv, geo = new T.BufferGeometry(); this.attr(geo, h); geo.setAttribute('position', geo.attributes.aP); const seq = (n, s, closed) => { const a = []; for (let i = 0; i < n; i += s) a.push(i); if (!closed && a[a.length - 1] !== n - 1) a.push(n - 1); if (closed) a.push(0); return a; };      // big calm surfaces do not need every point
    const lists = this.J.hall.map(p => { const calm = p.kind === 6 || p.kind === 3 || p.kind === 4 || p.kind === 5; return [p.o, p.m, seq(p.n, calm ? 2 : 1, p.closed), seq(p.m, p.kind === 6 ? 3 : 1, false)]; }); let n = 0; for (const [, , A, B] of lists) n += (A.length - 1) * (B.length - 1) * 6;
    const I = new Uint32Array(n); let k = 0; for (const [o, m, A, B] of lists) for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) { const a = o + A[i] * m, b = o + A[i + 1] * m, c = B[j], d = B[j + 1]; I[k++] = a + c; I[k++] = b + c; I[k++] = b + d; I[k++] = a + c; I[k++] = b + d; I[k++] = a + d; }
    geo.setIndex(new T.BufferAttribute(I, 1)); this.uHall = {uC:{value:new V3(...h.c)}, uS:{value:h.s}, uScale:{value:new V3(h.scale.A, h.scale.B, h.scale.C)}, uMirror:{value:null}, uMirrorOn:{value:0}, uRes:{value:new T.Vector2(1, 1)}};
    const m = this.hall = new T.Mesh(geo, this.mat(G.hallVert, G.hallFrag, this.uHall)); m.frustumCulled = false; m.renderOrder = 2; this.scene.add(m);
    const P = [], U = [], X = []; for (const l of this.J.led) { const o = P.length / 3, a = new Float32Array(this.buf, l.p, l.n * 6), u = new Float32Array(this.buf, l.u, l.n * 2); P.push(...a); U.push(...u); for (let i = 0; i < (l.open ? l.n - 1 : l.n); i++) { const a0 = o + i * 2, b0 = o + ((i + 1) % l.n) * 2; X.push(a0, b0, b0 + 1, a0, b0 + 1, a0 + 1); } }
    const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g2.setAttribute('aU', new T.BufferAttribute(new Float32Array(U), 1)); g2.setIndex(X); const led = this.leds = new T.Mesh(g2, this.mat(G.ledVert, G.ledFrag)); led.frustumCulled = false; this.scene.add(led);
  }
  inst(name, list, o = {}){          // one shape, many people: list of {v: voice, skin, hair, root:[x,y,z,yaw]}
    const M = this.J.mesh[name], geo = new T.BufferGeometry(); this.attr(geo, M); geo.setAttribute('position', geo.attributes.aP); geo.setIndex(new T.BufferAttribute(new Uint16Array(this.buf, M.i, M.t), 1)); const n = list.length;
    const I = new Float32Array(n * 4), R = new Float32Array(n * 4), S = new Float32Array(n * 2); list.forEach((p, i) => { I.set([VI[p.voice], p.skin === undefined ? .15 : p.skin, p.hair || 0, o.glow === undefined ? 1 : o.glow], i * 4); R.set([p.x, p.h, p.z, p.yaw], i * 4); });
    geo.setAttribute('aI', new T.InstancedBufferAttribute(I, 4)); geo.setAttribute('aRoot', new T.InstancedBufferAttribute(R, 4)); const sw = new T.InstancedBufferAttribute(S, 2); if (o.bend !== undefined) sw.setUsage(T.DynamicDrawUsage); geo.setAttribute('aSway', sw);
    const m = new T.InstancedMesh(geo, this.mat(G.dynVert, G.dynFrag, {uC:{value:new V3(...M.c)}, uS:{value:M.s}, uBend:{value:o.bend === undefined ? 0 : 1 + o.bend}, uDy:{value:o.bend || 0}}), n); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.userData = {uC:new V3(...M.c), uS:M.s, sway:sw}; this.scene.add(m); this.dyn.push(m); return m;
  }
  buildOrchestra(){
    this.dyn = []; const P = this.players = seating(), by = (f) => P.filter(f); this.sets = [];
    for (const p of P) { p.root = new T.Matrix4().makeRotationY(p.yaw).setPosition(p.x, p.h, p.z); p.play = p.inst === 'timpani' ? 1 : 0; p.sw = [0, 0]; p.M = new T.Matrix4(); p.I = new T.Matrix4(); p.shoulder = p.f ? .172 : .190; p.dy = p.body === 'st' ? .33 : 0; }
    for (const b of ['m1', 'm2', 'f1', 'f2', 'c1', 'c2', 'st']) { const l = by(p => p.body === b); if (!l.length) continue; const m = this.inst(b, l, {bend:b === 'st' ? .33 : 0}); l.forEach((p, i) => { p.bodyM = m; p.bodyI = i; m.setMatrixAt(i, p.root); }); }
    const holder = {violin:'violin', viola:'viola', cello:'cello', bass:'bass', flute:'flute', clarinet:'clarinet', horn:'horn', trumpet:'trumpet', trombone:'trombone', timpani:'timpani'};
    for (const k in holder) { const l = by(p => p.inst === k), m = this.inst(k, l, {glow:1}); l.forEach((p, i) => { p.im = m; p.ii = i; if (k === 'timpani') m.setMatrixAt(i, p.root); }); }
    for (const b of ['bow', 'bowc']) { const l = by(p => BOWED[p.inst] && BOWED[p.inst].bow === b), m = this.inst(b, l); l.forEach((p, i) => { p.bm = m; p.bi = i; }); }
    const tb = by(p => p.inst === 'trombone'), sl = this.inst('slide', tb); tb.forEach((p, i) => { p.sm = sl; p.si = i; });
    const tm = by(p => p.inst === 'timpani')[0], ml = this.inst('mallet', [tm, tm]); tm.ml = ml;
    const seated = by(p => p.body !== 'st'), ch = this.inst('chair', seated, {glow:0}); this.dull = [ch]; seated.forEach((p, i) => ch.setMatrixAt(i, p.root));
    const st = by(p => p.inst !== 'timpani'), sd = this.inst('stand', st, {glow:0}), sh = this.inst('sheets', st, {glow:.6}); st.forEach((p, i) => { _m.makeTranslation(p.inst === 'cello' ? -.12 : p.inst === 'bass' ? -.42 : 0, p.body === 'st' ? .10 : -.10, p.inst === 'cello' ? 1.02 : p.inst === 'trombone' ? 1.12 : .86).premultiply(p.root); sd.setMatrixAt(i, _m); sh.setMatrixAt(i, _m); });
    // you
    const Y = this.me = {voice:'maestro', x:0, z:.10, h:.26, yaw:PI, skin:.12, hair:.03, inst:'baton', dy:.33, shoulder:.192, sw:[0, 0], M:new T.Matrix4()}; Y.root = new T.Matrix4().makeRotationY(PI).setPosition(0, .26, .10); Y.bodyM = this.inst('maestro', [Y], {bend:.33}); Y.bodyI = 0; Y.bodyM.setMatrixAt(0, Y.root); this.batonM = this.inst('baton', [Y]);
    const arms = [...P, Y]; this.up = this.inst('upper', [...arms, ...arms]); this.fo = this.inst('fore', [...arms, ...arms]); this.hL = this.inst('handL', arms); this.hR = this.inst('handR', arms); arms.forEach((p, i) => { p.ai = i; }); this.nA = arms.length;
    this.tip = new V3(); this.handR = new V3(); this.handL = new V3(); this.mR = new V3(-.24, 1.05, .16); this.mL = new V3(.24, 1.05, .16);
  }
  buildAudience(){
    const A = this.J.aud, d = new Float32Array(this.buf, A.p, A.n * 5), S = {}; for (let i = 0; i < A.n; i++) { const o = i * 5, sec = Math.floor(((d[o + 4] / (2 * PI)) % 1) * 12), near = d[o + 2] > 0 && Math.hypot(d[o], d[o + 2] + 4.4) < 15.5, t = ((i * 7) % 5 < 3 ? 'aud1' : 'aud2') + (near ? '' : 'l'), k = t + sec; (S[k] = S[k] || {t, l:[]}).l.push(d.subarray(o, o + 5)); }
    this.aud = []; const uR = this.uRise = {value:0};
    for (const k in S) { const M = this.J.mesh[S[k].t], l = S[k].l, geo = new T.InstancedBufferGeometry(); this.attr(geo, M); geo.setAttribute('position', geo.attributes.aP); geo.setIndex(new T.BufferAttribute(new Uint16Array(this.buf, M.i, M.t), 1)); geo.instanceCount = l.length; const s = new Float32Array(l.length * 4), r = new Float32Array(l.length), c = new V3(); l.forEach((q, i) => { s.set([q[0], q[1], q[2], q[3]], i * 4); r[i] = rnd(); c.add(_a.set(q[0], q[1], q[2])); }); c.multiplyScalar(1 / l.length); let R = 0; l.forEach(q => { R = Math.max(R, _a.set(q[0], q[1], q[2]).distanceTo(c)); });
      geo.setAttribute('aSeat', new T.InstancedBufferAttribute(s, 4)); geo.setAttribute('aRnd', new T.InstancedBufferAttribute(r, 1)); geo.boundingSphere = new T.Sphere(c, R + 1.5); const m = new T.Mesh(geo, this.mat(G.audVert, G.audFrag, {uC:{value:new V3(...M.c)}, uS:{value:M.s}, uRise:uR})); this.scene.add(m); this.aud.push(m); }
  }
  buildAir(){
    const add = {blending:T.CustomBlending, blendSrc:T.OneFactor, blendDst:T.OneFactor, transparent:true, depthWrite:false};
    this.air = []; const B = this.beamAt = [[-4.2, -2.4, 2.5], [-1.3, -4.6, 2.0], [1.5, -4.4, 1.9], [4.2, -2.6, 2.5], [0, -6.8, 1.8], [-.2, -8.7, 2.9]];   // vln1, vln2, vla, vc+cb, winds, brass
    B.forEach(([x, z, r], i) => { this.U.uBeam.value[i].set(x, z, r, 0); const n = 40, m = 10, P = [], N = [], h = [], I = [], ax = x * .55, az = z * .62 - .6, ay = 11.2; for (let a = 0; a < n; a++) for (let j = 0; j < m; j++) { const t = j / (m - 1), rr = .10 + (r - .10) * t, A = a / n * 2 * PI; P.push(mix(ax, x, t) + Math.cos(A) * rr, ay * (1 - t) + .02, mix(az, z, t) + Math.sin(A) * rr); N.push(Math.cos(A), .2, Math.sin(A)); h.push(t); if (j < m - 1) { const p = a * m + j, q = ((a + 1) % n) * m + j; I.push(p, q, q + 1, p, q + 1, p + 1); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aH', new T.BufferAttribute(new Float32Array(h), 1)); g.setIndex(I); const o = new T.Mesh(g, this.mat(G.beamVert, G.beamFrag, {uI:{value:0}}, add)); o.frustumCulled = false; o.renderOrder = 8; this.scene.add(o); this.air.push(o); });
    const pts = (n, f, vs, fs) => { const P = new Float32Array(n * 3), R = new Float32Array(n); for (let i = 0; i < n; i++) { P.set(f(i), i * 3); R[i] = rnd(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aR', new T.BufferAttribute(R, 1)); const o = new T.Points(g, this.mat(vs, fs, {}, add)); o.frustumCulled = false; o.renderOrder = 9; this.scene.add(o); return o; };
    this.dust = pts(420, () => [(rnd() - .5) * 13, .4 + rnd() * 7.5, 1.5 - rnd() * 12], G.dustVert, G.dustFrag);
    this.bulbs = pts(230, i => { const a = i * 2.39996, r = 3 + Math.sqrt(i / 230) * 21, x = Math.cos(a) * r, z = Math.sin(a) * r + 5; return [x * .82, 13.2 + 1.7 * Math.sin(r * .55 + a * .3) + (r < 13 ? 2 : 0) - r * .05, z]; }, G.bulbVert, G.bulbFrag);
  }
  buildLens(){
    const q = this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(q); this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = (f, u) => new T.ShaderMaterial({vertexShader:G.quadVert, fragmentShader:f, uniforms:u, depthTest:false, depthWrite:false, blending:T.NoBlending});
    this.mDown = m(G.downFrag, {tA:{value:null}, uPx:{value:new T.Vector2()}, uT:{value:0}}); this.mUp = m(G.upFrag, {tA:{value:null}, tB:{value:null}, uPx:{value:new T.Vector2()}, uM:{value:.85}}); this.mLens = m(G.lensFrag, {tA:{value:null}, tB:{value:null}, uExp:{value:1}, uTime:this.U.uTime, uVig:{value:.55}, uDark:{value:1}, uAsp:{value:new T.Vector2(1, 1)}});
  }
  resize(W, H){ this.W = W; this.H = H; this.setQ(this.q); }
  setQ(q){
    this.q = clamp(q, 0, 3); const cap = [.8, 1.1, 1.4, 1.75][this.q], D = Math.min(devicePixelRatio || 1, cap), w = Math.max(2, Math.round(this.W * D)), h = Math.max(2, Math.round(this.H * D)); this.gl.setPixelRatio(D); this.gl.setSize(this.W, this.H, false); this.w = w; this.h = h;
    for (const r of [this.rt, this.mirror, ...(this.bl || []), ...(this.bu || [])]) if (r) r.dispose(); const o = {type:T.HalfFloatType, minFilter:T.LinearFilter, magFilter:T.LinearFilter};
    this.rt = new T.WebGLRenderTarget(w, h, {...o, samples:this.q >= 1 ? 4 : 0}); this.mirror = this.q >= 2 ? new T.WebGLRenderTarget(w >> 1, h >> 1, {...o, generateMipmaps:true, minFilter:T.LinearMipmapLinearFilter}) : null;
    this.bl = []; this.bu = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && a > 6 && b > 6; i++, a >>= 1, b >>= 1) { this.bl.push(new T.WebGLRenderTarget(a, b, {...o, depthBuffer:false})); this.bu.push(new T.WebGLRenderTarget(a, b, {...o, depthBuffer:false})); }
    if (this.uHall) { this.uHall.uMirror.value = this.mirror ? this.mirror.texture : null; this.uHall.uMirrorOn.value = this.mirror ? 1 : 0; this.uHall.uRes.value.set(w, h); }
    this.cam.aspect = this.W / this.H; if (this.U) this.U.uPx.value = h;
  }

  /* ---------- playing ---------- */
  score(events, sec){                // events: [beat, beats, voice, midi, vel] ; sec: beats -> seconds
    const N = this.notes = {}; for (const v of VOICES) N[v] = []; for (const e of events) N[e[2]].push({a:sec(e[0]), b:sec(e[0] + e[1]), m:e[3], v:e[4], bt:e[0], d:e[1]});
    this.strokes = {}; for (const v of VOICES) { N[v].sort((p, q) => p.a - q.a); const s = []; let dir = 1, last = null; for (const n of N[v]) { if (last && Math.abs(n.a - last.a) < .01) continue; if (last && last.beats + n.d <= 1.01 && n.d < 1 && Math.floor(n.bt / 2) === Math.floor(last.bt / 2) && Math.abs(n.a - last.b) < .05) { last.b = n.b; last.beats += n.d; continue; } last = {a:n.a, b:n.b, dir, v:n.v, bt:n.bt, beats:n.d}; dir = -dir; if (Math.abs(n.bt % 4) < .01) { last.dir = 1; dir = -1; } s.push(last); } this.strokes[v] = s; }
    this.ix = {}; for (const v of VOICES) this.ix[v] = 0;
  }
  at(v, t){ const s = this.strokes[v]; let i = this.ix[v]; if (i >= s.length || (i > 0 && s[i].a > t)) i = 0; while (i < s.length - 1 && s[i + 1].a <= t) i++; this.ix[v] = i; return i; }

  arm(p, left, W, Zd, Yd, pole){     // W: wrist in the player's bent frame, Zd: fingers, Yd: back of the hand
    const s = left ? 1 : -1, S = _a.set(s * p.shoulder, 1.128 + p.dy, -.052), L1 = .285, L2 = .240, i = p.ai + (left ? 0 : this.nA); _b.subVectors(W, S); let d = _b.length(), k = 1; if (d > (L1 + L2) * .995) k = d / ((L1 + L2) * .995); const a1 = L1 * k, a2 = L2 * k; d = Math.max(d, .12); _b.normalize();
    const c = (a1 * a1 + d * d - a2 * a2) / (2 * a1 * d), h = a1 * Math.sqrt(Math.max(0, 1 - c * c)); _c.copy(pole).addScaledVector(_b, -pole.dot(_b)).normalize(); _d.copy(S).addScaledVector(_b, a1 * c).addScaledVector(_c, h);      // elbow
    const seg = (A, B, mesh, len) => { _z.subVectors(B, A); const l = _z.length(); _z.divideScalar(l); _x.crossVectors(_c, _z); if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x); _m.makeBasis(_x, _y, _z.multiplyScalar(l / len)).setPosition(A).premultiply(p.M); mesh.setMatrixAt(i, _m); };
    seg(S, _d, this.up, .285); seg(_d, W, this.fo, .236); _z.copy(Zd).normalize(); _y.copy(Yd).addScaledVector(_z, -Yd.dot(_z)).normalize(); _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z).setPosition(W).premultiply(p.M); (left ? this.hL : this.hR).setMatrixAt(p.ai, _m);
  }
  bend(p, a, b){ p.sw[0] = a; p.sw[1] = b; const y0 = .5 + p.dy; _m.makeRotationZ(b); _n.makeRotationX(a); p.M.copy(p.root).multiply(_x4.makeTranslation(0, y0, 0)).multiply(_m).multiply(_n).multiply(_x4.makeTranslation(0, -y0, 0)); if (p.bodyM) { const s = p.bodyM.userData.sway.array; s[p.bodyI * 2] = a; s[p.bodyI * 2 + 1] = b; } }

  animate(dt){
    const S = this.S, t = S.song, beat = S.beat || 0, W = this._w || (this._w = [0, 1, 2, 3, 4, 5].map(() => new V3())), grip = W[0], zd = W[1], yd = W[2], pole = W[3], wr = W[4], glow = this.U.uGlow.value;
    for (let i = 0; i < 12; i++) glow[i] *= Math.exp(-dt * 3.2);
    for (const p of this.players) {
      const st = this.strokes ? this.strokes[p.voice] : null, vi = VI[p.voice], tt = t + p.lag; let cur = null, nxt = null; if (st && st.length) { const i = this.at(p.voice, tt); cur = st[i].a <= tt ? st[i] : null; nxt = cur ? st[i + 1] : st[i]; }
      const on = cur && tt < cur.b + .06, soon = (cur && tt < cur.b + 2.2) || (nxt && nxt.a - tt < 2.4 + p.up * .8); if (on) glow[vi] = Math.max(glow[vi], (.35 + cur.v * .75) * Math.exp(-Math.max(0, tt - cur.a) * .9));
      // instruments go up when you raise your hands, or when their entry is near; they rest when they have nothing to play
      const want = S.ready * ((t < 0 || soon || (BOWED[p.inst] && t < 200)) ? 1 : 0); p.play += clamp((want > p.up * .35 + .02 ? want : 0) - p.play, -dt * 1.1, dt * 1.5); const w = ss(0, 1, p.play);
      const br = Math.sin(this.t * 1.15 * p.k + p.ph), ph = beat * PI, lean = on ? (.35 + cur.v * .5) : 0; p.ln = mix(p.ln || 0, lean, 1 - Math.exp(-dt * 2.5));
      const prep = nxt && nxt.a - tt > 0 && nxt.a - tt < .5 && !on ? Math.sin((1 - (nxt.a - tt) / .5) * PI) : 0;       // the breath before coming in
      this.bend(p, .012 * br + p.ln * (.050 * Math.sin(ph * .5 + p.ph * .25) + .020 * Math.sin(ph)) + (p.inst === 'cello' ? .06 : .02) - prep * .07, p.ln * .045 * Math.sin(ph * .25 + p.ph * .4) + (BOWED[p.inst] ? -.03 * w : 0));
      if (p.inst === 'timpani') { this.drums(p, tt, S.ready); continue; }
      const H = HOLD[p.inst]; blend(H[0], H[1], w, p.I); const I = p.I, B = BOWED[p.inst]; _m.multiplyMatrices(p.M, I); p.im.setMatrixAt(p.ii, _m);
      if (B) {
        // the bow: down-bows start at the frog, a whole section moves as one
        let s = .0; if (cur) { const f = clamp((tt - cur.a) / Math.max(.15, cur.b - cur.a), 0, 1), e = f < 1 ? mix(f, f * f * (3 - 2 * f), .55) : 1, ext = clamp(.20 + .42 * (cur.b - cur.a), .25, .84) * p.k * .98; s = cur.dir * (e - .5) * ext; if (f >= 1 && nxt) { const g = clamp((tt - cur.b) / Math.max(.12, nxt.a - cur.b), 0, 1); s = mix(s, -nxt.dir * .5 * clamp(.20 + .42 * (nxt.b - nxt.a), .25, .84), g * g); } } else if (nxt) s = -.38;
        p.s = mix(p.s === undefined ? s : p.s, s, 1 - Math.exp(-dt * 26)); const off = on ? 0 : .012 + .03 * prep, d = .37 + p.s * .60, L = B.L;
        _x.setFromMatrixColumn(I, 0); _y.setFromMatrixColumn(I, 1); _z.setFromMatrixColumn(I, 2); const c = grip.setFromMatrixPosition(I).addScaledVector(_y, B.c).addScaledVector(_z, B.z + off);
        const bx = zd.copy(_x).multiplyScalar(-1).addScaledVector(_z, B.tilt * (p.s * .8)).normalize(), by = yd.copy(_z).addScaledVector(bx, -_z.dot(bx)).normalize(); const frog = wr.copy(c).addScaledVector(bx, -d);
        const bz = _c.crossVectors(bx, by); _n.makeBasis(bx, by, bz).setPosition(frog); if (w < .999) { const R = p.rb || (p.rb = new Pose(p.inst === 'violin' || p.inst === 'viola' ? frameYZ([-.17, .62, .30], [-.98, .10, .1], [.1, .2, 1]) : p.inst === 'cello' ? frameYZ([-.30, .62, .30], [.95, .15, .2], [.2, 0, 1]) : frameYZ([-.34, .80, .20], [.95, .2, .1], [.1, 0, 1]))); _n.decompose(_pp, _pq, _d); const A = p.pb || (p.pb = {p:new V3(), q:new T.Quaternion()}); A.p.copy(_pp); A.q.copy(_pq); blend(R, A, w, _n); }
        const hold = _x4.copy(_n); _m.multiplyMatrices(p.M, _n); p.bm.setMatrixAt(p.bi, _m);
        const X = W[5].setFromMatrixColumn(hold, 0), Y = _x3.setFromMatrixColumn(hold, 1), g = _x2.setFromMatrixPosition(hold).addScaledVector(X, .03); zd.copy(X).multiplyScalar(.50).addScaledVector(Y, -.42); zd.add(_x1.set(.12, 0, p.inst === 'violin' || p.inst === 'viola' ? .45 : .35)).normalize(); yd.copy(Y).addScaledVector(X, .25); if (p.inst === 'bass' || p.inst === 'cello') yd.add(_x1.set(-.2, .7, .1));
        yd.addScaledVector(zd, -yd.dot(zd)).normalize(); wr.copy(g).addScaledVector(zd, -.080).addScaledVector(yd, .030); this.arm(p, false, wr, zd, yd, pole.set(-.75, p.inst === 'violin' || p.inst === 'viola' ? -.50 : -.15, -.25));
        // the left hand walks the fingerboard, with a little vibrato
        _x.setFromMatrixColumn(I, 0); _y.setFromMatrixColumn(I, 1); _z.setFromMatrixColumn(I, 2); const sc = B.c / .182, n = cur ? cur.bt : 0, pos = (.52 - .035 * ((n * 2) % 3)) * (p.inst === 'bass' ? .62 : p.inst === 'cello' ? .74 : 1), vib = on ? .0035 * sc * Math.sin(this.t * 36 + p.ph) : 0; p.lp = mix(p.lp || pos, pos, 1 - Math.exp(-dt * 12));
        grip.setFromMatrixPosition(I).addScaledVector(_y, p.lp * (p.inst === 'viola' ? 1.12 : sc) + vib).addScaledVector(_z, .004 * sc);
        if (p.inst === 'violin' || p.inst === 'viola') { zd.copy(_z).multiplyScalar(.82).addScaledVector(_x, -.15).addScaledVector(_y, .25).normalize(); yd.copy(_x).multiplyScalar(-1); } else { zd.copy(_x).multiplyScalar(1).addScaledVector(_z, .35).addScaledVector(_y, .1).normalize(); yd.copy(_z); }
        yd.addScaledVector(zd, -yd.dot(zd)).normalize(); wr.copy(grip).addScaledVector(zd, -.070).addScaledVector(yd, .030); this.arm(p, true, wr, zd, yd, pole.set(p.inst === 'violin' || p.inst === 'viola' ? .25 : .9, p.inst === 'violin' || p.inst === 'viola' ? -1 : -.12, p.inst === 'violin' || p.inst === 'viola' ? .10 : -.1));
      } else {
        const F = FINGERS[p.inst], hand = (left, g, z, y, po) => { zd.set(...z).transformDirection(I); yd.set(...y).transformDirection(I); grip.set(...g).applyMatrix4(I); yd.addScaledVector(zd, -yd.dot(zd)).normalize(); wr.copy(grip).addScaledVector(zd, -.080).addScaledVector(yd, .028); this.arm(p, left, wr, zd, yd, pole.set(...po)); };
        if (p.inst === 'trombone') { const m = cur ? ((cur.bt * 3) % 5) / 5 : 0; p.sl = mix(p.sl || .1, .06 + .34 * m, 1 - Math.exp(-dt * 11)); _n.copy(I).multiply(_x4.makeTranslation(0, 0, .12 + p.sl)); _m.multiplyMatrices(p.M, _n); p.sm.setMatrixAt(p.si, _m); hand(false, [0, -.04, .15 + p.sl], F.R[1], F.R[2], F.R[3]); hand(true, ...F.L); }
        else { const fg = on ? .0025 * Math.sin((cur.bt || 0) * 9.7) : 0; hand(true, [F.L[0][0], F.L[0][1] + fg, F.L[0][2]], F.L[1], F.L[2], F.L[3]); hand(false, [F.R[0][0], F.R[0][1] - fg, F.R[0][2]], F.R[1], F.R[2], F.R[3]); }
      }
    }
    this.conductor(dt);
    for (const m of this.dyn) { m.instanceMatrix.needsUpdate = true; if (m.userData.sway.usage === T.DynamicDrawUsage) m.userData.sway.needsUpdate = true; }
  }
  drums(p, t, ready){
    const N = this.notes ? this.notes.timp : [], W = this._w, wr = W[4], zd = W[1], yd = W[2], pole = W[3]; let k = this.ti || 0; if (k >= N.length || (k && N[k - 1].a > t)) k = 0; while (k < N.length && N[k].a <= t) k++; this.ti = k;
    for (const h of [0, 1]) {        // the two sticks take turns
      let a = null, b = null; for (let i = k - 1; i >= Math.max(0, k - 3); i--) if (i % 2 === h) { a = N[i]; break; } for (let i = k; i < Math.min(N.length, k + 3); i++) if (i % 2 === h) { b = N[i]; break; }
      const since = a ? t - a.a : 9, to = b ? b.a - t : 9, near = Math.min(since * 1.0, to), hgt = to < .5 ? .30 * Math.sin(clamp(to / .5, 0, 1) * PI * .5 + (to < .5 ? 0 : 0)) * (to > .0 ? 1 : 0) : .30 * (1 - Math.exp(-since * 5)), y = near > 2.5 ? .10 : Math.max(.004, hgt), dr = DRUMP[DRUM[(to < .6 && b ? b : a || b || {m:38}).m] ?? 1], x = dr[0] * .62 + (h ? -.07 : .07), z = dr[2] - .06; const Q = p['mp' + h] || (p['mp' + h] = new V3(x, y, z)); Q.x += (x - Q.x) * .16; Q.z += (z - Q.z) * .16; Q.y = y;
      const head = _x1.set(Q.x, .815 + Q.y, Q.z), sx = h ? -.20 : .20; zd.set(head.x - (sx + head.x * .55), -.10 - Q.y * .2, .30).normalize(); const w0 = _x2.copy(head).addScaledVector(zd, -.335); yd.set(0, 1, 0); _x.crossVectors(yd, zd).normalize(); yd.crossVectors(zd, _x); _m.makeBasis(_x, yd, zd).setPosition(w0).premultiply(p.M); p.ml.setMatrixAt(h, _m);
      wr.copy(w0).addScaledVector(zd, -.05).addScaledVector(yd, .030); this.arm(p, !h, wr, zd, yd, pole.set(h ? -.7 : .7, -.5, -.4));
    }
  }
  conductor(dt){
    const Y = this.me, m = this.S.maestro, W = this._w, wr = W[4], zd = W[1], yd = W[2], pole = W[3], f = 1 - Math.exp(-dt * 45); const place = (o, side, out) => {   // from shoulder-widths on the screen to metres in front of the body
      let x, y; if (m && m.on) { x = o.x; y = o.y; } else { x = side * .62; y = -1.30; } const X = -x * .385, Yv = 1.128 + Y.dy + y * .385, dx = X - side * -Y.shoulder, dy = Yv - (1.128 + Y.dy), r = .50, zz = Math.sqrt(Math.max(.03, r * r - dx * dx - dy * dy)) * .80; out.x += (X - out.x) * f; out.y += (Yv - out.y) * f; out.z += (Math.max(.10, m && m.on ? zz : .08) - out.z) * (1 - Math.exp(-dt * 14)); };
    place(m && m.R || {x:.6, y:-1.3}, 1, this.mR); place(m && m.L || {x:-.6, y:-1.3}, -1, this.mL);
    const tn = ss(0, 1, this.S.turn || 0); Y.root.makeRotationY(PI * (1 - tn)).setPosition(0, .26, .10); Y.bodyM.setMatrixAt(0, Y.root);
    const en = m && m.on ? 1 : 0, lx = (this.mR.x + this.mL.x) * .10; this.bend(Y, .02 + .012 * Math.sin(this.t * 1.1) + en * (this.mR.y - 1.35) * -.03 + (this.S.bow || 0) * .62, clamp(lx, -.05, .05)); Y.bodyM.userData.sway.needsUpdate = true;
    // right hand and baton: the stick carries the line of the arm on, a little upwards
    zd.set(this.mR.x + Y.shoulder, this.mR.y - 1.40, this.mR.z + .22).normalize(); zd.lerp(_x1.set(.10, .30, .95), .55).normalize(); yd.set(-.12, 1, -.1); yd.addScaledVector(zd, -yd.dot(zd)).normalize(); this.arm(Y, false, this.mR, zd, yd, pole.set(-.85, -.75, -.15)); _x.crossVectors(yd, zd); const g = _x2.copy(this.mR).addScaledVector(zd, .085).addScaledVector(yd, -.026), bd = _x3.copy(zd).multiplyScalar(.75).addScaledVector(_x1.set(.22, .52, .30), 1).normalize(); _y.copy(yd).addScaledVector(bd, -yd.dot(bd)).normalize(); _x.crossVectors(_y, bd); _m.makeBasis(_x, _y, bd).setPosition(g).premultiply(Y.M); this.batonM.setMatrixAt(0, _m); this.tip.copy(g).addScaledVector(bd, .39).applyMatrix4(Y.M); this.handR.copy(this.mR).applyMatrix4(Y.M);
    zd.set(this.mL.x - Y.shoulder, this.mL.y - 1.30, this.mL.z + .22).normalize().lerp(_x1.set(-.05, .45, .8), .5).normalize(); yd.set(.5, .6, -.5); yd.addScaledVector(zd, -yd.dot(zd)).normalize(); this.arm(Y, true, this.mL, zd, yd, pole.set(.85, -.75, -.15)); this.handL.copy(this.mL).addScaledVector(zd, .09).applyMatrix4(Y.M);
  }

  /* ---------- a frame ---------- */
  update(dt){
    this.t += dt; const S = this.S, U = this.U; U.uTime.value = this.t % 1000; this.animate(dt);
    U.uHouse.value = S.house; U.uStage.value = S.stage; U.uLed.value = S.led; U.uStandLamp.value = S.lamp; U.uLit.value.set(S.lit); this.uRise.value = S.rise;
    for (let i = S.waves.length - 1; i >= 0; i--) { const w = S.waves[i]; w.x += dt * (w.v || .85); w.y *= Math.exp(-dt * (w.k || 1.0)); if (w.x > 1.7 || w.y < .01) S.waves.splice(i, 1); } for (let i = 0; i < 5; i++) { const w = S.waves[S.waves.length - 1 - i]; if (w) U.uWave.value[i].set(w.x, w.y, w.w || .07, 0); else U.uWave.value[i].set(-9, 0, .1, 0); }
    for (let i = 0; i < 6; i++) { U.uBeamI.value[i] = S.beams[i]; this.air[i].material.uniforms.uI.value = S.beams[i]; this.air[i].visible = S.beams[i] > .004; }
    const L = this.look, C = this.cam; C.position.copy(L.eye); C.position.x += .035 * Math.sin(this.t * .31) + this.shake.x; C.position.y += .028 * Math.sin(this.t * .23 + 1) + this.shake.y; C.lookAt(L.at.x + .02 * Math.sin(this.t * .27), L.at.y + .02 * Math.sin(this.t * .19), L.at.z); C.fov = L.fov; C.updateProjectionMatrix(); C.updateMatrixWorld(); U.uCam.value.copy(C.position);
  }
  draw(){
    const g = this.gl, frame = this.n = (this.n || 0) + 1; g.info.reset();
    if (this.lite) for (const a of this.aud) a.visible = this.cam.position.z < 0;
    if (frame % (this.lite ? 6 : this.q >= 2 ? 2 : 3) === 1) { g.setRenderTarget(this.sRT); g.clear(); for (const o of this.scene.children) { o.userData.vis = o.visible; o.visible = this.dyn.includes(o); if (o.visible) { o.userData.mat = o.material; o.material = o.userData.sm || (o.userData.sm = this.shadowMat(o)); } } g.render(this.scene, this.sCam); for (const o of this.scene.children) { if (o.userData.mat && o.visible) { o.material = o.userData.mat; o.userData.mat = null; } o.visible = o.userData.vis; } }
    if (this.mirror && this.cam.position.y < 9) { const C = this.cam, M = this.mc || (this.mc = new T.PerspectiveCamera()); M.projectionMatrix.copy(C.projectionMatrix); M.projectionMatrixInverse.copy(C.projectionMatrixInverse); M.matrixAutoUpdate = false; M.matrixWorldAutoUpdate = false; M.matrixWorld.makeScale(1, -1, 1).multiply(C.matrixWorld); M.matrixWorldInverse.copy(M.matrixWorld).invert(); const hv = this.hall.visible, av = this.aud.map(a => a.visible); this.hall.visible = false; for (const a of this.aud) a.visible = false; const bv = this.air.map(a => a.visible); for (const a of this.air) a.visible = false; this.dust.visible = false; for (const m of this.dull) m.visible = false; g.setClearColor(0, 0); g.setRenderTarget(this.mirror); g.clear(); g.render(this.scene, M); this.hall.visible = hv; this.aud.forEach((a, i) => { a.visible = av[i]; }); this.air.forEach((a, i) => { a.visible = bv[i]; }); this.dust.visible = true; for (const m of this.dull) m.visible = true; }
    g.setClearColor(0, 1); g.setRenderTarget(this.rt); g.clear(); g.render(this.scene, this.cam);
    const pass = (m, rt) => { this.quad.material = m; g.setRenderTarget(rt); g.render(this.qs, this.qc); }; let src = this.rt; const D = this.mDown.uniforms, Uu = this.mUp.uniforms, n = this.bl.length;
    for (let i = 0; i < n; i++) { D.tA.value = src.texture; D.uPx.value.set(1 / src.width, 1 / src.height); D.uT.value = i ? 0 : .85; pass(this.mDown, this.bl[i]); src = this.bl[i]; }
    let up = this.bl[n - 1]; for (let i = n - 2; i >= 0; i--) { Uu.tA.value = up.texture; Uu.tB.value = this.bl[i].texture; Uu.uPx.value.set(.5 / up.width, .5 / up.height); pass(this.mUp, this.bu[i]); up = this.bu[i]; }
    const l = this.mLens.uniforms; l.tA.value = this.rt.texture; l.tB.value = up.texture; l.uExp.value = this.S.exp; l.uDark.value = this.S.dark; const a = this.W / this.H; l.uAsp.value.set(a > 1 ? 1 : a, a > 1 ? 1 / a : 1); pass(this.mLens, null);
  }
  shadowMat(o){ const m = this.sMat.clone(); m.uniforms.uC.value = o.userData.uC; m.uniforms.uS.value = o.userData.uS; return m; }
  /** keeps the picture smooth on slower phones */
  pace(ms){                          // if a lower setting does not help (some phones simply run at 30), go back to the better picture
    this.fps += (1000 / Math.max(4, ms) - this.fps) * .04; if (this.fixed) return; if (this.trial) { this.trial.t += ms; if (this.trial.t > 2600) { const T = this.trial; this.trial = null; if (this.fps < T.fps * 1.12) { this.fixed = true; this.setQ(T.q); } } return; }
    if (this.fps < 40) this.slow += ms; else this.slow = Math.max(0, this.slow - ms * 2); if (this.slow > 1500 && this.q > 0) { this.slow = 0; this.trial = {fps:this.fps, q:this.q, t:0}; this.setQ(this.q - 1); } }
  project(v, out = {}){ _x1.copy(v).project(this.cam); out.x = (_x1.x * .5 + .5) * this.W; out.y = (.5 - _x1.y * .5) * this.H; out.z = _x1.z; return out; }
}
const _x1 = new V3(), _x2 = new V3(), _x3 = new V3(), _x4 = new T.Matrix4();
const FINGERS = {   // grip point, fingers, back of the hand (in the instrument's frame), elbow direction (in the player's)
  flute:{L:[[.20, .0, .0], [.1, .5, .85], [.2, .85, -.5], [.5, -1, .3]], R:[[.42, .0, .0], [.1, .55, -.8], [0, .8, .55], [-.8, -.8, 0]]},
  clarinet:{L:[[0, .0, .25], [-.75, .45, .3], [.45, .8, 0], [.8, -.7, -.1]], R:[[0, .0, .46], [.75, .45, .3], [-.45, .8, 0], [-.8, -.7, -.1]]},
  trumpet:{L:[[.0, -.03, .235], [-.6, .5, .55], [.75, .3, .3], [.7, -.8, 0]], R:[[.0, .045, .235], [.45, -.2, .7], [-.2, 1, .1], [-.8, -.7, 0]]},
  trombone:{L:[[.03, -.03, .13], [-.6, .5, .5], [.75, .3, .3], [.8, -.7, 0]], R:[[0, 0, 0], [.35, .2, .8], [-.7, .5, .2], [-.6, -.9, 0]]},
  horn:{L:[[-.08, .02, .03], [-.55, .15, -.5], [.35, .2, .9], [.9, -.5, 0]], R:[[.23, .02, -.20], [.5, .3, -.6], [.3, .4, .8], [-.9, -.6, -.1]]},
};
async function grab(url, on){
  const r = await fetch(url), n = +r.headers.get('content-length') || 0; if (!r.ok) throw new Error('音乐厅没有加载出来'); if (!r.body || !n) return r.arrayBuffer(); const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; if (on) on(Math.min(1, got / n)); } const o = new Uint8Array(got); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o.buffer;
}
