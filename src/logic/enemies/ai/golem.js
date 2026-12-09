// Golem bosses (Phase 6, 2.1): very slow, never pushed, and they change the ground — cracks that keep
// hurting, boulders that stand like pillars for a while, shockwaves, a room-wide quake.
import { bossCore } from './bossCore.js';

// turn the face toward the player, at most ai.golem.turn rad/s (a shieldbearer's shield follows it)
export function turnFace(e, dt, game) {
  const p = game.player.pos, want = Math.atan2(p.y - e.pos.y, p.x - e.pos.x);
  const diff = Math.atan2(Math.sin(want - e.ai.face), Math.cos(want - e.ai.face)), step = e.root.ai.golem.turn * dt;
  e.ai.face += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
}

export const golemAI = {
  init(e) { bossCore.init(e); },
  onStun(e) { bossCore.onStun(e); },
  update(e, dt, game) { return bossCore.update(e, dt, game, golemAI); },
  move(e, game, v) {
    if (v.d < e.radius + game.player.radius + e.tcfg.stopDistance) return { x: 0, y: 0 };
    return { x: v.x * e.speed, y: v.y * e.speed };
  },
};
