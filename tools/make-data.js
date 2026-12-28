// node tools/make-data.js <data checkout> <assets checkout>
// Writes data.js from Minecraft's own data files, as published per version on https://github.com/misode/mcmeta
// (branches "data" and "assets"). Run it again for a new version of the game and read the differences.
const fs = require('node:fs');
const [data, assets] = process.argv.slice(2);
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const strip = (s) => s.replace('minecraft:', '');
const version = json(`${data}/version.json`).id;

// ---- drops of mobs: [item, least, most, looting: 0|1, chance, chance per looting level, player only, pick weight share, rolls] ----
const MOBS = ['zombie', 'skeleton', 'spider', 'cave_spider', 'creeper', 'enderman', 'blaze', 'witch', 'zombified_piglin', 'wither_skeleton', 'husk', 'drowned', 'slime', 'magma_cube', 'ghast', 'hoglin', 'guardian', 'shulker', 'chicken', 'cow', 'pig', 'iron_golem'];
const list = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const leaves = (c) => list(c).flatMap((x) => (strip(x.type) === 'all_of' ? leaves(x.terms) : [x]));
const skipped = [];
function drops(mob) {
  const out = [];
  for (const pool of json(`${data}/data/minecraft/loot_table/entities/${mob}.json`).pools) {
    const byFrog = (e) => JSON.stringify(e.condition ?? '').includes('frog') && !JSON.stringify(e.condition).includes('inverted'); // never together with a normal kill
    const total = pool.entries.filter((e) => !byFrog(e)).reduce((n, e) => n + (e.weight ?? 1), 0);
    const rolls = typeof pool.rolls === 'number' ? pool.rolls : (pool.rolls.min + pool.rolls.max) / 2;
    for (const e of pool.entries) {
      if (strip(e.type) === 'empty') continue;
      const d = { item: strip(e.name ?? e.value ?? e.items), min: 1, max: 1, looting: 0, chance: 1, perLevel: 0, player: false, share: (e.weight ?? 1) / total * rolls };
      let ok = strip(e.type) === 'item';
      for (const c of [...leaves(pool.condition), ...leaves(e.condition)]) {
        const type = strip(c.type);
        if (type === 'killed_by_player') d.player = true;
        else if (type === 'random_chance_with_enchanted_bonus') {
          d.chance = c.unenchanted_chance; d.first = c.enchanted_chance.base; d.perLevel = c.enchanted_chance.per_level_above_first;
        } else if (type === 'random_chance') d.chance = c.chance;
        else if (type === 'inverted' && JSON.stringify(c).includes('frog')) continue; // killed by anything but a frog
        else if (type === 'entity_properties' && JSON.stringify(c).includes('cube_mob')) continue; // only small slimes or larger magma cubes: explained on the page
        else ok = false;
      }
      for (const m of [...list(pool.modifier), ...list(e.modifier)]) {
        const type = strip(m.type);
        if (type === 'set_count') { d.min = m.count.min ?? m.count; d.max = m.count.max ?? m.count; }
        else if (type === 'enchanted_count_increase') d.looting = m.count.max;
        else if (type !== 'furnace_smelt' && type !== 'explosion_decay') ok = false;
      }
      if (ok) out.push(d); else skipped.push(`${mob}: ${d.item}`);
    }
  }
  return out;
}
const mobs = Object.fromEntries(MOBS.map((m) => [m, drops(m)]));

// ---- recipes for the materials: [made per time, { ingredient: number }] ----
const RECIPES = ['observer', 'piston', 'hopper', 'chest', 'barrel', 'cauldron', 'bucket', 'oak_fence', 'oak_slab', 'oak_planks', 'stick', 'glass'];
const TAGS = { '#planks': 'oak_planks', '#wooden_slabs': 'oak_slab', '#oak_logs': 'oak_log', '#smelts_to_glass': 'sand' };
const recipes = Object.fromEntries(RECIPES.map((id) => {
  const r = json(`${data}/data/minecraft/recipe/${id}.json`), need = {};
  const add = (i) => { const k = strip(Array.isArray(i) ? i[0] : i), n = TAGS[k] ?? k; if (n[0] === '#') throw new Error(`${id}: ${n}`); need[n] = (need[n] ?? 0) + 1; };
  if (r.pattern) for (const c of r.pattern.join('').replaceAll(' ', '')) add(r.key[c]);
  else if (r.ingredients) r.ingredients.forEach(add);
  else add(r.ingredient);
  return [id, [r.result.count ?? 1, need]];
}));

// ---- names ----
const items = new Set(['wheat', 'wheat_seeds', 'carrot', 'potato', 'poisonous_potato', 'beetroot', 'beetroot_seeds', 'nether_wart', 'sugar_cane', 'bamboo', 'kelp', 'cactus', 'melon_slice', 'melon_seeds', 'pumpkin', 'pumpkin_seeds', 'amethyst_shard', 'lava_bucket', 'water_bucket', 'egg', 'iron_ingot', 'poppy',
  'cobblestone', 'mud', 'dirt', 'sand', 'soul_sand', 'redstone', 'quartz', 'pointed_dripstone', 'oak_log', 'farmland', 'water', 'lava', 'melon', 'melon_stem', 'pumpkin_stem', ...RECIPES]);
Object.values(mobs).flat().forEach((d) => items.add(d.item));
Object.values(recipes).forEach(([, n]) => Object.keys(n).forEach((i) => items.add(i)));
const names = { nl: {}, en: {} };
for (const [l, f] of [['nl', 'nl_nl'], ['en', 'en_us']]) {
  const L = json(`${assets}/assets/minecraft/lang/${f}.json`);
  for (const i of [...items].sort()) { names[l][i] = L[`item.minecraft.${i}`] ?? L[`block.minecraft.${i}`]; if (!names[l][i]) throw new Error(`no name: ${l} ${i}`); }
  for (const m of MOBS) names[l][`mob_${m}`] = L[`entity.minecraft.${m}`];
}
const line = (o) => Object.entries(o).map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`).join('\n');
fs.writeFileSync(`${__dirname}/../data.js`, `'use strict';
// Made by tools/make-data.js from the data files of Minecraft: Java Edition ${version}. Do not edit by hand.
globalThis.Data = {
  version: '${version}',
  mobs: {\n${line(mobs)}\n  },
  recipes: {\n${line(recipes)}\n  },
  names: {\n    nl: ${JSON.stringify(names.nl)},\n    en: ${JSON.stringify(names.en)},\n  },
};
`);
console.log(`data.js for ${version}. Drops left out, because they need something special:\n  ${skipped.join('\n  ')}`);
