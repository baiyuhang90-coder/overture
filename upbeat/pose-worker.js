/* 起拍 · Upbeat — © 2026 白宇航 Bai Yuhang
   Finds the conductor's shoulders, elbows and wrists. Runs beside the page, so the picture and the sound never wait for it. */
import { PoseLandmarker, FilesetResolver } from './lib/pose/vision_bundle.mjs';
let lm = null, last = 0, delegate = 'GPU';
const base = new URL('./lib/pose/', import.meta.url).href;
async function make(d){
  const files = await FilesetResolver.forVisionTasks(base.replace(/\/$/, ''), true);
  return PoseLandmarker.createFromOptions(files, { baseOptions:{ modelAssetPath: base + 'pose_landmarker_lite.task', delegate: d }, runningMode:'VIDEO', numPoses:1, minPoseDetectionConfidence:.5, minPosePresenceConfidence:.5, minTrackingConfidence:.5,
    canvas: d === 'GPU' ? new OffscreenCanvas(1, 1) : undefined });
}
self.onmessage = async e => {
  const m = e.data;
  if (m.init) {
    try { delegate = m.init; lm = await make(delegate); } catch (err) { try { delegate = 'CPU'; lm = await make('CPU'); } catch (e2) { return postMessage({ error: String(e2 && e2.message || e2) }); } }
    return postMessage({ ready: delegate });
  }
  if (m.frame && !lm) { m.frame.close(); return postMessage({ t: m.t, p: null, ms: 0 }); }
  if (m.frame) {
    const t = Math.max(last + 1, Math.round(m.t * 1000)); last = t; const a = performance.now(); let out = null;
    try { const r = lm.detectForVideo(m.frame, t); const p = r.landmarks && r.landmarks[0]; if (p) out = [11, 12, 13, 14, 15, 16, 23, 24, 0, 19, 20].map(i => [p[i].x, p[i].y, p[i].visibility === undefined ? 1 : p[i].visibility]); if (r.close) r.close(); } catch (err) { postMessage({ error: String(err && err.message || err) }); }
    m.frame.close(); postMessage({ t: m.t, p: out, ms: performance.now() - a });
  }
};
