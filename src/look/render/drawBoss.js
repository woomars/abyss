import { tr } from '../../i18n/index.js';
import { founderPx, bossPx } from '../pixel/drawPixel.js';

// boss: heavy octagon body with horns; enraged: its sheet flashes red (drawn shapes: a red glow)
export function drawBossBody(rd, e, x, y, fill, game = null) {
  if (e.hidden) { // in the smoke (assassin): only a faint puff where it was
    const ctx = rd.ctx;
    ctx.beginPath();
    ctx.arc(x, y, e.radius * 1.1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(40,30,50,0.25)';
    ctx.fill();
    return;
  }
  const ctx = rd.ctx, r = e.radius;
  const shape = rd.lookOf(e).shape || 'horned';
  if (e.immune || e.guard > 0) { // untouchable (blue) or guarded (gold)
    ctx.beginPath();
    ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = e.immune ? `rgba(140,200,255,${0.6 + Math.sin(performance.now() / 140) * 0.25})` : `rgba(230,200,110,${0.35 + 0.5 * (e.guard / (e.guardMax || 1))})`;
    ctx.lineWidth = e.immune ? 5 : 4;
    ctx.stroke();
  }
  if (e.shieldOn) { // summoner shield while minions live
    ctx.beginPath();
    ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(150,200,255,${0.55 + Math.sin(performance.now() / 150) * 0.2})`;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  if (shape === 'knight') { founderPx(rd, game, e, x, y, fill === '#ffffff'); return; }
  if (game) bossPx(rd, game, e, x, y, fill === '#ffffff'); // its sheet (an assassin's decoy comes here as its boss, at its own spot)
}

// the founder's death (11.2): kneeling (lower, shorter), a small bubble with his line, fading into light
export function drawFounderDeath(rd, game) {
  const d = game.founderDeath, c = game.config.tuning.founder.death, ctx = rd.ctx;
  const k = d.phase === 'kneel' ? Math.min(1, d.t / c.kneel) : 1, fade = d.phase === 'fade' ? Math.max(0, 1 - d.t / c.fade) : 1;
  const x = d.pos.x, y = d.pos.y + 10 * k;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y); ctx.scale(1, 1 - 0.25 * k); ctx.translate(-x, -y);
  const ghost = { radius: d.boss.radius, ai: null, airborne: false, pos: d.pos, prevPos: d.prev || d.pos }; // walking to the middle, then facing the hero
  founderPx(rd, game, ghost, x, y, false);
  ctx.restore();
  if (d.phase === 'fade') {
    const r = d.boss.radius * (1 + 2 * (1 - fade));
    ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = '#fff4d0';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  if (d.phase === 'words' && d.line >= 0 && d.line < d.lines.length && d.t < c.lineTime) {
    const text = tr(d.lines[d.line]);
    ctx.font = c.bubbleFont + 'px system-ui, sans-serif';
    const w = Math.min(Math.min(560, rd.cssW - 24), ctx.measureText(text).width + 16), h = c.bubbleFont + 10, bx = x - w / 2, by = y - d.boss.radius - 40 - h;
    ctx.globalAlpha = Math.max(0, Math.min(1, d.t / 0.2, (c.lineTime - d.t) / 0.25));
    ctx.fillStyle = 'rgba(20,16,26,0.85)'; ctx.strokeStyle = 'rgba(255,236,190,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 6); else ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0e6cf'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + h / 2, w - 10);
    ctx.globalAlpha = 1;
  }
}

