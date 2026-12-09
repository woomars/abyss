// The recollection strip (Phase 6, 12): along the bottom of the hall the hero walks left to right through
// the family's timeline — a boss to fight, a medal, a trophy, an ancestor's grave. It shares its clock with
// the list above: scroll the list fast and the walk speeds up; leave it and the hero walks on slowly,
// carrying the list along. All in pixel art: the hero's own sheet in the gear he wears, each boss its sheet.
import { BUILD } from '../core/version.js';
import { PixelArt, ready, loop } from '../look/pixel/PixelArt.js';
import { heroSheet } from '../look/pixel/drawPixel.js';

// small pictures for the strip: rows of palette keys ('.' empty), k css px a pixel, bottom centre at (x, y)
function pix(ctx, rows, pal, x, y, k) {
  const w = rows[0].length, h = rows.length, x0 = Math.round(x - (w * k) / 2), y0 = Math.round(y - h * k);
  rows.forEach((r, j) => { for (let i = 0; i < w; i++) { const c = pal[r[i]]; if (c) { ctx.fillStyle = c; ctx.fillRect(x0 + i * k, y0 + j * k, k, k); } } });
}
const GRAVE = ['..aaaaa..', '.abbbbba.', 'abbbcbbba', 'abbcccbba', 'abbbcbbba', 'abbbcbbba', 'abbbbbbba', 'abbbbbbba', 'abbbbbbba', 'aaaaaaaaa'];
const MEDAL = ['.r...r.', '.rr.rr.', '..rrr..', '...r...', '..aaa..', '.addda.', 'adddlda', 'adddlda', 'adddada', '.addda.', '..aaa..'];
const CUP = ['ddddddddd', 'd.dddld.d', 'd.dddld.d', '.ddddddd.', '..ddddd..', '...ddd...', '....d....', '....d....', '..ddddd..', '.ddddddd.'];
const ORB = ['..ggg..', '.gcccg.', 'gcclccg', 'gclwlcg', 'gcclccg', '.gcccg.', '..ggg..'];
const FLAG = ['pffffff.', 'pfffffff', 'pffffff.', 'pfffff..', 'p.......', 'p.......', 'p.......', 'p.......', 'p.......', 'p.......', 'p.......', 'pp......'];

export class ChronicleStrip {
  // labelOf(event) -> short text shown over the event the hero stands at; worn: the hero's gear (slot -> item)
  constructor(canvas, list, events, config, labelOf, { worn = {} } = {}) {
    this.px = new PixelArt('assets/images/px/', BUILD);
    this.worn = worn || {};
    this.canvas = canvas;
    this.list = list;
    this.events = events;
    this.config = config;
    this.cfg = config.look.ui.chronicle; // spacing (px between events), walk (events/s when nobody scrolls), idle (s after the last scroll before the walk)
    this.labelOf = labelOf;
    this.cursor = 0;   // where the hero is (event index, fractional)
    this.target = 0;   // where the list says the time is
    this.lastUser = -1e9;
    this.wrote = null; // the scrollTop the strip itself last set (its own scroll events are not the player's)
    this.onScroll = () => {
      if (this.wrote != null && Math.abs(this.list.scrollTop - this.wrote) < 1) return; // our own scrolling
      this.wrote = null;
      this.lastUser = performance.now() / 1000;
      this.target = this.indexAt(this.list.scrollTop);
    };
    list.addEventListener('scroll', this.onScroll, { passive: true });
    this.t0 = performance.now() / 1000;
    this.raf = requestAnimationFrame(() => this.frame());
  }

  rowTop(i) { const r = this.list.children[i]; return r ? r.offsetTop - this.list.children[0].offsetTop : 0; }

  indexAt(top) {
    const rows = this.list.children, n = rows.length;
    for (let i = 0; i < n - 1; i++) { const a = this.rowTop(i), b = this.rowTop(i + 1); if (top < b) return i + (top - a) / Math.max(1, b - a); }
    return Math.max(0, n - 1);
  }

  frame() {
    if (this.stopped) return;
    const now = performance.now() / 1000, dt = Math.min(0.1, now - this.t0), last = Math.max(0, this.events.length - 1);
    this.t0 = now;
    if (now - this.lastUser > this.cfg.idle && this.target < last) { // nobody scrolls: walk on, and the list follows
      this.target = Math.min(last, this.target + this.cfg.walk * dt);
      const i = Math.floor(this.target), f = this.target - i, max = this.list.scrollHeight - this.list.clientHeight;
      const top = Math.min(max, this.rowTop(i) + f * (this.rowTop(i + 1) - this.rowTop(i) || 0)); // the last rows can never reach the top
      if (max > 0 && Math.abs(this.list.scrollTop - top) > 1) { this.wrote = top; this.list.scrollTop = top; }
    }
    const gap = this.target - this.cursor; // a fast scroll makes him hurry
    const speed = Math.max(this.cfg.walk, Math.abs(gap) * 4);
    this.cursor += Math.sign(gap) * Math.min(Math.abs(gap), speed * dt);
    this.walking = Math.abs(gap) > 0.01;
    this.draw(now);
    this.thumbs();
    this.raf = requestAnimationFrame(() => this.frame());
  }

