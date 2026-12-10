// Draws the pixel-art sheets where there are some; each function returns false (or null) when its sheet
// is not there, and the caller draws its old Canvas shape instead.
import { WORLD, ready, dir8, face, loop } from './PixelArt.js';
import { FONT3 } from './pixelSvg.js';

// enemy type -> its sheet and animation names (types not here keep their Canvas shapes). anims: every one it
// plays (each in three ways, or one when still: no facing); walk/idle: its moving and standing loops
export const ENEMY = {
  soldier: { key: 'skel', shadow: 'shadow', slash: 'slashS', wind: 'wind', strike: 'strike', stun: 'hurt', anims: ['lungeWind', 'lunge'] },
  elite: { key: 'orc', shadow: 'shadowBig', slash: 'slashE', wind: 'windCleave', strike: 'strikeCleave', stun: 'stagger', anims: ['lungeWind', 'lunge'] },
  spearman: { key: 'spear', shadow: 'shadow', stun: 'hurt', anims: ['wind', 'strike', 'recover'] },
  shieldbearer: { key: 'shield', shadow: 'shadow', stun: 'stun', anims: ['wind', 'strike'] },
  archer: { key: 'goblin', shadow: 'shadow', stun: 'hurt', anims: ['aim', 'shoot'] },
  shaman: { key: 'shaman', shadow: 'shadow', stun: 'hurt', anims: ['shield', 'curse'] },
  wraith: { key: 'wraith', shadow: 'shadow', stun: 'hurt', walk: 'float', idle: 'float', anims: ['vanish', 'appear', 'cast'] },
  slime: { key: 'slime', shadow: 'shadowBig', stun: 'hurt', walk: 'crawl', idle: 'wobble', still: true, anims: ['crouch', 'fly', 'land'] },
  bomber: { key: 'bomber', shadow: 'shadow', stun: 'hurt', walk: 'run', anims: ['lit'] },
  sigil: { key: 'sigil', stun: 'hurt', walk: 'spin', idle: 'spin', still: true, centre: true, anims: [] },
  buffShaman: { key: 'drum', shadow: 'shadow', stun: 'hurt', anims: ['beat'] },
};
const SLASH_R = { slashP: 46, slashS: 33, slashE: 49 }; // the crescent's radius in sheet pixels (art.py slash_frames)
const DOLL_GRADE = (g) => (g === 'set' ? 'legendary' : g); // a set piece with no design of its own: gold
export const DOLL_PART = { weapon: 'sword', helm: 'helm', armor: 'armor', gloves: 'shield', boots: 'boots' }; // item slot -> doll layer
const FEET = 0.6; // feet below the body centre, in body radii

// the room floor: the four stone tiles laid in a fixed jumble, as a repeating pattern (null: not loaded)
// the floor's colours by depth: the walk down to the earth's core and out the far side. 1-20 the stone floor,
// 21-40 red sand and rock, 41-60 big basalt slabs with dull red joints, 61-80 yellower red sand and rock, 81-100
// the stone floor again, a little lighter (the far surface). One plain pattern each, nothing scattered on it
export const floorTier = (floor) => (floor <= 20 ? 0 : floor <= 40 ? 1 : floor <= 60 ? 2 : floor <= 80 ? 3 : 4);
// the sheet's six colours (mortar, nail hole, three bricks, brick highlight) -> each tier's
const FLOOR_KEY = ['43,37,52', '35,30,43', '54,48,66', '58,51,70', '61,54,74', '74,66,88'];
const FLOOR_RAMP = [
  null,
  [[106, 56, 38], [60, 28, 20], [84, 42, 32], [90, 46, 34], [96, 50, 36], [120, 66, 46]],
  [[92, 30, 18], [160, 56, 22], [36, 26, 28], [42, 30, 30], [46, 33, 33], [62, 44, 40]],
  [[146, 98, 48], [80, 50, 24], [110, 70, 40], [116, 75, 42], [122, 80, 46], [150, 102, 58]],
  [[55, 49, 66], [46, 41, 57], [68, 62, 82], [72, 65, 86], [76, 69, 91], [90, 82, 106]], // the far surface: the first stone, lighter
];
export function floorPattern(rd, floor = 1) {
  const tier = floorTier(floor);
  rd._floorPat = rd._floorPat || {};
  if (rd._floorPat[tier]) return rd._floorPat[tier];
  const s = rd.px.get('floor');
  if (!s || typeof document === 'undefined') return null;
  const a = s.a, N = 8, c = document.createElement('canvas');
  c.width = a.w * N; c.height = a.h * N;
  const g = c.getContext('2d');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = (x * 7 + y * 13 + ((x * y) % 3)) % a.n;
    g.drawImage(s.img, (n % a.cols) * a.w, Math.floor(n / a.cols) * a.h, a.w, a.h, x * a.w, y * a.h, a.w, a.h);
  }
  if (tier === 2) { // the lava tier: big basalt slabs (S pixels, staggered rows) with dull red-hot joints
    const S = 32, n = Math.max(2, Math.round(128 / S)), Wc = S * n;
    c.width = Wc; c.height = Wc;
    const img = g.createImageData(Wc, Wc), d = img.data;
    for (let y = 0; y < Wc; y++) for (let x = 0; x < Wc; x++) {
      const row = Math.floor(y / S), xs = x + (row % 2) * (S / 2), sx = Math.floor(xs / S) % n, u = xs % S, v = y % S;
      let col;
      if (u < 2 || v < 2) col = (u === 0 || v === 0) ? [44, 12, 8] : [78, 20, 10]; // the joint: a dark seam, a dull red glow beside it
      else if (u === 2 || v === 2) col = [62, 46, 44]; // lit top-left lip
      else if (u === S - 1 || v === S - 1) col = [20, 15, 15]; // shaded lower-right lip
      else {
        const k = Math.floor(hash(sx, row, 7) * 3) * 4; // each slab its own shade
        col = [36 + k, 27 + k, 28 + k];
      }
      const o = (y * Wc + x) * 4;
      d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const pat = rd.ctx.createPattern(c, 'repeat'), u = WORLD;
    pat.setTransform(new DOMMatrix([u, 0, 0, u, 0, 0]));
    rd._floorPat[tier] = pat;
    return pat;
  }
  const ramp = FLOOR_RAMP[tier];
  if (ramp) { // recolour the sheet
    const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const k = FLOOR_KEY.indexOf(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
      if (k < 0) continue;
      const col = ramp[k];
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
    }
    g.putImageData(img, 0, 0);
  }
  const pat = rd.ctx.createPattern(c, 'repeat'), u = WORLD / a.res;
  pat.setTransform(new DOMMatrix([u, 0, 0, u, 0, 0]));
  rd._floorPat[tier] = pat;
  return pat;
}

function shadow(rd, key, x, y, k = 1) {
  const s = rd.px.get(key);
  if (s) rd.px.frame(rd.ctx, s.a, s.img, 0, x, y, false, k);
}

