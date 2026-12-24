import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '../style/studio.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { Engine, sample } from '../engine/engine.js';
import { normalize, extractJSON, upsertKey, ASPECTS, MATERIALS } from '../engine/schema.js';
import { TEMPLATES } from '../engine/templates.js';
import { buildPrompt } from '../engine/prompt.js';
import { playLive, stopLive, hasAudio } from '../engine/audio.js';
import { exportMP4, exportSize, PRESETS } from '../engine/export.js';
import { isUnlocked, config } from '../shared.js';

const $ = (s) => document.querySelector(s);
const view = $('#view'), cv = $('#cv');
const SAVE = 'os_scene_v1';
const uploads = {}; // name -> object URL
let scene, playing = false, t = 0, last = 0, selected = null, dirty = false;

const eng = new Engine(cv, { width: 1280, height: 720, pixelRatio: Math.min(2, devicePixelRatio || 1) });
const orbit = new OrbitControls(eng.camera, cv);
orbit.enabled = false; orbit.enableDamping = true;
const gizmo = new TransformControls(eng.camera, cv);
gizmo.setSize(0.8);
const gizmoHelper = gizmo.getHelper();
eng.scene.add(gizmoHelper);

config().then((c) => document.querySelectorAll('[data-brand]').forEach((n) => (n.textContent = c.brand || 'nolimit3D')));

// ---------- scene state ----------
function toast(text, ms = 2200) {
  const n = $('#toast'); n.textContent = text; n.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => (n.hidden = true), ms);
}
function save() { try { localStorage.setItem(SAVE, JSON.stringify(scene)); } catch {} }

async function setScene(raw, { keepTime = false, quiet = false } = {}) {
  const { scene: s, warnings } = normalize(raw);
  scene = s;
  if (!keepTime) t = 0;
  t = Math.min(t, scene.duration);
  stopPlay();
  await eng.load(scene, uploads);
  selected = selected && eng.items.has(selected) ? selected : null;
  attachGizmo();
  fit();
  syncUI();
  save();
  const missing = [...eng.items.values()].filter((i) => i.missing).map((i) => i.missing);
  if (missing.length) toast(`Add these in Files: ${[...new Set(missing)].join(', ')}`, 5000);
  else if (!quiet) toast(`Loaded “${scene.title}”`);
  return warnings;
}

// Rebuild after an edit made in the inspector or the gizmo.
let rebuildT;
function rebuild(delay = 0) {
  clearTimeout(rebuildT);
  rebuildT = setTimeout(() => setScene(scene, { keepTime: true, quiet: true }), delay);
}

// ---------- layout ----------
function fit() {
  if (!scene) return;
  const [w, h] = ASPECTS[scene.aspect];
  const box = view.getBoundingClientRect(), pad = 24;
  const k = Math.min((box.width - pad * 2) / w, (box.height - pad * 2 - 44) / h);
  const cw = Math.max(64, Math.floor(w * k)), ch = Math.max(64, Math.floor(h * k));
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  eng.setSize(cw, ch);
  eng.bloom.setSize(cw, ch);
}
new ResizeObserver(fit).observe(view);

// ---------- playback ----------
function frame(now) {
  requestAnimationFrame(frame);
  if (!scene) return;
  if (playing) {
    t += (now - last) / 1000;
    if (t >= scene.duration) { t = 0; if ($('#sound').checked) playLive(scene, 0); }
  }
  last = now;
  if (orbit.enabled) orbit.update();
  gizmoHelper.visible = !!selected;
  eng.render(t);
  if (playing || dirty) { syncTime(); dirty = false; }
}
requestAnimationFrame((n) => { last = n; frame(n); });

function startPlay() {
  if (t >= scene.duration - 0.01) t = 0;
  playing = true; $('#play').textContent = '❚❚'; $('#play').setAttribute('aria-label', 'Pause');
  if ($('#sound').checked) playLive(scene, t);
}
function stopPlay() {
  playing = false; stopLive(); $('#play').textContent = '▶'; $('#play').setAttribute('aria-label', 'Play');
}
$('#play').onclick = () => (playing ? stopPlay() : startPlay());
$('#sound').onchange = () => { if (playing) $('#sound').checked ? playLive(scene, t) : stopLive(); };
$('#scrub').oninput = (e) => { if (playing) stopPlay(); t = +e.target.value * scene.duration; dirty = true; refreshInspectorValues(); };