  draw(now) {
    const c = this.canvas, dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (!W || !H) return;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#120e1a'); g.addColorStop(1, '#1d1626');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const ground = Math.round(H * 0.8), heroX = W * 0.3, camX = this.cursor * this.cfg.spacing - heroX;
    this.tall = Math.max(24, Math.min(64, ground - 22)); // the hero's height (css px): the label sits over it
    ctx.strokeStyle = 'rgba(201,168,106,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(W, ground); ctx.stroke();
    // a stone every so often, sliding past as he walks
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let k = Math.floor(camX / 60) - 1; k < (camX + W) / 60 + 1; k++) ctx.fillRect(k * 60 - camX, ground + 6 + ((k * 37) % 3) * 4, 18, 3);
    this.events.forEach((e, i) => {
      const x = i * this.cfg.spacing - camX;
      if (x < -60 || x > W + 60) return;
      const near = Math.abs(this.cursor - i) < 0.35;
      this.drawEvent(ctx, e, x, ground, near, now);
      if (near) {
        ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#ffe08a';
        ctx.fillText(this.labelOf(e), x, ground - this.tall - 6, this.cfg.spacing * 1.6);
      }
    });
    this.drawHero(ctx, heroX, ground, now);
  }

  // the hero's own sheet, in what he wears, walking right (standing when the list holds still)
  drawHero(ctx, x, ground, now) {
    const d = this.px.doll;
    if (!d || !ready(d.imgs.body)) return;
    const a = d.a, n = loop(a.anims[this.walking ? 'walk_right' : 'idle_right'], this.walking ? 9 : 2, now);
    const k = ((this.tall * 1.05) / a.ay) * (a.res / 3); // the frame's top-to-feet (head room included) over the hero's height (PixelArt: 3 world units a game pixel)
    for (const layer of a.order) {
      const [part, side] = layer.split(':');
      if (side && (a.front[part][n] ? 'front' : 'back') !== side) continue;
      const img = heroSheet(d.imgs, this.wornAt(), part);
      if (img) this.px.frame(ctx, a, img, n, x, ground, false, k);
    }
  }

  // what he wore at the moment he walks through: the last record at or before it that kept its gear, else today's
  wornAt() {
    const i0 = Math.min(this.events.length - 1, Math.round(this.cursor));
    if (i0 >= 0 && this.events[i0].kind === 'now') return this.worn;
    for (let i = i0; i >= 0; i--) if (this.events[i].gear) return this.events[i].gear;
    return this.worn;
  }

  drawEvent(ctx, e, x, ground, near, now) {
    const k = Math.max(2, Math.round(this.tall / 22)), y = near ? ground - Math.round(Math.abs(Math.sin(now * 6)) * 3) : ground;
    if (e.kind === 'boss') { // the boss from its sheet, facing the hero; struck while he stands at it
      const s = this.px.get(e.key);
      if (!s) return;
      const a = s.a, list = near && a.anims.hurt_right ? a.anims.hurt_right : a.anims.idle_right;
      this.px.frame(ctx, a, s.img, loop(list, 2, now), x, ground, true, ((this.tall * 1.35) / a.ay) * (a.res / 3));
    } else if (e.kind === 'medal') {
      const c = this.config.look.medals.tiers[e.medal.tier].color;
      pix(ctx, MEDAL, { r: '#7a3a5a', a: '#2a1a10', d: c, l: '#fff6d8' }, x, y, k);
    } else if (e.kind === 'trophy') {
      pix(ctx, CUP, { d: this.config.look.medals.tiers[e.trophy.tier].color, l: '#fff6d8' }, x, y, k);
    } else if (e.kind === 'death') { // a grave
      pix(ctx, GRAVE, { a: '#2a2433', b: '#6a6474', c: '#2a2433' }, x, y, k);
    } else if (e.kind === 'essence') {
      pix(ctx, ORB, { g: '#6a3a9a', c: '#c9a0ff', l: '#e8d8ff', w: '#ffffff' }, x, y - 2 * k, k);
    } else { // a past chronicle: a banner
      pix(ctx, FLAG, { p: '#c9a86a', f: '#7a3a5a' }, x, y, k);
    }
  }

  // the list's boss icons (canvas.hl-bpx data-k): its standing frame, feet on the bottom, once its sheet is in
  thumbs() {
    const dpr = window.devicePixelRatio || 1;
    for (const c of this.list.querySelectorAll('canvas.hl-bpx:not(.done)')) {
      const s = this.px.get(c.dataset.k);
      if (!s) continue;
      const a = s.a, n = a.anims.idle_down[0], W = (c.width = Math.round(c.clientWidth * dpr)), H = (c.height = Math.round(c.clientHeight * dpr));
      const g = c.getContext('2d'), k = H / (a.ay - 24); // the sheet keeps about 24 rows free over the head
      g.imageSmoothingEnabled = false;
      g.drawImage(s.img, (n % a.cols) * a.w, Math.floor(n / a.cols) * a.h, a.w, a.h, W / 2 - a.ax * k, H - a.ay * k, a.w * k, a.h * k);
      c.classList.add('done');
    }
  }

  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.list.removeEventListener('scroll', this.onScroll);
  }
}
