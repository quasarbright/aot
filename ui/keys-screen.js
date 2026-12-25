// The Controls screen: every action with its key. Choose one, then press the new key. It also explains bursts.
import { ACTIONS, codeOf, label, bind, resetKeys, isDefault, onKeys } from '../src/keys.js';

const HOW = { hookL: 'hold', hookR: 'hold', slash: 'hold, then let go', stop: 'hold', giants: 'hold' }; // how the key is used, where a tap isn't enough
const body = document.body, $ = (q) => document.querySelector(q), cap = (code) => `<kbd>${label(code).replace(/[<&]/g, '')}</kbd>`;
export function keysScreen() {
  const list = $('.keys'), bursts = $('.bursts'), said = $('.said'), ASK = 'Click a key to change it.'; let asking = null; said.textContent = ASK;
  const rows = ACTIONS.map((a, i) => { const b = document.createElement('button'), n = document.createElement('span'), k = document.createElement('kbd'); b.className = 'key'; if (i >= Math.ceil((ACTIONS.length + 1) / 2)) b.dataset.side = 'right'; n.textContent = a.name; if (HOW[a.id]) { const h = document.createElement('small'); h.textContent = HOW[a.id]; n.append(' ', h); } b.append(n, k); b.onclick = () => ask(a.id, k); list.append(b); return [a.id, k]; });
  const pause = document.createElement('div'); pause.className = 'key fixed'; pause.innerHTML = '<span>Pause</span><kbd>Esc</kbd>'; list.append(pause); const half = Math.ceil(list.children.length / 2);
  list.style.gridTemplateRows = `repeat(${half}, auto)`;
  const draw = () => {
    $('#resetKeys').disabled = isDefault(); document.querySelectorAll('#burst kbd').forEach((k, i) => { k.textContent = label(codeOf(['burstUp', 'burstDown'][i])); });
    $('#grip kbd').textContent = label(codeOf('slash'));
    for (const [id, k] of rows) k.textContent = label(codeOf(id)); const run = ['forward', 'left', 'back', 'right'].map((id) => cap(codeOf(id)));
    bursts.innerHTML = `<b>Bursts</b><p>A burst throws you hard one way. Tap ${run[0]} twice, fast, while in the air to burst forward. ${run[1]} ${run[2]} ${run[3]} work the same way.</p><p>${cap(codeOf('burstUp'))} and ${cap(codeOf('burstDown'))} burst straight up and down. Only bursts use gas.</p>`;
  };
  const stop = () => { asking = null; delete body.dataset.asking; draw(); };
  function ask(id, k) { stop(); asking = id; body.dataset.asking = id; k.textContent = 'Press a key'; said.textContent = 'Press the new key or mouse button. Esc cancels.'; }
  function take(e, code) {
    if (!asking) return; e.preventDefault(); e.stopImmediatePropagation(); const id = asking;
    if (code === 'Escape') { said.textContent = ASK; return stop(); }
    const before = ACTIONS.map((a) => codeOf(a.id)), no = bind(id, code); if (no) { said.textContent = no; return stop(); }
    const other = ACTIONS.find((a, i) => a.id !== id && codeOf(a.id) !== before[i]); said.textContent = `${ACTIONS.find((a) => a.id === id).name.replace(/ \(hold\)/, '')} is now ${label(codeOf(id))}.${other ? ` ${other.name.replace(/ \(hold\)/, '')} is now ${label(codeOf(other.id))}.` : ''}`; stop();
  }
  // First in line, so a key you're choosing does nothing else.
  addEventListener('keydown', (e) => { if (!e.repeat) take(e, e.code); else if (asking) e.stopImmediatePropagation(); }, true);
  let swallow = false; addEventListener('mousedown', (e) => {
    swallow = false; if (!asking) return; const b = e.target.closest('button');
    if (e.button === 0 && b && b !== document.activeElement) { said.textContent = ASK; return stop(); } // you changed your mind: the click does what it says
    swallow = e.button === 0; take(e, 'Mouse' + e.button);
  }, true);
  addEventListener('click', (e) => { if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true); addEventListener('contextmenu', (e) => { if (body.dataset.panel) { swallow = false; e.preventDefault(); } }, true);
  $('#resetKeys').onclick = () => { resetKeys(); $('.in-controls .back').focus({ preventScroll: true }); said.textContent = 'Every key is back to its default.'; }; onKeys(draw); draw();
  new MutationObserver(() => { if (!body.dataset.panel) { said.textContent = ASK; if (asking) stop(); } }).observe(body, { attributes: true, attributeFilter: ['data-panel'] });
}
