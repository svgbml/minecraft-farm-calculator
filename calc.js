'use strict';
// The calculation, without anything from the screen, so that test.js can run it.
const Calc = (() => {
  const HOUR = 72000; // game ticks in an hour, at 20 per second
  // Every tick, each 16 x 16 x 16 section picks `speed` random blocks, so this is how often one block is picked per hour.
  const picks = (speed) => HOUR * speed / 4096;

  // ---- growth ----
  // Points of one plant on farmland (CropBlock.getGrowthSpeed), read from the blocks of a plan.
  function growthPoints(blocks, plant) {
    const at = new Map(blocks.map((b) => [`${b.x},${b.y},${b.z}`, b.id]));
    const id = (dx, dy, dz) => at.get(`${plant.x + dx},${plant.y + dy},${plant.z + dz}`);
    const wet = (dx, dz) => blocks.some((b) => b.id === 'water' && Math.abs(b.x - plant.x - dx) <= 4 && Math.abs(b.z - plant.z - dz) <= 4 && (b.y === plant.y - 1 || b.y === plant.y));
    let points = 1;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (id(dx, -1, dz) === 'farmland') points += (wet(dx, dz) ? 3 : 1) / (dx || dz ? 4 : 1);
    }
    const same = (dx, dz) => id(dx, 0, dz) === plant.id;
    const rowX = same(-1, 0) || same(1, 0), rowZ = same(0, -1) || same(0, 1);
    const corner = same(-1, -1) || same(1, -1) || same(-1, 1) || same(1, 1);
    return (rowX && rowZ) || corner ? points / 2 : points;
  }
  const growthChance = (points) => 1 / (Math.floor(25 / points) + 1);

  // Chance that at least `stages` steps have happened when `mean` were expected (Poisson).
  function ripe(stages, mean) {
    let term = Math.exp(-mean), less = 0;
    for (let i = 0; i < stages; i++) { less += term; term *= mean / (i + 1); }
    return Math.max(0, 1 - less);
  }
  // A plant that is looked at every `every` hours, picked when ripe and planted again: harvests per hour.
  function harvests(stages, perHour, every) {
    let visits = 0, waiting = 1;
    for (let k = 1; waiting > 1e-9 && k < 200000; k++) { visits += waiting; waiting = 1 - ripe(stages, perHour * every * k); }
    return 1 / (visits * every);
  }
  // Hours until `part` of the plants is ripe. groups: [number of plants, stages, steps per hour].
  function timeUntil(groups, part) {
    const all = groups.reduce((n, g) => n + g[0], 0);
    const ready = (h) => groups.reduce((n, [plants, stages, perHour]) => n + plants * ripe(stages, perHour * h), 0) / all;
    let low = 0, high = 1;
    while (ready(high) < part) high *= 2;
    for (let i = 0; i < 40; i++) { const mid = (low + high) / 2; if (ready(mid) < part) low = mid; else high = mid; }
    return high;
  }

  // ---- sugar cane in a row with one observer ----
  // The watched cane is cut when it is 3 high: 2 items per 32 picks. The others are cut at that moment too, ripe or not.
  // Between two cuts another cane is picked N times, with N negative binomial (32, 1/2). State: how far the lowest block is (0 to 15).
  function caneShare() {
    const p = [];
    for (let k = 0, c = 2 ** -32; k < 200; k++) { p.push(c); c *= (32 + k) / (k + 1) / 2; }
    let state = Array(16).fill(1 / 16), items = 0;
    for (let round = 0; round < 200; round++) {
      const next = Array(16).fill(0);
      items = 0;
      state.forEach((s, a) => p.forEach((q, k) => { const g = a + k; if (g < 16) next[g] += s * q; else { next[0] += s * q; items += s * q * (g < 32 ? 1 : 2); } }));
      const sum = next.reduce((x, y) => x + y, 0);
      state = next.map((x) => x / sum);
    }
    return items / 2; // compared with the watched cane
  }

  // ---- drops ----
  // Average number of one drop, as the game rounds it: a whole number from min to max, plus round(looting x 0..1), never below 0.
  function average(d, looting, player) {
    if (d.player && !player) return 0;
    const chance = looting && d.first !== undefined ? d.first + d.perLevel * (looting - 1) : d.chance;
    const extra = [[0, 1]];
    if (looting && d.looting) {
      extra.length = 0;
      for (let e = 0; e <= looting; e++) extra.push([e, (e === 0 || e === looting ? 0.5 : 1) / looting]);
    }
    let mean = 0;
    for (let n = d.min; n <= d.max; n++) for (const [e, q] of extra) mean += Math.max(0, n + e) * q / (d.max - d.min + 1);
    return mean * d.share * Math.min(1, chance);
  }
  const loot = (mob, looting, player) => merge(Data.mobs[mob].map((d) => [d.item, average(d, looting, player)]));
  // Fortune on seeds, carrots and potatoes: 3 tries plus one per level, each 0.5714286.
  const cropExtra = (fortune) => (3 + fortune) * 0.5714286;
  // Fortune on ores and amethyst: times 1 + max(0, whole number from -1 to level).
  const oreFactor = (fortune) => { let sum = 0; for (let r = 0; r < fortune + 2; r++) sum += Math.max(0, r - 1) + 1; return sum / (fortune + 2); };
  const melonSlices = (fortune) => { let sum = 0; for (let n = 3; n <= 7; n++) for (let f = 0; f <= fortune; f++) sum += Math.min(9, n + f); return sum / 5 / (fortune + 1); };

  // ---- spawner and golems ----
  // Four tries per round; if none succeeds the spawner tries again every tick. Then it waits 200 to 799 ticks.
  function spawner(success) {
    const none = (1 - success) ** 4;
    return HOUR / (499.5 + 1 / (1 - none)) * 4 * success / (1 - none);
  }
  // Scared villagers try every 100 ticks, but not within 600 ticks of having seen a golem.
  const golemTicks = (alive) => Math.ceil((600 + alive * 20) / 100) * 100;

  // ---- farms ----
  function merge(pairs) { const m = new Map(); for (const [k, v] of pairs) if (v > 0) m.set(k, (m.get(k) ?? 0) + v); return [...m]; }
  const CROPS = ['wheat', 'carrot', 'potato', 'beetroot'];
  const cropStages = (c) => (c === 'beetroot' ? 3 : 7);
  const cropItems = (c, fortune) => ({
    wheat: [['wheat', 1], ['wheat_seeds', cropExtra(fortune)]],
    beetroot: [['beetroot', 1], ['beetroot_seeds', cropExtra(fortune)]],
    carrot: [['carrot', 1 + cropExtra(fortune)]], // two carrots, one of which is planted again
    potato: [['potato', 1 + cropExtra(fortune)], ['poisonous_potato', 0.02]],
  })[c]; // for wheat and beetroot one seed is planted again as well

  // Every farm: options it uses, its plan, and rate(o) = { items: [[id, per hour]], half, most } for one of it.
  // o = { speed, every (minutes), beside, fortune, looting, player, mob, kills, success, alive, faces }
  const times = (groups) => ({ half: timeUntil(groups, 0.5), most: timeUntil(groups, 0.95) });
  const stagesRate = (n, stages, chance, o) => {
    const perHour = picks(o.speed) * chance;
    return { count: n * harvests(stages, perHour, o.every / 60), ...times([[n, stages, perHour]]) };
  };
  const FARMS = {
    sugar_cane: { icon: 'sugar_cane', options: [], plan: () => Plans.pistonRow('sugar_cane'), plants: 8,
      rate: (o) => ({ items: [['sugar_cane', picks(o.speed) / 16 * (1 + 7 * caneShare())]] }) },
    bamboo: { icon: 'bamboo', options: [], plan: () => Plans.pistonRow('bamboo'), plants: 8,
      rate: (o) => ({ items: [['bamboo', 8 * picks(o.speed) / 3]] }) },
    cactus: { icon: 'cactus', options: [], plan: () => Plans.cactusRow(), plants: 4,
      rate: (o) => ({ items: [['cactus', 4 * picks(o.speed) / 16]] }) },
    ...Object.fromEntries(['melon', 'pumpkin'].map((fruit) => [fruit, { icon: fruit, options: [], plan: () => Plans.stemRow(fruit), plants: 8,
      rate(o) {
        const blocks = Plans.stemRow(fruit);
        const fruits = blocks.filter((b) => b.id === `${fruit}_stem`).reduce((n, s) => n + picks(o.speed) * growthChance(growthPoints(blocks, s)) / 4, 0); // one of four sides is free
        return { items: [fruit === 'melon' ? ['melon_slice', fruits * melonSlices(0)] : ['pumpkin', fruits]] };
      } }])),
    crops: { icon: 'wheat', options: ['crop', 'beside', 'every', 'fortune'], plan: (o) => Plans.field(o.crop, o.beside === o.crop ? '' : o.beside), plants: 80,
      rate(o) {
        const blocks = this.plan(o), groups = new Map(), items = [];
        for (const b of blocks) if (CROPS.includes(b.id)) { const k = `${b.id} ${growthChance(growthPoints(blocks, b))}`; groups.set(k, (groups.get(k) ?? 0) + 1); }
        const all = [...groups].map(([k, n]) => { const [crop, chance] = k.split(' '); return [crop, n, cropStages(crop), picks(o.speed) * chance * (crop === 'beetroot' ? 2 / 3 : 1)]; });
        for (const [crop, n, stages, perHour] of all) for (const [i, per] of cropItems(crop, o.fortune)) items.push([i, per * n * harvests(stages, perHour, o.every / 60)]);
        return { items: merge(items), ...times(all.map(([, ...g]) => g)) };
      } },
    nether_wart: { icon: 'nether_wart', options: ['every', 'fortune'], plan: () => Plans.wart(), plants: 81,
      rate(o) { const r = stagesRate(81, 3, 0.1, o); return { ...r, items: [['nether_wart', r.count * (2 + o.fortune / 2)]] }; } }, // 2 to 4, one of which is planted again
    kelp: { icon: 'kelp', options: [], plants: 1, rate: (o) => ({ items: [['kelp', picks(o.speed) * 0.14]] }) },
    amethyst: { icon: 'amethyst_shard', options: ['faces', 'every', 'fortune'], plants: 1,
      rate(o) { const r = stagesRate(o.faces, 4, 1 / 30, o); return { ...r, items: [['amethyst_shard', r.count * 4 * oreFactor(o.fortune)]] }; } },
    lava: { icon: 'lava_bucket', options: ['every'], plan: () => Plans.lavaRow(), plants: 8,
      rate(o) { const r = stagesRate(8, 1, 15 / 256, o); return { ...r, items: [['lava_bucket', r.count]] }; } },
    eggs: { icon: 'egg', options: [], plan: () => Plans.eggs(), plants: 24, rate: () => ({ items: [['egg', 24 * HOUR / 9000]] }) },
    iron: { icon: 'iron_ingot', options: ['alive'], plants: 1, rate(o) { const n = HOUR / golemTicks(o.alive); return { kills: n, items: loot('iron_golem', 0, false).map(([i, k]) => [i, k * n]).sort((a, b) => b[1] - a[1]) }; } },
    spawner: { icon: 'spawner', options: ['spawnMob', 'success', 'looting', 'player'], plants: 1,
      rate(o) { const n = spawner(o.success / 100); return { kills: n, items: loot(o.spawnMob, o.looting, o.player).map(([i, k]) => [i, k * n]) }; } },
    mobs: { icon: 'bone', options: ['mob', 'kills', 'looting', 'player'], plants: 1,
      rate: (o) => ({ kills: o.kills, items: loot(o.mob, o.looting, o.player).map(([i, k]) => [i, k * o.kills]) }) },
  };
  const SPAWNER_MOBS = ['zombie', 'skeleton', 'spider', 'cave_spider', 'blaze', 'magma_cube'];
  const DEFAULTS = { farm: 'sugar_cane', goal: 'build', n: 1, want: 500, hours: 10, speed: 3, loss: 0, crop: 'wheat', beside: '', every: 60, fortune: 0, looting: 0, player: true, mob: 'creeper', spawnMob: 'skeleton', kills: 1000, success: 100, alive: 5, faces: 20 };

  // ---- materials ----
  function materials(blocks, n) {
    const m = new Map();
    for (const b of blocks) { const id = b.as === undefined ? b.id : b.as; if (id) m.set(id, (m.get(id) ?? 0) + n); }
    return m;
  }
  // Back to what you gather, with whole crafting rounds. Buckets of water and lava become empty buckets.
  function raw(needs) {
    const m = new Map(), add = (k, v) => m.set(k, (m.get(k) ?? 0) + v);
    for (const [k, v] of needs) if (/^(water|lava)_bucket$/.test(k)) add('bucket', k === 'water_bucket' ? Math.min(v, 2) : 1); else add(k, v);
    // An ingredient comes after everything that uses it.
    for (const id of ['hopper', 'chest', 'barrel', 'observer', 'piston', 'cauldron', 'bucket', 'oak_fence', 'oak_slab', 'stick', 'oak_planks', 'glass']) {
      if (!m.has(id)) continue;
      const [made, from] = Data.recipes[id], rounds = Math.ceil(m.get(id) / made);
      m.delete(id);
      for (const [k, v] of Object.entries(from)) add(k, v * rounds);
    }
    return m;
  }
  const STACK = { egg: 16, ender_pearl: 16, lava_bucket: 1, water_bucket: 1, bucket: 16 };
  const stackSize = (id) => STACK[id] ?? 64;

  // ---- everything together ----
  function run(o) {
    const farm = FARMS[o.farm], one = farm.rate(o), keep = 1 - o.loss / 100;
    const each = one.items.map(([i, r]) => [i, r * keep]);
    const target = o.goal === 'rate' ? o.want : o.want / o.hours; // items per hour that are needed
    const n = o.goal === 'build' ? o.n : each[0]?.[1] > 0 ? Math.max(1, Math.ceil(target / each[0][1] - 1e-9)) : 1;
    const items = each.map(([i, r]) => [i, r * n]);
    const blocks = farm.plan?.(o) ?? null, needs = blocks && materials(blocks, n);
    const stacks = items.reduce((s, [i, r]) => s + r / stackSize(i), 0);
    return { n, items, each, blocks, needs, half: one.half, most: one.most, kills: one.kills && one.kills * n, plants: farm.plants * n, chestHours: stacks ? 54 / stacks : null, share: o.farm === 'sugar_cane' ? caneShare() : null };
  }
  return { picks, growthPoints, growthChance, ripe, harvests, timeUntil, caneShare, average, loot, cropExtra, oreFactor, melonSlices, spawner, golemTicks, materials, raw, stackSize, run, FARMS, CROPS, SPAWNER_MOBS, DEFAULTS };
})();
globalThis.Calc = Calc;