function syncTime() {
  $('#time').textContent = `${t.toFixed(2)} / ${scene.duration.toFixed(2)} s`;
  $('#scrub').value = scene.duration ? t / scene.duration : 0;
}

function drawMarks() {
  const m = $('#marks'); m.innerHTML = '';
  const pct = (x) => `${(x / scene.duration) * 100}%`;
  for (const s of scene.sounds) {
    const d = document.createElement('i'); d.className = 'mk snd'; d.style.left = pct(s.t); d.title = `${s.sfx} at ${s.t}s`; m.appendChild(d);
  }
  const keys = selected ? (scene.objects.find((o) => o.id === selected) || {}).keys || [] : scene.camera.keys;
  for (const k of keys) {
    const d = document.createElement('i'); d.className = 'mk key' + (selected ? '' : ' cam'); d.style.left = pct(k.t);
    d.title = `${selected || 'camera'} key at ${k.t}s`;
    d.onclick = () => { stopPlay(); t = k.t; dirty = true; refreshInspectorValues(); };
    m.appendChild(d);
  }
}

// ---------- camera modes and gizmo ----------
function setCam(free) {
  eng.freeCam = free; orbit.enabled = free;
  $('#camShot').classList.toggle('on', !free); $('#camFree').classList.toggle('on', free);
  $('#camKey').hidden = !free;
  if (free) {
    const tg = sample(scene.camera.keys, 'target', t, [0, 0.8, 0]);
    orbit.target.set(...tg); orbit.update();
  }
}
$('#camShot').onclick = () => setCam(false);
$('#camFree').onclick = () => setCam(true);
$('#camKey').onclick = () => {
  const p = eng.camera.position, g = orbit.target, r = (v) => +v.toFixed(3);
  upsertKey(scene.camera.keys, t, { pos: [r(p.x), r(p.y), r(p.z)], target: [r(g.x), r(g.y), r(g.z)] });
  save(); drawMarks(); setCam(false); toast(`Camera key set at ${t.toFixed(2)} s`);
};

document.querySelectorAll('[data-gizmo]').forEach((b) => (b.onclick = () => setGizmo(b.dataset.gizmo)));
function setGizmo(mode) {
  gizmo.setMode(mode);
  document.querySelectorAll('[data-gizmo]').forEach((x) => x.classList.toggle('on', x.dataset.gizmo === mode));
}
function attachGizmo() {
  const it = selected && eng.items.get(selected);
  if (it) gizmo.attach(it.root); else gizmo.detach();
}
gizmo.addEventListener('dragging-changed', (e) => {
  orbit.enabled = eng.freeCam && !e.value;
  const it = selected && eng.items.get(selected);
  if (!it) return;
  it.editing = e.value;
  if (!e.value) {
    const o = scene.objects.find((x) => x.id === selected), r = (v) => +v.toFixed(3), R = it.root;
    const vals = gizmo.mode === 'translate' ? { pos: [r(R.position.x), r(R.position.y), r(R.position.z)] }
      : gizmo.mode === 'rotate' ? { rot: [r(THREE.MathUtils.radToDeg(R.rotation.x)), r(THREE.MathUtils.radToDeg(R.rotation.y)), r(THREE.MathUtils.radToDeg(R.rotation.z))] }
      : { scale: Math.abs(R.scale.x - R.scale.y) < 1e-3 && Math.abs(R.scale.x - R.scale.z) < 1e-3 ? r(R.scale.x) : [r(R.scale.x), r(R.scale.y), r(R.scale.z)] };
    upsertKey(o.keys, t, vals);
    save(); drawMarks(); refreshInspectorValues();
    toast(`Key set on ${o.id} at ${t.toFixed(2)} s`);
  }
});

// Click an object in the view to select it.
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let downAt = null;
cv.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
cv.addEventListener('pointerup', (e) => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4 || gizmo.dragging) return;
  const r = cv.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, eng.camera);
  const hits = ray.intersectObjects([...eng.items.values()].map((i) => i.root), true);
  let id = null;
  for (const h of hits) { let n = h.object; while (n && !n.userData.id) n = n.parent; if (n && n.visible) { id = n.userData.id; break; } }
  select(id);
});

