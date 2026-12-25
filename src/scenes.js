// Small staged moments in the real game, one link each. gym.html lists them, and a test opens every one.
import { V } from './math.js';
const spot = (g, chase, pos, look = 0, pitch = 0) => { g.spawning = false; g.titans.length = 0; g.player.reset(pos); if (chase) chase.reset(g.player.pos, look, pitch); };
const titan = (g, x, z, yaw = 0, alert = 0) => { const t = g.addTitan(V(x, 0, z), yaw); t.alert = alert; return t; };
export const SCENES = [
  { id: 'unaware', name: 'Behind a titan that hasn’t noticed you', states: ['idle'], set(g, c) { spot(g, c, V(0, 14, 135), 0, 0); g.player.vel.set(0, 4, -20); titan(g, 0, 95); } },
  { id: 'street', name: 'A plain street, no titans', states: [], set(g, c) { spot(g, c, V(0, 1.03, 160), 0, 0.1); } },
  { id: 'reach', name: 'Standing in front of an alert titan', states: ['attack'], set(g, c) { spot(g, c, V(0, 1.03, 72), Math.PI, 0.25); titan(g, 0, 87, 0, 100); } },
  { id: 'turn', name: 'An alert titan turns round', states: ['turn'], set(g, c) { spot(g, c, V(0, 1.03, 112), 0, 0.2); titan(g, 0, 87, 0, 100); } },
  { id: 'grab', name: 'First grab, which you break', states: ['eat'], set(g, c) { spot(g, c, V(0, 1.03, 78), Math.PI, 0.3); titan(g, 0, 85, 0, 100); } },
  { id: 'eaten', name: 'A grab you can’t break', states: ['eat'], set(g, c) { SCENES.find((s) => s.id === 'grab').set(g, c); g.escapes = 1; g.lastEscape = 0; } },
  { id: 'stomp', name: 'Right at a titan’s feet', states: ['attack'], set(g, c) { spot(g, c, V(0.4, 1.03, 83), Math.PI, 0.5); titan(g, 0, 85, 0, 100); } },
  { id: 'knee', name: 'A cut heel: falls, kneels, gets up', states: ['fall', 'kneel', 'rise'], set(g, c) { spot(g, c, V(-9, 1.03, 105), -0.4, 0.15); const t = titan(g, 0, 85); t.hurtKnee('L'); t.injured.knee = 4; } },
  { id: 'hand', name: 'Two cut hands', states: ['idle'], set(g, c) { spot(g, c, V(0, 1.03, 68), Math.PI, 0.25); const t = titan(g, 0, 87); t.hurtHand('L'); t.hurtHand('R'); } },
  { id: 'bite', name: 'Hanging in front of its mouth', states: ['attack'], set(g, c) { spot(g, c, V(0, 13.4, 80), Math.PI, 0); titan(g, 0, 85, 0, 0); g.player.vel.set(0, 5, 0); } },
  { id: 'blind', name: 'Cut eyes: holds its face, then flails', states: ['clutch', 'flail', 'idle'], set(g, c) { spot(g, c, V(0, 1.03, 62), Math.PI, 0.2); titan(g, 0, 85, 0, 100).hurtEyes(); } },
  { id: 'blindhand', name: 'Blind with one hand cut', states: ['clutch', 'flail'], set(g, c) { spot(g, c, V(0, 1.03, 62), Math.PI, 0.2); const t = titan(g, 0, 85, 0, 100); t.hurtHand('L'); t.hurtEyes(); } },
  { id: 'blindknee', name: 'Blind and on its knee', states: ['fall', 'flail', 'kneel'], set(g, c) { spot(g, c, V(0, 1.03, 62), Math.PI, 0.2); const t = titan(g, 0, 85, 0, 100); t.hurtEyes(); t.blind = 5; t.hurtKnee('R'); } },
  { id: 'eyes', name: 'Flying at its eyes, blades ready', states: [], set(g, c) { spot(g, c, V(0, 13.6, 50), Math.PI, 0); g.player.vel.set(0, 6, 28); titan(g, 0, 85); } },
  { id: 'dying', name: 'A titan dies', states: ['dead'], set(g, c) { spot(g, c, V(-10, 1.03, 108), -0.4, 0.15); titan(g, 0, 85).kill(); } },
  { id: 'six', name: 'Six titans at once', states: ['idle'], set(g, c) { spot(g, c, V(0, 40, 170), 0, -0.4); for (const [x, z] of [[-9, 120], [9, 112], [0, 100], [-9, 88], [9, 80], [0, 66]]) titan(g, x, z, x); } },
  { id: 'empty', name: 'An empty burst tank in the air', states: [], set(g, c) { spot(g, c, V(0, 45, 170), 0, 0); g.player.tank = 0; } },
  { id: 'gas', name: 'Over a street, to hook and gas', states: [], set(g, c) { spot(g, c, V(0, 22, 170), 0, 0.12); g.player.vel.set(0, 6, -12); } },
  { id: 'wall', name: 'Flying into a wall run', states: [], set(g, c) { spot(g, c, V(-3, 9, 120), 0.5, 0.1); g.player.vel.set(-22, 6, -34); } },
];
