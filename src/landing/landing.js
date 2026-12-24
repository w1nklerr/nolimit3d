import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '../style/landing.css';
import { config, isUnlocked, setUnlocked, isOpen, postId } from '../shared.js';
import { PRO_PROMPTS } from './prompts.js';
import { TEMPLATES } from '../engine/templates.js';

const $ = (s) => document.querySelector(s);
const ST = 'os_wiz_v1';
let st = (() => { try { return JSON.parse(localStorage.getItem(ST)) || {}; } catch { return {}; } })();
const keep = () => { try { localStorage.setItem(ST, JSON.stringify(st)); } catch {} };

// Prompt bar: the idea travels to the studio's Claude box.
$('#ask').onsubmit = (e) => {
  e.preventDefault();
  const v = $('#askIn').value.trim();
  location.href = '/studio/' + (v ? `?idea=${encodeURIComponent(v)}` : '');
};

// Template ribbon.
const rib = $('#ribbon');
for (const tp of TEMPLATES) {
  const a = document.createElement('a');
  a.className = 'tcard'; a.href = `/studio/?t=${tp.id}`;
  a.innerHTML = `<img alt="" loading="lazy" src="/art/t_${tp.id}.jpg"><div><b></b><small></small></div>`;
  a.querySelector('b').textContent = tp.name; a.querySelector('small').textContent = tp.hint;
  rib.appendChild(a);
}

