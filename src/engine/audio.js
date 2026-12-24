// Every sound is synthesized here with WebAudio, so the studio ships no samples and no licensed music.
const db = (x) => Math.pow(10, x / 20);

function noiseBuffer(ctx, sec = 2, seed = 1) {
  const n = Math.ceil(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let s = seed >>> 0;
  for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
  return b;
}

function env(ctx, g, t, a, peak, dec, sustain = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + a + dec);
}

const SFX = {
  whoosh(ctx, out, t, k) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 1.2, 3);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.35); f.frequency.exponentialRampToValueAtTime(900, t + 0.7);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * k, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    src.connect(f).connect(g).connect(out); src.start(t); src.stop(t + 0.8);
  },
  impact(ctx, out, t, k) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.45);
    const g = ctx.createGain(); env(ctx, g, t, 0.004, 1.1 * k, 0.9);
    o.connect(g).connect(out); o.start(t); o.stop(t + 1);
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(ctx, 0.5, 9);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
    const g2 = ctx.createGain(); env(ctx, g2, t, 0.002, 0.5 * k, 0.25);
    n.connect(f).connect(g2).connect(out); n.start(t); n.stop(t + 0.4);
  },
  click(ctx, out, t, k) {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(2600, t); o.frequency.exponentialRampToValueAtTime(1400, t + 0.03);
    const g = ctx.createGain(); env(ctx, g, t, 0.0015, 0.45 * k, 0.045);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.08);
  },
  tick(ctx, out, t, k) {
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(ctx, 0.05, 5);
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 4000;
    const g = ctx.createGain(); env(ctx, g, t, 0.001, 0.4 * k, 0.025);
    n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 0.05);
  },
  pop(ctx, out, t, k) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1300, t + 0.07);
    const g = ctx.createGain(); env(ctx, g, t, 0.003, 0.55 * k, 0.12);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.18);
  },
  rise(ctx, out, t, k) {
    const D = 1.6;
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + D);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + D);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28 * k, t + D * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.08);
    o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + D + 0.1);
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer(ctx, D + 0.2, 11);
    const nf = ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.setValueAtTime(800, t); nf.frequency.exponentialRampToValueAtTime(7000, t + D);
    const ng = ctx.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.3 * k, t + D * 0.95); ng.gain.exponentialRampToValueAtTime(0.0001, t + D + 0.08);
    n.connect(nf).connect(ng).connect(out); n.start(t); n.stop(t + D + 0.2);
  },
  shimmer(ctx, out, t, k) {
    [1568, 2093, 2637, 3136, 4186].forEach((fr, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr * (1 + (i % 2 ? 0.003 : -0.003));
      const g = ctx.createGain(); env(ctx, g, t + i * 0.035, 0.01, 0.12 * k, 1.3);
      o.connect(g).connect(out); o.start(t + i * 0.035); o.stop(t + 1.6);
    });
  },
  bass(ctx, out, t, k) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(40, t + 1.1);
    const g = ctx.createGain(); env(ctx, g, t, 0.01, 1.0 * k, 1.3);
    o.connect(g).connect(out); o.start(t); o.stop(t + 1.5);
  },
};

