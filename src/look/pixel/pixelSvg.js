// Pixel pictures for the page (skill buttons, HUD icons): SVG made of whole-pixel rects, sharp at any size.
// FONT3 is the HUD's 3x5 font, drawn on the canvas too (drawPixel.js hudText).
export const FONT3 = {
  0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '###..#####..###', 3: '###..####..####', 4: '#.##.####..#..#',
  5: '####..###..####', 6: '####..####.####', 7: '###..#.#..#..#.', 8: '####.#####.####', 9: '####.####..####',
  X: '#.##.#.#.#.##.#', '.': '.............#.', '+': '....#.###.#....', C: '####..#..#..###', O: '.#.#.##.##.#.#.',
  M: '#.########.##.#', B: '##.#.###.#.###.',
};

// rows: strings of palette keys ('.' = empty); pal: key -> '#rrggbb' (a fill) or a class name (coloured by CSS);
// k: shown size of one pixel (px)
export function pixSvg(rows, pal, k = 1, cls = '') {
  const w = rows[0].length, h = rows.length;
  let s = '';
  rows.forEach((r, y) => {
    for (let x = 0; x < w;) {
      let n = 1;
      while (x + n < w && r[x + n] === r[x]) n++;
      const p = pal[r[x]];
      if (p) s += `<rect x="${x}" y="${y}" width="${n}" height="1" ${p[0] === '#' ? 'fill' : 'class'}="${p}"/>`;
      x += n;
    }
  });
  return `<svg${cls ? ` class="${cls}"` : ''} width="${w * k}" height="${h * k}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
}

// a string in FONT3 with a 1-pixel dark rim, colour col, k px a pixel
export function textSvg(str, col, k = 1) {
  const chars = [...String(str)], W = chars.length * 4 - 1;
  const on = (x, y) => { const g = FONT3[chars[Math.floor(x / 4)]]; return x >= 0 && x < W && y >= 0 && y < 5 && x % 4 < 3 && !!g && g[y * 3 + (x % 4)] === '#'; };
  const rows = [];
  for (let y = -1; y <= 5; y++) {
    let r = '';
    for (let x = -1; x <= W; x++) r += on(x, y) ? 'a' : on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) ? 'k' : '.';
    rows.push(r);
  }
  return pixSvg(rows, { a: col, k: '#140f1a' }, k);
}

// the skill button's face, 32 x 32: dark rim, metal ring (classes rim / rim-lit, so its colour follows the
// button's state), a stepped dark-violet inside
export function buttonFace(k = 2) {
  const rows = [];
  for (let y = 0; y < 32; y++) {
    let r = '';
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy);
      r += d > 15.6 ? '.' : d > 14.6 ? 'k' : d > 12.6 ? (dx + dy < -3 ? 'L' : 'R') : d > 11.6 ? 's' : y < 11 ? '1' : y < 21 ? '2' : '3';
    }
    rows.push(r);
  }
  return pixSvg(rows, { k: '#0c0910', L: 'rim-lit', R: 'rim', s: '#120e17', 1: '#3a2f45', 2: '#2c2338', 3: '#1d1626' }, k, 'face-px');
}

// the skill icons, 16 x 16 (a: light, b: shade; spin: a sword turning inside its trail - c / d trail, g gold, h grip)
const SKILL_ICON = {
  'spin': [
    '................',
    '.....cccccc.....',
    '...ddd....cc.a..',
    '..dd........a...',
    '..d........ab...',
    '.dd.......ab....',
    '.........ab.....',
    '........ab......',
    '...g...ab.......',
    '....g.ab........',
    '.....gb......dd.',
    '....h.g......d..',
    '...h...g....dd..',
    '..g.cc....ddd...',
    '.....cccccc.....',
    '................'
  ],
  'jump': [
    '................',
    '................',
    '.......aa.......',
    '......aaab......',
    '.....aaaabb.....',
    '....aaaaabbb....',
    '...aaaaaabbbb...',
    '..aaaaaaabbbbb..',
    '.aaaaaaaabbbbbb.',
    '......aabb......',
    '......aabb......',
    '......aabb......',
    '......aabb......',
    '......aabb......',
    '................',
    '................'
  ],
  'wave': [
    '................',
    '................',
    '................',
    '................',
    '.........aa.....',
    '.........aba....',
    '.....a...abba...',
    '.....aaa.abbba..',
    '..a..abbaabbbba.',
    '..aa.abbabbbbba.',
    '..abaabbabbbbba.',
    '.abbabbbabbbbba.',
    '.aaaaaaaaaaaaaa.',
    '................',
    '................',
    '................'
  ]
};
const ICON_PAL = { spin: { a: '#f0f0e8', b: '#96a0b0', c: '#cfe8ff', d: '#4a6a8c', g: '#e6be64', h: '#825032' }, jump: { a: '#f0e6cf', b: '#b8a888' }, wave: { a: '#9fd8ff', b: '#2e5470' } };
export const skillIcon = (name, k = 2) => pixSvg(SKILL_ICON[name], ICON_PAL[name], k);

// the top HUD's small icons, 8 x 8 shown twice the size: gold, the pocket (bag), pause
const HUD_ICON = {
  gold: ['...ab...', '..aabb..', '.aabbbb.', 'abbbbbbc', '.bbbbcc.', '..bbcc..', '...cc...', '........'],
  bag: ['..c..c..', '...cc...', '..tttt..', '.aaabbb.', 'aaabbbbc', 'aabbbbbc', 'abbbbbcc', '.cccccc.'],
  pause: ['........', '.aa..aa.', '.ab..ab.', '.ab..ab.', '.ab..ab.', '.ab..ab.', '.bb..bb.', '........'],
};
const HUD_PAL = {
  gold: { a: '#fff0a0', b: '#e6c35c', c: '#a07828' },
  bag: { a: '#d8c49a', b: '#a8875a', c: '#6e5434', t: '#e6c35c' },
  pause: { a: '#f0e6cf', b: '#b8a888' },
};
export const hudIcon = (name, k = 2) => pixSvg(HUD_ICON[name], HUD_PAL[name], k, 'px-ic');
