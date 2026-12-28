'use strict';
// The building plans, block by block. The material list, the growth speed and the drawing all come from these blocks.
// x = across the farm, y = height, z = along the row. A block is { x, y, z, id, to, as }:
// to = the side it points at, as = how it is counted in the material list if that differs (null = not counted).
(() => {
  const along = (n, f) => Array.from({ length: n }, (_, z) => f(z)).flat();
  const b = (x, y, z, id, more = {}) => ({ x, y, z, id, ...more });
  const water = (x, y, z) => b(x, y, z, 'water', { as: 'water_bucket' });

  // Sugar cane and bamboo: glass in front, pistons at the second block, one observer that watches one plant at the third.
  function pistonRow(plant) {
    const tall = plant === 'bamboo' ? 6 : 3; // bamboo that is not watched can grow past the third block
    return [
      ...along(8, (z) => [
        b(0, 0, z, 'cobblestone'),
        ...Array.from({ length: tall }, (_, i) => b(0, i + 1, z, 'glass')),
        b(1, -1, z, 'hopper', { to: '+z' }), b(1, 0, z, 'mud'), b(1, 1, z, plant), b(1, 2, z, plant, { as: null }),
        ...(plant === 'sugar_cane' ? [b(2, -1, z, 'cobblestone'), water(2, 0, z), b(3, 0, z, 'cobblestone'), b(1, 4, z, 'glass')] : []),
        b(2, 1, z, 'cobblestone'), b(2, 2, z, 'piston', { to: '-x' }),
        z === 3 ? b(2, 3, z, 'observer', { to: '-x' }) : b(2, 3, z, 'cobblestone'),
        ...Array.from({ length: tall - 3 }, (_, i) => b(2, i + 4, z, 'glass')),
        b(3, 2, z, 'cobblestone'), b(3, 3, z, 'redstone'),
      ]),
      ...[-1, 8].flatMap((z) => [
        ...Array.from({ length: tall }, (_, i) => b(1, i + 1, z, 'glass')),
        ...(plant === 'sugar_cane' ? [b(2, 0, z, 'cobblestone')] : []),
      ]),
      b(1, -1, 8, 'barrel'),
    ];
  }
  // Melon and pumpkin: an observer above every stem sees that it bends towards its fruit.
  function stemRow(fruit) {
    return [
      ...along(8, (z) => [
        b(0, 0, z, 'cobblestone'),
        b(1, -1, z, 'cobblestone'), water(1, 0, z), b(1, 1, z, 'glass'),
        b(2, -1, z, 'hopper', { to: '+x' }), b(2, 0, z, 'farmland', { as: 'dirt' }), b(2, 1, z, `${fruit}_stem`, { as: `${fruit}_seeds` }),
        b(2, 2, z, 'observer', { to: '-y' }), b(2, 3, z, 'redstone'),
        b(3, -1, z, 'hopper', { to: '+z' }), b(3, 0, z, 'mud'), ...(z % 3 === 1 ? [b(3, 1, z, fruit, { as: null })] : []),
        b(3, 2, z, 'cobblestone'), b(3, 3, z, 'redstone'),
        b(4, 1, z, 'piston', { to: '-x' }), b(4, 2, z, 'cobblestone'), b(4, 3, z, 'redstone'),
      ]),
      ...[-1, 8].flatMap((z) => [b(1, 0, z, 'cobblestone'), b(2, 1, z, 'glass'), b(3, 1, z, 'glass')]),
      b(3, -1, 8, 'barrel'),
    ];
  }
  // Cactus: a new block breaks at once, because a fence stands beside the place where it grows. Water takes it to the hoppers.
  function cactusRow() {
    return [
      ...along(8, (z) => [
        ...[-1, 3].map((x) => b(x, 0, z, 'cobblestone')), ...[-1, 3].map((x) => b(x, 1, z, 'glass')),
        ...[0, 1, 2].map((x) => (z === 7 ? b(x, -1, z, 'hopper', { to: x === 0 ? '+x' : x === 2 ? '-x' : '+z' }) : b(x, -1, z, 'cobblestone'))),
        ...[0, 1, 2].map((x) => (z % 2 && x === 1 ? b(x, 0, z, 'sand') : b(x, 0, z, 'water', { as: z ? null : 'water_bucket', flow: z }))),
        ...(z % 2 ? [b(1, 1, z, 'cactus')] : []),
        ...(z % 4 === 2 ? [b(1, 2, z, 'oak_fence')] : []),
      ]),
      ...[0, 1, 2].flatMap((x) => [b(x, 0, -1, 'cobblestone'), b(x, 1, -1, 'glass')]),
      // No glass right behind the last cactus: a cactus breaks beside a solid block. A hopper there catches what falls.
      ...[0, 2].flatMap((x) => [b(x, 0, 8, 'cobblestone'), b(x, 1, 8, 'glass')]), b(1, 0, 8, 'hopper', { to: '-y' }), b(1, 1, 9, 'glass'),
      b(1, -1, 8, 'barrel'),
    ];
  }
  // 9 x 9 field with water in the middle; with a second crop the rows alternate.
  function field(crop, other) {
    return along(9, (z) => along(9, (x) => {
      if (x === 4 && z === 4) return water(x, 0, z);
      const plant = other && x % 2 ? other : crop;
      return [b(x, 0, z, 'farmland', { as: 'dirt' }), b(x, 1, z, plant, { as: SEED[plant] })];
    }));
  }
  const wart = () => along(9, (z) => along(9, (x) => [b(x, 0, z, 'soul_sand'), b(x, 1, z, 'nether_wart')]));
  function lavaRow() {
    return [
      ...along(8, (z) => [
        b(1, 0, z, 'cauldron'), b(1, 2, z, 'pointed_dripstone'), b(1, 3, z, 'cobblestone'), b(1, 4, z, 'lava', { as: 'lava_bucket' }),
        b(0, 4, z, 'cobblestone'), b(2, 4, z, 'cobblestone'),
      ]),
      b(1, 4, -1, 'cobblestone'), b(1, 4, 8, 'cobblestone'),
    ];
  }
  const eggs = () => [
    b(1, -1, 1, 'barrel'), b(1, 0, 1, 'hopper', { to: '-y' }), b(1, 1, 1, 'hen', { as: null }), b(1, 2, 1, 'glass'),
    ...[[0, 1], [2, 1], [1, 0], [1, 2]].map(([x, z]) => b(x, 1, z, 'glass')),
  ];
  const SEED = { wheat: 'wheat_seeds', beetroot: 'beetroot_seeds', carrot: 'carrot', potato: 'potato' };
  globalThis.Plans = { pistonRow, stemRow, cactusRow, field, wart, lavaRow, eggs, SEED };
})();