// a sheet darkened (enhanced enemies), made once and kept on the sheet
function darkOf(s) {
  if (s.dark || typeof document === 'undefined' || !ready(s.img)) return s.dark || s.img;
  const c = document.createElement('canvas');
  c.width = s.img.width; c.height = s.img.height;
  const g = c.getContext('2d');
  g.drawImage(s.img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(16,8,20,0.42)';
  g.fillRect(0, 0, c.width, c.height);
  s.dark = c;
  return c;
}

// the hero: body and head, then each worn part by its shape (item.shape) and grade material (helm, sword, shield, armor, boots)
export function drawHeroPx(rd, game, alpha, lift) {
  const doll = rd.px.doll;
  if (!doll || !ready(doll.imgs.body)) return false;
  const p = game.player, a = doll.a, im = doll.imgs, ctx = rd.ctx, t = performance.now() / 1000;
  const { x, y } = rd.lerpPos(p.prevPos, p.pos, alpha);
  const f = face(p.visualAngle);
  const anim = (name) => a.anims[`${name}_${f.d}`];
  let slash = null;
  rd.fx.effects.slashes.forEachActive((s) => { if (!s.wave && (!slash || s.life > slash.life)) slash = s; });
  let n;
  if (rd.fx.hurtFlash > 0) n = loop(anim('hurt'), 10, t);
  else if (slash) { const l = anim('attack'); n = l[Math.min(l.length - 1, Math.floor((1 - slash.life / slash.max) * l.length))]; }
  else if (game.combat._state === 'dash' || game.skills.rush) n = anim('dash')[0];
  else if (Math.hypot(p.pos.x - p.prevPos.x, p.pos.y - p.prevPos.y) > 0.01) n = loop(anim('walk'), 9, t);
  else n = loop(anim('idle'), 2, t);
  const feet = y + p.radius * FEET, k = lift ? lift.s : 1, fy = feet - (lift ? lift.z : 0);
  if (!lift) shadow(rd, 'shadow', x, feet);
  const worn = game.loadout ? game.loadout.slots : {};
  const sheet = (part) => heroSheet(im, worn, part);
  const blink = p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0;
  let swing = null; // 질풍 베기's swing: the sword turns across the gale's angle
  rd.fx.effects.slashes.forEachActive((s) => { if (s.wave && !s.blast && (!swing || s.life > swing.life)) swing = s; });
  const turning = !!game.skills.spin || !!swing; // the held sword is drawn turning instead (spin: drawSpin)
  if (blink) ctx.globalAlpha = 0.45;
  for (const layer of a.order) {
    const [part, side] = layer.split(':');
    if (turning && part === 'sword') continue;
    if (side && (a.front[part][n] ? 'front' : 'back') !== side) continue;
    const img = sheet(part);
    if (img) rd.px.frame(ctx, a, img, n, x, fy, f.flip, k);
  }
  ctx.globalAlpha = 1;
  return true;
}

// the founder (floor 100): the hero himself, everything he wears, drawn twice as wide and twice as tall (his hit
// circle is twice the hero's too). Leaping: lifted with his shadow left on the floor; hit: a white flash
export function founderPx(rd, game, e, x, y, flash) {
  const doll = rd.px.doll;
  if (!doll || !ready(doll.imgs.body) || !game) return false;
  const a = doll.a, im = doll.imgs, ctx = rd.ctx, t = performance.now() / 1000, K = 2;
  const d = (e.ai && e.ai.dir) || { x: game.player.pos.x - x, y: game.player.pos.y - y };
  const f = face(Math.atan2(d.y, d.x)), anim = (name) => a.anims[`${name}_${f.d}`];
  let n;
  if (e.strikeTime > 0) { const l = anim('attack'); n = l[Math.max(0, Math.min(l.length - 1, Math.floor((1 - e.strikeTime / 0.18) * l.length)))]; }
  else if (e.airborne) n = anim('dash')[0];
  else if (e.prevPos && e.pos && Math.hypot(e.pos.x - e.prevPos.x, e.pos.y - e.prevPos.y) > 0.01) n = loop(anim('walk'), 9, t);
  else n = loop(anim('idle'), 2, t);
  const feet = y + e.radius * FEET, fy = feet - (e.airborne ? 22 : 0);
  shadow(rd, 'shadow', x, feet, K);
  const worn = game.loadout ? game.loadout.slots : {};
  for (const layer of a.order) {
    const [part, side] = layer.split(':');
    if (side && (a.front[part][n] ? 'front' : 'back') !== side) continue;
    const img = heroSheet(im, worn, part);
    if (img) rd.px.frame(ctx, a, img, n, x, fy, f.flip, K);
  }
  if (flash) { ctx.save(); ctx.translate(x, fy); ctx.scale(K, K); heroTintPx(rd, game, 0, 0, f, n, '#ffffff', 0.8); ctx.restore(); }
  return true;
}

// the sheet for a doll layer: body and head, else the worn item's shape (item.shape) and grade material
const GEAR = { helm: 'helm', armor: 'armor', boots: 'boots', shield: 'gloves', sword: 'weapon' };
export function heroSheet(im, worn, part) {
  if (part === 'body' || part === 'head') return im[part];
  const it = worn[GEAR[part]];
  if (!it) return part === 'sword' ? im.sword.base : null;
  const own = it.set && im.shapes && im.shapes[part] && im.shapes[part].set; // a set piece: its set's own design
  if (own && own[it.set]) return own[it.set];
  const g = DOLL_GRADE(it.grade), byShape = it.shape && im.shapes && im.shapes[part] && im.shapes[part][it.shape];
  return (byShape && byShape[g]) || im[part][g]; // an unknown shape: the part's first shape
}

// the hero's pose (frame n, facing f) with everything worn as one flat colour, its feet at (x, y), see-through k
const GHOSTS = new Map();
let GID = 0;
const gid = (img) => img.__gid || (img.__gid = ++GID);
function heroTintPx(rd, game, x, y, f, n, colour, k) {
  const doll = rd.px.doll, a = doll.a, worn = game.loadout ? game.loadout.slots : {};
  const imgs = [];
  for (const layer of a.order) {
    const [part, side] = layer.split(':');
    if (side && (a.front[part][n] ? 'front' : 'back') !== side) continue;
    const img = heroSheet(doll.imgs, worn, part);
    if (img && ready(img)) imgs.push(img);
  }
  const id = n + '|' + colour + '|' + imgs.map(gid).join(',');
  let cv = GHOSTS.get(id);
  if (!cv) {
    if (GHOSTS.size > 60) GHOSTS.clear();
    cv = document.createElement('canvas'); cv.width = a.w; cv.height = a.h;
    const c = cv.getContext('2d'), sx = (n % a.cols) * a.w, sy = Math.floor(n / a.cols) * a.h;
    for (const img of imgs) c.drawImage(img, sx, sy, a.w, a.h, 0, 0, a.w, a.h);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = colour;
    c.fillRect(0, 0, a.w, a.h);
    GHOSTS.set(id, cv);
  }
  const ctx = rd.ctx, u = WORLD / a.res, ga = ctx.globalAlpha;
  ctx.save();
  ctx.globalAlpha = ga * k;
  ctx.translate(x, y);
  if (f.flip) ctx.scale(-1, 1);
  ctx.drawImage(cv, -a.ax * u, -a.ay * u, a.w * u, a.h * u);
  ctx.restore();
  return true;
}
const dollReady = (rd) => !!(rd.px && rd.px.doll && ready(rd.px.doll.imgs.body)) && typeof document !== 'undefined';

// a dash afterimage at g {x, y, angle}: the hero's dash pose in gold
export function ghostPx(rd, game, g, k) {
  if (!dollReady(rd)) return false;
  const f = face(g.angle);
  return heroTintPx(rd, game, g.x, g.y + game.player.radius * FEET, f, rd.px.doll.a.anims['dash_' + f.d][0], '#f0d48a', k);
}

// struck: the hero's hurt pose flashed red over the hero (k 0..1 as the flash fades)
export function hurtPx(rd, game, x, y, k) {
  if (!dollReady(rd)) return false;
  const p = game.player, f = face(p.visualAngle);
  return heroTintPx(rd, game, x, y + p.radius * FEET, f, loop(rd.px.doll.a.anims['hurt_' + f.d], 10, performance.now() / 1000), '#ff3a2a', 0.55 * k);
}

// the common mobs drawn from their sheets (false for every other kind: bosses, clones)
export function drawEnemyPx(rd, game, e, x, y, flash) {
  const m = ENEMY[e.type];
  if (!m || e.cloneOf) return false;
  const s = rd.px.get(m.key);
  if (!s) return false;
  if (e.dying) return true; // dead: gone at once (the burst shows it), no fallen body left like a grave
  const a = s.a, pp = game.player.pos, t = performance.now() / 1000 + (e.id || 0) * 0.37, ai = e.ai || {}, A = e.root.ai || {};
  const warn = e.warnOwn > 0, blow = e.blowTime > 0, wk = warn ? 1 - e.warnOwn / Math.max(1e-6, e.warnMax || e.warnOwn) : 0;
  // it looks the way it strikes (its swing, its warned attack, its aim), else the way it walks, else at the hero
  // (a shieldbearer: where its shield is). windupDir outlives its swing: only while it swings
  const mx = e.pos.x - e.prevPos.x, my = e.pos.y - e.prevPos.y, walks = Math.hypot(mx, my) > 0.01 && !(Math.hypot(e.vel.x, e.vel.y) > 20);
  const toHero = { x: pp.x - e.pos.x, y: pp.y - e.pos.y };
  const to = e.windupTime > 0 || (e.strikeTime > 0 && !(e.angerTime > 0)) ? e.windupDir || toHero
    : (warn || blow) && e.warnDir ? e.warnDir : ai.aim > 0 && ai.aimDir ? ai.aimDir
    : e.stunTime > 0 || e.strikeTime > 0 || !walks ? toHero : { x: mx, y: my };
  const f = m.still ? { d: '', flip: false } : face(e.type === 'shieldbearer' && ai.face != null ? ai.face : Math.atan2(to.y, to.x));
  const full = (name) => (m.still ? name : `${name}_${f.d}`), anim = (name) => a.anims[full(name)];
  let fxName = null, fxJ = 0; // the anim and frame picked: its attack motion (<key>Fx: crescent, streak, rings) has the same
  const pick = (name, j) => { fxName = full(name); fxJ = j; return anim(name)[j]; };
  const at = (name, k) => pick(name, Math.max(0, Math.min(anim(name).length - 1, Math.floor(k * anim(name).length))));
  const lp = (name, fps) => pick(name, Math.floor(t * fps) % anim(name).length);
  let n = null;
  if (e.stunTime > 0) n = lp(m.stun, 6);
  else if (e.type === 'soldier' || e.type === 'elite') {
    if (e.strikeTime > 0) n = lp(m.strike, 10);
    else if (e.windupTime > 0) n = at(m.wind, 1 - e.windupTime / Math.max(1e-6, e.windupMax));
    else if (warn) n = at('lungeWind', wk); // its first strike: the lunge, over the warned cone
    else if (blow) n = at('lunge', 0);
  } else if (e.type === 'spearman') n = warn ? at('wind', wk) : blow ? at('strike', 0) : ai.hold > 0 ? at('recover', 0) : null;
  else if (e.type === 'shieldbearer') n = warn ? at('wind', wk) : blow ? at('strike', 0) : null;
  else if (e.type === 'archer') n = ai.aim > 0 ? at('aim', 1 - ai.aim / e.tcfg.windup) : blow ? at('shoot', 0) : null;
  else if (e.type === 'shaman') n = warn || blow ? lp('curse', 6) : A.shaman && ai.bubble > A.shaman.bubbleEvery - 0.4 && ai.bubble <= A.shaman.bubbleEvery ? lp('shield', 6) : null;
  else if (e.type === 'wraith') {
    if (ai.phase === 'out' || ai.phase === 'in') { rd.ctx.globalAlpha = 1; n = ai.phase === 'out' ? at('vanish', 1 - e.fade) : at('appear', e.fade); } // it squeezes away instead of fading
    else if (ai.phase === 'cast') n = lp('cast', 6);
  } else if (e.type === 'slime') {
    const L = ai.leap, S = A.slime;
    if (L && S) n = L.t > S.fly ? at('crouch', 1 - (L.t - S.fly) / S.crouch) : at('fly', 0);
    else if (blow) n = at('land', 0);
  } else if (e.type === 'bomber' && (ai.warned || ai.fuse < 1.2)) n = lp('lit', ai.fuse < 0.6 ? 16 : 8);
  else if (e.type === 'buffShaman' && A.buffShaman && ai.cast > A.buffShaman.every - 0.35) n = at('beat', (A.buffShaman.every - ai.cast) / 0.35); // the buff: both sticks up, then down with rings of sound
  if (n == null) {
    if (flash) n = pick('hurt', 0);
    else if (Math.hypot(e.pos.x - e.prevPos.x, e.pos.y - e.prevPos.y) > 0.01) n = lp(m.walk || 'walk', 8);
    else n = lp(m.idle || 'idle', m.idle === 'spin' ? 8 : m.idle ? 4 : 2);
  }
  // feet below the hit centre (a sigil lies flat on the floor: its centre is its hit centre)
  const feet = m.centre ? y : y + e.radius * FEET, k = e.mods.size || 1; // drawn at its size (enhanced: bigger), as its hit circle
  if (m.shadow) shadow(rd, m.shadow, x, feet, k);
  const mo = rd.px.get(m.key + 'Fx'), ml = mo && mo.a.anims[fxName];
  if (ml) rd.px.frame(rd.ctx, mo.a, mo.img, ml[fxJ], x, feet, f.flip, k); // the motion under the body, as far as the attack reaches
  rd.px.frame(rd.ctx, a, flash && ready(s.white) ? s.white : e.mods.enhanced ? darkOf(s) : s.img, n, x, feet, f.flip, k);
  if (e.strikeTime > 0 && !e.dying) { // its swing: the crescent over its reach
    const sl = rd.px.get(m.slash);
    if (sl) {
      const reach = e.radius + e.range + game.player.radius;
      const l = sl.a.anims[`d${dir8(Math.atan2(to.y, to.x))}`];
      rd.px.frame(rd.ctx, sl.a, sl.img, l[Math.max(0, Math.min(l.length - 1, Math.floor((1 - e.strikeTime / 0.18) * l.length)))], x, y, false, reach / (SLASH_R[m.slash] * WORLD / sl.a.res));
    }
  }
  return true;
}

// ---- bosses (asset_dev/images/boss/<archetype>/dot_gen, tools/art/svgpx/boss_sheets.py) ----
// every boss sheet has the same actions: idle, walk, windA/actA, windB/actB, cast, recover, exposed, stagger, hurt, die.
// which of A / B / cast a pattern kind shows, by archetype (anything not listed: A, the basic attacks too)
const BOSS_ROLE = {
  warrior: { summon: 'cast', slam: 'B', ring: 'B', band: 'B' },
  mage: { fields: 'B', blink: 'cast' },
  summoner: { summon: 'B', bombers: 'B', empower: 'cast', shield: 'cast' },
  ranged: { volley: 'B', zones: 'B', fields: 'cast' },
  assassin: { fan: 'B', cloneCharge: 'cast' },
  golem: { boulder: 'B', earthquake: 'cast' },
};
const bossAct = (e, kind) => (BOSS_ROLE[e.tcfg.ai] || {})[kind] || 'A';

// a boss from its own sheet, at (x, y) (an assassin's decoy is the boss drawn at the decoy's spot); false: no sheet
export function bossPx(rd, game, e, x, y, flash) {
  const s = rd.px && rd.px.get(e.type);
  if (!s) return false;
  const a = s.a, ai = e.ai || {}, t = performance.now() / 1000 + (e.id || 0) * 0.37, pp = game.player.pos;
  const p = e.tcfg.patterns && ai.pattern ? e.tcfg.patterns[ai.pattern] : null, X = p ? bossAct(e, p.kind) : 'A';
  const moving = Math.hypot(e.pos.x - e.prevPos.x, e.pos.y - e.prevPos.y) > 0.01;
  const busy = ai.state === 'windup' || ai.state === 'act';
  const to = busy && ai.dir ? ai.dir : moving && !e.stunTime ? { x: e.pos.x - e.prevPos.x, y: e.pos.y - e.prevPos.y } : { x: pp.x - x, y: pp.y - y };
  const f = face(Math.atan2(to.y, to.x)), anim = (n) => a.anims[`${n}_${f.d}`];
  const at = (n, k) => anim(n)[Math.max(0, Math.min(anim(n).length - 1, Math.floor(k * anim(n).length)))];
  const lp = (n, fps) => anim(n)[Math.floor(t * fps) % anim(n).length];
  let n;
  if (e.dying) n = at('die', 1 - e.deathTimer / e.root.deathTime);
  else if (e.stunTime > 0) n = lp('stagger', 5);
  else if (ai.state === 'windup') n = lp(X === 'cast' ? 'cast' : 'wind' + X, 3);
  else if (ai.state === 'act') n = lp(X === 'cast' ? 'cast' : 'act' + X, 8);
  else if (ai.state === 'basic') n = lp('windA', 3);
  else if (ai.state === 'recover') n = lp('recover', 4);
  else if (flash) n = anim('hurt')[0];
  else if (ai.qphase === 'exposed' && !moving) n = lp('exposed', 2);
  else n = moving ? lp('walk', 8) : lp('idle', 2);
  const k = e.radius / (a.R || e.radius), feet = y + e.radius * FEET; // drawn as big as its hit circle
  shadow(rd, 'shadowBig', x, feet, e.radius / 26);
  rd.px.frame(rd.ctx, a, flash && ready(s.white) ? s.white : s.img, n, x, feet, f.flip, k);
  if (ai.enraged && !flash && !e.dying && ready(s.white)) { // enraged: the whole body flashes red
    if (!s.red) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = s.white.width; c.height = s.white.height;
      g.drawImage(s.white, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = '#ff2a14';
      g.fillRect(0, 0, c.width, c.height);
      s.red = c;
    }
    const ctx = rd.ctx, ga = ctx.globalAlpha, w = Math.max(0, Math.sin(t * 9));
    ctx.globalAlpha = ga * 0.75 * w * w;
    rd.px.frame(ctx, a, s.red, n, x, feet, f.flip, k);
    ctx.globalAlpha = ga;
  }
  return true;
}

// the top of a mob's picture (world y), its feet at the hit centre's y: bars and stars sit over its head.
// The highest drawn row of its standing frame (n) is read from the picture once. null: not a sheet mob, or not loaded yet
const TOPS = new WeakMap();
function sheetTop(s, n) {
  if (TOPS.has(s.img)) return TOPS.get(s.img);
  if (!ready(s.img) || typeof document === 'undefined') return null;
  const a = s.a, c = document.createElement('canvas');
  c.width = a.w; c.height = a.h;
  const g = c.getContext('2d');
  g.drawImage(s.img, (n % a.cols) * a.w, Math.floor(n / a.cols) * a.h, a.w, a.h, 0, 0, a.w, a.h);
  const d = g.getImageData(0, 0, a.w, a.h).data;
  // the first row a third as wide as its widest (a raised spear or axe is not its head)
  const rows = [];
  for (let y = 0; y < a.ay; y++) { let n = 0; for (let x = 0; x < a.w; x++) if (d[(y * a.w + x) * 4 + 3] > 0) n++; rows.push(n); }
  const wide = Math.max(...rows) / 3;
  let top = rows.findIndex((n) => n >= wide);
  if (top < 0) top = a.ay;
  TOPS.set(s.img, a.ay - top);
  return a.ay - top;
}
export function enemyTop(rd, e, y) {
  const m = ENEMY[e.type];
  if (e.isBoss || e.cloneOf) { // a boss (or a decoy, as its boss): its sheet's standing frame, at its scale
    const b = e.cloneOf || e, s = rd.px && rd.px.get(b.type), l = s && s.a.anims.idle_down, h = l && sheetTop(s, l[0]);
    return h == null ? null : y + e.radius * FEET - h * (WORLD / s.a.res) * (e.radius / (s.a.R || e.radius));
  }
  if (!m || !rd.px) return null;
  const s = rd.px.get(m.key), l = s && (s.a.anims[m.still ? m.idle || 'idle' : (m.idle || 'idle') + '_down'] || [0]), h = s && sheetTop(s, l[0]);
  if (h == null) return null;
  return (m.centre ? y : y + e.radius * FEET) - h * (WORLD / s.a.res) * (e.mods.size || 1);
}

// the hero's swing (not the wind wave): the blue crescent, mirrored for the backhand swing
export function drawSlashPx(rd, s) {
  const sl = rd.px.get('slashP');
  if (!sl || s.wave) return false;
  const ctx = rd.ctx, l = sl.a.anims[`d${dir8(s.angle)}`];
  const n = l[Math.min(l.length - 1, Math.floor((1 - s.life / s.max) * l.length))];
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.sweep < 0) { ctx.rotate(s.angle); ctx.scale(1, -1); ctx.rotate(-s.angle); }
  rd.px.frame(ctx, sl.a, sl.img, n, 0, 0, false, s.radius / (SLASH_R.slashP * WORLD / sl.a.res));
  ctx.restore();
  return true;
}

