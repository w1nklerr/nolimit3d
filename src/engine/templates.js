// Starter scenes. Each is plain scene JSON, the same format Claude writes.
export const TEMPLATES = [
  {
    id: 'product', name: 'Product spin', hint: 'Phone turns from its back to the screen, title rises',
    scene: {
      title: 'Product spin', duration: 6, aspect: '16:9', background: '#0b0b0e',
      floor: { type: 'podium', color: '#ff3d8b' }, lights: { preset: 'studio', rim: '#ff3d8b' }, bloom: 0.45, fog: 0.4,
      camera: { fov: 32, keys: [
        { t: 0, pos: [0.6, 1.1, 7.4], target: [0, 0.95, 0] },
        { t: 6, pos: [-0.4, 1.25, 5.2], target: [0, 1.0, 0], ease: 'inOut' }] },
      objects: [
        { id: 'phone', type: 'phone', height: 1.75, color: '#ff3d8b', screen: '#ff3d8b', back: '/avatar.jpg', float: 0.4,
          keys: [{ t: 0, pos: [0, -1.2, 0], rot: [0, 150, 0], opacity: 0 }, { t: 0.9, pos: [0, 1.0, 0], rot: [0, 200, 0], opacity: 1, ease: 'out3' }, { t: 2.6, rot: [0, 200, 0] }, { t: 3.6, rot: [0, 345, 0], ease: 'inOut' }, { t: 6, rot: [0, 385, 0], ease: 'inOut' }] },
        { id: 'title', type: 'text', text: 'BUILT DIFFERENT', font: 'grotesk', size: 0.32, depth: 0.06, color: '#ffffff',
          keys: [{ t: 0, pos: [0, 2.4, -0.6] }], intro: { style: 'rise', t: 1.3, stagger: 0.05, dur: 0.6 } },
        { id: 'dust', type: 'particles', count: 500, spread: 7, pointSize: 0.03, color: '#ff8fbf', motion: 'float', speed: 0.4, keys: [{ t: 0, pos: [0, 0, -1], opacity: 0.7 }] },
      ],
      sounds: [{ t: 0.1, sfx: 'whoosh' }, { t: 0.85, sfx: 'impact', gain: -4 }, { t: 2.65, sfx: 'whoosh', gain: -6 }, { t: 1.3, sfx: 'shimmer', gain: -6 }],
      music: { style: 'pulse', bpm: 112, gain: -22 },
    },
  },
  {
    id: 'logo', name: 'Logo reveal', hint: 'Chrome coin flips in, sparks burst, name drops',
    scene: {
      title: 'Logo reveal', duration: 5, aspect: '16:9', background: '#08080a',
      floor: { type: 'glossy' }, lights: { preset: 'studio', rim: '#ff3d8b' }, bloom: 0.6, vignette: 0.55, fog: 0.7,
      camera: { fov: 30, keys: [{ t: 0, pos: [0, 1.3, 6.8], target: [0, 1.1, 0] }, { t: 5, pos: [0, 1.2, 5.6], target: [0, 1.1, 0] }] },
      objects: [
        { id: 'coin', type: 'coin', radius: 0.62, color: '#f0f0f5', material: 'chrome', label: 'S',
          keys: [{ t: 0, pos: [0, 1.25, 0], rot: [0, 0, 0], scale: 0.001 }, { t: 0.8, scale: 1, ease: 'back' }, { t: 0.4, rot: [0, 0, 0] }, { t: 1.6, rot: [0, 720, 0], ease: 'out3' }] },
        { id: 'halo', type: 'ring', radius: 0.9, tube: 0.012, color: '#ff3d8b', material: 'emissive', shadow: false,
          keys: [{ t: 0, pos: [0, 1.25, -0.1], scale: 0.4, opacity: 0 }, { t: 1.6, scale: 0.4, opacity: 0 }, { t: 1.75, opacity: 1 }, { t: 2.6, scale: 1.25, opacity: 0, ease: 'out3' }] },
        { id: 'sparks', type: 'particles', count: 900, spread: 3.4, pointSize: 0.035, color: '#ff5fa2', motion: 'burst', speed: 1, start: 1.6, keys: [{ t: 0, pos: [0, 1.25, 0] }] },
        { id: 'name', type: 'text', text: 'STUDIO', font: 'grotesk', size: 0.36, depth: 0.08, color: '#ffffff', spacing: 0.08,
          keys: [{ t: 0, pos: [0, 0.32, 0] }], intro: { style: 'drop', t: 1.9, stagger: 0.06, dur: 0.55 } },
      ],
      sounds: [{ t: 0, sfx: 'rise', gain: -6 }, { t: 1.6, sfx: 'impact' }, { t: 1.62, sfx: 'shimmer', gain: -4 }, { t: 1.9, sfx: 'tick' }, { t: 2.0, sfx: 'tick' }, { t: 2.1, sfx: 'tick' }],
      music: 'none',
    },
  },
  {
    id: 'title', name: '3D title', hint: 'Extruded headline flips in over the pink grid',
    scene: {
      title: '3D title', duration: 5, aspect: '16:9', background: '#000000',
      floor: { type: 'grid', color: '#ff3d8b' }, lights: { preset: 'studio', rim: '#ff3d8b' }, bloom: 0.3, fog: 0.55,
      camera: { fov: 34, orbit: 0.02, keys: [{ t: 0, pos: [-1.6, 0.9, 6.2], target: [0, 0.9, 0] }, { t: 5, pos: [1.2, 1.5, 5.4], target: [0, 0.95, 0] }] },
      objects: [
        { id: 'line1', type: 'text', text: 'MAKE IT', font: 'grotesk', size: 0.62, depth: 0.28, color: '#ffffff', side: '#ff3d8b',
          keys: [{ t: 0, pos: [0, 1.45, 0] }], intro: { style: 'flip', t: 0.2, stagger: 0.06, dur: 0.7 } },
        { id: 'line2', type: 'text', text: '3D', font: 'hand', size: 1.0, depth: 0.32, color: '#ff3d8b', side: '#7a1240', material: 'glossy',
          keys: [{ t: 0, pos: [0, 0.55, 0.2] }], intro: { style: 'scale', t: 0.85, stagger: 0.12, dur: 0.6 } },
      ],
      sounds: [{ t: 0.2, sfx: 'whoosh', gain: -3 }, { t: 0.9, sfx: 'pop' }, { t: 1.02, sfx: 'pop' }, { t: 1.1, sfx: 'bass', gain: -3 }],
      music: { style: 'pulse', bpm: 120, gain: -22 },
    },
  },
  {
    id: 'card', name: 'Card drop', hint: 'Payment card bounces in with coins',
    scene: {
      title: 'Card drop', duration: 5, aspect: '4:5', background: '#0d0d12',
      floor: { type: 'shadow' }, lights: { preset: 'soft', rim: '#9a7bff' }, bloom: 0.25, fog: 0.2,
      camera: { fov: 34, keys: [{ t: 0, pos: [0, 2.6, 6.4], target: [0, 0.7, 0] }, { t: 5, pos: [0.5, 2.1, 5.6], target: [0, 0.7, 0] }] },
      objects: [
        { id: 'card', type: 'card', size: [2.1, 1.32], color: '#ff3d8b', material: 'plastic', label: 'FLUX PAY',
          keys: [{ t: 0, pos: [0, 4.5, 0], rot: [-60, 20, -10] }, { t: 1.1, pos: [0, 0.75, 0], rot: [-12, -8, 4], ease: 'bounce' }, { t: 5, rot: [-12, 10, 2] }] },
        { id: 'coin1', type: 'coin', radius: 0.26, color: '#e9c46a', material: 'metal', keys: [{ t: 0, pos: [-1.3, 4, 0.8], rot: [70, 0, 0] }, { t: 1.4, pos: [-1.25, 0.27, 0.7], rot: [90, 0, 30], ease: 'bounce' }] },
        { id: 'coin2', type: 'coin', radius: 0.22, color: '#e9c46a', material: 'metal', keys: [{ t: 0, pos: [1.4, 4.4, 0.5], rot: [40, 0, 0] }, { t: 1.6, pos: [1.3, 0.23, 0.6], rot: [90, 0, -20], ease: 'bounce' }] },
        { id: 'price', type: 'text', text: 'Pay in one tap', font: 'grotesk', size: 0.22, depth: 0.03, color: '#ffffff',
          keys: [{ t: 0, pos: [0, 2.05, 0] }], intro: { style: 'rise', t: 1.6, stagger: 0.025, dur: 0.5 } },
      ],
      sounds: [{ t: 0.05, sfx: 'whoosh' }, { t: 0.62, sfx: 'click' }, { t: 1.0, sfx: 'click', gain: -6 }, { t: 1.05, sfx: 'tick' }, { t: 1.25, sfx: 'tick' }, { t: 1.6, sfx: 'shimmer', gain: -6 }],
      music: { style: 'ambient', bpm: 90, gain: -22 },
    },
  },
  {
    id: 'can', name: 'Can drop', hint: 'Drink can rises on a podium, title rises above',
    scene: {
      title: 'Can drop', duration: 6, aspect: '16:9', background: '#0b0b0e',
      floor: { type: 'podium', color: '#ff3d8b' }, lights: { preset: 'studio', rim: '#ff3d8b' }, bloom: 0.45, fog: 0.4,
      camera: { fov: 32, keys: [
        { t: 0, pos: [0.6, 1.1, 7.4], target: [0, 0.95, 0] },
        { t: 6, pos: [-0.4, 1.25, 5.2], target: [0, 1.0, 0], ease: 'inOut' }] },
      objects: [
        { id: 'can', type: 'can', radius: 0.44, height: 1.66, color: '#ff3d8b', label: 'VOLT', sub: 'ZERO SUGAR', float: 0.4,
          keys: [{ t: 0, pos: [0, -1.2, 0], rot: [0, -150, 0], opacity: 0 }, { t: 0.9, pos: [0, 1.1, 0], rot: [0, -30, 0], opacity: 1, ease: 'out3' }, { t: 6, rot: [0, 30, 0], ease: 'inOut' }] },
        { id: 'title', type: 'text', text: 'FULL VOLTAGE', font: 'grotesk', size: 0.32, depth: 0.06, color: '#ffffff',
          keys: [{ t: 0, pos: [0, 2.6, -0.6] }], intro: { style: 'rise', t: 1.3, stagger: 0.05, dur: 0.6 } },
        { id: 'dust', type: 'particles', count: 500, spread: 7, pointSize: 0.03, color: '#ff8fbf', motion: 'float', speed: 0.4, keys: [{ t: 0, pos: [0, 0, -1], opacity: 0.7 }] },
      ],
      sounds: [{ t: 0.1, sfx: 'whoosh' }, { t: 0.85, sfx: 'impact', gain: -4 }, { t: 1.3, sfx: 'shimmer', gain: -6 }],
      music: { style: 'pulse', bpm: 112, gain: -22 },
    },
  },
  {
    id: 'shapes', name: 'Neon shapes', hint: 'Glass, chrome and neon forms on a loop',
    scene: {
      title: 'Neon shapes', duration: 6, aspect: '1:1', background: '#050508',
      floor: { type: 'glossy' }, lights: { preset: 'neon', rim: '#ff3d8b' }, bloom: 0.5, vignette: 0.45, fog: 0.5,
      camera: { fov: 36, orbit: 0.05, keys: [{ t: 0, pos: [0, 1.5, 6.2], target: [0, 0.9, 0] }] },
      objects: [
        { id: 'glass', type: 'sphere', radius: 0.62, color: '#ffffff', material: 'glass', float: 0.6, keys: [{ t: 0, pos: [0, 1.0, 0] }] },
        { id: 'knot', type: 'knot', radius: 0.36, tube: 0.11, color: '#c9c9d2', material: 'chrome', spin: 0.15, spinAxis: 'x', float: 0.4, keys: [{ t: 0, pos: [-1.55, 1.0, -0.4] }] },
        { id: 'neon', type: 'torus', radius: 0.42, tube: 0.05, color: '#ff3d8b', material: 'emissive', spin: 0.2, spinAxis: 'y', float: 0.5, keys: [{ t: 0, pos: [1.55, 1.05, -0.3], rot: [70, 0, 0] }] },
        { id: 'cube', type: 'box', size: [0.5, 0.5, 0.5], radius: 0.08, color: '#38d6ff', material: 'glossy', spin: -0.1, keys: [{ t: 0, pos: [0, 0.25, 1.1], rot: [0, 30, 0] }] },
      ],
      sounds: [],
      music: { style: 'ambient', bpm: 80, gain: -20 },
    },
  },
];
