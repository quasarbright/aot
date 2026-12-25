// The menus' behavior: draws the carved titles, buttons, hooks and boards, moves the choice with the mouse or arrow keys,
// opens Controls and Settings from the main menu and from Pause, and fits each screen to the window.
import { carve, hook, board, shard } from './carve.js';

const body = document.body, $$ = (q, at = document) => [...at.querySelectorAll(q)], shown = (e) => e.offsetParent !== null;
const FAR = 500; // how much rope there is to the left of an item, so it always comes from the window's edge

// A title drawn in ice. A screen reader gets the words, and `|` starts a new line.
export function title(el, text = el.textContent, cap = +el.dataset.carve) {
  el.setAttribute('aria-label', text.replace(/\|/g, ' ')); el.innerHTML = text.split('|').map((line) => `<span class="line">${carve(line.trim(), cap)}</span>`).join('');
}
// Every item has a hook waiting out of sight on the left. It shoots through the words of a button, and stops just short of a row on a board.
// Rows in a board's second column get theirs from the right edge, so no rope crosses the first column.
function hang(el, to, size, right) {
  const box = document.createElement('i'), rope = right ? 1500 : FAR; box.className = right ? 'rope right' : 'rope'; box.style.setProperty('--away', right ? `${rope}px` : `${-(to + 140)}px`); box.style[right ? 'right' : 'left'] = `${-rope}px`; box.innerHTML = hook(rope + to, size); el.prepend(box);
}
function item(b) {
  const text = b.textContent.trim(), cap = 48; b.setAttribute('aria-label', text); b.innerHTML = `${carve(text, cap)}${carve(text, cap, 'ember')}`; b.children[0].classList.add('ice'); b.children[1].classList.add('ember');
  const w = parseFloat(b.children[0].getAttribute('width')); b.style.width = `${w + 62 + 96}px`; hang(b, 62 + w + 82, 0.24);
}
const rows = () => $$('.settings label, .key:not(.fixed)').forEach((r) => { if (!r.querySelector('.rope')) hang(r, -10, 0.125, r.dataset.side === 'right'); });
// A slider's track is a splinter of ice that fills up.
function track(input) {
  if (!input.closest('.track')) { const t = document.createElement('span'); t.className = 'track'; input.replaceWith(t); t.append(document.createElement('i'), input); }
  input.previousSibling.innerHTML = shard(224, 16, (input.value - input.min) / (input.max - input.min));
}
const tracks = () => { $$('.settings input[type=range]').forEach(track); rows(); };

const current = () => $$('.screen').find(shown), choices = (s) => $$('button, input', s).filter((e) => shown(e) && !e.disabled);
const ROW = '.item, .settings label, .key:not(.fixed)';
function pick(e) { const s = e.closest('.screen'), row = e.closest(ROW); if (s && row) for (const b of $$(ROW, s)) b.classList.toggle('on', b === row); }
let from = null; // the button that opened Controls or Settings, to come back to
function open(name, by) { from = by; body.dataset.panel = name; const s = current(), back = s && s.querySelector('.back'); if (back) back.focus({ preventScroll: true }); }
function close() { delete body.dataset.panel; if (from && shown(from)) from.focus({ preventScroll: true }); from = null; }

// Bigger windows get bigger menus, and small ones shrink them until everything fits without scrolling.
function fit() {
  const s = current(); if (!s) return; const H = innerHeight, W = innerWidth; s.style.zoom = 1; tracks();
  for (const p of $$('.panel', s)) { const old = p.querySelector('.slab'); if (old) old.remove(); board(p); }
  const top = s.offsetTop, h = top + s.scrollHeight, w = s.offsetLeft + Math.max(...[...s.children].map((e) => e.offsetWidth)); s.style.zoom = Math.min(Math.max(1, Math.min(H / 900, W / 1440)), (H - 50) / h, W / (w + 24), body.dataset.screen === 'pause' || body.dataset.panel ? 9 : Math.max(0.68, W * 0.47 / 648));
}

// Someone who has never played or finished the tutorial starts on it.
function first() {
  let fresh = false; try { fresh = !localStorage.getItem('aot.taught') && !localStorage.getItem('aot.best') && !localStorage.getItem('aot.best2'); } catch { /* private mode */ }
  const play = document.getElementById('play'), tutorial = document.getElementById('tutorial'); play.classList.toggle('go', !fresh); tutorial.classList.toggle('go', fresh);
}
export function startMenus() {
  first();
  $$('[data-carve]').forEach((e) => { if (e.textContent.trim()) title(e); }); $$('.item').forEach(item);
  for (const s of $$('.screen')) { const first = s.querySelector('.item.go') || s.querySelector('.item'); if (first) first.classList.add('on'); }
  document.addEventListener('focusin', (e) => pick(e.target));
  document.addEventListener('mouseover', (e) => { const r = e.target.closest(ROW), b = r && (r.matches('button') ? r : r.querySelector('input, button')); if (b && document.activeElement !== b && !body.dataset.asking) b.focus({ preventScroll: true }); });
  document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.open) open(b.dataset.open, b); else if (b.classList.contains('back')) close(); tracks(); });
  document.addEventListener('input', tracks);
  // Esc goes back one screen before it does anything else.
  addEventListener('keydown', (e) => {
    if (body.dataset.panel && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) close(); return; }
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.code]; if (!by || body.dataset.screen === 'play') return;
    const s = current(); if (!s) return; const all = choices(s), at = all.indexOf(document.activeElement); if (!all.length) return;
    e.preventDefault(); body.classList.add('keyboard'); all[at < 0 ? all.indexOf(s.querySelector('.item.on')) : (at + by + all.length) % all.length].focus({ preventScroll: true });
  }, true);
  new MutationObserver(() => { first(); if (body.dataset.panel && !['menu', 'pause'].includes(body.dataset.screen)) delete body.dataset.panel; fit(); }).observe(body, { attributes: true, attributeFilter: ['data-screen', 'data-panel'] });
  for (const box of $$('.settings')) new MutationObserver(() => { if (box.querySelector('input[type=range]:not(.track input)')) fit(); }).observe(box, { childList: true });
  addEventListener('resize', fit); if (document.fonts) document.fonts.ready.then(fit); fit();
}