// one-shot sheets (hit sparks, death bursts) from fx.sprites
export function drawFxSprites(rd, fx) {
  for (const o of fx.sprites) {
    const s = rd.px.get(o.key);
    if (!s || !rd.isVisible(o, 60)) continue;
    const l = s.a.anims[`d${o.d}`] || [...Array(s.a.n).keys()];
    rd.px.frame(rd.ctx, s.a, s.img, l[Math.min(l.length - 1, Math.floor((1 - o.life / o.max) * l.length))], o.x, o.y);
  }
}

// an enemy projectile (fx-projectile: arrow, dagger, bolt, or the shooting boss's own sheet from
// look/enemies.json types.<boss>.projectile) in 16 directions; false when its sheet is not in
export function projectilePx(rd, h) {
  const own = h.shooter && rd.config.look.enemies.types[h.shooter];
  const key = (own && own.projectile) || (h.style === 'bolt' ? 'bolt' : h.style === 'dagger' ? 'dagger' : 'arrow');
  const s = rd.px.get(key);
  if (!s) return false;
  // drawn for a hit circle of radius R0 (arrow head 6, dagger sweep 7, bolt orb 8): scaled to this one's radius,
  // so what shows is what hits
  const R0 = key === 'dagger' ? 7 : key.startsWith('bolt') ? 8 : 6, t = performance.now() / 1000;
  if (key === 'dagger') { rd.px.frame(rd.ctx, s.a, s.img, loop(s.a.anims.spin, 20, t), h.x, h.y, false, (h.radius || R0) / R0); return true; }
  const d = ((Math.round(Math.atan2(h.dir.y, h.dir.x) / (Math.PI / 8)) % 16) + 16) % 16;
  rd.px.frame(rd.ctx, s.a, s.img, loop(s.a.anims[`d${d}`], 12, t), h.x, h.y, false, (h.radius || R0) / R0);
  return true;
}

// turning wind (fx-marks wind): three streaks behind the hero, 16 directions; false when the sheet is not in
export function windPx(rd, w) {
  const s = rd.px.get('wind');
  if (!s) return false;
  const d = ((Math.round(w.angle / (Math.PI / 8)) % 16) + 16) % 16, l = s.a.anims[`d${d}`];
  rd.px.frame(rd.ctx, s.a, s.img, l[Math.min(l.length - 1, Math.floor((1 - w.life / w.max) * l.length))], w.x, w.y);
  return true;
}

// a chain link (fx-marks link): beads of light about every 9 world units from one foe to the next; the end it
// came from goes out first
export function linkPx(rd, l) {
  const s = rd.px.get('link');
  if (!s) return false;
  const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0), n = Math.max(1, Math.round(len / 9)), age = 1 - l.life / l.max;
  for (let i = 0; i <= n; i++) {
    const p = i / n, f = Math.floor((age + (1 - p) * 0.3) * s.a.n);
    if (f >= s.a.n) continue;
    rd.px.frame(rd.ctx, s.a, s.img, f, l.x0 + (l.x1 - l.x0) * p, l.y0 + (l.y1 - l.y0) * p);
  }
  return true;
}

// which particle kinds a sheet replaces
const PARTICLE_SHEET = { hit: 'spark', kill: 'burstS' };
export const particleCovered = (rd, p) => !!p.kind && !!rd.px.get(PARTICLE_SHEET[p.kind]);

// stun stars over a head
export function drawStarsPx(rd, x, y) {
  const s = rd.px.get('stars');
  if (!s) return false;
  rd.px.frame(rd.ctx, s.a, s.img, loop([...Array(s.a.n).keys()], 8, performance.now() / 1000), x, y);
  return true;
}

// a damage number in the pixel digits (words still use the font)
export function drawNumberPx(rd, n, color, scale) {
  const s = rd.px.get('digits');
  if (!s) return false;
  const a = s.a, l = a.anims[color], str = String(n.value), adv = (a.w - 1) * (WORLD / a.res) * scale;
  let x = n.x - (adv * (str.length - 1)) / 2;
  for (const ch of str) {
    const d = ch.charCodeAt(0) - 48;
    if (d >= 0 && d <= 9) rd.px.frame(rd.ctx, a, s.img, l[d], x, n.y, false, scale);
    x += adv;
  }
  return true;
}

// ---- attack warnings drawn as pixels (cones, circles, zone rings, bands, beams, shockwaves): built at run
// time on the game's own pixel grid (1 pixel = WORLD units) with their colours and see-through baked in, so they
// are dots like the sprites and never a turned or stretched sheet. Each look is built once and kept. ----
const FILL = [255, 60, 50], EDGE = [255, 70, 55], FLASH = [255, 235, 200], HIT = [255, 120, 80];
const MASKS = new Map();
const q = (v) => Math.round(v * 20) / 20; // alpha steps (cache keys)

// a mask around the origin: box [x0, x1] x [y0, y1] in pixels; inside(x, y) for pixel centres (in pixels from the
// origin); paint(x, y, edge) -> [r, g, b, alpha 0..1] or null. Returns { cv, x0, y0, w, h } or null (no DOM)
function mask(id, box, inside, paint) {
  if (typeof document === 'undefined') return null;
  let m = MASKS.get(id);
  if (m) return m;
  if (MASKS.size > 300) MASKS.clear();
  const x0 = Math.floor(box[0]) - 1, y0 = Math.floor(box[2]) - 1, w = Math.ceil(box[1]) - x0 + 2, h = Math.ceil(box[3]) - y0 + 2;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'), img = g.createImageData(w, h);
  const W2 = w + 2, ins = new Uint8Array(W2 * (h + 2)); // inside() once per pixel (with a ring round it), not five times
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) ins[(j + 1) * W2 + i + 1] = inside(x0 + i + 0.5, y0 + j + 0.5) ? 1 : 0;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const c = (j + 1) * W2 + i + 1;
      if (!ins[c]) continue;
      const x = x0 + i + 0.5, y = y0 + j + 0.5;
      const col = paint(x, y, !ins[c - 1] || !ins[c + 1] || !ins[c - W2] || !ins[c + W2]);
      if (!col || !(col[3] > 0)) continue;
      const o = (j * w + i) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = Math.round(255 * Math.min(1, col[3]));
    }
  }
  g.putImageData(img, 0, 0);
  m = { cv, x0, y0, w, h };
  MASKS.set(id, m);
  return m;
}
const blit = (rd, m, x, y) => { if (m) rd.ctx.drawImage(m.cv, x + m.x0 * WORLD, y + m.y0 * WORLD, m.w * WORLD, m.h * WORLD); return !!m; };
const angStep = (a) => ((Math.round(a / (Math.PI / 64)) % 128) + 128) % 128; // 128 ways
const wrap = (t) => Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));

// a cone (arc < 360) or disc of radius r facing ang: fill grown to k under a 1-pixel edge; whole: the full floor
// faintly too; hit: the flash once it lands
// Its layers are built opaque, one per shape (the edge, the fill grown to k, the whole), and see-through is set when
// drawn: a pulsing alpha no longer builds a new mask every frame (a big boss circle took ~10 ms each)
function pixelWarning(rd, x, y, ang, r, arcDeg, k, st, whole = 0, hit = false) {
  if (typeof document === 'undefined') return false;
  const R = r / WORLD, full = !(arcDeg < 360), as = full ? 0 : angStep(ang), a = (as * Math.PI) / 64, half = (arcDeg * Math.PI) / 360;
  const ks = hit ? 8 : Math.max(1, Math.min(8, Math.ceil(k * 8))), rk = R * (ks / 8) + 0.35, rr = R + 0.35;
  const fa = q(st.fillAlpha), ea = q(st.strokeAlpha), wa = q(whole);
  const shape = ['w', Math.round(R * 2), full ? 360 : arcDeg, as].join('|');
  const inside = (px, py) => { const d = Math.hypot(px, py); return d <= rr && (full || d < 0.8 || wrap(Math.atan2(py, px) - a) <= half); };
  const layer = (id, paint) => mask(shape + id, [-rr, rr, -rr, rr], inside, paint);
  const draw = (m, alpha) => { if (!(alpha > 0)) return; const g = rd.ctx, ga = g.globalAlpha; g.globalAlpha = ga * Math.min(1, alpha); blit(rd, m, x, y); g.globalAlpha = ga; };
  if (hit) { draw(layer('|hit', () => [...HIT, 1]), 0.55); return true; }
  if (wa > 0) draw(layer('|all', (px, py, edge) => (edge ? null : [...FILL, 1])), wa);
  const A = Math.max(fa, wa);
  draw(layer('|fill' + ks, (px, py, edge) => (!edge && Math.hypot(px, py) <= rk ? [...FILL, 1] : null)), wa > 0 ? (A - wa) / (1 - wa) : A); // over the whole: up to the fill's own alpha
  draw(layer(st.flash ? '|flash' : '|edge', (px, py, edge) => (edge ? [...(st.flash ? FLASH : EDGE), 1] : null)), ea);
  return true;
}

