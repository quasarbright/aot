// The big words on a cut: block capitals with chipped corners, drawn here so they match the ice.
// Each letter is its width and its outlines on a grid 100 high, holes included. Only the letters the words need.
const SHAPES = {
  A: [72, 'M0 100L0 22L22 0L50 0L72 22L72 100L46 100L46 74L26 74L26 100ZM26 31L26 53L46 53L46 31L40 25L32 25Z'],
  B: [72, 'M0 0L58 0L70 12L70 40L62 49L72 59L72 88L60 100L0 100ZM26 22L26 40L45 40L45 22ZM26 60L26 78L46 78L46 60Z'],
  C: [70, 'M20 0L70 0L64 26L34 26L26 34L26 66L34 74L70 74L64 100L20 100L0 80L0 20Z'],
  D: [72, 'M0 0L50 0L72 22L72 78L50 100L0 100ZM26 25L26 75L39 75L46 68L46 32L39 25Z'],
  E: [64, 'M0 0L64 0L58 24L26 24L26 38L54 38L48 61L26 61L26 76L64 76L58 100L0 100Z'],
  F: [64, 'M0 0L64 0L58 24L26 24L26 41L54 41L48 65L26 65L26 100L0 100Z'],
  H: [72, 'M0 0L26 0L26 37L46 37L46 0L72 0L72 100L46 100L46 62L26 62L26 100L0 100Z'],
  I: [26, 'M0 0L26 0L26 92L18 100L0 100Z'],
  L: [62, 'M0 0L26 0L26 75L62 75L56 100L0 100Z'],
  M: [94, 'M0 100L0 0L24 0L47 34L70 0L94 0L94 100L68 100L68 46L47 76L26 46L26 100Z'],
  N: [74, 'M0 100L0 0L24 0L48 48L48 0L74 0L74 100L50 100L26 52L26 100Z'],
  O: [74, 'M22 0L52 0L74 22L74 78L52 100L22 100L0 78L0 22ZM26 33L26 67L33 75L41 75L48 67L48 33L41 25L33 25Z'],
  R: [74, 'M0 0L56 0L72 16L72 46L61 58L74 100L47 100L36 65L26 65L26 100L0 100ZM26 24L26 42L46 42L46 24Z'],
  S: [70, 'M18 0L68 0L62 25L32 25L26 31L26 36L55 39L70 54L70 82L52 100L0 100L6 75L39 75L45 69L45 65L15 61L0 46L0 18Z'],
  T: [72, 'M0 0L72 0L66 26L49 26L49 100L23 100L23 26L6 26Z'],
};
export const LETTERS = Object.keys(SHAPES);
const GAP = 10, SPACE = 34, PAD = 26, TOP = 58, END = 42; // the slice runs from TOP on the left to END on the right
let made = 0;
// A word as SVG. Every letter is its own group so it can break off. With `slice` the word is drawn as two
// halves that can slide apart along one slanted cut.
export function word(text, slice = false) {
  let x = 0; const letters = [];
  for (const c of text.toUpperCase()) { if (c === ' ') { x += SPACE; continue; } const [w, d] = SHAPES[c]; letters.push({ x, w, d }); x += w + GAP; }
  const wide = x - GAP, id = `word${++made}`, at = (px) => TOP + (END - TOP) * px / wide;
  const facets = ({ w }) => `<path class="lit" d="M-2-2H${w + 2}L${w * 0.35} 46L-2 58Z"/><path class="deep" d="M${w + 2} 44V102H${w * 0.2}Z"/>`;
  const draw = (l, i) => `<g transform="translate(${l.x})"><g class="letter" style="--i:${i};--k:${((i * 7) % 5) - 2}"><path class="edge" d="${l.d}"/><path class="ice" d="${l.d}"/><g clip-path="url(#${id}-${i})">${facets(l)}</g></g></g>`;
  const all = letters.map(draw).join(''), half = (n, y) => `<clipPath id="${id}-${n}"><path d="M-400 ${y}H${wide + 400}V${at(wide + 400)}L-400 ${at(-400)}Z"/></clipPath>`;
  const defs = letters.map((l, i) => `<clipPath id="${id}-${i}"><path clip-rule="evenodd" d="${l.d}"/></clipPath>`).join('') + (slice ? half('up', -400) + half('low', 900) : '');
  const mid = wide / 2, body = slice ? `<g class="half up"><g clip-path="url(#${id}-up)">${all}</g></g><g class="half low"><g clip-path="url(#${id}-low)">${all}</g></g><path class="cut" d="M-60 ${at(-60)}L${mid} ${at(mid) - 2.4}L${wide + 60} ${at(wide + 60)}L${mid} ${at(mid) + 2.4}Z"/>` : all;
  const w = wide + PAD * 2, h = 100 + PAD * 2;
  return `<svg class="word" viewBox="${-PAD} ${-PAD} ${w} ${h}" style="--wide:${(w / h).toFixed(3)}" role="img" aria-label="${text}"><defs>${defs}</defs><g class="lean">${body}</g></svg>`;
}