const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function music(ctx, out, M, dur, base) {
  if (M.style === 'none') return;
  const now = ctx.currentTime;
  const beat = 60 / M.bpm, bar = beat * 4, g = ctx.createGain(); g.gain.value = db(M.gain + 14); g.connect(out);
  const pad = ctx.createBiquadFilter(); pad.type = 'lowpass'; pad.frequency.value = M.style === 'ambient' ? 900 : 1400; pad.connect(g);
  for (let b = 0, t0 = 0; t0 < dur; b++, t0 += bar) {
    const t = base + t0;
    if (t + bar < now) continue;
    CHORDS[b % 4].forEach((m) => [-0.06, 0.06].forEach((det) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m) * (1 + det / 100);
      const vg = ctx.createGain(); vg.gain.setValueAtTime(0.0001, Math.max(t, now)); vg.gain.linearRampToValueAtTime(0.035, t + (M.style === 'ambient' ? bar * 0.45 : 0.08));
      vg.gain.linearRampToValueAtTime(0.0001, t + bar + 0.05);
      o.connect(vg).connect(pad); o.start(Math.max(t, now)); o.stop(t + bar + 0.1);
    }));
    if (M.style === 'pulse') for (let i = 0; i < 4; i++) {
      const tb = t + i * beat; if (tb - base >= dur) break;
      if (tb < now) continue;
      const k = ctx.createOscillator(); k.frequency.setValueAtTime(130, tb); k.frequency.exponentialRampToValueAtTime(45, tb + 0.18);
      const kg = ctx.createGain(); env(ctx, kg, tb, 0.002, 0.9, 0.28); k.connect(kg).connect(g); k.start(tb); k.stop(tb + 0.35);
      const h = ctx.createBufferSource(); h.buffer = noiseBuffer(ctx, 0.06, 20 + i);
      const hf = ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 7000;
      const hg = ctx.createGain(); env(ctx, hg, tb + beat / 2, 0.001, 0.18, 0.04); h.connect(hf).connect(hg).connect(g); h.start(tb + beat / 2); h.stop(tb + beat / 2 + 0.06);
      const bs = ctx.createOscillator(); bs.type = 'triangle'; bs.frequency.value = hz(CHORDS[b % 4][0] - 24);
      const bg = ctx.createGain(); env(ctx, bg, tb + beat / 2, 0.01, 0.35, beat * 0.4); bs.connect(bg).connect(g); bs.start(tb + beat / 2); bs.stop(tb + beat);
    }
  }
}

function graph(ctx, scene, offset = 0, lead = 0) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  const master = ctx.createGain(); master.gain.value = 0.8;
  comp.connect(master).connect(ctx.destination);
  const base = ctx.currentTime + lead - offset;
  for (const s of scene.sounds) if (s.t >= offset - 0.01) SFX[s.sfx](ctx, comp, Math.max(base + s.t, ctx.currentTime), db(s.gain));
  if (scene.music.style !== 'none') music(ctx, comp, scene.music, scene.duration + 0.5, base);
  return master;
}

export const hasAudio = (scene) => scene.sounds.length > 0 || scene.music.style !== 'none';

// Offline render for the MP4: returns an AudioBuffer of exactly the scene's length.
export async function renderAudio(scene, rate = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil(scene.duration * rate), rate);
  const m = graph(ctx, scene);
  const end = Math.max(0, scene.duration - 0.25);
  m.gain.setValueAtTime(0.8, end); m.gain.linearRampToValueAtTime(0.0001, scene.duration);
  const buf = await ctx.startRendering();
  // Bring the mix up to a level that holds its own on social feeds (about -15 dBFS RMS),
  // then round off peaks above -1.5 dBFS with a soft knee instead of hard clipping.
  let sum = 0, n = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { sum += d[i] * d[i]; n++; } }
  const rms = Math.sqrt(sum / Math.max(1, n));
  if (rms > 1e-5) {
    const k = Math.min(8, Math.pow(10, -15 / 20) / rms), knee = 0.7, ceil = 0.84;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        const x = d[i] * k, a = Math.abs(x);
        d[i] = a <= knee ? x : Math.sign(x) * (knee + (ceil - knee) * Math.tanh((a - knee) / (ceil - knee)));
      }
    }
  }
  return buf;
}

// Live preview: plays the scene's sound from time `from`; call the returned stop() on pause.
let live;
export function playLive(scene, from = 0) {
  stopLive();
  if (!hasAudio(scene)) return;
  const ctx = new AudioContext();
  graph(ctx, scene, from, 0.03);
  live = ctx;
}
export function stopLive() { if (live) { live.close(); live = null; } }