// a melee swing being wound up (every enemy kind; no direction yet = all round)
export function telegraphPx(rd, e, x, y, reach, k, st) {
  const d = e.windupDir;
  return pixelWarning(rd, x, y, d ? Math.atan2(d.y, d.x) : 0, reach, d ? e.meleeArc : 360, k, st, e.isElite ? 0.08 + 0.12 * k : 0);
}

// cones and circles that hurt (first strikes, thrusts, bashes, boss fields) are drawn as pixels
export function pixelHazard(h) { return (h.kind === 'cone' || h.kind === 'circle') && !h.tell && typeof document !== 'undefined'; }

// its fill, edge and landing flash (the canvas is already moved to the hazard)
export function hazardPx(rd, h, k, flash, st) {
  if (!pixelHazard(h)) return false;
  return pixelWarning(rd, 0, 0, h.kind === 'cone' ? Math.atan2(h.dir.y, h.dir.x) : 0, h.radius, h.kind === 'cone' ? h.arcDeg : 360, k, st, 0, flash);
}

// one ring of a sequential zone attack (between r0 and r1); the canvas is at its centre
export function annulusPx(rd, h, k, flash) {
  const r0 = h.r0 / WORLD, r1 = h.r1 / WORLD + 0.35, ks = Math.round(k * 8);
  const m = mask(['a', Math.round(r0 * 2), Math.round(r1 * 2), ks, flash ? 1 : 0].join('|'), [-r1, r1, -r1, r1],
    (px, py) => { const d = Math.hypot(px, py); return d <= r1 && d >= r0 - 0.35; },
    (px, py, edge) => edge ? (flash ? [255, 200, 150, 0.9] : [255, 70, 60, 0.35 + 0.45 * ks / 8]) : (flash ? [255, 120, 80, 0.5] : [255, 50, 40, 0.06 + 0.16 * ks / 8]));
  return blit(rd, m, 0, 0);
}

// a straight band from the origin along ang, len long and wid wide: paint(u, v, edge, L) in pixels along / across
function band(id, ang, len, wid, paint) {
  const as = angStep(ang), a = (as * Math.PI) / 64, c = Math.cos(a), s = Math.sin(a), L = len / WORLD, W = wid / WORLD / 2 + 0.35;
  const xs = [0, L * c - W * s, L * c + W * s, -W * s, W * s], ys = [0, L * s + W * c, L * s - W * c, W * c, -W * c];
  return mask([id, as, Math.round(L), Math.round(W * 2)].join('|'), [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
    (px, py) => { const u = px * c + py * s, v = -px * s + py * c; return u >= -0.35 && u <= L + 0.35 && Math.abs(v) <= W; },
    (px, py, edge) => paint(px * c + py * s, -px * s + py * c, edge, L, W));
}
const dash = (u) => Math.floor(u / 7) >= 0 && ((u % 7) + 7) % 7 < 4; // 4 pixels on, 3 off

// a lane (a charge path, the sniper's line): aim only = a narrow dashed band that brightens; harmful = faint
// band with an edge, filling along its length; flash when it lands. The canvas is at its start.
export function linePx(rd, h, k, flash) {
  const ks = Math.round(k * 8), ang = Math.atan2(h.dir.y, h.dir.x);
  if (h.tell) {
    const w = Math.max(2 * WORLD, h.width * 0.35);
    return blit(rd, band('lt' + ks, ang, h.length, w, (u) => (dash(u) ? [255, 90, 60, 0.35 + 0.5 * ks / 8] : null)), 0, 0);
  }
  return blit(rd, band('lh' + ks + (flash ? 'f' : ''), ang, h.length, h.width, (u, v, edge, L) => {
    if (flash) return edge ? [255, 200, 150, 0.9] : [255, 120, 80, 0.55];
    if (edge) return [255, 70, 60, 0.7];
    return u <= L * ks / 8 ? [255, 60, 50, 0.12 + 0.2 * ks / 8] : [255, 50, 40, 0.1];
  }), 0, 0);
}

// a sweeping beam: the aim a narrow dashed band, then the burning band with a bright core. The canvas is at
// its source (not turned)
export function beamPx(rd, h, k, on) {
  const ks = Math.round(k * 8);
  if (!on) return blit(rd, band('bt' + ks, h.angle, h.length, Math.max(2 * WORLD, h.width * 0.3), (u) => (dash(u) ? [255, 90, 60, 0.3 + 0.5 * ks / 8] : null)), 0, 0);
  const core = h.width / 6 / WORLD;
  return blit(rd, band('bo', h.angle, h.length, h.width, (u, v) => (Math.abs(v) <= core + 0.35 ? [255, 230, 190, 0.85] : [255, 90, 60, 0.5])), 0, 0);
}

// a shockwave: before it goes, a dotted circle where it will reach and a glow gathering at its heart; then a
// band rolling outward - a bright front, a hot body and a ragged, fading wake. The canvas is at its centre.
export function shockPx(rd, h, k) {
  if (h.t < h.delay) {
    const Rm = h.maxRadius / WORLD, g = (30 + 30 * k) / WORLD, ks = Math.round(k * 8);
    return blit(rd, mask(['sw', Math.round(Rm), ks].join('|'), [-Rm - 1, Rm + 1, -Rm - 1, Rm + 1], (px, py) => {
      const d = Math.hypot(px, py);
      return d <= (30 + 30 * ks / 8) / WORLD || (Math.abs(d - Rm) <= 0.6 && Math.floor((Math.atan2(py, px) + Math.PI) * Rm / 2) % 2 === 0);
    }, (px, py) => (Math.hypot(px, py) <= Rm - 1 ? [255, 60, 40, 0.2 + 0.3 * ks / 8] : [255, 90, 60, 0.55 + 0.3 * ks / 8])), 0, 0);
  }
  const r = Math.max(1, h.r) / WORLD, th = Math.max(2, h.thickness / WORLD), out = r + th / 2, inn = Math.max(0, r - th / 2);
  return ringNow(rd, 0, 0, inn - 1.6, out + 0.35, (px, py, d) => {
    const f = (out - d) / (out - inn || 1); // 0 at the front, 1 at the back of the band
    if (f < 0.12) return [255, 244, 214, 0.95];
    if (f < 0.45) return [255, 176, 96, 0.85];
    if (f <= 1) return [255, 112, 64, 0.62];
    return ((Math.floor(px) + Math.floor(py)) & 1) ? [200, 70, 40, 0.4] : null; // the wake: every other pixel
  });
}

// a ring between rin and rout (pixels) at (x, y), painted now on one reused canvas: for rings that grow every frame,
// where a kept mask per radius meant a new canvas each frame over the whole box (the boss shockwave slowed the
// game). Only the ring's own pixels are visited, row by row. paint(px, py, d) -> [r, g, b, alpha 0..1] or null
const RING = { cv: null, g: null, img: null };
function ringNow(rd, x, y, rin, rout, paint) {
  if (typeof document === 'undefined') return false;
  const x0 = Math.floor(-rout) - 1, n = Math.ceil(rout) - x0 + 2;
  if (!RING.cv) { RING.cv = document.createElement('canvas'); RING.g = RING.cv.getContext('2d'); }
  if (!RING.img || RING.img.width < n) { RING.cv.width = RING.cv.height = n; RING.img = RING.g.createImageData(n, n); }
  const W = RING.cv.width, data = RING.img.data, ro2 = rout * rout, ri2 = Math.max(0, rin) ** 2;
  for (let j = 0; j < n; j++) data.fill(0, j * W * 4, (j * W + n) * 4);
  for (let j = 0; j < n; j++) {
    const py = x0 + j + 0.5, dy2 = py * py;
    if (dy2 > ro2) continue;
    const xo = Math.sqrt(ro2 - dy2), xi = dy2 < ri2 ? Math.sqrt(ri2 - dy2) : -1;
    for (let i = Math.max(0, Math.floor(-xo - x0 - 0.5)); i < n; i++) {
      const px = x0 + i + 0.5;
      if (px > xo) break;
      if (Math.abs(px) < xi) { i = Math.max(i, Math.ceil(xi - x0 - 0.5) - 1); continue; } // skip the hole
      const col = paint(px, py, Math.sqrt(px * px + dy2));
      if (!col || !(col[3] > 0)) continue;
      const o = (j * W + i) * 4;
      data[o] = col[0]; data[o + 1] = col[1]; data[o + 2] = col[2]; data[o + 3] = Math.round(255 * Math.min(1, col[3]));
    }
  }
  RING.g.putImageData(RING.img, 0, 0, 0, 0, n, n);
  rd.ctx.drawImage(RING.cv, 0, 0, n, n, x + x0 * WORLD, y + x0 * WORLD, n * WORLD, n * WORLD);
  return true;
}

// ---- skill and impact effects drawn as pixels the same way ----
const rgbOf = (c) => (c[0] === '#' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : [255, 255, 255]);

// an expanding ring (jump landing, blasts, sparks of the sets): radius r, line width w (world), colour, alpha
export function ringPx(rd, x, y, r, w, color, alpha) {
  const R = r / WORLD, W = Math.max(1, Math.round(w / WORLD)), a = q(alpha), rgb = rgbOf(color), col = [...rgb, a];
  return ringNow(rd, x, y, R - W / 2 - 0.3, R + W / 2 + 0.3, () => col); // it grows every frame: painted now, not kept
}

// an orc's heavy swing landing: its cone red for a moment
export function floodPx(rd, f) {
  const k = q(0.55 * (f.life / f.max)), as = angStep(Math.atan2(f.dir.y, f.dir.x)), a = (as * Math.PI) / 64, half = (f.arc * Math.PI) / 360, R = f.r / WORLD + 0.35;
  return blit(rd, mask(['f', Math.round(R), f.arc, as, k].join('|'), [-R, R, -R, R], (px, py) => {
    const d = Math.hypot(px, py);
    return d <= R && (d < 0.8 || wrap(Math.atan2(py, px) - a) <= half);
  }, () => [255, 42, 26, k]), f.x, f.y);
}

// the hero's held sword drawn turning (spin, the gale's swing): its colours follow the weapon worn (grade or set)
const SWORD_COL = {
  base: { grip: [90, 58, 36], guard: [154, 106, 58], edge: [100, 64, 30], core: [154, 106, 58] }, // the wooden sword
  common: { grip: [90, 58, 36], guard: [168, 116, 62], edge: [176, 122, 66], core: [212, 164, 102] },
  uncommon: { grip: [90, 58, 36], guard: [140, 74, 42], edge: [142, 144, 150], core: [194, 196, 200] },
  rare: { grip: [90, 58, 36], guard: [124, 132, 142], edge: [154, 162, 172], core: [214, 220, 228] },
  epic: { grip: [90, 58, 36], guard: [196, 206, 222], edge: [180, 192, 214], core: [255, 255, 255] },
  legendary: { grip: [90, 58, 36], guard: [228, 173, 44], edge: [242, 210, 122], core: [255, 244, 196] },
  abyss: { grip: [90, 58, 36], guard: [238, 234, 228], edge: [200, 32, 42], core: [255, 106, 80] },
  galeHunter: { grip: [90, 58, 36], guard: [44, 86, 200], edge: [126, 138, 160], core: [244, 248, 255] },
  meteor: { grip: [90, 58, 36], guard: [224, 64, 192], edge: [138, 114, 200], core: [200, 184, 244] },
  arcaneVeil: { grip: [90, 58, 36], guard: [138, 100, 54], edge: [168, 180, 192], core: [228, 236, 244] },
  gravecall: { grip: [90, 58, 36], guard: [34, 34, 44], edge: [60, 60, 74], core: [255, 200, 80] },
};
export function swordCol(game) {
  const w = game && game.loadout ? game.loadout.slots.weapon : null;
  return !w ? SWORD_COL.base : (w.set && SWORD_COL[w.set]) || SWORD_COL[w.grade === 'set' ? 'legendary' : w.grade] || SWORD_COL.legendary;
}
// (u along the blade from the centre, v across, pixels) -> its colour or null: grip 6-12, guard 12-15 (7 each way),
// blade 15 to the tip (tipD pixels), 4.5 wide, pointed
function swordAt(u, v, tipD, pause, col) {
  const U = u * WORLD, V = Math.abs(v * WORLD), tip = tipD * WORLD;
  if (U >= 6 && U < 12 && V <= 2.2) return [...col.grip, 1];
  if (U >= 12 && U < 15 && V <= 7) return [...col.guard, 1];
  if (U >= 15 && U <= tip && V <= 4.5 * Math.min(1, (tip - U) / 8 + 0.15)) return pause ? [255, 255, 255, 1] : V > 3 ? [...col.edge, 1] : [...col.core, 1];
  return null;
}
const colKey = (col) => col.edge.join(',') + col.core.join(',');

// the spinning blade at angle a (turn +1 clockwise, -1 back): the hero's own sword out to the inner circle, the blue
// blade wave sweeping the outer ring with a fading tail of trail radians behind, a bright front and outer edge
export function spinPx(rd, x, y, r, inner, a, trail, pause, turn, col = SWORD_COL.rare) {
  const as = angStep(a), A = (as * Math.PI) / 64, tr = Math.round(Math.abs(trail) * 10) / 10, R = r / WORLD + 0.35, I = inner / WORLD;
  const c = Math.cos(A), s = Math.sin(A);
  const id = ['s', Math.round(R), Math.round(I), as, tr, turn, pause ? 1 : 0, colKey(col)].join('|');
  const tipD = Math.max(21, inner) / WORLD;
  const sword = (u, v) => swordAt(u, v, tipD, pause, col);
  return blit(rd, mask(id, [-R, R, -R, R], (px, py) => {
    const d = Math.hypot(px, py);
    if (d > R) return false;
    const u = px * c + py * s, v = -px * s + py * c;
    if (sword(u, v)) return true;
    const t = (A - Math.atan2(py, px)) * turn, back = ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return back <= tr + 0.02;
  }, (px, py) => {
    const d = Math.hypot(px, py), u = px * c + py * s, v = -px * s + py * c;
    const sw = sword(u, v);
    if (sw) return sw;
    const t = (A - Math.atan2(py, px)) * turn, back = ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), k = 1 - back / Math.max(0.05, tr);
    if (d >= I && Math.abs(v) <= (pause ? 1.2 : 0.9) && u > 0) return [170, 230, 255, 1]; // the leading front
    if (d > R - 1.35) return [190, 235, 255, 0.9 * (0.5 + 0.5 * k)]; // the outer edge
    if (d >= I) return [110, 200, 255, 0.45 * k + 0.05];
    return [235, 230, 220, 0.16 * k];
  }), x, y);
}

