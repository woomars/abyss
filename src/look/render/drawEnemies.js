import { drawBossBody } from './drawBoss.js';
import { WORLD } from '../pixel/PixelArt.js';
import { drawEnemyPx, enemyTop, drawStarsPx, archerAimPx, ripostePx, blessPx, discPx, hudBar, barFill } from '../pixel/drawPixel.js';

const darker = (c) => (c[0] === '#' && c.length === 7 ? '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.58).toString(16).padStart(2, '0')).join('') : c);

export function drawEnemies(rd, game, alpha) {
  const ctx = rd.ctx, mgr = game.enemies;
  for (const e of mgr.all()) {
    const r = e.radius;
    if (!rd.isVisible(e.pos, r * 3)) continue;
    let { x, y } = rd.lerpPos(e.prevPos, e.pos, alpha);
    const ef = rd.fx.enemies.get(e), push = ef && ef.push, flash = !!ef && ef.flash > 0;
    if (push && push.t > 0) { const k = push.d * (push.t / push.max) ** 2; x += push.x * k; y += push.y * k; } // hit nudge, back in hitPush.time
    let a = e.fade == null ? 1 : e.fade;
    if (e.dying) {
      const k = Math.max(0, e.deathTimer / e.root.deathTime);
      a *= k;
    }
    if (a <= 0.01) continue;
    const head = enemyTop(rd, e, y) ?? y - r * 0.8; // the top of its picture (bars and stars over it)
    const wob = e.staggerTime > 0 && !e.dying ? Math.sin(e.staggerTime * 60) * 2 : 0;
    const base = rd.lookOf(e).color, fill = flash ? '#ffffff' : e.strikeTime > 0 ? '#ff3b30' : e.mods.enhanced ? darker(base) : base; // enhanced: bigger and darker
    ctx.globalAlpha = a;
    const ai = e.tcfg.ai;
    if (drawEnemyPx(rd, game, e, x + wob, y, flash)) {
      // drawn from its sheet
    } else if (ai === 'clone' && e.cloneOf) { // an assassin's decoy: drawn exactly as its boss, so only hitting tells them apart
      const b = e.cloneOf;
      drawBossBody(rd, b, x + wob, y, flash ? '#ffffff' : b.strikeTime > 0 ? '#ff3b30' : rd.lookOf(b).color, game);
    } else if (e.isBoss) {
      drawBossBody(rd, e, x + wob, y, fill, game);
    }
    if (e.sbuff && !e.dying && blessPx(rd, x, y + r * 0.6, r * 1.1, r * 0.45)) { /* drawn as pixels */ } else if (e.sbuff && !e.dying) { // a buff shaman's blessing: a green glow underfoot
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.6, r * 1.1, r * 0.45, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(125,255,160,0.75)'; ctx.lineWidth = 2; ctx.stroke();
    }
    if (e.bubble && !e.dying && discPx(rd, x, y, r * 1.45, [190, 150, 255, 0.12], [190, 150, 255, 0.8])) { /* drawn as pixels */ } else if (e.bubble && !e.dying) { // a shaman's bubble: one blow stopped
      ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(190,150,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(190,150,255,0.12)'; ctx.fill();
    }
    ctx.globalAlpha = 1;
    // archer aim line: thin while tracking, bright once locked
    if (ai === 'archer' && e.ai.aim > 0 && !e.dying && !archerAimPx(rd, x, y, e.ai.aimDir, 1 - e.ai.aim / e.tcfg.windup, e.ai.aim <= e.tcfg.windup * 0.4)) {
      const k = 1 - e.ai.aim / e.tcfg.windup, locked = e.ai.aim <= e.tcfg.windup * 0.4;
      ctx.strokeStyle = locked ? 'rgba(255,80,60,0.85)' : `rgba(255,140,90,${0.25 + 0.35 * k})`;
      ctx.lineWidth = locked ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + e.ai.aimDir.x * 320, y + e.ai.aimDir.y * 320);
      ctx.stroke();
    }
    // stunned: little stars circling over the head
    if (e.stunTime > 0 && !e.dying && !drawStarsPx(rd, x, head - 5)) {
      const t = performance.now() / 160;
      ctx.fillStyle = '#ffe08a';
      for (let i = 0; i < 3; i++) {
        const a = t + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 0.8, head - 5 + Math.sin(a) * r * 0.25, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // angry (riposte ready): a pulsing red reach ring that fades as the anger runs out
    if (e.angerTime > 0 && !e.dying && !e.hidden) {
      const reach = r + e.range + game.player.radius;
      const fade = Math.min(1, e.angerTime / 0.4);
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 70);
      if (e.riposteDir) { // only the cone it strikes into (aimed at the hero a moment after the blow; fainter until armed)
        const d = Math.atan2(e.riposteDir.y, e.riposteDir.x), half = (e.riposteArc * Math.PI) / 360;
        ctx.globalAlpha = fade;
        const px = ripostePx(rd, x, y, d, reach, e.riposteArc, e.riposteArm > 0, pulse);
        ctx.globalAlpha = 1;
        if (!px) { // else drawn as pixels
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.arc(x, y, reach, d - half, d + half);
          ctx.closePath();
          ctx.fillStyle = `rgba(255,60,40,${(e.riposteArm > 0 ? 0.08 : 0.2) * fade})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255,70,50,${(0.35 + 0.35 * pulse) * fade})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
    }
    if ((e.isElite || e.mods.enhanced) && !e.isBoss && !e.dying && e.hp < e.maxHp) {
      const w = r * 2.2, h = 5;
      if (typeof document !== 'undefined') { // pixels on the world's grid, like the hero's bar
        const pw = Math.max(3, Math.round(w / WORLD)), ph = Math.max(1, Math.round(h / WORLD)), snap = (v) => Math.round(v / WORLD) * WORLD, enh = e.mods.enhanced;
        hudBar(ctx, snap(x - ((pw + 2) * WORLD) / 2), snap(head - 18), pw, ph, WORLD, barFill(e.hp / e.maxHp, pw), 0,
          { edge: 'rgba(20,15,26,0.85)', back: '#20141a', fill: enh ? '#e6b84a' : '#d0453f', lit: enh ? '#fff0a8' : '#f07060', trail: '#f2ece4' });
        continue;
      }
      ctx.fillStyle = '#20141a';
      ctx.fillRect(x - w / 2, head - 18, w, h);
      ctx.fillStyle = e.mods.enhanced ? '#e6b84a' : '#d0453f';
      ctx.fillRect(x - w / 2, head - 18, w * (e.hp / e.maxHp), h);
    }
  }
}
