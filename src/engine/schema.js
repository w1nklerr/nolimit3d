// Scene format shared by the studio, the exporter and the prompt we hand to Claude.
// A scene is plain JSON: everything Claude writes goes through normalize() before it is used.

export const ASPECTS = {
  '16:9': [1920, 1080],
  '1:1': [1080, 1080],
  '4:5': [1080, 1350],
  '9:16': [1080, 1920],
};

export const MATERIALS = ['glossy', 'matte', 'plastic', 'metal', 'chrome', 'glass', 'emissive'];
export const TYPES = ['text', 'box', 'sphere', 'torus', 'knot', 'cylinder', 'cone', 'capsule', 'ring', 'coin',
  'can', 'phone', 'card', 'image', 'glb', 'particles'];
export const EASES = ['linear', 'in', 'out', 'inOut', 'out3', 'back', 'elastic', 'bounce'];
export const SFX = ['whoosh', 'impact', 'click', 'pop', 'rise', 'shimmer', 'bass', 'tick'];
export const FLOORS = ['grid', 'podium', 'glossy', 'shadow', 'none'];
export const LIGHTS = ['studio', 'dramatic', 'neon', 'soft'];
export const INTROS = ['rise', 'drop', 'fade', 'scale', 'flip', 'spin'];
export const MOTIONS = ['float', 'orbit', 'rise', 'fall', 'burst'];

const num = (v, d, lo = -1e6, hi = 1e6) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const vec = (v, d) => (Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && isFinite(x)) ? v.slice() : d && d.slice());
const col = (v, d) => (typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim()) ? v.trim() : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);
const str = (v, d, max = 400) => (typeof v === 'string' ? v.slice(0, max) : d);

function keys(list, warn, where, kind) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const k of list) {
    if (!k || typeof k !== 'object') continue;
    const o = { t: num(k.t, 0, 0, 600) };
    if (kind === 'camera') {
      if (vec(k.pos)) o.pos = vec(k.pos);
      if (vec(k.target)) o.target = vec(k.target);
      if (typeof k.fov === 'number') o.fov = num(k.fov, 35, 10, 100);
    } else {
      if (vec(k.pos)) o.pos = vec(k.pos);
      if (vec(k.rot)) o.rot = vec(k.rot);
      if (typeof k.scale === 'number') o.scale = num(k.scale, 1, 0, 100);
      else if (vec(k.scale)) o.scale = vec(k.scale);
      if (typeof k.opacity === 'number') o.opacity = num(k.opacity, 1, 0, 1);
    }
    if (k.ease !== undefined) {
      o.ease = pick(k.ease, EASES, 'inOut');
      if (o.ease !== k.ease) warn(`${where}: unknown ease "${k.ease}", used inOut`);
    }
    out.push(o);
  }
  return out.sort((a, b) => a.t - b.t);
}

function anim(a, list, d) {
  if (!a || typeof a !== 'object') return null;
  return {
    style: pick(a.style, list, d),
    t: num(a.t, 0, 0, 600),
    stagger: num(a.stagger, 0.04, 0, 2),
    dur: num(a.dur, 0.7, 0.05, 10),
  };
}