// 질풍 베기's swing: the hero's own sword turning across the gale's angle, over its crescent (drawWorldAbove)
export function heroSwingPx(rd, game, alpha) {
  if (!rd.px.doll || game.skills.spin) return false;
  let swing = null;
  rd.fx.effects.slashes.forEachActive((s) => { if (s.wave && !s.blast && (!swing || s.life > swing.life)) swing = s; });
  if (!swing) return false;
  const p = game.player, { x, y } = rd.lerpPos(p.prevPos, p.pos, alpha), q = 1 - swing.life / swing.max;
  return swordPx(rd, x, y, swing.angle + swing.sweep * swing.arc * (q - 0.5), 36, swordCol(game));
}

// the hero's sword alone at angle a around (x, y)
export function swordPx(rd, x, y, a, len, col) {
  if (typeof document === 'undefined') return false;
  const as = angStep(a), A = (as * Math.PI) / 64, c = Math.cos(A), s = Math.sin(A), tipD = len / WORLD, R = tipD + 1;
  return blit(rd, mask(['sw1', as, Math.round(tipD), colKey(col)].join('|'), [-R, R, -R, R], (px, py) => !!swordAt(px * c + py * s, -px * s + py * c, tipD, false, col),
    (px, py) => swordAt(px * c + py * s, -px * s + py * c, tipD, false, col)), x, y);
}

// 질풍 베기's gale: a crescent at R from where it was thrown (ox, oy) across half each way, wind streaks behind,
// glowing band, bright edge and a gleam at its middle; k fades it toward the end of its range
export function wavePx(rd, ox, oy, R, a0, half, k) {
  const as = angStep(a0), A = (as * Math.PI) / 64, Rp = R / WORLD, hq = Math.round(half * 40) / 40, kq = Math.round(k * 8) / 8, out = Rp + 5;
  return blit(rd, mask(['g', Math.round(Rp), as, hq, kq].join('|'), [-out, out, -out, out], (px, py) => {
    const d = Math.hypot(px, py), t = wrap(Math.atan2(py, px) - A);
    if (t > hq) return false;
    if (d >= Rp - 3 && d <= Rp + 2.4) return true; // band and edge
    const i = Math.round((t / hq) * 2.5); // streaks behind, at five angles
    return d < Rp - 3 && d > Rp - 3 - (46 - i * 6) / WORLD && Math.abs(t * d - Math.round((t / hq) * 2.5) / 2.5 * hq * d) < 0.6 && i <= 2;
  }, (px, py) => {
    const d = Math.hypot(px, py), t = wrap(Math.atan2(py, px) - A);
    if (d < Rp - 3) return [170, 225, 255, 0.35 * kq];
    if (d >= Rp + 0.3 && t <= hq * 0.25) return [255, 255, 255, 0.9 * kq + 0.1];
    if (d >= Rp + 0.3 && t <= hq * 0.92) return [235, 248, 255, 0.55 + 0.45 * kq];
    return [120, 200, 255, 0.25 + 0.4 * kq];
  }), ox, oy);
}

// 번개 5세트: the lightning cone after a chain's last blow - the front races out to the reach, a pale yellow
// fill with white bolts down it, a bright rim; then it fades (t = 0..1 of its life)
export function blastPx(rd, s) {
  const t = 1 - s.life / s.max, front = Math.min(1, t / 0.4), fade = t < 0.4 ? 1 : Math.max(0, 1 - (t - 0.4) / 0.6);
  const Rp = s.radius / WORLD, F = Math.max(2, Math.round(Rp * front)), as = angStep(s.angle), A = (as * Math.PI) / 64;
  const full = s.arc >= Math.PI * 2 - 0.01, hq = full ? Math.PI : Math.round((s.arc / 2) * 40) / 40, kq = q(fade), out = Rp + 2; // full: a whole circle around the hero
  return blit(rd, mask(['bl', Math.round(Rp), F, as, hq, kq, full ? 1 : 0].join('|'), [-out, out, -out, out], (px, py) => {
    const d = Math.hypot(px, py);
    return d <= F && (d < 0.8 || wrap(Math.atan2(py, px) - A) <= hq);
  }, (px, py, edge) => {
    const d = Math.hypot(px, py), sa = Math.atan2(Math.sin(Math.atan2(py, px) - A), Math.cos(Math.atan2(py, px) - A));
    if (edge) return [255, 255, 255, kq];
    if (d > F - 2.5) return [255, 240, 120, kq];
    const step = full ? Math.PI / 6 : hq / 2.2, i = full ? Math.round(sa / step) : Math.max(-2, Math.min(2, Math.round(sa / step))); // a cone: five bolts; a circle: twelve spokes
    const jag = (((Math.floor(d / 4) * 7 + i * 13) % 5 + 5) % 5 - 2) * 0.55; // each bolt zigzags every 4 pixels
    const off = Math.abs(sa * d - i * step * d - jag);
    if (off < 0.55) return [255, 255, 255, kq];
    if (off < 1.5) return [120, 210, 255, 0.9 * kq];
    return null; // the inside stays clear: only the rim and the bolts
  }), s.x, s.y);
}

// ---- aims and marks drawn as pixels ----
// a disc of radius r: fill rgba under an edge rgba (either may be null); dotted: the edge every other 2 pixels
export function discPx(rd, x, y, r, fill, edge, dotted = false) {
  const R = r / WORLD + 0.35;
  return blit(rd, mask(['d', Math.round(R * 2), fill, edge, dotted ? 1 : 0].join('|'), [-R, R, -R, R], (px, py) => Math.hypot(px, py) <= R,
    (px, py, e) => {
      if (e) return edge && (!dotted || Math.floor((Math.atan2(py, px) + Math.PI) * R / 2) % 2 === 0) ? edge : fill;
      return fill;
    }), x, y);
}
const rgbaQ = (r, g, b, a) => [r, g, b, q(a)];

// dots along a quadratic curve (x0,y0) -> (x2,y2) bent toward (x1,y1), on the world pixel grid; dash: [on, off] in
// pixels or null; w: dot size in pixels; colour(t) -> rgba, t 0..1 along the curve
function curveDots(rd, x0, y0, x1, y1, x2, y2, w, dash, colour) {
  const ctx = rd.ctx, ga = ctx.globalAlpha, L = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.ceil(L / WORLD));
  const seen = new Set();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (dash && i % (dash[0] + dash[1]) >= dash[0]) continue;
    const u = 1 - t, x = u * u * x0 + 2 * u * t * x1 + t * t * x2, y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    const gx = Math.floor(x / WORLD), gy = Math.floor(y / WORLD), id = gx + ',' + gy;
    if (seen.has(id)) continue;
    seen.add(id);
    const c = colour(t);
    ctx.globalAlpha = ga * c[3];
    ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
    const o = Math.floor((w - 1) / 2);
    ctx.fillRect((gx - o) * WORLD, (gy - o) * WORLD, w * WORLD, w * WORLD);
  }
  ctx.globalAlpha = ga;
  return true;
}

// an arrowhead pointing along ang at (x, y): len back, half wide (world)
function headPx(rd, x, y, ang, len, half, rgba) {
  const as = angStep(ang), A = (as * Math.PI) / 64, c = Math.cos(A), s = Math.sin(A), L = len / WORLD, H = half / WORLD;
  return blit(rd, mask(['h', as, Math.round(L), Math.round(H), rgba].join('|'), [-L - 1, L + 1, -L - 1, L + 1], (px, py) => {
    const u = px * c + py * s, v = -px * s + py * c;
    return u <= 1.3 && u >= -L && Math.abs(v) <= H * (1.3 - u) / (L + 1.3);
  }, () => rgba), x, y);
}

// the jump's aim: an arching dotted arrow to where it comes down, and the landing circle there
export function jumpAimPx(rd, x, y, ex, ey, mx, my, radius) {
  if (typeof document === 'undefined') return false;
  discPx(rd, ex, ey, radius, rgbaQ(255, 210, 140, 0.12), rgbaQ(255, 210, 140, 0.75));
  curveDots(rd, x, y, mx, my, ex, ey, 2, [4, 3], () => [255, 224, 138, 0.95]);
  headPx(rd, ex, ey, Math.atan2(ey - my, ex - mx), 20, 11, rgbaQ(255, 224, 138, 0.95));
  return true;
}

// 질풍 베기's aim: the cone it will sweep (width(d) wide at distance d), faint with a dotted edge, golden inside
// sword reach (near)
export function waveAimPx(rd, x, y, ang, range, near, width) {
  const as = angStep(ang), A = (as * Math.PI) / 64, c = Math.cos(A), s = Math.sin(A), L = range / WORLD, Nr = near / WORLD;
  const hw = [0, 0.25, 0.5, 0.75, 1].map((f) => width(range * f) / 2 / WORLD);
  const W = (u) => { const f = Math.max(0, Math.min(1, u / L)) * 4, i = Math.min(3, Math.floor(f)); return hw[i] + (hw[i + 1] - hw[i]) * (f - i) + 0.35; };
  const box = Math.max(L, hw[4]) + 2;
  return blit(rd, mask(['wa', as, Math.round(L), Math.round(Nr), hw.map((v) => Math.round(v * 2)).join(',')].join('|'), [-box, box, -box, box], (px, py) => {
    const u = px * c + py * s, v = -px * s + py * c;
    return u >= -0.35 && u <= L + 0.35 && Math.abs(v) <= W(u);
  }, (px, py, e) => {
    const u = px * c + py * s;
    if (e) return Math.floor((u + Math.abs(-px * s + py * c)) / 3) % 2 === 0 ? [159, 216, 255, 0.8] : [159, 216, 255, 0.1];
    return u <= Nr ? [255, 224, 138, 0.25] : [159, 216, 255, 0.1];
  }), x, y);
}

