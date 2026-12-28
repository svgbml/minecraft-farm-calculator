'use strict';
// Draws a plan at an angle on a canvas. Every block is made of boxes with small textures of our own; nothing comes from the game.
const Draw = (() => {
  // ---- textures: 8 x 8 pixels, one colour with some variation and optional marks ----
  const TEX = {
    cobblestone: ['#8b8f94', 14, 'stones'], glass: ['#dff3fb', 0], mud: ['#4a4147', 6], dirt: ['#8a5f3c', 9], farmland: ['#5d3b22', 6, 'rows'], sand: ['#e3d5a0', 5], soul_sand: ['#5a4436', 10, 'stones'],
    water: ['#3f78d8', 7], lava: ['#f07a1c', 18], cane: ['#8fcf6a', 7, 'joint'], bamboo: ['#6da32a', 6, 'joint'], cactus: ['#4f8a34', 6, 'ribs'], kelp: ['#4c8a35', 9],
    stem: ['#9c9a3a', 5], leaf: ['#6fae3a', 9], wheat: ['#d9b84a', 9], carrot: ['#ee8a24', 6], potato: ['#cfa65a', 6], beet: ['#a33246', 6], wart: ['#a02a30', 9],
    melon: ['#6f9f2d', 6, 'ribs'], pumpkin: ['#e08a24', 6, 'ribs'], hopper: ['#4b4e55', 4], iron: ['#dcdcdc', 4], cauldron: ['#3d4046', 5],
    piston: ['#8b8f94', 8, 'stones'], pistonFace: ['#b98f56', 5, 'planks'], observer: ['#6d7076', 6, 'planks'], observerFace: ['#55585e', 5, 'eyes'], observerBack: ['#6d7076', 5, 'dot'],
    redstone: ['#d42a1e', 12], barrel: ['#8a6338', 7, 'planks'], barrelTop: ['#a97c48', 7, 'ring'], wood: ['#a98250', 5, 'planks'], dripstone: ['#8d6c58', 9],
    white: ['#f4f4f0', 3], red: ['#d23c2a', 3], beak: ['#eda63a', 3], amethyst: ['#7d57b8', 14], shard: ['#c39bf0', 10], cage: ['#24303c', 6, 'cage'], bone: ['#eae6d2', 5],
  };
  // Things that are not a block get a small tile in their own colour.
  const ITEMS = { melon_slice: '#d8453a', arrow: '#b9b4a6', gunpowder: '#77777a', rotten_flesh: '#9b5a3a', string: '#e8e8e4', spider_eye: '#8f1f33', ender_pearl: '#1f6f63', blaze_rod: '#f0b32c', glowstone_dust: '#f2cf5c', sugar: '#f3f3f6', glass_bottle: '#b9dbe8', stick: '#8b6437',
    gold_nugget: '#f6cf3f', gold_ingot: '#f6cf3f', copper_ingot: '#d07a50', coal: '#2c2c30', wither_skeleton_skull: '#33353a', slime_ball: '#74c05c', magma_cream: '#d98a3a', ghast_tear: '#d6ecea', porkchop: '#ee9a94', leather: '#a5603a', prismarine_shard: '#5fa79a', prismarine_crystals: '#bfe3d6', cod: '#b59a7c',
    shulker_shell: '#97679a', feather: '#f2f2f2', chicken: '#efc0a8', beef: '#c23b34', poppy: '#d92f25', poisonous_potato: '#9fb04c' };
  for (const [id, colour] of Object.entries(ITEMS)) TEX[id] = [colour, 8];
  const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
  const cache = new Map();
  function texture(name, light) {
    const key = `${name} ${light}`;
    if (cache.has(key)) return cache.get(key);
    const [colour, vary, mark] = TEX[name], c = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), g = c.getContext('2d');
    const rgb = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
    let seed = 7; for (const ch of name) seed = Math.imul(seed, 31) + ch.charCodeAt(0);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      let add = (hash(seed + x * 71 + y * 1013) - 0.5) * 2 * vary, own = null;
      if (mark === 'stones' && ((y % 4 === 3) || (x + (y >> 2) * 2) % 4 === 3)) add -= 22;
      if (mark === 'planks' && y % 4 === 3) add -= 28;
      if (mark === 'rows' && y % 4 === 1) add -= 16;
      if (mark === 'ribs' && x % 3 === 1) add -= 26;
      if (mark === 'joint' && y === 7) add -= 45;
      if (mark === 'ring') { if (x === 0 || y === 0 || x === 7 || y === 7) add -= 40; }
      if (mark === 'eyes' && ((y === 2 && (x === 1 || x === 2 || x === 5 || x === 6)) || (y === 5 && x > 1 && x < 6))) add -= 55;
      if (mark === 'dot' && x > 2 && x < 5 && y > 2 && y < 5) own = [214, 42, 30];
      if (mark === 'cage' && (x % 3 === 1 && y % 3 === 1)) own = [96, 120, 140];
      g.fillStyle = `rgb(${(own ?? rgb).map((v) => Math.max(0, Math.min(255, Math.round((v + (own ? 0 : add)) * light)))).join(' ')})`;
      g.fillRect(x, y, 1, 1);
    }
    cache.set(key, c);
    return c;
  }

  // ---- shapes: boxes [x0, y0, z0, x1, y1, z1, texture, { side: other texture }, alpha] ----
  const cube = (t, faces) => [[0, 0, 0, 1, 1, 1, t, faces]];
  const rods = (t, h, spots, w = 0.12) => spots.map(([x, z]) => [x - w / 2, 0, z - w / 2, x + w / 2, h, z + w / 2, t]);
  const four = [[0.25, 0.25], [0.7, 0.35], [0.35, 0.72], [0.75, 0.78]];
  const opposite = (d) => (d[0] === '+' ? '-' : '+') + d[1];
  const SHAPE = {
    glass: () => [[0, 0, 0, 1, 1, 1, 'glass', null, 0.2]],
    mud: () => [[0, 0, 0, 1, 0.9, 1, 'mud']], farmland: () => [[0, 0, 0, 1, 0.94, 1, 'dirt', { '+y': 'farmland' }]], soul_sand: () => [[0, 0, 0, 1, 0.9, 1, 'soul_sand']],
    water: (b) => [[0, 0, 0, 1, 0.88 - (b.flow ?? 0) * 0.07, 1, 'water', null, 0.8]], lava: () => [[0, 0, 0, 1, 0.88, 1, 'lava']],
    sugar_cane: () => rods('cane', 1, [[0.28, 0.35], [0.68, 0.28], [0.55, 0.72]], 0.16), bamboo: () => rods('bamboo', 1, [[0.5, 0.5]], 0.24),
    cactus: () => [[0.06, 0, 0.06, 0.94, 1, 0.94, 'cactus']], kelp: () => rods('kelp', 1, [[0.5, 0.5]], 0.3),
    wheat: () => rods('wheat', 0.8, four), carrot: () => rods('leaf', 0.45, four), potato: () => rods('leaf', 0.5, four, 0.16),
    beetroot: () => [...rods('beet', 0.15, four, 0.22), ...rods('leaf', 0.5, four, 0.1)], nether_wart: () => rods('wart', 0.6, four, 0.2),
    melon_stem: () => rods('stem', 0.7, [[0.5, 0.5]], 0.14), pumpkin_stem: () => rods('stem', 0.7, [[0.5, 0.5]], 0.14),
    melon: () => cube('melon'), pumpkin: () => cube('pumpkin'),
    hopper: (b) => { const [s, a] = b.to ?? '-y', m = { x: [0.35, 0.65], z: [0.35, 0.65] }; if (a !== 'y') m[a] = s === '+' ? [0.65, 1] : [0, 0.35];
      return [[m.x[0], a === 'y' ? 0 : 0.25, m.z[0], m.x[1], 0.45, m.z[1], 'hopper'], [0.22, 0.25, 0.22, 0.78, 0.62, 0.78, 'hopper'], [0, 0.62, 0, 1, 1, 1, 'hopper']]; },
    piston: (b) => cube('piston', { [b.to ?? '+z']: 'pistonFace' }), observer: (b) => cube('observer', { [b.to ?? '+z']: 'observerFace', [opposite(b.to ?? '+z')]: 'observerBack' }),
    redstone: () => [[0, 0, 0.36, 1, 0.07, 0.64, 'redstone'], [0.36, 0, 0, 0.64, 0.07, 1, 'redstone']],
    barrel: () => cube('barrel', { '+y': 'barrelTop' }), oak_fence: () => [[0.36, 0, 0.36, 0.64, 1, 0.64, 'wood']],
    cauldron: () => [[0.05, 0, 0.05, 0.95, 0.9, 0.95, 'cauldron', { '+y': 'lava' }]],
    pointed_dripstone: () => [[0.44, 0.05, 0.44, 0.56, 0.35, 0.56, 'dripstone'], [0.38, 0.35, 0.38, 0.62, 0.7, 0.62, 'dripstone'], [0.3, 0.7, 0.3, 0.7, 1, 0.7, 'dripstone']],
    hen: () => [[0.25, 0.25, 0.3, 0.8, 0.65, 0.7, 'white'], [0.12, 0.5, 0.36, 0.36, 0.95, 0.64, 'white'], [0, 0.66, 0.42, 0.12, 0.78, 0.58, 'beak'], [0.4, 0, 0.36, 0.5, 0.25, 0.46, 'beak'], [0.4, 0, 0.56, 0.5, 0.25, 0.66, 'beak']],
    egg: () => [[0.32, 0.1, 0.32, 0.68, 0.75, 0.68, 'bone']], iron_ingot: () => cube('iron'), iron: () => cube('iron'), arm: () => [[0.2, 0, 0.2, 0.8, 1, 0.8, 'iron']],
    amethyst: () => cube('amethyst'), amethyst_shard: () => [[0, 0, 0, 1, 0.5, 1, 'amethyst'], ...rods('shard', 1.1, four, 0.2)],
    shard: () => rods('shard', 0.7, four, 0.2), spawner: () => cube('cage'), bone: () => [[0.35, 0, 0.35, 0.65, 1, 0.65, 'bone'], [0.15, 0.8, 0.35, 0.85, 1, 0.65, 'bone'], [0.15, 0, 0.35, 0.85, 0.2, 0.65, 'bone']],
    lava_bucket: () => [[0.15, 0, 0.15, 0.85, 0.8, 0.85, 'iron', { '+y': 'lava' }]], water_bucket: () => [[0.15, 0, 0.15, 0.85, 0.8, 0.85, 'iron', { '+y': 'water' }]], bucket: () => [[0.15, 0, 0.15, 0.85, 0.8, 0.85, 'iron', { '+y': 'cauldron' }]],
    tank: () => [[0, 0, 0, 1, 1, 1, 'water', null, 0.35]],
    oak_log: () => cube('barrel', { '+y': 'barrelTop' }), quartz: () => [[0.2, 0, 0.2, 0.8, 0.5, 0.8, 'white']],
  };
  const shape = (b) => (SHAPE[b.id] ? SHAPE[b.id](b) : ITEMS[b.id] ? [[0.12, 0, 0.12, 0.88, 0.4, 0.88, b.id]] : TEX[b.id] ? cube(b.id) : /seeds$/.test(b.id) ? rods('leaf', 0.25, four, 0.2) : cube('cobblestone'));

  // Quarter turns around the middle of the plan. The camera looks from +x, +z after turning.
  const TURN = [(x, z) => [x, z], (x, z) => [z, -x], (x, z) => [-x, -z], (x, z) => [-z, x]];
  const X = 0.866, Y = 0.5;
  // Which side of the block is seen left (+z after turning) and right (+x after turning).
  const SEEN = [['+z', '+x'], ['-x', '+z'], ['-z', '-x'], ['+x', '-z']];

  function paint(canvas, blocks, { turn = 0, layer = Infinity, scale = null, pad = 6 } = {}) {
    const cells = blocks.map((b) => {
      const p = [TURN[turn](b.x, b.z), TURN[turn](b.x + 1, b.z + 1)];
      return { b, x: Math.min(p[0][0], p[1][0]), z: Math.min(p[0][1], p[1][1]) };
    });
    const sx = (x, z) => (x - z) * X, sy = (x, y, z) => (x + z) * Y - y;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const { b, x, z } of cells) { // all layers count, so that the picture stays in place when a layer is taken off
      x0 = Math.min(x0, sx(x, z + 1)); x1 = Math.max(x1, sx(x + 1, z)); y0 = Math.min(y0, sy(x, b.y + 1, z)); y1 = Math.max(y1, sy(x + 1, b.y, z + 1));
    }
    const ratio = globalThis.devicePixelRatio || 1, w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    const s = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0), scale ?? 64) * ratio;
    const ox = canvas.width / 2 - (x0 + x1) / 2 * s, oy = canvas.height / 2 - (y0 + y1) / 2 * s;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    const [left, right] = SEEN[turn];
    // One face: `at` is the corner where the texture starts, u and v are its sides on the screen, in units.
    const face = (tex, light, at, u, v, part, alpha) => {
      g.setTransform(u[0] * s / 8, u[1] * s / 8, v[0] * s / 8, v[1] * s / 8, ox + at[0] * s, oy + at[1] * s);
      g.globalAlpha = alpha;
      const [a, b, c, d] = part.map((n) => n * 8), grow = alpha < 1 ? 0 : 0.06; // a hair larger, so that no seams show
      g.drawImage(texture(tex, light), Math.min(7, a), Math.min(7, b), Math.max(0.5, c - a), Math.max(0.5, d - b), a - grow, b - grow, c - a + grow * 2, d - b + grow * 2);
      if (alpha === 0.2) { g.globalAlpha = 0.7; g.strokeStyle = '#fff'; g.lineWidth = 0.35; g.strokeRect(a, b, c - a, d - b); }
    };
    const solid = new Set(cells.filter(({ b }) => b.y <= layer && !SHAPE[b.id]).map(({ b, x, z }) => `${x},${b.y},${z}`));
    const same = new Set(cells.filter(({ b }) => b.y <= layer).map(({ b, x, z }) => `${b.id},${x},${b.y},${z}`));
    cells.filter(({ b }) => b.y <= layer).sort((p, q) => (p.x + p.z + p.b.y) - (q.x + q.z + q.b.y) || p.b.y - q.b.y).forEach(({ b, x, z }) => {
      const covered = (dx, dy, dz) => solid.has(`${x + dx},${b.y + dy},${z + dz}`) || (/glass|water|tank/.test(b.id) && same.has(`${b.id},${x + dx},${b.y + dy},${z + dz}`));
      const boxes = shape(b).map(([ax, ay, az, bx, by, bz, t, faces, alpha = 1]) => {
        // turn the box inside its block
        const [p, q] = [TURN[turn](ax - 0.5, az - 0.5), TURN[turn](bx - 0.5, bz - 0.5)];
        return { x: [Math.min(p[0], q[0]) + 0.5, Math.max(p[0], q[0]) + 0.5], z: [Math.min(p[1], q[1]) + 0.5, Math.max(p[1], q[1]) + 0.5], y: [ay, by], t, faces, alpha };
      }).sort((p, q) => (p.x[0] + p.z[0] + p.y[0] * 2) - (q.x[0] + q.z[0] + q.y[0] * 2));
      for (const { x: xs, y: ys, z: zs, t, faces, alpha } of boxes) {
        const corner = [sx(x, z), sy(x, b.y, z)], along = [X, Y], back = [-X, Y];
        if (ys[1] < 1 || !covered(0, 1, 0)) face(faces?.['+y'] ?? t, 1, [corner[0], corner[1] - ys[1]], along, back, [xs[0], zs[0], xs[1], zs[1]], alpha);
        if (zs[1] < 1 || !covered(0, 0, 1)) face(faces?.[left] ?? t, 0.8, [corner[0] - zs[1] * X, corner[1] + zs[1] * Y - 1], along, [0, 1], [xs[0], 1 - ys[1], xs[1], 1 - ys[0]], alpha);
        if (xs[1] < 1 || !covered(1, 0, 0)) face(faces?.[right] ?? t, 0.62, [corner[0] + xs[1] * X - X, corner[1] + xs[1] * Y + Y - 1], [X, -Y], [0, 1], [1 - zs[1], 1 - ys[1], 1 - zs[0], 1 - ys[0]], alpha);
      }
    });
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Pictures for farms without a building plan.
  const b = (x, y, z, id) => ({ x, y, z, id });
  const SCENES = {
    kelp: [0, 1, 2].flatMap((x) => [0, 1, 2].flatMap((z) => [b(x, 0, z, 'sand'), ...[1, 2, 3, 4].map((y) => b(x, y, z, x === 1 && z === 1 ? 'kelp' : 'tank'))])),
    amethyst: [b(1, 0, 1, 'amethyst'), b(1, 1, 1, 'shard'), b(0, 0, 1, 'amethyst'), b(1, 0, 0, 'amethyst'), b(0, 0, 0, 'amethyst'), b(0, 1, 0, 'amethyst'), b(0, 2, 0, 'shard'), b(1, 1, 0, 'shard')],
    iron: [...[0, 1, 2, 3, 4].flatMap((x) => [0, 1, 2].map((z) => b(x, 0, z, 'cobblestone'))), b(2, 1, 1, 'arm'), b(2, 2, 1, 'iron'), b(1, 2, 1, 'arm'), b(3, 2, 1, 'arm'), b(2, 3, 1, 'arm')],
    spawner: [...[0, 1, 2, 3, 4].flatMap((x) => [0, 1, 2, 3, 4].map((z) => b(x, 0, z, 'cobblestone'))), b(2, 1, 2, 'spawner'), b(4, 1, 0, 'cobblestone'), b(0, 1, 4, 'cobblestone')],
    mobs: [...[0, 1, 2, 3].flatMap((x) => [0, 1, 2, 3].map((z) => b(x, 0, z, (x === 1 || x === 2) && (z === 1 || z === 2) ? 'hopper' : 'cobblestone'))), b(1, 1, 1, 'bone'), b(2, 1, 2, 'bone'), ...[1, 2].flatMap((y) => [[3, 3], [3, 2], [3, 1], [2, 3], [1, 3]].map(([x, z]) => b(x, y, z, 'cobblestone'))), b(0, 1, 3, 'barrel')],
  };
  const known = (id) => id in SHAPE || id in TEX || /seeds$/.test(id);
  return { paint, SCENES, known };
})();
globalThis.Draw = Draw;
