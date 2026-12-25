// The hero: how they move (movement/), how they swing (slice.js) and the little help hooks get near a giant (snap.js).
import { Movement, WALL, reelAcceleration } from './movement/index.js';
import { slicing } from './slice.js';
import { snapping } from './snap.js';
import { CAMERA } from './config.js';

export class Player extends Movement {}
for (const part of [slicing, snapping]) Object.defineProperties(Player.prototype, Object.getOwnPropertyDescriptors(part));
export { WALL, reelAcceleration, CAMERA };
