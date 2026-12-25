// Where the two hook marks sit. Both hooks go to the same spot, so the left mark is a bracket on its left and the right
// mark a bracket on its right, and they can't touch each other. Sizes are the ones drawn in index.html.
export const MARK = { in: 9, out: 17, high: 10, wide: 17, edge: 2.7, cross: 6.8 };
// The box a mark fills, for a spot x, y away from the middle of the screen. side: 0 left, 1 right.
export function markBox(x, y, side, wide = false, k = 1) { const m = MARK, more = wide ? m.wide : 0, a = (m.in + more - m.edge) * k, b = (m.out + more + m.edge) * k, h = (m.high + m.edge) * k; return side ? [x + a, x + b, y - h, y + h] : [x - b, x - a, y - h, y + h]; }
// True when a mark would lie over the crosshair, which then gets out of its way.
export function overCross(x, y, side, wide = false, k = 1) { const [l, r, t, b] = markBox(x, y, side, wide, k), c = (MARK.cross - 0.6) * k; return l < c && r > -c && t < c && b > -c; }