(async () => {
  const c = await config();
  document.querySelectorAll('[data-brand]').forEach((n) => (n.textContent = c.brand || 'nolimit3D'));
  if (c.handle) $('#byline').textContent = ` by @${c.handle}`;
  $('#kitLink').href = c.pack || '#';

  const target = postId(c.post);
  const followUrl = c.handle ? `https://x.com/intent/follow?screen_name=${encodeURIComponent(c.handle)}` : '';
  const steps = [1, ...(target ? [2] : []), ...(c.handle && !st.followed ? [3] : [])];
  if (!target) $('[data-tile="2"]').remove();
  if (!steps.includes(3)) $('[data-tile="3"]').remove();
  $('#stepCount').textContent = ['one', 'two', 'three'][steps.length - 1] + (steps.length > 1 ? ' quick steps' : ' quick step');
  document.querySelectorAll('.tile:not(.lockt)').forEach((t, i) => (t.querySelector('.num').textContent = i + 1));
  if (target) $('#postLink').href = c.post;
  if (steps.includes(3)) {
    $('#followLink').href = followUrl;
    $('#followLink').textContent = `Follow @${c.handle}`;
  }

  // Real deadline from config.json: after it, new visitors can no longer unlock.
  const open = isOpen(c);
  if (c.deadline && open && !isUnlocked()) {
    const end = Date.parse(c.deadline);
    $('#deadline').hidden = false;
    $('#dlText').textContent = `Free until ${new Date(end).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
    const tick = () => {
      const s = Math.max(0, Math.floor((end - Date.now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
      $('#dlClock').textContent = d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s % 60}s`;
      if (s === 0) location.reload();
    };
    tick(); setInterval(tick, 1000);
  }

  const show = (cur) => {
    const ci = cur === 'done' ? steps.length : steps.indexOf(cur);
    document.querySelectorAll('.tile:not(.lockt)').forEach((t) => {
      const i = steps.indexOf(+t.dataset.tile);
      t.classList.toggle('done', i < ci); t.classList.toggle('cur', i === ci); t.classList.toggle('next', i > ci);
      t.querySelectorAll('button, input, a.btn').forEach((x) => (x.tabIndex = i === ci ? 0 : -1));
    });
    const done = cur === 'done';
    $('.lockt').classList.toggle('opened', done);
    $('#got').hidden = !done;
    $('#lockTitle').textContent = done ? 'Kit open' : 'Kit locked';
    $('#lockSub').textContent = done ? 'Saved on this device' : 'Finish the steps to open it';
  };
  const next = (from) => {
    const n = steps[steps.indexOf(from) + 1];
    if (n === undefined) finish(); else { st.step = n; keep(); show(n); }
  };
  const finish = () => { setUnlocked(); st.done = 1; keep(); show('done'); paintKit(); paintPrompts(); };

  if (isUnlocked()) show('done');
  else if (!open) { $('#track').classList.add('shut'); $('#closed').hidden = false; show(steps[0]); }
  else show(st.step && steps.includes(st.step) ? st.step : steps[0]);

  const picks = document.querySelectorAll('#picks button');
  const setPick = (p) => picks.forEach((x) => x.classList.toggle('on', x.dataset.pick === p));
  picks.forEach((b) => (b.onclick = () => { st.pick = b.dataset.pick; keep(); setPick(st.pick); paintPrompts(); }));
  if (st.pick) setPick(st.pick);
  $('#go1').onclick = () => next(1);

  const SAY = {
    other: "That's a different post. Open the post, tap Share and Copy link",
    profile: "That's a profile. Open the post, tap Share and Copy link",
    short: "That's a short link. Open the post, tap Share and Copy link",
    nolink: 'Paste the post link, like x.com/name/status/…',
  };
  if (target) {
    $('#go2').onclick = () => {
      const v = $('#postIn').value.trim(), err = $('#postErr');
      let why = null;
      if (!v) why = 'nolink';
      else if (/t\.co\//i.test(v)) why = 'short';
      else if (!postId(v)) why = /(x|twitter)\.com\/\w+\/?$/i.test(v) ? 'profile' : 'nolink';
      else if (postId(v) !== target) why = 'other';
      err.hidden = !why; err.textContent = why ? SAY[why] : '';
      if (!why) next(2);
    };
    $('#postIn').onkeydown = (e) => e.key === 'Enter' && $('#go2').click();
  }
  if (steps.includes(3)) {
    $('#followLink').onclick = () => { st.followed = 1; keep(); };
    $('#go3').onclick = () => next(3);
    $('#skip3').onclick = () => next(3);
  }

  // Follow popup on entry, until the visitor taps Follow; "Not now" hides it for this visit.
  if (c.handle && !st.followed && !sessionStorage.getItem('os_fol_later')) {
    const fol = $('#fol');
    $('#folHandle').textContent = '@' + c.handle;
    $('#folGo').href = followUrl;
    const close = () => { fol.classList.remove('in'); setTimeout(() => (fol.hidden = true), 250); };
    const later = () => { try { sessionStorage.setItem('os_fol_later', '1'); } catch {} close(); };
    $('#folGo').onclick = () => {
      st.followed = 1; keep(); close();
      const tile = $('[data-tile="3"]');
      if (tile && !isUnlocked()) {
        const at = steps.indexOf(3); steps.splice(at, 1); tile.remove();
        $('#stepCount').textContent = ['one quick step', 'two quick steps', 'three quick steps'][steps.length - 1];
        document.querySelectorAll('.tile:not(.lockt)').forEach((t, i) => (t.querySelector('.num').textContent = i + 1));
        if (st.step === 3 || !steps.includes(st.step)) { if (st.step === 3 && at >= steps.length) finish(); else show(steps.includes(st.step) ? st.step : steps[0]); }
      }
    };
    $('#folSkip').onclick = later; $('#folX').onclick = later;
    fol.onclick = (e) => e.target === fol && later();
    addEventListener('keydown', (e) => e.key === 'Escape' && !fol.hidden && later());
    setTimeout(() => { fol.hidden = false; requestAnimationFrame(() => fol.classList.add('in')); }, 700);
  }

  paintKit();
  paintPrompts();
})();

function paintKit() {
  const ok = isUnlocked();
  $('#kitBox').classList.toggle('open', ok);
  $('#kitState').textContent = ok ? 'Open' : 'Locked';
  const cta = $('#kitCta');
  if (ok) { cta.textContent = 'Download the kit'; cta.href = $('#kitLink').href; cta.setAttribute('download', ''); }
}