function select(id) {
  selected = id;
  attachGizmo();
  if (id) showTab('object');
  renderObjList(); renderInspector(); drawMarks();
}

// ---------- panels ----------
function showTab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach((x) => (x.hidden = x.id !== 'tab-' + name));
  if (name === 'json') $('#json').value = JSON.stringify(scene, null, 2);
}
document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));

function syncUI() {
  $('#aspect').value = scene.aspect;
  $('#dur').value = scene.duration;
  renderObjList(); renderInspector(); drawMarks(); syncTime();
  if (!$('#tab-json').hidden) $('#json').value = JSON.stringify(scene, null, 2);
}

$('#aspect').onchange = (e) => { scene.aspect = e.target.value; rebuild(); };
$('#dur').onchange = (e) => { scene.duration = +e.target.value || scene.duration; rebuild(); };

const tplSel = $('#tpl');
tplSel.innerHTML = '<option value="">Choose…</option>' + TEMPLATES.map((x) => `<option value="${x.id}">${x.name}</option>`).join('');
tplSel.onchange = () => {
  const tp = TEMPLATES.find((x) => x.id === tplSel.value);
  if (tp) { selected = null; setScene(structuredClone(tp.scene)); }
  tplSel.value = '';
};

function renderObjList() {
  const ul = $('#objList'); ul.innerHTML = '';
  const cam = document.createElement('li');
  cam.className = !selected ? 'on' : ''; cam.innerHTML = '<span class="sw cam"></span><b>Camera</b><small>shot</small>';
  cam.onclick = () => select(null); ul.appendChild(cam);
  for (const o of scene.objects) {
    const li = document.createElement('li'); li.className = o.id === selected ? 'on' : '';
    li.innerHTML = `<span class="sw" style="background:${o.color}"></span><b></b><small>${o.type}</small>`;
    li.querySelector('b').textContent = o.type === 'text' ? `${o.id} · “${o.text.slice(0, 14)}”` : o.id;
    li.onclick = () => select(o.id); ul.appendChild(li);
  }
}

const field = (label, html) => `<label class="f"><span>${label}</span>${html}</label>`;
const vecIn = (name) => `<span class="vec" data-vec="${name}"><input type="number" step="0.05"><input type="number" step="0.05"><input type="number" step="0.05"></span>`;

