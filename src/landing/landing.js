import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '../style/landing.css';
import { config, isUnlocked, setUnlocked, isOpen, postId } from '../shared.js';
import { PRO_PROMPTS } from './prompts.js';

const $ = (s) => document.querySelector(s);
const ST = 'os_wiz_v1';
let st = (() => { try { return JSON.parse(localStorage.getItem(ST)) || {}; } catch { return {}; } })();
const keep = () => { try { localStorage.setItem(ST, JSON.stringify(st)); } catch {} };

(async () => {
  const c = await config();
  document.querySelectorAll('[data-brand]').forEach((n) => (n.textContent = c.brand || 'Orbit Studio'));
  if (c.handle) $('#byline').textContent = ` by @${c.handle}`;
  $('#kitLink').href = c.pack || '#';

  const target = postId(c.post);
  const steps = [1, ...(target ? [2] : []), ...(c.handle ? [3] : []), 4];
  if (target) $('#postLink').href = c.post;
  if (c.handle) $('#followLink').href = `https://x.com/intent/follow?screen_name=${encodeURIComponent(c.handle)}`, ($('#followLink').textContent = `Follow @${c.handle}`);

  // Real deadline from config.json: after it, new visitors can no longer unlock.
  const open = isOpen(c);
  if (c.deadline && open) {
    const end = Date.parse(c.deadline), box = $('#deadline');
    box.hidden = false;
    $('#dlText').textContent = `Free kit open until ${new Date(end).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    const tick = () => {
      const s = Math.max(0, Math.floor((end - Date.now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
      $('#dlClock').textContent = d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${s % 60}s`;
      if (s === 0) location.reload();
    };
    tick(); setInterval(tick, 1000);
  }

  const show = (name) => {
    document.querySelectorAll('.step').forEach((n) => (n.hidden = n.dataset.step !== String(name)));
    const i = steps.indexOf(name), real = steps.length - 1;
    const done = name === 4 ? real : Math.max(0, i);
    $('#stepNo').textContent = name === 4 ? 'All done' : `Step ${i + 1} of ${real}`;
    $('#doneNo').textContent = `${done} of ${real} done`;
    document.querySelectorAll('.bars i').forEach((b, k) => { b.hidden = k >= real; b.classList.toggle('on', k < done); b.classList.toggle('cur', k === done && name !== 4); });
  };
  const next = (from) => { const n = steps[steps.indexOf(from) + 1]; if (n === 4) finish(); else show(n); };
  const finish = () => { setUnlocked(); st.done = 1; keep(); show(4); paintLocks(); paintPrompts(); };

  if (isUnlocked()) show(4);
  else if (!open) show('closed');
  else show(st.step && st.step !== 4 && steps.includes(st.step) ? st.step : 1);

  document.querySelectorAll('#picks button').forEach((b) => (b.onclick = () => {
    document.querySelectorAll('#picks button').forEach((x) => x.classList.toggle('on', x === b));
    st.pick = b.dataset.pick; keep(); paintPrompts();
  }));
  if (st.pick) document.querySelector(`#picks [data-pick="${st.pick}"]`)?.click();
  $('#go1').onclick = () => { st.step = steps[1]; keep(); next(1); };

  const SAY = {
    other: "That's a different post. Open the post above, tap Share and Copy link",
    profile: "That's a profile. Open the post above, tap Share and Copy link",
    short: "That's a short link. Open the post above, tap Share and Copy link",
    nolink: 'Paste the post link, like x.com/name/status/…',
  };
  $('#go2').onclick = () => {
    const v = $('#postIn').value.trim(), err = $('#postErr');
    let why = null;
    if (!v) why = 'nolink';
    else if (/t\.co\//i.test(v)) why = 'short';
    else if (!postId(v)) why = /(x|twitter)\.com\/\w+\/?$/i.test(v) ? 'profile' : 'nolink';
    else if (postId(v) !== target) why = 'other';
    err.hidden = !why; err.textContent = why ? SAY[why] : '';
    if (!why) { st.step = steps[steps.indexOf(2) + 1]; keep(); next(2); }
  };
  $('#postIn').onkeydown = (e) => e.key === 'Enter' && $('#go2').click();
  $('#followLink').onclick = () => { st.followed = 1; keep(); };
  $('#go3').onclick = () => next(3);
  $('#skip3').onclick = () => next(3);

  paintLocks();
  paintPrompts();
})();

function paintLocks() {
  const ok = isUnlocked();
  document.querySelectorAll('[data-lockb]').forEach((n) => { n.textContent = ok ? 'Open' : 'Locked'; n.classList.toggle('open', ok); });
  if (ok) { document.querySelector('.k1').href = '/studio/'; document.querySelector('.k2').href = $('#kitLink').href; document.querySelector('.k2').setAttribute('download', ''); }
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
      const a = document.createElement('a'); a.className = 'btn sm'; a.href = '/studio/'; a.textContent = 'Open studio';
      foot.append(b, a);
    } else { const a = document.createElement('a'); a.className = 'btn sm'; a.href = '#unlock'; a.textContent = 'Locked · unlock'; foot.append(a); }
    box.appendChild(el);
  }
}

// Live demo: load the real engine only when the section scrolls into view.
const demo = $('#demoCv');
new IntersectionObserver(async (entries, obs) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  obs.disconnect();
  const [{ Engine }, { normalize }, { TEMPLATES }] = await Promise.all([import('../engine/engine.js'), import('../engine/schema.js'), import('../engine/templates.js')]);
  const card = demo.parentElement;
  const eng = new Engine(demo, { width: 1280, height: 720, pixelRatio: Math.min(2, devicePixelRatio || 1) });
  let cur = 0, t0 = performance.now(), visible = true, scene;
  const size = () => { const r = card.getBoundingClientRect(); eng.setSize(Math.round(r.width), Math.round(r.height)); };
  new ResizeObserver(size).observe(card);
  const tabs = $('#demoTabs');
  const use = async (i) => {
    cur = i;
    const tp = TEMPLATES[i], s = normalize(structuredClone(tp.scene)).scene;
    s.aspect = '16:9';
    scene = s; await eng.load(s); size(); t0 = performance.now();
    tabs.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
    $('#demoOpen').href = `/studio/?t=${tp.id}`;
  };
  TEMPLATES.forEach((tp, i) => { const b = document.createElement('button'); b.textContent = tp.name; b.onclick = () => use(i); tabs.appendChild(b); });
  new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(card);
  await use(0);
  const loop = () => {
    requestAnimationFrame(loop);
    if (!visible || !scene) return;
    const t = (performance.now() - t0) / 1000;
    if (t > scene.duration + 0.8) { use((cur + 1) % TEMPLATES.length); return; }
    eng.render(Math.min(t, scene.duration));
  };
  loop();
}, { rootMargin: '200px' }).observe(demo);
