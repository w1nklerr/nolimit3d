// Three.js renderer for a normalized scene. render(t) is a pure function of time,
// so the live preview and the frame-by-frame MP4 export draw exactly the same frames.
import * as THREE from 'three';
import { ASPECTS } from './schema.js';
const ASPECT_RATIO = (a) => { const r = ASPECTS[a]; return r ? r[0] / r[1] : 16 / 9; };
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import grotesk from '../fonts/grotesk.json';
import hand from '../fonts/hand.json';
import mono from '../fonts/mono.json';

const FONTS = (() => { const L = new FontLoader(); return { grotesk: L.parse(grotesk), hand: L.parse(hand), mono: L.parse(mono) }; })();
const D2R = Math.PI / 180;
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export const EASE = {
  linear: (x) => x,
  in: (x) => x * x,
  out: (x) => 1 - (1 - x) * (1 - x),
  inOut: (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  out3: (x) => 1 - Math.pow(1 - x, 3),
  back: (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  elastic: (x) => (x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (2 * Math.PI / 3)) + 1),
  bounce: (x) => {
    const n = 7.5625, d = 2.75;
    if (x < 1 / d) return n * x * x;
    if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
    if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
    return n * (x -= 2.625 / d) * x + 0.984375;
  },
};

// Value of one property at time t from the keys that set it.
export function sample(keys, prop, t, dflt) {
  let prev = null, next = null;
  for (const k of keys) {
    if (k[prop] === undefined) continue;
    if (k.t <= t) prev = k; else { next = k; break; }
  }
  if (!prev && !next) return dflt;
  if (!prev) return next[prop];
  if (!next) return prev[prop];
  const u = (EASE[next.ease || 'inOut'] || EASE.inOut)(clamp01((t - prev.t) / (next.t - prev.t || 1)));
  const a = prev[prop], b = next[prop];
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * u;
  const A = typeof a === 'number' ? [a, a, a] : a, B = typeof b === 'number' ? [b, b, b] : b;
  return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u];
}

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function material(kind, color) {
  const c = new THREE.Color(color);
  switch (kind) {
    case 'matte': return new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0 });
    case 'plastic': return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    case 'metal': return new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 1 });
    case 'chrome': return new THREE.MeshStandardMaterial({ color: c, roughness: 0.06, metalness: 1 });
    case 'glass': return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.04, metalness: 0, transmission: 1, thickness: 0.6, ior: 1.5, transparent: true });
    case 'emissive': return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 3, roughness: 0.5 });
    default: return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
  }
}

const gridShader = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uColor: { value: new THREE.Color(color) }, uFade: { value: 14 } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `uniform vec3 uColor; uniform float uFade; varying vec3 vW;
    float line(vec2 p, float w){ vec2 g = abs(fract(p-0.5)-0.5)/fwidth(p); return 1.0-min(min(g.x,g.y)/w,1.0); }
    void main(){ float a = line(vW.xz*2.0, 1.0)*0.35 + line(vW.xz*0.5, 1.4)*0.55;
      float d = length(vW.xz); a *= 1.0 - smoothstep(uFade*0.35, uFade, d);
      gl_FragColor = vec4(uColor, a); }`,
});

