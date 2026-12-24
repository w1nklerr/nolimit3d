// State shared by the landing page and the studio. Everything stays in the visitor's browser.
const KEY = 'os_unlock_v1';
export const isUnlocked = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setUnlocked = () => { try { localStorage.setItem(KEY, '1'); } catch {} };
let cfg;
export async function config() {
  if (!cfg) cfg = fetch('/config.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
  return cfg;
}
// The kit is free to unlock until the deadline set in config.json; after it the steps close for real.
export const isOpen = (c) => !c.deadline || Date.now() < Date.parse(c.deadline);
export function postId(url) {
  const m = String(url || '').match(/(?:x|twitter)\.com\/[^/]+\/status(?:es)?\/(\d{5,25})/i);
  return m ? m[1] : null;
}
