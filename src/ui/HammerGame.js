// The engraving hammer (Phase 6, 8.6): three blows. A red band closes in over the gold target ring; press
// as they meet (± tolerance). Each blow has its own speed (normal, or now and then fast / slow). Sound and
// a shake for every blow; when all three are done, onDone(hits).
import { t } from '../i18n/index.js';
import { judgeHit } from '../logic/items/engrave.js';
import { FONT3, pixSvg } from '../look/pixel/pixelSvg.js';

// The field is a small canvas of dots (N x N), shown 3 css px a dot with no smoothing; rings are drawn dot by dot.
const N = 72, C = N / 2, DOT = 3;
const TARGET_R = 14.7; // the gold ring's middle (dots)
const MARK = { pend: ['#4a3d5c', '#9c91ad'], good: ['#7ee08a', '#7ee08a'], bad: ['#ff7a6b', '#ff7a6b'] }; // [frame, glyph]
const GLYPH = { good: ['....#', '...#.', '#.#..', '.#...'], bad: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'] };
// one result mark as a 9x9 pixel picture: a round frame and a tick, a cross or the blow's number
function markSvg(kind, n) {
  const g = Array.from({ length: 9 }, () => Array(9).fill('.'));
  for (let i = 2; i <= 6; i++) { g[0][i] = g[8][i] = g[i][0] = g[i][8] = 'e'; }
  g[1][1] = g[1][7] = g[7][1] = g[7][7] = 'e';
  const rows = kind === 'pend' ? [...FONT3[n]].reduce((a, c, i) => { (a[Math.floor(i / 3)] ||= '') ; a[Math.floor(i / 3)] += c; return a; }, []) : GLYPH[kind];
  const w = rows[0].length, x0 = Math.floor((9 - w) / 2), y0 = Math.floor((9 - rows.length) / 2);
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') g[y0 + y][x0 + x] = 'g'; }));
  return pixSvg(g.map((r) => r.join('')), { e: MARK[kind][0], g: MARK[kind][1] }, DOT);
}
// a 3x5 digit (big: each dot a b x b block) with a dark rim, centred on the field
function bigDigit(x, d, n, b) {
  const g = FONT3[d], W = 3 * b, H = 5 * b, x0 = Math.round(C - W / 2), y0 = Math.round(C - H / 2);
  const on = (px, py) => { const gx = Math.floor((px - x0) / b), gy = Math.floor((py - y0) / b); return gx >= 0 && gx < 3 && gy >= 0 && gy < 5 && g[gy * 3 + gx] === '#'; };
  for (let py = y0 - 1; py < y0 + H + 1; py++) for (let px = x0 - 1; px < x0 + W + 1; px++) {
    if (on(px, py)) { x.fillStyle = py < y0 + 2 * b ? '#fff0b0' : '#ffcf5a'; x.fillRect(px, py, 1, 1); }
    else if (on(px - 1, py) || on(px + 1, py) || on(px, py - 1) || on(px, py + 1)) { x.fillStyle = '#140f1a'; x.fillRect(px, py, 1, 1); }
  }
}

export class HammerGame {
  // speeds: three seconds-to-target; onBlow(good); onDone(hits)
  constructor(parent, { speeds, tolerance, overshoot, pause, countStep = 0, onBlow = () => {}, onDone = () => {} }) {
    this.countStep = countStep; // seconds each of 3, 2, 1 shows before the first blow (none between blows)
    this.speeds = speeds;
    this.tol = tolerance;
    this.overshoot = overshoot; // seconds the band keeps closing past the target before the blow counts as missed
    this.pause = pause;         // seconds between blows
    this.onBlow = onBlow;
    this.onDone = onDone;
    this.results = [];
    this.el = document.createElement('div');
    this.el.className = 'hm-wrap';
    this.el.innerHTML = `<div class="hm-panel"><div class="hm-hint">${t('fg.hammerHint')}</div>
      <div class="hm-field"><canvas class="hm-cv" width="${N}" height="${N}"></canvas><div class="hm-flash"></div></div>
      <div class="hm-marks"></div><button class="fg-btn pri hm-strike">${t('fg.hammerStrike')}</button></div>`;
    parent.appendChild(this.el);
    this.cx = this.el.querySelector('.hm-cv').getContext('2d');
    this.flash = this.el.querySelector('.hm-flash');
    this.bandR = 0; // the red band's middle (dots); 0 = not shown
    this.n = 0;     // the countdown digit shown (0 = none)
    this.burst = null;
    this.marks = this.el.querySelector('.hm-marks');
    this.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.press(); });
    this.el.addEventListener('click', (e) => e.stopPropagation());
    this.drawMarks();
    this.next();
    this.raf = requestAnimationFrame(() => this.frame());
  }

  next() {
    this.blow = this.results.length;
    this.t0 = performance.now() / 1000;
    this.wait = this.blow === 0 ? (this.countStep > 0 ? 3 * this.countStep : 0.4) : this.pause; // the count (first blow only), or a breath
    this.pressed = false;
  }

  // seconds since this blow's band started (negative while waiting)
  elapsed() { return performance.now() / 1000 - this.t0 - this.wait; }

  frame() {
    if (this.done) return;
    const T = this.speeds[this.blow], e = this.elapsed();
    this.n = this.blow === 0 && this.countStep > 0 && e < 0 ? Math.min(3, Math.ceil(-e / this.countStep)) : 0;
    if (e >= 0 && !this.pressed) {
      this.bandR = Math.max(0.3, 2.2 - 1.2 * (e / T)) * TARGET_R; // 2.2 target radii -> 1 at T -> past it
      if (e > T + this.overshoot) this.resolve(false); // too late
    } else if (e < 0) this.bandR = 0;
    this.paint();
    this.raf = requestAnimationFrame(() => this.frame());
  }

  // one frame of the field, dot by dot: the dim disc, the gold ring, the red band, the countdown, the burst of a blow
  paint() {
    const x = this.cx, now = performance.now() / 1000;
    x.clearRect(0, 0, N, N);
    const ring = (r, w, col) => { // col(d, lit) -> colour | null, d = signed distance from the middle line
      const R = Math.ceil(r + w / 2) + 1;
      for (let py = Math.max(0, Math.floor(C - R)); py < Math.min(N, C + R); py++) for (let px = Math.max(0, Math.floor(C - R)); px < Math.min(N, C + R); px++) {
        const dx = px + 0.5 - C, dy = py + 0.5 - C, d = Math.hypot(dx, dy) - r;
        if (Math.abs(d) > w / 2) continue;
        const c = col(d, dx + dy < 0);
        if (c) { x.fillStyle = c; x.fillRect(px, py, 1, 1); }
      }
    };
    ring(C - 2, 2, (d, lit) => ((Math.floor(C + d) % 2 === 0) ? '#1b1526' : '#120d1c')); // the dim disc's rim
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const dx = px + 0.5 - C, dy = py + 0.5 - C;
      if (Math.hypot(dx, dy) < C - 3 && (px + py) % 2 === 0) { x.fillStyle = '#0d0a14'; x.fillRect(px, py, 1, 1); }
    }
    ring(TARGET_R, 4, (d, lit) => (Math.abs(d) > 1.5 ? '#8a5a1e' : lit ? '#fff0b0' : '#ffcf5a'));
    if (this.bandR > 0) ring(this.bandR, 4, (d, lit) => (Math.abs(d) > 1.5 ? '#8f1a14' : lit ? '#ff8a70' : '#ff3a2a'));
    if (this.burst) { // eight spokes of dots fly out from the target ring after a blow
      const k = (now - this.burst.t0) / 0.45;
      if (k >= 1) this.burst = null;
      else for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, r0 = TARGET_R + 3 + k * 12;
        for (let j = 0; j < 3; j++) { x.fillStyle = this.burst.good ? '#9fe0a0' : '#ff7a6b'; x.fillRect(Math.floor(C + Math.cos(a) * (r0 + j * 2)), Math.floor(C + Math.sin(a) * (r0 + j * 2)), 1, 1); }
      }
    }
    if (this.n) bigDigit(x, String(this.n), this.n, 4);
  }

  press() {
    if (this.done || this.pressed) return;
    const e = this.elapsed();
    if (e < 0) return; // before the band starts: ignored
    this.resolve(judgeHit(e, this.speeds[this.blow], this.tol));
  }

  resolve(good) {
    this.pressed = true;
    this.results.push(good);
    this.onBlow(good);
    this.drawMarks();
    this.burst = { t0: performance.now() / 1000, good };
    this.flash.className = `hm-flash ${good ? 'good' : 'bad'}`;
    this.flash.textContent = t(good ? 'fg.hammerGood' : 'fg.hammerMiss');
    this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake');
    if (this.results.length >= 3) {
      this.done = true;
      setTimeout(() => this.onDone(this.results.filter(Boolean).length), 600);
      return;
    }
    setTimeout(() => { if (this.done) return; this.flash.className = 'hm-flash'; this.flash.textContent = ''; this.next(); }, 450);
  }

  drawMarks() {
    this.marks.innerHTML = [0, 1, 2].map((k) => markSvg(k < this.results.length ? (this.results[k] ? 'good' : 'bad') : 'pend', k + 1)).join('');
  }

  destroy() {
    this.done = true;
    cancelAnimationFrame(this.raf);
    this.el.remove();
  }
}