// in the air: the landing spot's dotted circle, the shadow left on the floor (smaller and fainter as the hero
// rises, h 0..1) and a trail of air behind
export function jumpAirPx(rd, x, y, lx, ly, landR, r, h, dx, dy, z) {
  if (typeof document === 'undefined') return false;
  discPx(rd, lx, ly, landR, null, rgbaQ(255, 210, 140, 0.55), true);
  const hq = Math.round(h * 8) / 8, rx = r * (1.1 - 0.35 * hq) / WORLD, ry = r * (0.6 - 0.2 * hq) / WORLD;
  blit(rd, mask(['js', Math.round(rx * 2), Math.round(ry * 2), hq].join('|'), [-rx - 1, rx + 1, -ry - 1, ry + 1], (px, py) => (px * px) / (rx * rx) + (py * py) / (ry * ry) <= 1.05, () => [0, 0, 0, 0.45 - 0.2 * hq]), x, y + 4);
  curveDots(rd, x, y - z, x - dx * 35, y - dy * 35 - z * 0.9, x - dx * 70, y - dy * 70, Math.max(2, Math.round(r * 1.4 / WORLD / 2)), null, (t) => [220, 235, 255, 0.4 * (1 - t)]);
  return true;
}

// a ring of fire on the floor (재의 인장's burning ash): a red-hot floor glowing hotter toward its rim, embers
// winking inside, and flames licking out all round the rim (taller upward), swaying over 6 frames (10 a second)
const FIRE_C = { tip: [255, 216, 74], mid: [255, 138, 42], base: [201, 40, 31], deep: [120, 20, 12] };
const hash = (a, b, c) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };
export function ashPx(rd, f, t) {
  const fr = (Math.floor(t * 10) + Math.floor(Math.abs(f.x * 0.37))) % 6, R = f.r / WORLD, top = R + 7;
  return blit(rd, mask(['fire', Math.round(R * 2), fr].join('|'), [-top, top, -top, top], (px, py) => {
    const d = Math.hypot(px, py);
    if (d <= R + 0.35) return true;
    const th = Math.atan2(py, px), up = Math.max(0, -Math.sin(th)); // flames lean up the screen
    const sway = Math.sin(th * 9 + fr * 1.05) * 0.5 + Math.sin(th * 23 - fr * 2.1) * 0.35 + (hash(Math.round(th * 40), fr, 1) - 0.5) * 0.6;
    const h = Math.max(0, (1.2 + 1.6 * sway) * (1 + 1.3 * up));
    return d - R <= h;
  }, (px, py) => {
    const d = Math.hypot(px, py);
    if (d > R + 0.35) { // a flame: red at the root, orange, a yellow tip
      const th = Math.atan2(py, px), up = Math.max(0, -Math.sin(th));
      const sway = Math.sin(th * 9 + fr * 1.05) * 0.5 + Math.sin(th * 23 - fr * 2.1) * 0.35 + (hash(Math.round(th * 40), fr, 1) - 0.5) * 0.6;
      const h = Math.max(0.5, (1.2 + 1.6 * sway) * (1 + 1.3 * up)), k = (d - R) / h;
      return k > 0.66 ? [...FIRE_C.tip, 0.9] : k > 0.33 ? [...FIRE_C.mid, 0.9] : [...FIRE_C.base, 0.85];
    }
    const k = d / Math.max(1, R); // the floor: dull red in the middle, hotter toward the rim
    if (k > 0.86) return [...FIRE_C.mid, 0.7];
    const e = hash(Math.floor(px), Math.floor(py), fr);
    if (e > 0.94) return [...FIRE_C.tip, 0.55]; // an ember
    return k > 0.6 ? [...FIRE_C.base, 0.38 + 0.12 * (e > 0.6)] : [...FIRE_C.deep, 0.28 + 0.1 * k + 0.06 * (e > 0.7)];
  }), f.x, f.y);
}

// a skill's aim: a dotted straight line from beside the hero (x0, y0) to its reach (ex, ey), an arrowhead there
export function aimPx(rd, x0, y0, ex, ey) {
  if (typeof document === 'undefined') return false;
  const ang = Math.atan2(ey - y0, ex - x0);
  curveDots(rd, x0, y0, (x0 + ex) / 2, (y0 + ey) / 2, ex, ey, 1, [5, 3], () => [159, 216, 255, 0.8]);
  headPx(rd, ex + Math.cos(ang) * 10, ey + Math.sin(ang) * 10, ang, 22, 10, rgbaQ(159, 216, 255, 0.9));
  return true;
}

// an enemy pool on the floor (h.style 'curse' violet, else the boss's rust-red fire crack), see-through fade: before it bites a
// faint disc under a dotted edge; then a murky pool, mottled, darker inside, with bubbles that swell and pop over
// 4 frames (6 a second); the curse also has motes winking
const POOL_C = {
  crack: { deep: [92, 28, 14], mid: [150, 52, 22], edge: [255, 110, 60], hi: [255, 176, 120] },
  curse: { deep: [64, 22, 96], mid: [128, 58, 186], edge: [200, 120, 255], hi: [236, 204, 255] },
};
export function poolPx(rd, h, on, fade, t) {
  if (typeof document === 'undefined') return false;
  const curse = h.style === 'curse', C = POOL_C[curse ? 'curse' : 'crack'], ctx = rd.ctx, ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * Math.max(0, fade);
  if (!on) { discPx(rd, h.x, h.y, h.radius, [...C.mid, 0.14], [...C.edge, 0.6], true); ctx.globalAlpha = ga; return true; }
  const R = h.radius / WORLD + 0.35, fr = (Math.floor(t * 6) + Math.floor(Math.abs(h.x * 0.37))) % 4;
  blit(rd, mask(['pool', curse ? 1 : 0, Math.round(R * 2), fr].join('|'), [-R, R, -R, R], (px, py) => Math.hypot(px, py) <= R, (px, py, e) => {
    if (e) return [...C.edge, 0.75];
    const gx = Math.floor(px), gy = Math.floor(py), cx = Math.floor((gx + 50) / 5), cy = Math.floor((gy + 50) / 5), hb = hash(cx, cy, curse ? 7 : 3);
    if (hb > 0.72 && Math.hypot(cx * 5 - 50 + 2.5, cy * 5 - 50 + 2.5) < R - 2.5) { // a bubble in this 5-pixel cell
      const ph = (fr + Math.floor(hb * 40)) % 4, bx = cx * 5 - 50 + 2, by = cy * 5 - 50 + 2, dx = gx - bx, dy = gy - by;
      if (ph === 3) { if (Math.abs(dx) === 1 && Math.abs(dy) === 1) return [...C.hi, 0.6]; } // pop: four specks
      else if (ph === 0) { if (dx === 0 && dy === 0) return [...C.mid, 0.8]; } // a bead
      else if (dx >= 0 && dy >= 0 && dx <= ph && dy <= ph && !(ph === 2 && dx !== 1 && dy !== 1)) return dx === 0 && dy === 0 && ph === 1 || dx === 1 && dy === 0 && ph === 2 ? [...C.hi, 0.85] : [...C.mid, 0.8]; // swelling, a gleam on top
    }
    if (curse && hash(gx, gy, fr + 11) > 0.975) return [...C.hi, 0.6];
    const k = Math.hypot(px, py) / R, n = hash(Math.floor(px / 2), Math.floor(py / 2), curse ? 5 : 2);
    if (k > 0.82) return [...C.mid, 0.5];
    return n > 0.7 ? [...C.mid, 0.42] : [...C.deep, 0.42];
  }), h.x, h.y);
  ctx.globalAlpha = ga;
  return true;
}

// an allied wraith (망령 군주의 왕관) at (x, y), the middle of its head: a pale blue ghost with dark eyes and a
// ragged hem waving over 4 frames (8 a second)
export function wraithPx(rd, x, y, t) {
  const fr = (Math.floor(t * 8) + Math.floor(Math.abs(x * 0.37))) % 4, hem = (px) => 6 + Math.sin(px * 1.3 + fr * Math.PI / 2) * 1.2;
  return blit(rd, mask(['wr', fr].join('|'), [-7, 7, -7, 9], (px, py) => (py < 0 ? Math.hypot(px, py) <= 5.6 : Math.abs(px) <= 5.6 - py * 0.25 && py <= hem(px)),
    (px, py, e) => {
      if (Math.abs(Math.abs(px) - 2) < 0.6 && py > -1.8 && py < 0.6) return [28, 48, 92, 0.95]; // eyes
      if (Math.abs(px) < 0.6 && py > 1.4 && py < 2.6) return [60, 100, 150, 0.7]; // a small round mouth
      if (e) return [224, 244, 255, py > 3 ? 0.6 : 0.95];
      return [159, 216, 255, py > 3 ? 0.45 : py > 0 ? 0.75 : 0.9];
    }), Math.round(x / WORLD) * WORLD, Math.round(y / WORLD) * WORLD);
}

// an allied wraith (fx-ally-wraith) a, its feet at (x, y): rises from a ring, floats, swings at its prey (a.swing),
// fades away in its last moments; facing a.aim. false when the sheet is not in
export function allyPx(rd, a, x, y, t) {
  const s = rd.px.get('ally');
  if (!s) return false;
  const f = face(a.aim != null ? a.aim : Math.PI / 2), A = s.a.anims, at = (name, q) => { const l = A[`${name}_${f.d}`]; return [l, l[Math.max(0, Math.min(l.length - 1, Math.floor(q * l.length)))]]; };
  let l, n, j = 0;
  if ((a.age || 0) < 0.3) [l, n] = at('rise', a.age / 0.3);
  else if (a.t < 0.45) [l, n] = at('fade', 1 - a.t / 0.45);
  else if (a.swing > 0) { [l, n] = at('strike', 1 - a.swing / 0.3); j = l.indexOf(n); }
  else { l = A[`float_${f.d}`]; n = loop(l, 6, t + (a.x % 7) / 7); }
  rd.px.frame(rd.ctx, s.a, s.img, n, x, y, f.flip);
  const fx = l === A[`strike_${f.d}`] && rd.px.get('allyFx'), fl = fx && fx.a.anims[`strike_${f.d}`];
  if (fl && fl[j] != null) rd.px.frame(rd.ctx, fx.a, fx.img, fl[j], x, y, f.flip);
  return true;
}

// an archer's aim (320 long from x, y along d): faint dashes brightening while it tracks, a solid red line once locked
export function archerAimPx(rd, x, y, d, k, locked) {
  if (typeof document === 'undefined') return false;
  const ex = x + d.x * 320, ey = y + d.y * 320, c = locked ? [255, 80, 60, 0.85] : [255, 140, 90, q(0.25 + 0.35 * k)];
  return curveDots(rd, x, y, (x + ex) / 2, (y + ey) / 2, ex, ey, 1, locked ? null : [2, 3], () => c);
}

// a warning shape that does no harm itself (h.tell circle or cone: spiral glow, fan arc): a dotted edge that
// brightens; the canvas is at its centre
export function tellPx(rd, h, k) {
  const cone = h.kind === 'cone', ks = Math.round(k * 8), R = h.radius / WORLD + 0.35, a = cone ? (angStep(Math.atan2(h.dir.y, h.dir.x)) * Math.PI) / 64 : 0;
  const half = cone ? (h.arcDeg * Math.PI) / 360 : Math.PI, al = q(0.4 + 0.5 * ks / 8);
  return blit(rd, mask(['tell', cone ? angStep(a) : -1, cone ? Math.round(h.arcDeg) : 360, Math.round(R * 2), ks].join('|'), [-R, R, -R, R], (px, py) => {
    const d = Math.hypot(px, py);
    return d <= R && (!cone || d < 0.8 || wrap(Math.atan2(py, px) - a) <= half);
  }, (px, py, e) => {
    if (!e) return null;
    const d = Math.hypot(px, py), rim = d > R - 1.2;
    return Math.floor(rim ? (Math.atan2(py, px) + Math.PI) * R / 3 : d / 3) % 2 === 0 ? [255, 150, 90, al] : null;
  }), 0, 0);
}