export function normalize(raw) {
  const warnings = [];
  const warn = (m) => warnings.length < 30 && warnings.push(m);
  if (!raw || typeof raw !== 'object') throw new Error('The scene must be a JSON object');
  const s = {
    version: 1,
    title: str(raw.title, 'Untitled scene', 80),
    duration: num(raw.duration, 6, 0.5, 60),
    aspect: ASPECTS[raw.aspect] ? raw.aspect : '16:9',
    background: col(raw.background, '#0a0a0c'),
    floor: { type: 'grid', color: '#ff3d8b', y: 0 },
    lights: { preset: 'studio', key: '#ffffff', rim: '#ff3d8b', intensity: 1 },
    bloom: num(raw.bloom, 0.35, 0, 3),
    vignette: num(raw.vignette, 0.35, 0, 1),
    fog: num(raw.fog, 0.5, 0, 1),
    camera: { fov: 35, keys: [], orbit: 0, shake: 0 },
    objects: [],
    sounds: [],
    music: { style: 'none', bpm: 120, gain: -20 },
  };
  if (raw.aspect && !ASPECTS[raw.aspect]) warn(`aspect "${raw.aspect}" is not supported, used 16:9`);
  const f = raw.floor;
  if (typeof f === 'string') s.floor.type = pick(f, FLOORS, 'grid');
  else if (f && typeof f === 'object') {
    s.floor.type = pick(f.type, FLOORS, 'grid');
    s.floor.color = col(f.color, s.floor.color);
    s.floor.y = num(f.y, 0, -50, 50);
  }
  const l = raw.lights;
  if (typeof l === 'string') s.lights.preset = pick(l, LIGHTS, 'studio');
  else if (l && typeof l === 'object') {
    s.lights.preset = pick(l.preset, LIGHTS, 'studio');
    s.lights.key = col(l.key, s.lights.key);
    s.lights.rim = col(l.rim, s.lights.rim);
    s.lights.intensity = num(l.intensity, 1, 0, 5);
  }
  const c = raw.camera || {};
  s.camera.fov = num(c.fov, 35, 10, 100);
  s.camera.keys = keys(c.keys, warn, 'camera', 'camera');
  s.camera.orbit = num(c.orbit, 0, -3, 3);
  s.camera.shake = num(c.shake, 0, 0, 1);
  if (!s.camera.keys.length) s.camera.keys = [{ t: 0, pos: [0, 1.4, 6], target: [0, 0.8, 0] }];

  const ids = new Set();
  (Array.isArray(raw.objects) ? raw.objects : []).slice(0, 80).forEach((o, i) => {
    if (!o || typeof o !== 'object') return;
    if (!TYPES.includes(o.type)) { warn(`object ${i + 1}: unknown type "${o.type}", skipped`); return; }
    let id = str(o.id, '', 40).replace(/[^\w-]/g, '') || `${o.type}${i + 1}`;
    while (ids.has(id)) id += '_';
    ids.add(id);
    const m = {
      id, type: o.type,
      color: col(o.color, o.type === 'text' ? '#ffffff' : '#e8e8ee'),
      material: pick(o.material, MATERIALS, o.type === 'text' ? 'plastic' : 'glossy'),
      keys: keys(o.keys, warn, id),
      spin: num(o.spin, 0, -10, 10),
      spinAxis: pick(o.spinAxis, ['x', 'y', 'z'], 'y'),
      float: num(o.float, 0, 0, 2),
      shadow: o.shadow !== false,
    };
    if (o.material && m.material !== o.material) warn(`${id}: unknown material "${o.material}", used ${m.material}`);
    if (!m.keys.length) m.keys = [{ t: 0, pos: [0, 0.8, 0] }];
    switch (o.type) {
      case 'text':
        m.text = str(o.text, 'Text', 200);
        m.font = pick(o.font, ['grotesk', 'hand', 'mono'], 'grotesk');
        m.size = num(o.size, 0.6, 0.02, 20);
        m.depth = num(o.depth, 0.15, 0, 10);
        m.spacing = num(o.spacing, 0, -0.5, 2);
        m.side = col(o.side, null);
        m.align = pick(o.align, ['center', 'left', 'right'], 'center');
        m.intro = anim(o.intro, INTROS, 'rise');
        m.outro = anim(o.outro, INTROS, 'fade');
        break;
      case 'box': m.size = vec(o.size, [1, 1, 1]); m.radius = num(o.radius, 0.08, 0, 5); break;
      case 'sphere': m.radius = num(o.radius, 0.6, 0.01, 50); break;
      case 'torus': m.radius = num(o.radius, 0.6, 0.01, 50); m.tube = num(o.tube, 0.2, 0.005, 20); break;
      case 'knot': m.radius = num(o.radius, 0.5, 0.01, 50); m.tube = num(o.tube, 0.16, 0.005, 20); break;
      case 'ring': m.radius = num(o.radius, 0.8, 0.01, 50); m.tube = num(o.tube, 0.04, 0.002, 20); break;
      case 'cylinder': case 'cone': m.radius = num(o.radius, 0.5, 0.01, 50); m.height = num(o.height, 1, 0.01, 50); break;
      case 'capsule': m.radius = num(o.radius, 0.3, 0.01, 50); m.length = num(o.length, 0.8, 0, 50); break;
      case 'coin': m.radius = num(o.radius, 0.5, 0.01, 50); m.label = str(o.label, '', 3); break;
      case 'can': m.radius = num(o.radius, 0.33, 0.02, 20); m.height = num(o.height, 1.25, 0.05, 50); m.label = str(o.label, '', 16); m.labelColor = str(o.labelColor, '#ffffff', 30); m.sub = str(o.sub, '', 24); break;
      case 'phone': m.screen = str(o.screen, '#ff3d8b', 300); m.back = str(o.back, '', 300); m.height = num(o.height, 1.6, 0.1, 20); break;
      case 'card': m.size = Array.isArray(o.size) && o.size.length === 2 ? [num(o.size[0], 1.6, .05, 50), num(o.size[1], 1, .05, 50)] : [1.6, 1];
        m.image = str(o.image, '', 300); m.label = str(o.label, '', 40); break;
      case 'image': m.src = str(o.src, '', 300); m.width = num(o.width, 2, 0.05, 50); break;
      case 'glb': m.src = str(o.src, '', 300); m.fit = num(o.fit, 1.6, 0.05, 50); break;
      case 'particles':
        m.count = Math.round(num(o.count, 400, 1, 4000));
        m.spread = num(o.spread, 5, 0.1, 100);
        m.pointSize = num(o.pointSize ?? o.size, 0.04, 0.002, 2);
        m.motion = pick(o.motion, MOTIONS, 'float');
        m.speed = num(o.speed, 0.3, -20, 20);
        m.start = num(o.start, 0, 0, 600);
        m.seed = Math.round(num(o.seed, 7, 0, 1e6));
        m.shadow = false;
        break;
    }
    s.objects.push(m);
  });
  (Array.isArray(raw.sounds) ? raw.sounds : []).slice(0, 200).forEach((x, i) => {
    if (!x || !SFX.includes(x.sfx)) { warn(`sound ${i + 1}: unknown sfx "${x && x.sfx}", skipped`); return; }
    s.sounds.push({ t: num(x.t, 0, 0, 600), sfx: x.sfx, gain: num(x.gain, 0, -40, 6) });
  });
  const mu = raw.music;
  if (typeof mu === 'string') s.music.style = pick(mu, ['none', 'pulse', 'ambient'], 'none');
  else if (mu && typeof mu === 'object') {
    s.music.style = pick(mu.style, ['none', 'pulse', 'ambient'], 'none');
    s.music.bpm = num(mu.bpm, 120, 60, 180);
    s.music.gain = num(mu.gain, -20, -40, 0);
  }
  return { scene: s, warnings };
}

// Pulls the first JSON object out of whatever Claude replied (code fences, prose around it).
export function extractJSON(text) {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1] : text;
  const a = body.indexOf('{'), b = body.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('No JSON object found in the pasted text');
  return JSON.parse(body.slice(a, b + 1));
}

// Writes a transform key at time t, merging with a key that already sits on that frame.
export function upsertKey(list, t, values, eps = 1 / 120) {
  let k = list.find((x) => Math.abs(x.t - t) < eps);
  if (!k) { k = { t: +t.toFixed(3) }; list.push(k); list.sort((a, b) => a.t - b.t); }
  Object.assign(k, values);
  return k;
}