function renderInspector() {
  const box = $('#inspector');
  if (!selected) {
    box.hidden = false;
    box.innerHTML = `<p class="fine">The camera follows its keys in Shot camera. Switch to Free look, frame the shot, then press “Set camera key here”.</p>
      ${field('Field of view', `<input type="number" id="iFov" min="10" max="100" step="1" value="${scene.camera.fov}">`)}
      ${field('Orbit, turns per second', `<input type="number" id="iOrbit" step="0.01" value="${scene.camera.orbit}">`)}
      ${field('Background', `<input type="color" id="iBg" value="${hex6(scene.background)}">`)}
      ${field('Floor', `<select id="iFloor">${['grid', 'podium', 'glossy', 'shadow', 'none'].map((x) => `<option ${x === scene.floor.type ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
      ${field('Floor colour', `<input type="color" id="iFloorC" value="${hex6(scene.floor.color)}">`)}
      ${field('Lights', `<select id="iLights">${['studio', 'dramatic', 'neon', 'soft'].map((x) => `<option ${x === scene.lights.preset ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
      ${field('Rim light', `<input type="color" id="iRim" value="${hex6(scene.lights.rim)}">`)}
      ${field('Glow', `<input type="range" id="iBloom" min="0" max="2" step="0.05" value="${scene.bloom}">`)}
      ${field('Music', `<select id="iMusic">${['none', 'pulse', 'ambient'].map((x) => `<option ${x === scene.music.style ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}`;
    const on = (id, fn, ev = 'change') => (box.querySelector(id)[`on${ev}`] = (e) => { fn(e.target.value); rebuild(120); });
    on('#iFov', (v) => (scene.camera.fov = +v));
    on('#iOrbit', (v) => (scene.camera.orbit = +v));
    on('#iBg', (v) => (scene.background = v), 'input');
    on('#iFloor', (v) => (scene.floor.type = v));
    on('#iFloorC', (v) => (scene.floor.color = v), 'input');
    on('#iLights', (v) => (scene.lights.preset = v));
    on('#iRim', (v) => (scene.lights.rim = v), 'input');
    on('#iBloom', (v) => (scene.bloom = +v), 'input');
    on('#iMusic', (v) => (scene.music.style = v));
    return;
  }
  const o = scene.objects.find((x) => x.id === selected);
  if (!o) { box.hidden = true; return; }
  box.hidden = false;
  let extra = '';
  if (o.type === 'text') extra = field('Text', `<textarea id="iText" rows="2"></textarea>`) +
    field('Font', `<select id="iFont">${['grotesk', 'hand', 'mono'].map((x) => `<option ${x === o.font ? 'selected' : ''}>${x}</option>`).join('')}</select>`) +
    field('Size', `<input type="number" id="iSize" step="0.05" value="${o.size}">`) + field('Depth', `<input type="number" id="iDepth" step="0.02" value="${o.depth}">`);
  if (o.type === 'phone') extra = field('Screen', `<input id="iScreen" value="${o.screen}" placeholder="#ff3d8b or upload:shot.png">`);
  if (o.type === 'card') extra = field('Label', `<input id="iLabel" value="">`) + field('Image', `<input id="iImage" value="${o.image}" placeholder="upload:card.png">`);
  box.innerHTML = `
    <div class="row"><h4>${o.id}</h4><button id="iDel" class="btn ghost sm">Delete</button></div>
    ${field('Colour', `<input type="color" id="iColor" value="${hex6(o.color)}">`)}
    ${field('Material', `<select id="iMat">${MATERIALS.map((x) => `<option ${x === o.material ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
    ${extra}
    ${field('Spin, turns per second', `<input type="number" id="iSpin" step="0.05" value="${o.spin}">`)}
    <h5>Key at the playhead</h5>
    ${field('Position', vecIn('pos'))}${field('Rotation °', vecIn('rot'))}
    ${field('Scale', `<input type="number" id="iScale" step="0.05">`)}${field('Opacity', `<input type="number" id="iOp" step="0.05" min="0" max="1">`)}
    <div class="row"><button id="iKey" class="btn sm">Set key</button><button id="iUnkey" class="btn ghost sm">Remove key here</button></div>
    <p class="fine">Or drag the object in the view: Move, Rotate and Scale write a key at the playhead.</p>`;
  if (o.type === 'text') box.querySelector('#iText').value = o.text;
  if (o.type === 'card') box.querySelector('#iLabel').value = o.label;
  const on = (id, fn, ev = 'change') => { const n = box.querySelector(id); if (n) n[`on${ev}`] = (e) => { fn(e.target.value); rebuild(150); renderObjList(); }; };
  on('#iColor', (v) => (o.color = v), 'input');
  on('#iMat', (v) => (o.material = v));
  on('#iText', (v) => (o.text = v), 'input');
  on('#iFont', (v) => (o.font = v));
  on('#iSize', (v) => (o.size = +v));
  on('#iDepth', (v) => (o.depth = +v));
  on('#iScreen', (v) => (o.screen = v));
  on('#iLabel', (v) => (o.label = v), 'input');
  on('#iImage', (v) => (o.image = v));
  on('#iSpin', (v) => (o.spin = +v));
  box.querySelector('#iDel').onclick = () => { scene.objects = scene.objects.filter((x) => x !== o); selected = null; rebuild(); };
  box.querySelector('#iKey').onclick = () => {
    const rd = (n) => [...box.querySelectorAll(`[data-vec="${n}"] input`)].map((i) => +i.value || 0);
    upsertKey(o.keys, t, { pos: rd('pos'), rot: rd('rot'), scale: +box.querySelector('#iScale').value || 1, opacity: Math.min(1, Math.max(0, +box.querySelector('#iOp').value)) });
    save(); drawMarks(); toast(`Key set on ${o.id} at ${t.toFixed(2)} s`);
  };
  box.querySelector('#iUnkey').onclick = () => {
    const before = o.keys.length;
    o.keys = o.keys.filter((k) => Math.abs(k.t - t) >= 1 / 120);
    if (!o.keys.length) o.keys = [{ t: 0, pos: [0, 0.8, 0] }];
    save(); drawMarks(); refreshInspectorValues();
    toast(before > o.keys.length ? 'Key removed' : 'No key at the playhead');
  };
  refreshInspectorValues();
}

function refreshInspectorValues() {
  const box = $('#inspector'), o = selected && scene.objects.find((x) => x.id === selected);
  if (!o || box.hidden) return;
  const P = sample(o.keys, 'pos', t, [0, 0, 0]), R = sample(o.keys, 'rot', t, [0, 0, 0]), S = sample(o.keys, 'scale', t, 1), A = sample(o.keys, 'opacity', t, 1);
  const set = (n, v) => box.querySelectorAll(`[data-vec="${n}"] input`).forEach((i, k) => (i.value = +v[k].toFixed(3)));
  set('pos', P); set('rot', R);
  const sc = box.querySelector('#iScale'); if (sc) sc.value = +(typeof S === 'number' ? S : S[0]).toFixed(3);
  const op = box.querySelector('#iOp'); if (op) op.value = +A.toFixed(3);
}

const hex6 = (c) => { const x = new THREE.Color(c); return '#' + x.getHexString(); };

$('#addObj').onchange = (e) => {
  const type = e.target.value; e.target.value = '';
  if (!type) return;
  const base = { type, keys: [{ t: 0, pos: [0, 1, 0.6] }] };
  if (type === 'text') Object.assign(base, { text: 'Your text', size: 0.4, depth: 0.1, intro: { style: 'rise', t: Math.max(0, t), stagger: 0.04, dur: 0.6 } });
  if (type === 'particles') Object.assign(base, { count: 400, color: '#ff8fbf', motion: 'float', keys: [{ t: 0, pos: [0, 0, 0] }] });
  if (type === 'coin') Object.assign(base, { color: '#e9c46a', material: 'metal' });
  const ids = new Set(scene.objects.map((o) => o.id)); let n = 1; while (ids.has(type + n)) n++;
  base.id = type + n;
  scene.objects.push(base);
  selected = base.id;
  rebuild();
};

// ---------- Claude ----------
function msg(el, text, kind = '') { const n = $(el); n.hidden = !text; n.className = 'msg ' + kind; n.textContent = text; }
$('#copyPrompt').onclick = async () => {
  const p = buildPrompt({ idea: $('#idea').value, scene, uploads: Object.keys(uploads), edit: $('#editMode').checked });
  try { await navigator.clipboard.writeText(p); toast('Prompt copied, paste it in claude.ai'); }
  catch { $('#reply').value = p; $('#reply').select(); toast('Copy the selected text with Ctrl+C or Cmd+C'); }
};
$('#build').onclick = async () => {
  try {
    const raw = extractJSON($('#reply').value);
    selected = null;
    const w = await setScene(raw);
    msg('#msg', w.length ? `Built, with notes: ${w.join(' · ')}` : 'Built. Press play, then fine-tune in Objects.', w.length ? 'warn' : 'ok');
    $('#reply').value = '';
  } catch (err) { msg('#msg', `Could not build: ${err.message}. Paste Claude's whole reply, including the json block.`, 'err'); }
};
$('#applyJson').onclick = async () => {
  try { const w = await setScene(JSON.parse($('#json').value), { keepTime: true }); msg('#jsonMsg', w.length ? w.join(' · ') : 'Applied', w.length ? 'warn' : 'ok'); }
  catch (err) { msg('#jsonMsg', err.message, 'err'); }
};
$('#copyJson').onclick = () => navigator.clipboard.writeText($('#json').value).then(() => toast('Scene JSON copied'));

// ---------- files ----------
function addFiles(list) {
  for (const f of list) {
    if (!/\.(png|jpe?g|webp|glb|gltf)$/i.test(f.name)) { toast(`${f.name}: use PNG, JPG, WebP, GLB or GLTF`); continue; }
    const name = f.name.replace(/[^\w.-]/g, '_');
    if (uploads[name]) URL.revokeObjectURL(uploads[name]);
    uploads[name] = URL.createObjectURL(f);
  }
  renderFiles();
  rebuild();
}
function renderFiles() {
  const ul = $('#fileList'); ul.innerHTML = '';
  for (const name of Object.keys(uploads)) {
    const li = document.createElement('li');
    li.innerHTML = `<code>upload:${name}</code><button class="btn ghost sm">Use</button>`;
    li.querySelector('button').onclick = () => {
      const glb = /\.(glb|gltf)$/i.test(name), id = name.replace(/\.\w+$/, '').replace(/[^\w-]/g, '').slice(0, 20) || 'file';
      scene.objects.push(glb ? { id, type: 'glb', src: `upload:${name}`, fit: 1.6, keys: [{ t: 0, pos: [0, 0.9, 0] }] }
        : { id, type: 'image', src: `upload:${name}`, width: 2, keys: [{ t: 0, pos: [0, 1, 0] }] });
      selected = id; rebuild(); showTab('object');
    };
    ul.appendChild(li);
  }
}
$('#fileIn').onchange = (e) => addFiles(e.target.files);
const drop = $('#drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('hot'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('hot'); }));
drop.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));

// ---------- export ----------
const dlg = $('#exportDlg');
let abort = null;
function syncHD() {
  const ok = isUnlocked();
  $('#hdBadge').textContent = ok ? 'HD unlocked' : 'HD locked';
  $('#hdBadge').classList.toggle('ok', ok);
  const hd = dlg.querySelector('input[value="hd"]');
  hd.disabled = !ok; $('#hdOpt').classList.toggle('locked', !ok);
  $('#hdNote').textContent = ok ? 'Unlocked' : 'Unlock on the home page, it takes a minute';
  $('#unlockLink').hidden = ok;
  if (ok) hd.checked = true;
}
$('#exportBtn').onclick = () => {
  syncHD(); stopPlay();
  $('#prog').hidden = true; $('#outVid').hidden = true; $('#dl').hidden = true; $('#go').disabled = false;
  dlg.querySelectorAll('.opt small')[0].textContent = `Free for everyone · ${exportSize(scene, 'free').join('×')}`;
  dlg.showModal();
};
$('#closeDlg').onclick = () => { if (abort) abort.abort(); };
$('#go').onclick = async () => {
  const preset = dlg.querySelector('input[name="q"]:checked').value;
  if (preset === 'hd' && !isUnlocked()) return;
  $('#go').disabled = true; $('#prog').hidden = false; $('#dl').hidden = true; $('#outVid').hidden = true;
  const bar = $('#prog i'), lab = $('#prog span');
  abort = new AbortController();
  const t0 = performance.now();
  try {
    const res = await exportMP4(scene, uploads, preset, (p) => { bar.style.width = `${p * 100}%`; lab.textContent = `${Math.round(p * 100)}%`; }, abort.signal);
    const url = URL.createObjectURL(res.blob);
    $('#outVid').src = url; $('#outVid').hidden = false;
    const a = $('#dl'); a.href = url; a.hidden = false;
    a.download = `${(scene.title || 'scene').replace(/[^\w-]+/g, '-').toLowerCase()}-${res.width}x${res.height}-${res.fps}fps.mp4`;
    lab.textContent = `Done in ${((performance.now() - t0) / 1000).toFixed(1)} s · ${(res.blob.size / 1e6).toFixed(1)} MB${res.audio ? '' : hasAudio(scene) ? ' · this browser cannot encode audio' : ''}`;
  } catch (err) {
    lab.textContent = err.name === 'AbortError' ? 'Cancelled' : `Export failed: ${err.message}`;
  } finally { $('#go').disabled = false; abort = null; }
};

// ---------- keys ----------
addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); playing ? stopPlay() : startPlay(); }
  if (e.key === 'w') setGizmo('translate');
  if (e.key === 'e') setGizmo('rotate');
  if (e.key === 'r') setGizmo('scale');
  if (e.key === 'Escape') select(null);
});

// ---------- boot ----------
(async () => {
  const q = new URLSearchParams(location.search);
  let raw = null;
  const tp = TEMPLATES.find((x) => x.id === q.get('t'));
  if (tp) raw = structuredClone(tp.scene);
  else try { raw = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch {}
  syncHD();
  await setScene(raw || structuredClone(TEMPLATES[0].scene), { quiet: true });
  if (q.has('play')) startPlay();
  if (q.get('idea')) { $('#idea').value = q.get('idea').slice(0, 1200); showTab('claude'); toast('Your idea is in, now press “Copy prompt for Claude”', 4000); history.replaceState(null, '', location.pathname); }
  window.__studio = { eng, get scene() { return scene; }, setScene, exportMP4, uploads, seek: (x) => { t = x; dirty = true; } };
})();