// an angry enemy's riposte cone (from x, y along ang, reach long): faint while it arms, its edge pulsing (pulse 0..1)
export function ripostePx(rd, x, y, ang, reach, arcDeg, faint, pulse) {
  const as = angStep(ang), a = (as * Math.PI) / 64, R = reach / WORLD + 0.35, half = (arcDeg * Math.PI) / 360, ps = Math.round(pulse * 4);
  return blit(rd, mask(['rip', as, Math.round(arcDeg), Math.round(R * 2), faint ? 1 : 0, ps].join('|'), [-R, R, -R, R], (px, py) => {
    const d = Math.hypot(px, py);
    return d <= R && (d < 0.8 || wrap(Math.atan2(py, px) - a) <= half);
  }, (px, py, e) => (e ? [255, 70, 50, 0.35 + 0.35 * ps / 4] : [255, 60, 40, faint ? 0.08 : 0.2])), x, y);
}

// a buff shaman's blessing underfoot: a green ring flattened to an ellipse rx by ry (world)
export function blessPx(rd, x, y, rx, ry) {
  const RX = rx / WORLD + 0.35, RY = ry / WORLD + 0.35;
  return blit(rd, mask(['bless', Math.round(RX * 2), Math.round(RY * 2)].join('|'), [-RX, RX, -RY, RY], (px, py) => (px * px) / (RX * RX) + (py * py) / (RY * RY) <= 1,
    (px, py, e) => (e ? [125, 255, 160, 0.75] : [125, 255, 160, 0.08])), x, y);
}