function paintPrompts() {
  const ok = isUnlocked(), order = { product: 'Product', logo: 'Logo', title: 'Title', social: 'Social' }[st.pick] || 'Product';
  const list = [...PRO_PROMPTS].sort((a, b) => (b.tag === order) - (a.tag === order));
  const box = $('#plist'); box.innerHTML = '';
  for (const p of list) {
    const el = document.createElement('article'); el.className = 'pc' + (ok ? '' : ' locked');
    el.innerHTML = `<div class="pc-top"><span class="tag">${p.tag}</span><h3></h3></div><p></p><div class="pc-foot"></div>`;
    el.querySelector('h3').textContent = p.title;
    el.querySelector('p').textContent = ok ? p.text : p.text.replace(/[^\s.,]/g, '•').slice(0, 150);
    const foot = el.querySelector('.pc-foot');
    if (ok) {
      const b = document.createElement('button'); b.className = 'btn sm dark'; b.textContent = 'Copy';
      b.onclick = () => navigator.clipboard.writeText(p.text).then(() => { b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1400); });
      const a = document.createElement('a'); a.className = 'btn sm'; a.href = `/studio/?idea=${encodeURIComponent(p.text)}`; a.textContent = 'Use in studio';
      foot.append(b, a);
    } else { const a = document.createElement('a'); a.className = 'btn sm'; a.href = '#unlock'; a.textContent = 'Locked · unlock'; foot.append(a); }
    box.appendChild(el);
  }
}

// Hero: the real engine plays the templates behind the prompt bar.
(async () => {
  const cv = $('#heroCv'), stage = cv.parentElement;
  const [{ Engine }, { normalize }] = await Promise.all([import('../engine/engine.js'), import('../engine/schema.js')]);
  const eng = new Engine(cv, { width: 1280, height: 720, pixelRatio: Math.min(1.5, devicePixelRatio || 1) });
  let cur = 0, t0 = performance.now(), visible = true, scene, loading = false;
  // Keep the scene's own frame clear of the headline, the prompt bar and the template tabs.
  const size = () => {
    const r = stage.getBoundingClientRect(), wide = r.width > 900;
    const txt = $('.stage-sub').getBoundingClientRect(), form = $('#ask').getBoundingClientRect(), tabs = $('#heroTabs').getBoundingClientRect();
    if (wide) {
      const x = (Math.max(form.right, txt.right) - r.left + 28) / r.width;
      eng.frame = [x, 0.05, 0.98 - x, (tabs.top - r.top - 12) / r.height - 0.05];
    } else {
      const y = (txt.bottom - r.top + 10) / r.height;
      eng.frame = [0.03, y, 0.94, (tabs.top - r.top - 8) / r.height - y];
    }
    eng.setSize(Math.max(64, Math.round(r.width)), Math.max(64, Math.round(r.height)));
  };
  new ResizeObserver(size).observe(stage);
  const tabs = $('#heroTabs');
  const use = async (i) => {
    if (loading) return; loading = true;
    cur = i;
    const s = normalize(structuredClone(TEMPLATES[i].scene)).scene;
    scene = s; await eng.load(s); size(); t0 = performance.now(); loading = false;
    tabs.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
  };
  TEMPLATES.forEach((tp, i) => { const b = document.createElement('button'); b.textContent = tp.name; b.onclick = () => use(i); tabs.appendChild(b); });
  new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(stage);
  await use(0);
  const loop = () => {
    requestAnimationFrame(loop);
    if (!visible || !scene || loading) return;
    const t = (performance.now() - t0) / 1000;
    if (t > scene.duration + 1) { use((cur + 1) % TEMPLATES.length); return; }
    eng.render(Math.min(t, scene.duration));
  };
  loop();
})();
