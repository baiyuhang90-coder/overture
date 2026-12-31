/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang
   From the camera to two hands: shoulders, elbows and wrists, measured in your own shoulder widths,
   so it does not matter how far away you stand or how you sway. */
class Euro {                                   // calm when still, immediate when fast
  constructor(min = 1.6, beta = 1.1){ this.min = min; this.beta = beta; this.x = null; this.v = 0; this.t = 0; }
  put(x, t){ if (this.x === null || t - this.t > .4) { this.x = x; this.v = 0; this.t = t; return x; } const dt = Math.max(.004, t - this.t); this.t = t; const raw = (x - this.x) / dt, a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)); this.v += (raw - this.v) * a(7); this.x += (x - this.x) * a(this.min + this.beta * Math.abs(this.v) * 4); return this.x; }
}
export class Body {
  constructor(){ this.seen = 0; this.sw = 0; this.cx = 0; this.cy = 0; this.R = this.hand(); this.L = this.hand(); this.head = {x:0, y:0}; this.lat = .06; this.fps = 0; this.ms = 0; this.on = null; this.busy = false; this.last = 0; }
  hand(){ return {x:0, y:-1.3, vx:0, vy:0, ex:0, ey:0, t:-9, ok:false, fx:new Euro(), fy:new Euro(), gx:new Euro(1.2, .6), gy:new Euro(1.2, .6)}; }
  boot(){                                      // the model loads while the title is showing
    return this.ready || (this.ready = new Promise((res, rej) => {
      try { this.w = new Worker(new URL('./pose-worker.js?v=6', import.meta.url), {type:'module'}); } catch (e) { return rej(e); }
      const to = setTimeout(() => rej(new Error('动作识别加载太慢')), 60000);
      this.w.onerror = e => { clearTimeout(to); rej(new Error('动作识别没有启动')); };
      this.w.onmessage = e => { const m = e.data; if (m.ready) { clearTimeout(to); this.kind = m.ready; this.w.onmessage = q => this.got(q.data); res(m.ready); } else if (m.error) { clearTimeout(to); rej(new Error('动作识别没有启动')); } };
      this.w.postMessage({init:'CPU'});
    }));
  }
  async open(video){
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('这个浏览器不能用摄像头');
    this.video = video; if (!video.srcObject) video.srcObject = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user', width:{ideal:640}, height:{ideal:480}, frameRate:{ideal:60, min:15}}, audio:false}).catch(e => { if (e.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({video:{facingMode:'user'}, audio:false}); throw e; });
    await Promise.race([video.play(), new Promise((_, r) => setTimeout(() => r(new Error('摄像头画面没有出来')), 8000))]);
    if (video.requestVideoFrameCallback) { const f = (n, m) => { this.frame((m && m.captureTime ? Math.min(performance.now(), m.captureTime) : performance.now() - 25) / 1000); video.requestVideoFrameCallback(f); }; video.requestVideoFrameCallback(f); }
    else { let l = -1; const f = () => { if (video.currentTime !== l) { l = video.currentTime; this.frame(performance.now() / 1000 - .03); } requestAnimationFrame(f); }; f(); }
  }
  async frame(t){
    if (this.busy || !this.kind) return;                    // nothing to ask before the model is there
    const v = this.video, W = v.videoWidth, H = v.videoHeight; if (!W) return; this.busy = true; this.asp = W / H;
    try { const k = Math.min(1, 384 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k); let b; if (!this.plain) try { b = await createImageBitmap(v, {resizeWidth:w, resizeHeight:h, resizeQuality:'low'}); } catch (e) { this.plain = true; } if (!b) { const c = this.cv || (this.cv = document.createElement('canvas')); if (c.width !== w) { c.width = w; c.height = h; } c.getContext('2d').drawImage(v, 0, 0, w, h); b = await createImageBitmap(c); } this.w.postMessage({frame:b, t}, [b]); } catch (e) { this.busy = false; }
  }
  got(m){ if (m.t === undefined) { this.busy = false; return; } this.busy = false; const n = performance.now() / 1000; if (this.last) this.fps += (1 / Math.max(.005, n - this.last) - this.fps) * .08; this.last = n; this.ms += (m.ms - this.ms) * .1; this.lat += (n - m.t - this.lat) * .1; if (m.p) this.put(m.p, m.t); }
  put(p, t){                                   // points: shoulders L R, elbows L R, wrists L R, hips L R, nose, index fingers L R
    const A = this.asp || 1.33, X = i => (1 - p[i][0]) * A, Y = i => p[i][1]; if (p[0][2] < .5 || p[1][2] < .5) return;
    const sw = Math.hypot(X(0) - X(1), Y(0) - Y(1)), hip = Math.hypot((X(6) + X(7)) / 2 - (X(0) + X(1)) / 2, (Y(6) + Y(7)) / 2 - (Y(0) + Y(1)) / 2) * .62; if (sw < .04) return; const s = Math.max(sw, p[6][2] > .5 ? hip : 0), k = this.sw && t - this.seen < 1 ? .12 : 1;
    this.sw += (s - this.sw) * k; const c = this.sw && k < 1 ? .35 : 1; this.cx += ((X(0) + X(1)) / 2 - this.cx) * c; this.cy += ((Y(0) + Y(1)) / 2 - this.cy) * c; this.seen = t; this.head.x += ((X(8) / A - .5) - this.head.x) * .15; this.head.y += ((Y(8) - .4) - this.head.y) * .15;
    for (const [h, w, e, f] of [[this.L, 4, 2, 9], [this.R, 5, 3, 10]]) {
      const ok = p[w][2] > .35 && p[w][1] < 1.06; h.ok = ok; if (!ok) continue; const hx = X(w) * .55 + X(f) * .45, hy = Y(w) * .55 + Y(f) * .45;
      h.x = h.fx.put((hx - this.cx) / this.sw, t); h.y = h.fy.put(-(hy - this.cy) / this.sw, t); h.vx = h.fx.v; h.vy = h.fy.v; h.ex = h.gx.put((X(e) - this.cx) / this.sw, t); h.ey = h.gy.put(-(Y(e) - this.cy) / this.sw, t); h.t = t; if (this.on) this.on(h === this.R ? 'R' : 'L', t, h.x, h.y, h.vx, h.vy);
    }
  }
  get alive(){ return performance.now() / 1000 - this.seen < .6; }
}

