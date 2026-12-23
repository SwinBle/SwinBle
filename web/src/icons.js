const PALETTE = { k: '#171a45', w: '#ffffff', o: '#f0672f', r: '#c9441f', y: '#ffe07a', g: '#4ade9a', b: '#7cc4ff', s: '#f4c9a0', h: '#6b4630', p: '#ff8fb1', n: '#a8683c', d: '#7a4e34', B: '#1f66b8', P: '#b8315f' };

const ICONS = {
  me: ['..hhhhhh..', '.hhhhhhhh.', '.hhhhhhhh.', '.hssssssh.', '.hsksskss.', '..sksskss.', '..ssssss..', '...ssss...', '.wwwwwwww.', 'wwwwwwwwww'],
  crab: ['oo......oo', 'o.o.ww.o.o', 'oo.wkwk.oo', '.o.wkwk.o.', '.oooooooo.', '..oooooo..', '..okkkko..', '.roooooor.', 'r.r....r.r', '..........'],
  loop: ['...gggg...', '...gggg...', '...gggg...', '..w....w..', '..w....w..', '.w......w.', 'ooo.ww.ooo', 'ooow..wooo', 'ooo....ooo', '..........'],
  ship: ['....kk....', '....kk....', '..ooggbb..', '..ooggbb..', 'ww.ggbboo.', 'ww.ggbboo.', 'rrrrrrrrrr', '.rrrrrrrr.', '..rrrrrr..', 'bb.bb.bb.b'],
  truck: ['..........', 'nnnnnn....', 'nddddn.rr.', 'nddddn.rkr', 'nddddn.rkr', 'nnnnnnrrrr', 'nnnnnnrrrr', '.kk...kk..', '.kk...kk..', '..........'],
  pipe: ['bbb....ggg', 'bbb....ggg', 'bbb....ggg', '.k......k.', '.kkkkkkkk.', '....kk....', '...oooo...', '...oooo...', '...oooo...', '..........'],
  tag: ['....rrrrr.', '...rrrwwr.', '..rrrrwwr.', '.rrrrrrrr.', 'rrwrrrrrr.', 'rwwwrrrr..', 'rrwrrrr...', '.rrrrr....', '..rrr.....', '..........'],
  crate: ['nnnnnnnnnn', 'nddddddddn', 'ndnnbbnndn', 'ndnnbbnndn', 'nbbbbbbbbn', 'nbbbbbbbbn', 'ndnnbbnndn', 'ndnnbbnndn', 'nddddddddn', 'nnnnnnnnnn'],
  star: ['....kk....', '...kwwk...', '.kkkwwkkk.', 'kwwwwwwwwk', '.kwwwwwwk.', '..kwwwwk..', '.kwwwwwwk.', '.kwwkkwwk.', '.kkk..kkk.', '..........'],
  chart: ['k.........', 'k.......BB', 'k.......BB', 'k....BB.BB', 'k....BB.BB', 'k.BB.BB.BB', 'k.BB.BB.BB', 'k.BB.BB.BB', 'kkkkkkkkkk', '..........'],
  paw: ['..PP..PP..', '..PP..PP..', 'PP......PP', 'PP.PPPP.PP', '..PPPPPP..', '.PPPPPPPP.', '.PPPPPPPP.', '.PPP..PPP.', '..........', '..........'],
  map: ['...rrrr...', '..rrrrrr..', '..rrwwrr..', '..rrwwrr..', '..rrrrrr..', '...rrrr...', '....rr....', '..k.rr.k..', '.k......k.', '..kkkkkk..'],
  stock: ['....nnnn..', '....ndnn..', '....nnnn..', '....nnnn..', 'nnnn.nnnnn', 'ndnn.nndnn', 'nnnn.nnnnn', 'nnnn.nnnnn', 'kkkkkkkkkk', '..........'],
};

export function icon(name) {
  const rects = ICONS[name].flatMap((row, y) => [...row].map((c, x) => (c === '.' ? '' : `<path fill="${PALETTE[c]}" d="M${x} ${y}h1v1h-1z"/>`)));
  return `<svg viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`;
}
