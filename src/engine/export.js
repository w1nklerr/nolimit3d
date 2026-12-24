// Frame-by-frame MP4 export in the browser: WebCodecs encodes, Mediabunny muxes. Nothing is uploaded.
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, canEncodeVideo, canEncodeAudio } from 'mediabunny';
import { Engine } from './engine.js';
import { ASPECTS } from './schema.js';
import { renderAudio, hasAudio } from './audio.js';

export const PRESETS = {
  free: { label: '720p · 30 fps', scale: 2 / 3, fps: 30 },
  hd: { label: '1080p · 60 fps', scale: 1, fps: 60 },
};

export function exportSize(scene, preset) {
  const [w, h] = ASPECTS[scene.aspect], k = PRESETS[preset].scale;
  return [Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2];
}

export async function exportMP4(scene, uploads, preset, onProgress = () => {}, signal) {
  const P = PRESETS[preset], [w, h] = exportSize(scene, preset);
  const bitrate = Math.round(w * h * P.fps * 0.14);
  if (!(await canEncodeVideo('avc', { width: w, height: h, bitrate }))) throw new Error('This browser cannot encode H.264 video. Use a recent Chrome, Edge or Safari');
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const eng = new Engine(canvas, { width: w, height: h, preserve: true });
  try {
    await eng.load(scene, uploads);
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const video = new CanvasSource(canvas, { codec: 'avc', bitrate, keyFrameInterval: 2 });
    output.addVideoTrack(video, { frameRate: P.fps });
    let audio = null, abuf = null, codec = null;
    if (hasAudio(scene)) {
      // X and most players want AAC. Browsers without a native AAC encoder (Chromium on Linux, Firefox) get a WASM one.
      const ok = (o) => canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000, ...o });
      if (!(await ok())) { const { registerAacEncoder } = await import('@mediabunny/aac-encoder'); registerAacEncoder(); }
      codec = (await ok()) ? 'aac' : null;
      if (codec) { abuf = await renderAudio(scene); audio = new AudioBufferSource({ codec, bitrate: 192000 }); output.addAudioTrack(audio); }
    }
    await output.start();
    if (audio) { await audio.add(abuf); audio.close(); }
    const frames = Math.round(scene.duration * P.fps);
    for (let i = 0; i < frames; i++) {
      if (signal && signal.aborted) { await output.cancel(); throw new DOMException('Export cancelled', 'AbortError'); }
      eng.render(i / P.fps);
      await video.add(i / P.fps, 1 / P.fps);
      if (i % 4 === 0) { onProgress(i / frames); await new Promise((r) => setTimeout(r, 0)); }
    }
    video.close();
    await output.finalize();
    onProgress(1);
    return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), width: w, height: h, fps: P.fps, audio: audio ? codec : false };
  } finally {
    eng.dispose();
  }
}