const VignetteShader = {
  uniforms: { tDiffuse: { value: null }, amount: { value: 0.35 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float amount; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv-0.5; float v = 1.0 - amount*smoothstep(0.25, 0.85, length(d)*1.25);
      gl_FragColor = vec4(c.rgb*v, c.a); }`,
};

let dotTex;
function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c); dotTex.colorSpace = THREE.SRGBColorSpace;
  return dotTex;
}

function labelTexture(text, color, bg, w = 512, h = 512, font = '700 220px "Space Grotesk", sans-serif') {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function canTexture(color, text, ink, sub) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), base = new THREE.Color(color), deep = base.clone().multiplyScalar(0.45), lite = base.clone().lerp(new THREE.Color('#ffffff'), 0.12);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#' + deep.getHexString()); gr.addColorStop(0.3, '#' + base.getHexString()); gr.addColorStop(0.7, '#' + lite.getHexString()); gr.addColorStop(1, '#' + deep.getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, H * 0.83, W, 10); g.fillRect(0, H * 0.86, W, 4);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, H * 0.12, W, 6);
  if (text) {
    // The front of the can is u = 0, so the word is drawn across the seam at both edges.
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 330; g.font = `700 ${size}px "Space Grotesk", sans-serif`;
    while (g.measureText(text).width > W * 0.42 && size > 60) { size -= 10; g.font = `700 ${size}px "Space Grotesk", sans-serif`; }
    for (const x of [0, W]) g.fillText(text, x, H * 0.47);
    if (sub) {
      g.font = '500 54px "JetBrains Mono", monospace'; g.globalAlpha = 0.75;
      for (const x of [0, W]) g.fillText(sub, x, H * 0.47 + size * 0.62);
      g.globalAlpha = 1;
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
  return t;
}

function screenTexture(color) {
  // A lock screen: dark wallpaper with soft colour light, built from the given colour and its neighbours.
  const W = 600, H = 1300, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), base = new THREE.Color(color), hsl = {};
  base.getHSL(hsl);
  const tone = (dh, s, l) => '#' + new THREE.Color().setHSL((hsl.h + dh + 1) % 1, s, l).getHexString();
  g.fillStyle = tone(0, Math.min(0.5, hsl.s), 0.06); g.fillRect(0, 0, W, H);
  const blob = (x, y, r, col, a) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col + Math.round(a * 255).toString(16).padStart(2, '0')); rg.addColorStop(1, col + '00'); g.fillStyle = rg; g.fillRect(0, 0, W, H); };
  blob(W * 0.15, H * 0.78, W * 0.95, tone(0, 0.85, 0.5), 0.95);
  blob(W * 0.95, H * 0.55, W * 0.8, tone(0.09, 0.8, 0.55), 0.75);
  blob(W * 0.5, H * 1.05, W * 0.7, tone(-0.08, 0.9, 0.62), 0.7);
  g.fillStyle = 'rgba(255,255,255,.95)'; g.textAlign = 'center';
  g.font = '600 190px "Space Grotesk", sans-serif'; g.fillText('9:41', W / 2, H * 0.27);
  g.fillStyle = 'rgba(255,255,255,.35)';
  const pill = (x, y, w, h) => { g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
  pill(W * 0.36, H * 0.975, W * 0.28, 10);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export class Engine {
  constructor(canvas, { width = 1280, height = 720, pixelRatio = 1, preserve = false } = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: preserve, alpha: false });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Neutral tone mapping keeps product colours true, unlike ACES which shifts hues.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.05, 400);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.environment = this.envMap;
    // Multisampled HDR target, so edges stay smooth through the post-processing chain.
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.35, 0.45, 1.5);
    this.composer.addPass(this.bloom);
    this.vignette = new ShaderPass(VignetteShader);
    this.composer.addPass(this.vignette);
    this.composer.addPass(new OutputPass());
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.items = new Map();
    this.uploads = {};
    this.setSize(width, height);
  }

  setSize(w, h) {
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    // Optional frame: [x, y, w, h] as fractions of the canvas. The scene's own frame (its aspect) is fitted
    // into that box and the view extends around it, used to keep the subject clear of overlaid text.
    const f = this.frame, A = this.data ? ASPECT_RATIO(this.data.aspect) : w / h;
    if (f) {
      let fw = w * f[2], fh = fw / A;
      if (fh > h * f[3]) { fh = h * f[3]; fw = fh * A; }
      const fx = w * (f[0] + f[2] / 2) - fw / 2, fy = h * (f[1] + f[3] / 2) - fh / 2;
      this.camera.aspect = fw / fh;
      this.camera.setViewOffset(fw, fh, -fx, -fy, w, h);
    } else { this.camera.aspect = w / h; this.camera.clearViewOffset(); }
    this.camera.updateProjectionMatrix();
    if (this.data) this.fitText();
  }

  resolve(src) {
    if (!src) return null;
    if (src.startsWith('upload:')) return this.uploads[src.slice(7)] || null;
    if (/^(https?:|data:|blob:|\/)/.test(src)) return src;
    return null;
  }

  clear() {
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map && m.map !== dotTex && m.map.dispose(); m.dispose(); });
    });
    this.scene.remove(this.root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.items.clear();
  }

  async load(scene, uploads = this.uploads) {
    this.uploads = uploads;
    this.clear();
    this.data = scene;
    const bg = new THREE.Color(scene.background);
    this.scene.background = bg;
    this.scene.fog = scene.fog > 0 ? new THREE.Fog(bg, 4 + (1 - scene.fog) * 12, 10 + (1 - scene.fog) * 40) : null;
    this.bloom.strength = scene.bloom;
    this.vignette.uniforms.amount.value = scene.vignette;
    this.buildLights(scene.lights);
    this.buildFloor(scene.floor, scene.background);
    const jobs = scene.objects.map((o) => this.buildObject(o));
    await Promise.all(jobs);
    this.setSize(this.width, this.height);
    this.render(0);
  }

  buildLights(L) {
    const g = new THREE.Group(); this.root.add(g);
    const I = L.intensity;
    const key = new THREE.DirectionalLight(L.key, 1.8 * I);
    key.position.set(-3.5, 6, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 30 });
    key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
    g.add(key);
    const rim = new THREE.DirectionalLight(L.rim, 1.8 * I); rim.position.set(3, 2.5, -5); g.add(rim);
    let env = 0.6;
    if (L.preset === 'studio') { g.add(new THREE.DirectionalLight('#ffffff', 0.5 * I).translateX(5).translateY(2).translateZ(3)); }
    if (L.preset === 'dramatic') { key.intensity = 2.4 * I; rim.intensity = 1.2 * I; env = 0.35; }
    if (L.preset === 'neon') {
      key.intensity = 0.5 * I; rim.intensity = 0.8 * I; env = 0.25;
      const a = new THREE.PointLight(L.rim, 6 * I, 12, 1.6); a.position.set(-3, 1.6, -1.5); g.add(a);
      const b = new THREE.PointLight('#38d6ff', 6 * I, 12, 1.6); b.position.set(3, 1.6, 1.2); g.add(b);
    }
    if (L.preset === 'soft') { key.intensity = 1.2 * I; rim.intensity = 0.6 * I; g.add(new THREE.HemisphereLight('#ffffff', '#222228', 0.5 * I)); env = 0.7; }
    this.scene.environmentIntensity = env;
  }

  buildFloor(F, bgc) {
    const y = F.y;
    if (F.type === 'none') return;
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.38 }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.y = y + 0.001; catcher.receiveShadow = true;
    if (F.type === 'grid') {
      const grid = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), gridShader(F.color));
      grid.rotation.x = -Math.PI / 2; grid.position.y = y; grid.renderOrder = -1;
      this.root.add(grid, catcher);
    } else if (F.type === 'podium') {
      const m = material('matte', F.color === '#ff3d8b' ? '#1a1a1f' : F.color);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.7, 0.3, 96), m);
      p.position.y = y - 0.15; p.castShadow = false; p.receiveShadow = true;
      const rm = material('emissive', F.color === '#ff3d8b' ? '#ff3d8b' : '#ffffff'); rm.emissiveIntensity = F.color === '#ff3d8b' ? 3 : 1.1;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.008, 8, 160), rm);
      ring.rotation.x = Math.PI / 2; ring.position.y = y + 0.002;
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: new THREE.Color(bgc).multiplyScalar(0.7), roughness: 1, envMapIntensity: 0.2 }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = y - 0.3; ground.receiveShadow = true;
      this.root.add(p, ring, ground);
    } else if (F.type === 'glossy') {
      const gm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(bgc).multiplyScalar(0.9), roughness: 0.38, metalness: 0, specularIntensity: 0.35, clearcoat: 0.2, clearcoatRoughness: 0.25, envMapIntensity: 0.06 });
      const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), gm);
      g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true;
      this.root.add(g);
    } else this.root.add(catcher);
  }

  async buildObject(o) {
    const root = new THREE.Group(), motion = new THREE.Group();
    root.add(motion); root.userData.id = o.id;
    this.root.add(root);
    const item = { o, root, motion, mats: [], letters: null, points: null };
    this.items.set(o.id, item);
    const mat = () => { const m = material(o.material, o.color); item.mats.push(m); return m; };
    const add = (geo, m = mat()) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = o.shadow; mesh.receiveShadow = true; motion.add(mesh); return mesh; };
    switch (o.type) {
      case 'box': add(new RoundedBoxGeometry(o.size[0], o.size[1], o.size[2], 5, Math.min(o.radius, Math.min(...o.size) / 2 - 1e-3))); break;
      case 'sphere': add(new THREE.SphereGeometry(o.radius, 96, 64)); break;
      case 'torus': add(new THREE.TorusGeometry(o.radius, o.tube, 48, 160)); break;
      case 'knot': add(new THREE.TorusKnotGeometry(o.radius, o.tube, 300, 40)); break;
      case 'ring': add(new THREE.TorusGeometry(o.radius, o.tube, 24, 200)); break;
      case 'cylinder': add(new THREE.CylinderGeometry(o.radius, o.radius, o.height, 96)); break;
      case 'cone': add(new THREE.ConeGeometry(o.radius, o.height, 96)); break;
      case 'capsule': add(new THREE.CapsuleGeometry(o.radius, o.length, 12, 48)); break;
      case 'coin': {
        const g = new THREE.CylinderGeometry(o.radius, o.radius, o.radius * 0.16, 128);
        const side = mat();
        let face = side;
        if (o.label) { face = material(o.material, o.color); face.map = labelTexture(o.label, '#00000099', '#' + new THREE.Color(o.color).getHexString()); face.map.center.set(0.5, 0.5); face.map.rotation = -Math.PI / 2; item.mats.push(face); }
        const m = add(g, [side, face, face]); m.rotation.x = Math.PI / 2; break;
      }
      case 'can': {
        const r = o.radius, h = o.height, body = h * 0.8, y0 = -h / 2, yb = y0 + h * 0.08;
        const metal = new THREE.MeshStandardMaterial({ color: '#a9acb5', roughness: 0.32, metalness: 1 }); item.mats.push(metal);
        const skin = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: canTexture(o.color, o.label, o.labelColor, o.sub), roughness: 0.34, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2 }); item.mats.push(skin);
        add(new THREE.CylinderGeometry(r, r, body, 128, 1, true), skin).position.y = yb + body / 2;
        // Bottom dome and the tapered neck with its lid, turned from profiles.
        const bot = [[0.001, y0 + h * 0.02], [r * 0.7, y0], [r * 0.92, y0 + h * 0.015], [r, yb]].map(([x, y]) => new THREE.Vector2(x, y));
        add(new THREE.LatheGeometry(bot, 128), metal);
        const yt = yb + body;
        const top = [[r, yt], [r * 0.98, yt + h * 0.03], [r * 0.84, yt + h * 0.085], [r * 0.85, yt + h * 0.1], [r * 0.82, yt + h * 0.1], [r * 0.8, yt + h * 0.085], [0.001, yt + h * 0.075]].map(([x, y]) => new THREE.Vector2(x, y));
        add(new THREE.LatheGeometry(top, 128), metal);
        const tab = add(new RoundedBoxGeometry(r * 0.55, r * 0.02, r * 0.3, 2, r * 0.008), metal);
        tab.position.set(0, yt + h * 0.08, r * 0.12);
        break;
      }
      case 'phone': this.buildPhone(o, motion, item); break;
      case 'card': {
        const [w, h] = o.size;
        const m = add(new RoundedBoxGeometry(w, h, 0.03, 4, Math.min(w, h) * 0.06));
        const url = this.resolve(o.image);
        const tex = url ? await this.texture(url) : o.label ? labelTexture(o.label, '#ffffff', 'rgba(0,0,0,0)', 1024, 640, '700 120px "Space Grotesk", sans-serif') : null;
        if (tex) {
          const fm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35 }); item.mats.push(fm);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.96, h * 0.94), fm); face.position.z = 0.0155; m.add(face);
        }
        break;
      }
      case 'image': {
        const url = this.resolve(o.src);
        if (!url) { item.missing = o.src; break; }
        const tex = await this.texture(url);
        const ar = tex.image.height / tex.image.width;
        const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, side: THREE.DoubleSide }); item.mats.push(m);
        add(new THREE.PlaneGeometry(o.width, o.width * ar), m);
        break;
      }
      case 'glb': {
        const url = this.resolve(o.src);
        if (!url) { item.missing = o.src; break; }
        const gltf = await new GLTFLoader().loadAsync(url);
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const k = o.fit / Math.max(size.x, size.y, size.z, 1e-6);
        model.position.sub(c).multiplyScalar(k); model.scale.setScalar(k);
        model.traverse((n) => { if (n.isMesh) { n.castShadow = o.shadow; n.receiveShadow = true; (Array.isArray(n.material) ? n.material : [n.material]).forEach((m) => item.mats.push(m)); } });
        motion.add(model);
        break;
      }
      case 'text': this.buildText(o, motion, item); break;
      case 'particles': this.buildParticles(o, motion, item); break;
    }
    item.mats.forEach((m) => { m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; });
  }

  texture(url) {
    return new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, rej));
  }

  buildPhone(o, parent, item) {
    const h = o.height, w = h * 0.485, d = h * 0.05, R = w * 0.17;
    const add = (geo, m, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = o.shadow; mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    const tint = new THREE.Color(o.color);
    // Polished metal frame, a satin glass back in the same colour, black glass on the front.
    const frame = new THREE.MeshStandardMaterial({ color: tint.clone().lerp(new THREE.Color('#ffffff'), 0.25), roughness: 0.18, metalness: 1 }); item.mats.push(frame);
    const back = new THREE.MeshPhysicalMaterial({ color: tint.clone().multiplyScalar(0.82), roughness: 0.55, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.45 }); item.mats.push(back);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#030304', roughness: 0.04, clearcoat: 1 }); item.mats.push(glass);
    const rrect = (W, H, r) => { const sh = new THREE.Shape(); sh.moveTo(-W / 2 + r, -H / 2); sh.lineTo(W / 2 - r, -H / 2); sh.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + r); sh.lineTo(W / 2, H / 2 - r); sh.quadraticCurveTo(W / 2, H / 2, W / 2 - r, H / 2); sh.lineTo(-W / 2 + r, H / 2); sh.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - r); sh.lineTo(-W / 2, -H / 2 + r); sh.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + r, -H / 2); return sh; };
    const bv = d * 0.42;
    const fg = new THREE.ExtrudeGeometry(rrect(w - 2 * bv, h - 2 * bv, R - bv), { depth: d - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 8, curveSegments: 24 });
    fg.translate(0, 0, -(d - 2 * bv) / 2);
    add(fg, frame);
    const pane = (z, m, flip) => { const g = new THREE.ShapeGeometry(rrect(w - d * 0.55, h - d * 0.55, R - d * 0.27), 24); const mesh = add(g, m, 0, 0, z); if (flip) mesh.rotation.y = Math.PI; mesh.castShadow = false; mesh.receiveShadow = false; if (flip) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; } return mesh; };
    pane(d / 2 + d * 0.01, glass, false);
    pane(-d / 2 - d * 0.01, back, true);
    // Side buttons.
    [[w / 2, 0.12, 0.13], [-w / 2, 0.2, 0.07], [-w / 2, 0.08, 0.1], [-w / 2, -0.05, 0.1]].forEach(([x, y, len]) => {
      const bt = add(new THREE.CapsuleGeometry(d * 0.14, h * len - d * 0.28, 4, 12), frame, x * 1.005, h * y, 0);
    });
    // Screen.
    const sm = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); item.mats.push(sm);
    const url = this.resolve(o.screen);
    if (url) this.texture(url).then((t) => { sm.map = t; sm.needsUpdate = true; });
    else sm.map = screenTexture(/^#/.test(o.screen) ? o.screen : '#ff3d8b');
    const sw = w * 0.905, sh = h * 0.953, r = R * 0.82, shape = new THREE.Shape();
    shape.moveTo(-sw / 2 + r, -sh / 2); shape.lineTo(sw / 2 - r, -sh / 2); shape.quadraticCurveTo(sw / 2, -sh / 2, sw / 2, -sh / 2 + r);
    shape.lineTo(sw / 2, sh / 2 - r); shape.quadraticCurveTo(sw / 2, sh / 2, sw / 2 - r, sh / 2); shape.lineTo(-sw / 2 + r, sh / 2);
    shape.quadraticCurveTo(-sw / 2, sh / 2, -sw / 2, sh / 2 - r); shape.lineTo(-sw / 2, -sh / 2 + r); shape.quadraticCurveTo(-sw / 2, -sh / 2, -sw / 2 + r, -sh / 2);
    const sg = new THREE.ShapeGeometry(shape, 16), uv = sg.attributes.uv, p = sg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / sw + 0.5, p.getY(i) / sh + 0.5);
    add(sg, sm, 0, 0, d * 0.535).castShadow = false;
    const pill = add(new THREE.CapsuleGeometry(w * 0.042, w * 0.17, 6, 16), new THREE.MeshBasicMaterial({ color: '#000000' }), 0, sh / 2 - w * 0.085, d * 0.54);
    pill.rotation.z = Math.PI / 2; pill.castShadow = false;
    // Camera block: a raised plate with three lenses and a flash.
    const zb = -d / 2, cw = w * 0.5, cx = -w / 2 + w * 0.06 + cw / 2, cy = h / 2 - w * 0.06 - cw / 2;
    add(new RoundedBoxGeometry(cw, cw, d * 0.35, 6, cw * 0.22), back, cx, cy, zb - d * 0.06);
    const ringM = new THREE.MeshStandardMaterial({ color: tint.clone().lerp(new THREE.Color('#ffffff'), 0.35), roughness: 0.15, metalness: 1 }); item.mats.push(ringM);
    const lensM = new THREE.MeshPhysicalMaterial({ color: '#0b0b12', roughness: 0.02, metalness: 0.2, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.6 }); item.mats.push(lensM);
    const eyeM = new THREE.MeshStandardMaterial({ color: '#1b2140', roughness: 0.1, metalness: 0.6 }); item.mats.push(eyeM);
    const lr = cw * 0.2;
    [[-0.22, 0.22], [-0.22, -0.22], [0.22, 0]].forEach(([x, y]) => {
      const X = cx + x * cw, Y = cy + y * cw;
      const ring = add(new THREE.CylinderGeometry(lr * 1.18, lr * 1.22, d * 0.3, 48), ringM, X, Y, zb - d * 0.33); ring.rotation.x = Math.PI / 2;
      const lens = add(new THREE.CylinderGeometry(lr, lr, d * 0.32, 48), lensM, X, Y, zb - d * 0.34); lens.rotation.x = Math.PI / 2;
      const eye = add(new THREE.SphereGeometry(lr * 0.42, 24, 16), eyeM, X, Y, zb - d * 0.44); eye.scale.z = 0.35;
    });
    const fl = add(new THREE.CylinderGeometry(lr * 0.32, lr * 0.32, d * 0.05, 24), new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#ffe9b0', emissiveIntensity: 0.4, roughness: 0.3 }), cx + 0.22 * cw, cy + 0.33 * cw, zb - d * 0.25);
    fl.rotation.x = Math.PI / 2;
    // Optional round badge on the back, e.g. a logo or avatar.
    const burl = this.resolve(o.back);
    if (burl) {
      const bm = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); item.mats.push(bm);
      this.texture(burl).then((t) => { bm.map = t; bm.needsUpdate = true; });
      const disc = add(new THREE.CircleGeometry(w * 0.2, 96), bm, 0, -h * 0.02, -d * 0.56); disc.receiveShadow = false; disc.rotation.y = Math.PI;
      add(new THREE.TorusGeometry(w * 0.2, w * 0.008, 12, 96), ringM, 0, -h * 0.02, -d * 0.56);
    }
  }


  buildText(o, parent, item) {
    const font = FONTS[o.font], res = font.data.resolution, glyphs = font.data.glyphs;
    const lines = o.text.split('\n'), lh = o.size * 1.18;
    const letters = [];
    const face = material(o.material, o.color), side = material(o.material, o.side || '#' + new THREE.Color(o.color).multiplyScalar(0.55).getHexString());
    item.mats.push(face, side);
    let idx = 0;
    lines.forEach((line, li) => {
      const chars = [...line];
      const adv = chars.map((ch) => ((glyphs[ch] || glyphs['?'] || { ha: res * 0.5 }).ha / res) * o.size + o.spacing * o.size);
      const total = adv.reduce((a, b) => a + b, 0) - o.spacing * o.size;
      let x = o.align === 'left' ? 0 : o.align === 'right' ? -total : -total / 2;
      const y = ((lines.length - 1) / 2 - li) * lh;
      chars.forEach((ch, ci) => {
        if (ch.trim()) {
          const geo = new TextGeometry(ch, { font, size: o.size, depth: o.depth, curveSegments: 10,
            bevelEnabled: o.depth > 0, bevelThickness: Math.min(o.depth * 0.18, o.size * 0.03), bevelSize: o.size * 0.018, bevelSegments: 3 });
          geo.computeBoundingBox();
          const c = geo.boundingBox.getCenter(new THREE.Vector3());
          geo.translate(-c.x, -o.size * 0.36, -o.depth / 2);
          const fm = face.clone(), sm = side.clone(); item.mats.push(fm, sm);
          const mesh = new THREE.Mesh(geo, [fm, sm]); mesh.castShadow = o.shadow;
          const g = new THREE.Group(); g.add(mesh); g.position.set(x + c.x, y, 0);
          g.userData = { base: g.position.clone(), i: idx++ };
          parent.add(g); letters.push({ g, mats: [fm, sm] });
        }
        x += adv[ci];
      });
    });
    item.letters = letters;
  }

  buildParticles(o, parent, item) {
    const r = rng(o.seed), n = o.count, base = new Float32Array(n * 3), extra = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = r(), v = r(), w = r();
      if (o.motion === 'orbit') { const rad = o.spread * (0.25 + 0.75 * Math.sqrt(u)); base.set([rad, (v - 0.5) * o.spread * 0.35, w * Math.PI * 2], i * 3); }
      else if (o.motion === 'burst') { const th = u * Math.PI * 2, ph = Math.acos(2 * v - 1), sp = 0.35 + 0.65 * w; base.set([Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp], i * 3); }
      else base.set([(u - 0.5) * o.spread, v * o.spread * 0.6, (w - 0.5) * o.spread], i * 3);
      extra.set([r() * Math.PI * 2, 0.5 + r(), r()], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.PointsMaterial({ color: o.color, size: o.pointSize, map: dotTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    item.mats.push(m);
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; parent.add(pts);
    item.points = { pts, base, extra };
  }

  updateParticles(item, t) {
    const { o } = item, { pts, base, extra } = item.points, pos = pts.geometry.attributes.position.array, n = o.count;
    const lt = t - o.start, sp = o.speed, H = o.spread * 0.6;
    let fade = 1;
    for (let i = 0; i < n; i++) {
      const j = i * 3, ph = extra[j], k = extra[j + 1];
      let x, y, z;
      if (o.motion === 'orbit') { const a = base[j + 2] + lt * sp * k; x = Math.cos(a) * base[j]; z = Math.sin(a) * base[j]; y = base[j + 1] + Math.sin(lt * 0.8 + ph) * 0.08; }
      else if (o.motion === 'burst') {
        const p = lt < 0 ? 0 : 1 - Math.exp(-lt * 2.2 * Math.abs(sp || 1) * k);
        x = base[j] * p * o.spread; y = base[j + 1] * p * o.spread - Math.max(0, lt) * Math.max(0, lt) * 0.08; z = base[j + 2] * p * o.spread;
      } else if (o.motion === 'rise' || o.motion === 'fall') {
        const dir = o.motion === 'rise' ? 1 : -1;
        y = ((base[j + 1] + dir * lt * Math.abs(sp) * k) % H + H) % H; x = base[j] + Math.sin(lt * 0.6 + ph) * 0.12; z = base[j + 2];
      } else { x = base[j] + Math.sin(lt * sp + ph) * 0.25 * k; y = base[j + 1] + Math.sin(lt * sp * 0.7 + ph * 1.3) * 0.2; z = base[j + 2] + Math.cos(lt * sp * 0.8 + ph) * 0.25 * k; }
      pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
    }
    if (o.motion === 'burst') fade = lt < 0 ? 0 : Math.max(0, 1 - Math.max(0, lt - 0.6) / 2.2);
    pts.geometry.attributes.position.needsUpdate = true;
    return fade;
  }

  setOpacity(mats, a) {
    for (const m of mats) {
      const b = m.userData.baseOpacity ?? 1;
      m.opacity = b * a;
      const tr = a < 0.999 || m.userData.baseTransparent;
      if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    }
  }

  // Poses everything for time t without drawing.
  // Text that would run off the frame at any moment is scaled down once for the whole clip,
  // so the preview and the export match and a headline never changes size mid-shot.
  fitText() {
    const texts = [...this.items.values()].filter((it) => it.letters && it.letters.length);
    if (!texts.length || !this.data) return;
    const cam = this.camera, v = new THREE.Vector3(), o = new THREE.Vector3(), L = 0.92;
    for (const it of texts) {
      it.fit = 1;
      if (!it.box) {
        const keep = [it.root.position.clone(), it.root.rotation.clone(), it.root.scale.clone()];
        it.root.position.set(0, 0, 0); it.root.rotation.set(0, 0, 0); it.root.scale.setScalar(1);
        it.motion.position.set(0, 0, 0); it.motion.rotation.set(0, 0, 0);
        for (const { g } of it.letters) { g.position.copy(g.userData.base); g.rotation.set(0, 0, 0); g.scale.setScalar(1); }
        this.root.updateMatrixWorld(true);
        it.box = new THREE.Box3().setFromObject(it.motion);
        it.root.position.copy(keep[0]); it.root.rotation.copy(keep[1]); it.root.scale.copy(keep[2]);
      }
    }
    const N = 48, dur = this.data.duration;
    const fits = new Map(texts.map((it) => [it, 1]));
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * dur;
      this.pose(t);
      this.scene.updateMatrixWorld(true); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      for (const it of texts) {
        if (sample(it.o.keys, 'opacity', t, 1) < 0.05) continue;
        const b = it.box, m = it.root.matrixWorld;
        o.setFromMatrixPosition(m).project(cam);
        if (o.z > 1 || Math.abs(o.x) > L || Math.abs(o.y) > L) continue;
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, behind = false;
        for (let k = 0; k < 8; k++) {
          v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(m).project(cam);
          if (v.z > 1) { behind = true; break; }
          x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
        }
        if (behind) continue;
        let f = fits.get(it);
        if (x1 > L) f = Math.min(f, (L - o.x) / (x1 - o.x));
        if (x0 < -L) f = Math.min(f, (-L - o.x) / (x0 - o.x));
        if (y1 > L) f = Math.min(f, (L - o.y) / (y1 - o.y));
        if (y0 < -L) f = Math.min(f, (-L - o.y) / (y0 - o.y));
        fits.set(it, f);
      }
    }
    for (const it of texts) it.fit = Math.max(0.35, Math.min(1, fits.get(it) * 0.98));
  }

  pose(t) {
    const s = this.data; if (!s) return;
    const C = s.camera;
    if (!this.freeCam) {
    const p = sample(C.keys, 'pos', t, [0, 1.4, 6]), tg = sample(C.keys, 'target', t, [0, 0.8, 0]);
    const cam = new THREE.Vector3(...p), target = new THREE.Vector3(...tg);
    if (C.orbit) { const a = C.orbit * t * Math.PI * 2, d = cam.clone().sub(target); d.applyAxisAngle(new THREE.Vector3(0, 1, 0), a); cam.copy(target).add(d); }
    if (C.shake) { const k = C.shake * 0.05; cam.x += Math.sin(t * 13.1) * k + Math.sin(t * 7.3) * k; cam.y += Math.sin(t * 11.7 + 1) * k; }
    this.camera.position.copy(cam); this.camera.lookAt(target);
    const fov = sample(C.keys, 'fov', t, C.fov);
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    }

    for (const item of this.items.values()) {
      const { o, root, motion } = item;
      if (!item.editing) {
        const P = sample(o.keys, 'pos', t, [0, 0, 0]), R = sample(o.keys, 'rot', t, [0, 0, 0]), S = sample(o.keys, 'scale', t, 1);
        root.position.set(P[0], P[1], P[2]);
        root.rotation.set(R[0] * D2R, R[1] * D2R, R[2] * D2R);
        if (typeof S === 'number') root.scale.setScalar(Math.max(S, 1e-4)); else root.scale.set(Math.max(S[0], 1e-4), Math.max(S[1], 1e-4), Math.max(S[2], 1e-4));
        if (item.fit && item.fit < 1) root.scale.multiplyScalar(item.fit);
      }
      motion.rotation.set(0, 0, 0);
      if (o.spin) motion.rotation[o.spinAxis] = o.spin * t * Math.PI * 2;
      motion.position.y = o.float ? Math.sin(t * Math.PI * 0.8) * o.float * 0.12 : 0;
      let a = sample(o.keys, 'opacity', t, 1);
      if (item.points) a *= this.updateParticles(item, t);
      root.visible = a > 0.002;
      if (item.letters) this.poseLetters(item, t, a);
      else this.setOpacity(item.mats, a);
    }
  }

  poseLetters(item, t, a) {
    const { o, letters } = item;
    for (const { g, mats } of letters) {
      const i = g.userData.i;
      let alpha = a, y = 0, sc = 1, rx = 0, ry = 0;
      const apply = (an, entering) => {
        if (!an) return;
        const st = an.t + i * an.stagger;
        let p = clamp01((t - st) / an.dur);
        if (!entering) p = 1 - p;
        const e = an.style === 'scale' || an.style === 'drop' ? EASE.back(p) : EASE.out3(p), q = 1 - e;
        alpha *= clamp01(p * 1.6);
        if (an.style === 'rise') y -= q * o.size * 1.1;
        if (an.style === 'drop') y += q * o.size * 1.6;
        if (an.style === 'scale') sc *= Math.max(e, 1e-4);
        if (an.style === 'flip') rx += q * 90 * D2R;
        if (an.style === 'spin') ry += q * Math.PI;
      };
      apply(o.intro, true);
      if (o.outro && t > o.outro.t) apply(o.outro, false);
      g.position.set(g.userData.base.x, g.userData.base.y + y, g.userData.base.z);
      g.scale.setScalar(sc); g.rotation.set(rx, ry, 0);
      g.visible = alpha > 0.002;
      this.setOpacity(mats, alpha);
    }
  }

  render(t) {
    this.t = t;
    this.pose(t);
    this.composer.render();
  }

  dispose() {
    this.clear();
    this.envMap.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
