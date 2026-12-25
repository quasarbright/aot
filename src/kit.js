// What drives a burst. Three versions to compare until one is picked: `?kit=gas` (as it always was), `?kit=runes` and `?kit=cloak`.
// Only looks, sounds and words change with it. The rules never read this. `?away` hangs both axes on her back, to check them against each version.
const query = new URLSearchParams(globalThis.location ? location.search : '');
export const KITS = {
  gas: { bar: 'Gas', empty: 'Out of gas' },
  runes: { bar: 'Runes', empty: 'No runes left' },
  cloak: { bar: 'Feathers', empty: 'No feathers left' },
};
export const KIT = { name: KITS[query.get('kit')] ? query.get('kit') : 'gas', away: query.has('away') };

// The three runes on the belt, as strokes between points, in a box 2 tall: Ansuz (breath), Raidho (the ride) and Ehwaz (the horse).
// None of the ones the far right has taken up: no Othala, Sowilo, Algiz, Tiwaz, Hagalaz or Eihwaz.
export const RUNES = [
  [[[-0.32, -1], [-0.32, 1], [0.38, 0.56]], [[-0.32, 0.42], [0.38, -0.02]]],
  [[[-0.38, -1], [-0.38, 1], [0.38, 0.52], [-0.38, 0.06], [0.44, -1]]],
  [[[-0.5, -1], [-0.5, 1], [0, 0.36], [0.5, 1], [0.5, -1]]],
];