// no enemy on screen: a double chevron in the enemy red at (x, y) pointing along ang, with a faint glow
export function pointerPx(rd, x, y, ang) {
  const as = angStep(ang), A = (as * Math.PI) / 64, c = Math.cos(A), s = Math.sin(A);
  const segs = [];
  for (const o of [-6, 6]) segs.push([o - 7, -10, o + 4, 0], [o + 4, 0, o - 7, 10]);
  const dist = (u, v) => Math.min(...segs.map(([x0, y0, x1, y1]) => {
    const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((u - x0) * dx + (v - y0) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(u - x0 - dx * t, v - y0 - dy * t);
  }));
  return blit(rd, mask(['ptr', as].join('|'), [-8, 8, -8, 8], (px, py) => dist((px * c + py * s) * WORLD, (-px * s + py * c) * WORLD) <= 3.2,
    (px, py) => (dist((px * c + py * s) * WORLD, (-px * s + py * c) * WORLD) <= 2.2 ? [255, 107, 85, 1] : [255, 80, 60, 0.3])), x, y);
}

// an item on the floor (colour of its grade, edge of its quality or dark): a soft glow, a diamond gem and, for
// epic and up, a pillar of light fading upward; fly: drawn small while it flies to the hero
export function lootPx(rd, x, y, s, col, edge, glow, pillar, t) {
  if (typeof document === 'undefined') return false;
  const ctx = rd.ctx, ga = ctx.globalAlpha, rgb = rgbOf(col), e = edge ? rgbOf(edge) : [26, 20, 32];
  if (pillar) {
    ctx.globalAlpha = ga * (0.35 + Math.sin(t * 4) * 0.1);
    blit(rd, mask(['pil', col].join('|'), [-2, 2, -30, 0], (px, py) => Math.abs(px) <= 1.7 && py >= -30 && py <= 0, (px, py) => [...rgb, Math.max(0, 1 + py / 30)]), x, y);
  }
  ctx.globalAlpha = ga * glow;
  discPx(rd, x, y, s * 2.2, [...rgb, 1], null);
  ctx.globalAlpha = ga;
  const S = s / WORLD + 0.35;
  blit(rd, mask(['gem', col, edge || '-', Math.round(S * 2)].join('|'), [-S, S, -S, S], (px, py) => Math.abs(px) / 0.8 + Math.abs(py) <= S,
    (px, py, ed) => (ed ? [...e, 1] : px < 0 && py < 0 ? [Math.min(255, rgb[0] + 70), Math.min(255, rgb[1] + 70), Math.min(255, rgb[2] + 70), 1] : [...rgb, 1])), x, y);
  return true;
}

// ---- room objects drawn as pixels (field-portal, field-chest, field-rope, field-trap) ----
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const dither = (px, py, a) => a * 16 > BAYER[((Math.floor(py) % 4) + 4) % 4][((Math.floor(px) % 4) + 4) % 4]; // ordered dither: solid where a is high

// the exit portal (radius r, open): a glow fading cream -> gold -> violet by ordered dither, breathing over 4 steps,
// and three bright arcs turning (16 steps a turn, t seconds)
export function portalPx(rd, x, y, r, t) {
  const ps = Math.round((Math.sin(t * 4) * 0.5 + 0.5) * 3), R = (r * 1.6 * (0.94 + ps * 0.04)) / WORLD, rot = Math.floor(((t * 1.8) % (Math.PI * 2)) / (Math.PI / 8)), A = (rot * Math.PI) / 8;
  return blit(rd, mask(['portal', Math.round(r), ps, rot].join('|'), [-R, R, -R, R], (px, py) => Math.hypot(px, py) <= R, (px, py) => {
    const d = Math.hypot(px, py), th = Math.atan2(py, px);
    for (let i = 0; i < 3; i++) { // the arcs, a pixel thick
      const ar = (r * (0.55 + i * 0.22)) / WORLD, s = (((th - A - i * 2.1) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (Math.abs(d - ar) < 0.6 && s <= 2.2) return [255, 230, 170, 0.9];
    }
    const k = d / R;
    if (k < 0.18) return [255, 240, 200, 0.95];
    if (k < 0.4) return dither(px, py, 1 - (k - 0.18) / 0.22 * 0.5) ? [255, 224, 160, 0.8] : [201, 168, 106, 0.7];
    if (k < 0.7) return dither(px, py, 1 - (k - 0.4) / 0.3) ? [201, 168, 106, 0.6] : [140, 80, 200, 0.35];
    return dither(px, py, (1 - k) / 0.3 * 0.6) ? [120, 60, 200, 0.3] : null;
  }), x, y);
}

// a treasure chest (radius r; big: the boss's, brighter wood and gold) turned about 45 degrees, seen from 3/4 above:
// a long front face down-left (lid band, gold seam and lock, planks) and a short end face down-right (darker), a lid
// top between them with two gold bands, gold on every edge, a shadow under it. Opened: the lid stands up behind its
// back edge showing its dark underside, the top is the inside, dark with gold glinting. A gold glow pulses under it while shut
export function chestPx(rd, x, y, r, big, opened, t) {
  if (typeof document === 'undefined') return false;
  const ctx = rd.ctx, ga = ctx.globalAlpha;
  if (!opened) { ctx.globalAlpha = ga * (0.35 + Math.sin(t * 3) * 0.15) * 0.45; discPx(rd, x, y, r * 1.5, [255, 210, 120, 1], null); ctx.globalAlpha = ga; }
  const c = Math.SQRT1_2, s = 0.6, W = (r * 1.8) / WORLD, A = Math.round(W * 0.85), Bd = Math.round(A * 0.6), Hh = Math.round((r * 1.3) / WORLD * 0.62), L = 3;
  const Fx = (A - Bd) * c / 2, Fy = ((A + Bd) * c * s - Hh) / 2, lidH = Math.round(Bd * 0.85); // F: the front corner of the top
  const wood = big ? [122, 74, 28] : [94, 59, 26], lid = big ? [150, 96, 40] : [116, 73, 34], dark = big ? [80, 46, 16] : [62, 38, 16];
  const gold = big ? [255, 215, 106] : [216, 166, 74], goldD = big ? [196, 150, 52] : [160, 116, 44], ink = [30, 18, 12];
  const sh = (col, d) => [Math.max(0, Math.min(255, col[0] - d)), Math.max(0, Math.min(255, col[1] - d)), Math.max(0, Math.min(255, col[2] - d)), 1];
  const where = (px, py) => { // which face this pixel is on: { f, u (along the long side), v (along the short side), h (down a side) }
    const X = px + 0.5 - Fx, Y = py + 0.5 - Fy, u = (-X / c - Y / (c * s)) / 2, v = (X / c - Y / (c * s)) / 2;
    if (u >= 0 && u <= A && v >= 0 && v <= Bd) return { f: 'top', u, v };
    if (X <= 0 && -X / c <= A) { const uu = -X / c, h = Y + uu * c * s; if (h >= 0 && h <= Hh + 1.6) return { f: h > Hh ? 'shadow' : 'long', u: uu, h }; }
    if (X >= 0 && X / c <= Bd) { const vv = X / c, h = Y + vv * c * s; if (h >= 0 && h <= Hh + 1.6) return { f: h > Hh ? 'shadow' : 'end', v: vv, h }; }
    if (opened) { const uu = -(X - Bd * c) / c, h = -(Y + Bd * c * s) - uu * c * s; if (uu >= 0 && uu <= A && h >= 0 && h <= lidH) return { f: 'lid', u: uu, h }; } // standing up behind the back edge
    return null;
  };
  const top = -((A + Bd) * c * s + Hh) / 2 - (opened ? lidH : 0) - 1, left = Fx - A * c - 1, right = Fx + Bd * c + 1, bot = Fy + Hh + 2;
  return blit(rd, mask(['chest45', A, Bd, Hh, big ? 1 : 0, opened ? 1 : 0].join('|'), [left, right, top, bot], (px, py) => !!where(px, py), (px, py, e) => {
    const w = where(px, py);
    if (w.f === 'shadow') return [0, 0, 0, w.h < Hh + 0.8 ? 0.45 : 0.22];
    if (e) return [...ink, 1]; // the outline
    const bandU = (u) => Math.abs(u - A * 0.25) < 0.6 || Math.abs(u - A * 0.75) < 0.6;
    if (w.f === 'lid') { // its dark underside, gold rim
      if (w.u < 1 || w.u > A - 1 || w.h > lidH - 1) return [...gold, 1];
      return bandU(w.u) ? [...goldD, 1] : sh(lid, 50);
    }
    if (w.f === 'top') {
      const rim = w.u < 1 || w.u > A - 1 || w.v < 1 || w.v > Bd - 1;
      if (opened) {
        if (rim) return sh(wood, -14);
        const g = hash(Math.floor(px), Math.floor(py), 4);
        return w.v < Bd * 0.6 && g > 0.45 ? (g > 0.85 ? [255, 244, 200, 1] : [255, 210, 90, 1]) : [...ink, 1];
      }
      if (rim) return [...gold, 1];
      if (bandU(w.u)) return [...goldD, 1];
      return hash(Math.floor(px), Math.floor(py), 9) > 0.85 ? sh(lid, -6) : sh(lid, -16); // the lid's top, lit
    }
    const long = w.f === 'long', d = Math.round(14 * w.h / Hh) + (long ? 0 : 22); // the end face is in shade
    const edge = long ? w.u < 0.9 || w.u > A - 0.9 : w.v < 0.9 || w.v > Bd - 0.9;
    if (edge) return sh(gold, long ? 0 : 30); // gold corners
    if (w.h > Hh - 1) return sh(goldD, long ? 0 : 20);
    const lx = px + 0.5 - (Fx - (A / 2) * c), ly = py + 0.5 - (Fy - (A / 2) * c * s + L + 0.5);
    if (long && !opened && Math.abs(lx) < 1.6 && Math.abs(ly) < 1.6) return Math.abs(lx) < 0.6 && ly > -0.6 ? [...ink, 1] : [255, 240, 190, 1]; // the lock, square to the screen
    if (long && opened && Math.abs(w.u - A / 2) * c < 1 && w.h < 2) return [...gold, 1]; // the hasp
    if (!opened && w.h < L) return sh(lid, (w.h < 1 ? -8 : 0) + (long ? 0 : 24)); // the lid's band
    if (!opened && w.h < L + 1) return sh(gold, long ? 0 : 30); // the seam
    if (long && bandU(w.u)) return sh(gold, 20 + d);
    return Math.floor(w.h) % 3 === 0 ? sh(dark, d) : sh(wood, d); // planks, darker toward the floor
  }), x, y);
}

// Ariadne's rope (radius r): a pale teal ring and a golden thread coiled inside, turning back (16 steps a turn)
export function ropePx(rd, x, y, r, t) {
  if (typeof document === 'undefined') return false;
  discPx(rd, x, y, r * 1.3, [160, 220, 200, 0.18], [190, 240, 220, 0.8]);
  const rot = Math.floor((((-t * 1.2) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI / 8)), A = (rot * Math.PI) / 8, R = r / WORLD;
  return blit(rd, mask(['rope', Math.round(R), rot].join('|'), [-R, R, -R, R], (px, py) => {
    const d = Math.hypot(px, py) / R, th = Math.atan2(py, px) - A;
    if (d < 0.15 || d > 0.95) return false;
    const k0 = (d - 0.15) * 52; // the spiral rr = r (0.15 + k / 52), a = 0.45 k: does a turn of it pass this pixel?
    for (let n = -2; n <= 8; n++) { const k = (th + n * Math.PI * 2) / 0.45; if (k >= 0 && k <= 40 && Math.abs(k - k0) * R / 52 < 0.55) return true; }
    return false;
  }, () => [255, 216, 138, 1]), x, y);
}

// a spike tile (w by h at its top left x, y) set in the floor as a wooden hatch: a frame of dark beams round four rows
// of four trapdoors in plank wood. As it warns (k 0 -> 1, 4 steps) the doors slide apart over pits glowing red and the
// frame pulses red; when up (k, 4 steps) a steel spike rises out of each pit, lit on its left
const TRAP_C = { beam: [66, 42, 26], lit: [100, 66, 40], plank: [[132, 90, 52], [118, 79, 45]], seam: [60, 37, 21], pit: [18, 11, 13] };
export function trapPx(rd, x, y, w, h, phase, t, k = 1) {
  if (typeof document === 'undefined') return false;
  const W = Math.round(w / WORLD), H = Math.round(h / WORLD), n = 4, B = 2, cw = (W - B * 2) / n, ch = (H - B * 2) / n, C = TRAP_C;
  const q = phase === 'idle' ? 0 : Math.max(1, Math.round(Math.min(1, Math.max(0, k)) * 4));
  const fs = phase === 'warn' ? Math.round((Math.sin(t * 20) * 0.5 + 0.5) * 3) : 0;
  const open = phase === 'idle' ? 0 : phase === 'warn' ? q / 4 : 1, rise = phase === 'up' ? q / 4 : 0;
  const hw = cw * 0.34, hh = ch * 0.3, sh = ch * 0.95, top = -Math.ceil(sh * 0.6);
  const spike = (px, py) => { // the spike over this pixel (front rows first), or null
    if (!rise) return null;
    for (let j = n - 1; j >= 0; j--) for (let i = 0; i < n; i++) {
      const cx = B + (i + 0.5) * cw, base = B + (j + 0.5) * ch + hh * 0.6, ht = sh * rise, u = (py - (base - ht)) / ht;
      if (u >= 0 && u <= 1 && Math.abs(px - cx) <= hw * 0.85 * u + 0.35) return px < cx ? (u < 0.25 ? [255, 255, 255, 1] : [226, 222, 234, 1]) : [140, 136, 156, 1];
    }
    return null;
  };
  return blit(rd, mask(['trap2', W, H, phase, q, fs].join('|'), [0, W, top, H], (px, py) => (px >= 0 && px < W && py >= 0 && py < H) || !!spike(px, py), (px, py) => {
    const sp = spike(px, py);
    if (sp) return sp;
    const X = Math.floor(px), Y = Math.floor(py);
    if (X < B || Y < B || X >= W - B || Y >= H - B) { // the frame of beams
      const c = X === 0 || Y === 0 ? C.lit : C.beam, r = fs / 3;
      return [Math.round(c[0] + (220 - c[0]) * r * 0.7), Math.round(c[1] * (1 - r * 0.6)), Math.round(c[2] * (1 - r * 0.6)), 1];
    }
    const i = Math.floor((px - B) / cw), j = Math.floor((py - B) / ch), u = px - B - (i + 0.5) * cw, v = py - B - (j + 0.5) * ch;
    if (Math.abs(u) <= hw && Math.abs(v) <= hh) { // the hatch over a pit
      const g = hw * open;
      if (Math.abs(u) < g) { // the pit, between the doors
        if (phase === 'warn') return [70 + 40 * fs, 16 + 6 * fs, 12, 1];
        return v < -hh + 1 ? [8, 5, 6, 1] : [...C.pit, 1];
      }
      if (open && Math.abs(u) < g + 1) return [...C.seam, 1]; // a door's edge
      if (Math.abs(Math.abs(u) - hw) < 0.6 || Math.abs(Math.abs(v) - hh) < 0.6) return [100, 66, 38, 1]; // the hatch's faint outline
    }
    const row = Math.floor((py - B) / 3);
    if ((py - B) % 3 < 1) return [...C.seam, 1]; // the floor boards, joints staggered
    if ((X - B + row * 7) % 13 === 0) return [...C.seam, 1];
    const c = C.plank[(row + Math.floor((X - B + row * 7) / 13)) % 2], e = hash(X, Y, 7) > 0.92 ? -10 : 0;
    return [c[0] + e, c[1] + e, c[2] + e, 1];
  }), x, y);
}

// a pillar (field-pillar) from 3/4 above, all inside its footprint: one capstone on top (lit top and left rims,
// shaded right and lower rims, a carved line inset round it) over a front face of staggered brick courses that
// darken toward the floor (its lowest F pixels), and a short shadow on the floor below. One pattern, coloured for
// the depth (floorTier)
const PIL = [
  { top: [66, 56, 88], lit: [96, 82, 124], dark: [40, 33, 54], front: [[44, 36, 60], [40, 32, 55]], joint: [24, 19, 34] },
  { top: [72, 40, 34], lit: [118, 70, 54], dark: [40, 20, 16], front: [[58, 32, 26], [52, 28, 23]], joint: [32, 16, 12] },
  { top: [46, 34, 34], lit: [72, 54, 50], dark: [26, 18, 18], front: [[38, 28, 28], [34, 25, 25]], joint: [20, 14, 14] },
  { top: [98, 66, 40], lit: [150, 108, 64], dark: [56, 36, 20], front: [[80, 52, 30], [72, 47, 27]], joint: [44, 28, 14] },
  { top: [80, 70, 102], lit: [112, 98, 140], dark: [52, 44, 66], front: [[56, 48, 72], [52, 44, 67]], joint: [34, 28, 44] },
];
export function pillarPx(rd, p, floor = 1) {
  const tier = floorTier(floor), C = PIL[tier], W = Math.round(p.w / WORLD), H = Math.round(p.h / WORLD), F = Math.min(20, Math.round(H * 0.4)), T = H - F;
  const seed = (Math.round(p.x / WORLD) * 31 + Math.round(p.y / WORLD)) % 997;
  return blit(rd, mask(['pil3', tier, W, H, seed].join('|'), [0, W, 0, H + 2], (px, py) => px >= 0 && px < W && py >= 0 && py < H + 2, (px, py) => {
    const x = Math.floor(px), y = Math.floor(py), e = hash(x, y, seed);
    if (y >= H) return y === H ? [0, 0, 0, 0.45] : [0, 0, 0, 0.22]; // the shadow on the floor
    if (y < T) { // the capstone
      if (y === 0 || x === 0) return [...C.lit, 1];
      if (x === W - 1 || y === T - 1) return [...C.dark, 1];
      const inset = (x === 3 || y === 3) && x >= 3 && y >= 3 && x <= W - 4 && y <= T - 4, insetLo = (x === W - 4 || y === T - 4) && x >= 3 && y >= 3 && x <= W - 4 && y <= T - 4;
      if (inset) return [...C.dark, 1]; // the carved line: shadowed on its top and left, lit below and right
      if (insetLo) return [...C.lit, 0.8];
      const k = e > 0.8 ? 8 : e < 0.15 ? -6 : 0;
      return [C.top[0] + k, C.top[1] + k, C.top[2] + k, 1];
    }
    // the front: brick courses, darker toward the floor
    const fy = y - T, d = Math.round(14 * fy / Math.max(1, F - 1));
    if (fy === 0) return [...C.dark, 1]; // under the capstone's lip
    if (x === 0 || x === W - 1) return [...C.joint, 1];
    const row = Math.floor((fy - 1) / 4), bx = (x + (row % 2) * 3) % 6;
    if ((fy - 1) % 4 === 3 || bx === 0) return [...C.joint, 1];
    const c = C.front[(row + Math.floor((x + (row % 2) * 3) / 6)) % 2];
    if (bx === 1 || (fy - 1) % 4 === 0) return [c[0] + 8 - d, c[1] + 8 - d, c[2] + 8 - d, 1]; // each brick lit on its top-left
    if (e > 0.97) return [...C.joint, 1]; // a crack
    return [c[0] - d, c[1] - d, c[2] - d, 1];
  }), Math.round(p.x / WORLD) * WORLD, Math.round(p.y / WORLD) * WORLD);
}

// ---- HUD drawn as pixels (ui-hud): bars on the pixel grid, the 3x5 font with a dark rim, the exit arrow ----
const HUD_INK = [20, 15, 26];
// a bar on the pixel grid: frame top-left at (L, T), w x h pixels inside, u = one pixel; red / trail = pixels filled;
// c = { edge, back, fill, lit, trail } (lit: the fill's top row); the frame's corners are left out
export function hudBar(ctx, L, T, w, h, u, red, trail, c) {
  const r = (x, y, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(L + x * u, T + y * u, ww * u, hh * u); };
  r(1, 0, w, 1, c.edge); r(1, h + 1, w, 1, c.edge); r(0, 1, 1, h, c.edge); r(w + 1, 1, 1, h, c.edge);
  r(1, 1, w, h, c.back);
  if (trail > red) r(1 + red, 1, trail - red, h, c.trail);
  if (red > 0) { r(1, 1, red, h, c.fill); if (h > 1) r(1, 1, red, 1, c.lit); }
}
export const barFill = (k, w) => (k > 0 ? Math.max(1, Math.round(Math.min(1, k) * w)) : 0); // pixels filled, one at least while alive

// a string in the 3x5 font, colour rgb, 1-pixel dark rim; u = one pixel; (x, y): the anchor by align, y the middle
export function hudText(ctx, str, x, y, u, rgb, align = 'left') {
  const chars = [...String(str)], W = chars.length * 4 - 1;
  const on = (px, py) => {
    const X = Math.floor(px), Y = Math.floor(py), g = FONT3[chars[Math.floor(X / 4)]];
    return X >= 0 && X < W && Y >= 0 && Y < 5 && X % 4 < 3 && !!g && g[Y * 3 + (X % 4)] === '#';
  };
  const m = mask(['txt', str, rgb.join(',')].join('|'), [0, W, 0, 5], (px, py) => on(px, py) || on(px - 1, py) || on(px + 1, py) || on(px, py - 1) || on(px, py + 1),
    (px, py) => [...(on(px, py) ? rgb : HUD_INK), 1]);
  if (!m) return false;
  const left = align === 'right' ? x - W * u : align === 'center' ? x - (W * u) / 2 : x;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(m.cv, Math.round(left + m.x0 * u), Math.round(y - 2.5 * u + m.y0 * u), m.w * u, m.h * u);
  return true;
}

// the arrow at the screen edge to an exit off-screen: gold with a lit half and a dark rim, 128 ways, nudged
// one pixel back and forth along its way (t in seconds); u = one pixel
export function exitArrowPx(ctx, x, y, ang, u, t) {
  const as = angStep(ang), A = (as * Math.PI) / 64, c = Math.cos(A), s = Math.sin(A);
  const cr = (a, b, px, py) => (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]);
  const tri = (px, py, a, b, d) => { const d1 = cr(a, b, px, py), d2 = cr(b, d, px, py), d3 = cr(d, a, px, py); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  const TIP = [6, 0], UP = [-4, -4.6], NOTCH = [-1.4, 0], DN = [-4, 4.6];
  const loc = (px, py) => [px * c + py * s, -px * s + py * c];
  const inA = (px, py) => { const [a, b] = loc(px, py); return tri(a, b, TIP, UP, NOTCH) || tri(a, b, TIP, NOTCH, DN); };
  const m = mask(['exit', as].join('|'), [-7, 7, -7, 7], (px, py) => inA(px, py) || inA(px - 1, py) || inA(px + 1, py) || inA(px, py - 1) || inA(px, py + 1),
    (px, py) => (!inA(px, py) ? [0, 0, 0, 1] : loc(px, py)[1] < 0 ? [255, 240, 196, 1] : [255, 217, 138, 1]));
  if (!m) return false;
  const bob = Math.round(Math.sin(t / 0.15)) * u;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(m.cv, Math.round(x + c * bob + m.x0 * u), Math.round(y + s * bob + m.y0 * u), m.w * u, m.h * u);
  return true;
}
