// Pixel-art sheets (assets/images/px, copied by tools/art/sync_px.py from asset_dev dot_gen).
// They load in the background; a character is drawn once its sheet is in (no stand-in shapes).
export const WORLD = 3; // world units per game pixel (a res-2 sheet pixel is 1.5)

export class PixelArt {
  constructor(base = 'assets/images/px/', ver = '') {
    this.sheets = {}; // key -> { a: atlas entry, img, white }
    this.doll = null; // the hero's paper doll: { a, imgs: { body, head, helm: { grade: img }, ..., shapes: { helm: { shape: { grade: img } } } } }
    this.imgs = []; // every image asked for so far (loaded() waits on them)
    this.index = Promise.resolve();
    if (typeof Image === 'undefined' || typeof fetch === 'undefined') return;
    const q = ver ? `?v=${ver}` : '';
    const img = (p) => { const i = new Image(); i.src = base + p + q; this.imgs.push(i); return i; };
    this.index = fetch(base + 'index.json' + q).then((r) => r.json()).then((index) => {
      for (const [dir, atlas] of Object.entries(index)) {
        if (atlas.sheets) {
          const imgs = {};
          for (const [part, s] of Object.entries(atlas.sheets)) {
            imgs[part] = typeof s === 'string' ? img(`${dir}/${s}`) : Object.fromEntries(Object.entries(s).map(([g, f]) => [g, img(`${dir}/${f}`)]));
          }
          imgs.shapes = {};
          for (const [part, byShape] of Object.entries(atlas.shapes || {})) {
            imgs.shapes[part] = Object.fromEntries(Object.entries(byShape).map(([sh, byGrade]) => [sh, Object.fromEntries(Object.entries(byGrade).map(([g, f]) => [g, img(`${dir}/${f}`)]))]));
          }
          this.doll = { a: atlas, imgs };
        } else {
          for (const [k, a] of Object.entries(atlas)) {
            const load = () => ({ img: img(`${dir}/${k}.png`), white: a.white ? img(`${dir}/${k}_white.png`) : null });
            this.sheets[k] = dir.startsWith('boss/') ? { a, load } : { a, ...load() }; // 36 bosses: each sheet loads when first asked for
          }
        }
      }
    }).catch(() => {});
  }

  // resolves once every sheet asked for so far (all but the bosses, plus these boss keys) has loaded or failed;
  // progress(done, total) as they come in
  async loaded(bossKeys = [], progress = () => {}) {
    await this.index;
    for (const k of bossKeys) this.get(k); // a boss sheet loads when first asked for
    const list = this.imgs.slice();
    let done = 0;
    progress(0, list.length);
    await Promise.all(list.map((i) => (i.complete ? Promise.resolve() : new Promise((res) => { i.addEventListener('load', res, { once: true }); i.addEventListener('error', res, { once: true }); }))
      .then(() => progress(++done, list.length))));
  }

  // a sheet ready to draw, or null
  get(key) {
    const s = this.sheets[key];
    if (s && s.load) { Object.assign(s, s.load()); delete s.load; }
    return s && ready(s.img) ? s : null;
  }

  // frame n of a sheet with its anchor at (x, y); flip mirrors left-right; k scales
  frame(ctx, a, img, n, x, y, flip = false, k = 1) {
    if (!ready(img)) return;
    const u = (WORLD / a.res) * k, sx = (n % a.cols) * a.w, sy = Math.floor(n / a.cols) * a.h;
    if (!flip) { ctx.drawImage(img, sx, sy, a.w, a.h, x - a.ax * u, y - a.ay * u, a.w * u, a.h * u); return; }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, a.w, a.h, -a.ax * u, -a.ay * u, a.w * u, a.h * u);
    ctx.restore();
  }
}

// a loaded image, or a canvas (tinted copies)
export const ready = (img) => !!img && (img.complete === undefined ? img.width > 0 : img.complete && img.naturalWidth > 0);

// eight ways: d0 = right, clockwise (screen y points down)
export const dir8 = (ang) => ((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8;

// characters: down, up, right; left is right mirrored
export function face(ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  if (Math.abs(c) >= Math.abs(s)) return { d: 'right', flip: c < 0 };
  return { d: s > 0 ? 'down' : 'up', flip: false };
}

// frame i of an animation list running at fps (looping)
export const loop = (list, fps, t) => list[Math.floor(t * fps) % list.length];
