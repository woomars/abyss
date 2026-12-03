// Small pixel icons for treasures and gear (16 x 16, inline SVG so they look the same on every phone). One
// drawing each, coloured by the caller (currentColor): a = the colour, b = its shade, w = the colour lit.
const P = {
  sword: ['................', '............aa..', '...........awwa.', '..........awbba.', '.........awbba..', '........awbba...', '.......awbba....', '...a..awbba.....', '...aaawbba......', '....aawba.......', '.....aaa........', '....a.aa........', '...aaa.aa.......', '..aaa...........', '..aa............', '................'],
  heart: ['................', '................', '................', '.....a....a.....', '...aawaaaawaa...', '...awbwwwwbwa...', '..awbbbbbbbbba..', '..awbbbbbbbbba..', '...awbbbbbbba...', '...awbbbbbbba...', '....awbbbbba....', '.....awbbba.....', '......awba......', '.......aa.......', '................', '................'],
  potion: ['................', '......aaaa......', '......aaaa......', '......awwa......', '......awba......', '......awba......', '......aaaa......', '.....awwwwa.....', '....awbbbbwa....', '....awbbbbba....', '....aaaaaaaa....', '....aaaaaaaa....', '....aaaaaaaa....', '.....aaaaaa.....', '.......aa.......', '................'],
  eye: ['................', '................', '................', '................', '.......aa.......', '....aaaaaaaa....', '..aawawwwwawaa..', '.awwbaw..babwwa.', '.awbbaw..babbba.', '..aabawbbbabaa..', '....aaaaaaaa....', '.......aa.......', '................', '................', '................', '................'],
  boots: ['................', '....aaaaa.......', '....aaaaa.......', '....awbba.......', '....awbba.......', '....awbba.......', '....awbba.......', '....awbba.......', '....awbbba......', '....awbbbwaaa...', '...awbbbbbwwwa..', '...awbbbbbbbba..', '...aaaaaaaaaaa..', '...aaaaaaaaaaa..', '...aaaaaaaaaaa..', '................'],
  gold: ['................', '................', '.....aaaaaa.....', '....awwwwwwa....', '...awbbaabbwa...', '..awbaawwaabwa..', '..awbawbbwabba..', '..awawbbbbbaba..', '..awawbbbbbaba..', '..awbawbbbabba..', '..awbaabbaabba..', '...awbbaabbba...', '....awbbbbba....', '.....aaaaaa.....', '................', '................'],
  hourglass: ['................', '...aaaaaaaaaa...', '...aaaaaaaaaa...', '.....aaaaaa.....', '.....awwwwa.....', '......awba......', '......awba......', '.......aa.......', '.......aa.......', '......awba......', '......awba......', '.....awaaba.....', '.....aaaaaa.....', '...aaaaaaaaaa...', '...aaaaaaaaaa...', '................'],
  fang: ['................', '................', '...aaaaaaaaaa...', '...awwwwwwwwa...', '...awbbbbbbba...', '...awbbbbbbba...', '....awbbbbba....', '.....awbbba.....', '.....awbbba.....', '......awba......', '......awba......', '.......aa.......', '.......aa.......', '.......aa.......', '................', '................'],
  shield: ['................', '.......aa.......', '....aaawwaaa....', '..aawwwaawwwaa..', '..awbbbaabbbwa..', '..awbbbaabbbba..', '..awaaaaaaaaba..', '..aaaaaaaaaaaa..', '..awbbbaabbbba..', '..awbbbaabbbba..', '..awbbbaabbbba..', '...awbbaabbba...', '....awbaabba....', '.....aaaaaa.....', '.......aa.......', '................'],
  chain: ['................', '................', '................', '................', '....aa....aa....', '..aaaaaaaaaaaa..', '.aa....aa....aa.', '.a.....aa.....a.', '.a.....aa.....a.', '.aa....aa....aa.', '..aaaaaaaaaaaa..', '....aa....aa....', '................', '................', '................', '................'],
  armor: ['................', '................', '...aaaa..aaaa...', '..awwwwaawwwwa..', '..awbbbaabbbba..', '..awbbbaabbbba..', '...awbbaabbba...', '...awbbaabbba...', '...awbbaabbba...', '...awbbaabbba...', '...awbbaabbba...', '...aaaaaaaaaa...', '...awbbbbbbba...', '...awbbbbbbba...', '....aaaaaaaa....', '................'],
  helm: ['................', '................', '.......aa.......', '.......aa.......', '.......aa.......', '.......aa.......', '....aaaaaaaa....', '...awwwaawwwa...', '...awbbbbbbba...', '..aw........ba..', '..aw........ba..', '..awbbbbbbbbba..', '..awbbbbbbbbba..', '..awbbbbbbbbba..', '..aaaaaaaaaaaa..', '................'],
  gloves: ['................', '................', '......aaaa......', '......awwwaa....', '......awbbwa....', '...a..awbbba....', '...aaawbbbba....', '...awwbbbbba....', '....awbbbbba....', '....awbbbbba....', '....awbbbbba....', '....awbbbbba....', '....aaaaaaa.....', '....aaaaaaaa....', '....aaaaaaa.....', '................'],
  amulet: ['..aa........aa..', '..aa........aa..', '..aa........aa..', '..aa........aa..', '...aa......aa...', '...aa......aa...', '....aaa..aaa....', '.....aaaaaa.....', '......awwa......', '.....awbbwa.....', '.....awbbba.....', '.....awbbba.....', '......awba......', '.......aa.......', '................', '................'],
  ring: ['................', '................', '.......aa.......', '......awwa......', '......awba......', '.......aa.......', '.....aaaaaa.....', '....aa....aa....', '....a......a....', '...aa......aa...', '...aa......aa...', '....a......a....', '....aa....aa....', '.....aaaaaa.....', '.......aa.......', '................'],
  bag: ['................', '................', '.....aaaaaa.....', '.....aaaaaa.....', '.....aaaaaa.....', '.....aaaaaa.....', '....awwwwwwa....', '...awbbbbbbwa...', '...awbbbbbbba...', '..awbbbbbbbbba..', '..awbbbbbbbbba..', '..awbbbbbbbbba..', '...awbbbbbbba...', '...aaabbbbaaa...', '......aaaa......', '................'],
  flame: ['................', '................', '.......aa.......', '.......awa......', '.......awwa.....', '.......awba.....', '....a..awbba....', '....aa.awbba....', '...awwawbbbba...', '...awbwaabbba...', '...awbbaabbba...', '....awaaaaba....', '.....aaaaaa.....', '......aaaa......', '................', '................'],
  trophy: ['................', '................', '...aaaaaaaaaa...', '.aaaawwwwwwaaaa.', 'aa..awbbbbba..aa', 'aa..awbbbbba..aa', '.a..awbbbbba..a.', '.aaaaawbbbaaaaa.', '...a.aabbaa.a...', '.......aa.......', '.......aa.......', '.......aa.......', '....aaaaaaaa....', '....aaaaaaaa....', '................', '................'],
  anvil: ['................', '................', '................', '.aaaaaaaaaa.....', '.awwwwwwwwwa....', '.awbbbbbbbbwaa..', '.awbbbbbbbbbwwa.', '.awbbbaaaaaaaaa.', '..awba..........', '...awa..........', '..awbba.........', '..awbba.........', '..awbba.........', '..aaaaa.........', '................', '................'],
};

const TONE = { a: '', b: ' fill-opacity="0.42"' };
const cache = new Map();
function rects(name) {
  if (cache.has(name)) return cache.get(name);
  const rows = P[name] || P.gold;
  let s = '';
  rows.forEach((r, y) => {
    for (let x = 0; x < 16;) {
      let n = 1;
      while (x + n < 16 && r[x + n] === r[x]) n++;
      const c = r[x], at = `x="${x}" y="${y}" width="${n}" height="1"`;
      if (c === 'w') s += `<rect ${at}/><rect ${at} fill="#fff" fill-opacity="0.45"/>`;
      else if (c in TONE) s += `<rect ${at}${TONE[c]}/>`;
      x += n;
    }
  });
  cache.set(name, s);
  return s;
}

// size: shown px; from 16 up it snaps to half steps of the 16-pixel drawing so the dots stay even
export function relicIcon(name, size = 24) {
  const w = size >= 16 ? (16 * Math.round(size / 8)) / 2 : size;
  return `<svg class="ricon" width="${w}" height="${w}" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${rects(name)}</svg>`;
}
