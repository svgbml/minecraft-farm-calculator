// node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'data', 'plans', 'calc', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const near = (a, b, part = 0.01) => assert.ok(Math.abs(a - b) <= Math.abs(b) * part, `${a} is not close to ${b}`);
const rate = (more) => Object.fromEntries(Calc.run({ ...Calc.DEFAULTS, n: 1, ...more }).items);
// Random numbers that are the same in every run.
function random(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- figures that the Minecraft Wiki states ----------

test('average times match the wiki', () => {
  near(3600 / Calc.picks(3), 68.27, 0.001);                                  // Tick: seconds between two random ticks
  near(3600 / rate({ farm: 'kelp' }).kelp, 487.6, 0.001);                    // Kelp
  near(3600 / (rate({ farm: 'bamboo' }).bamboo / 8), 204.8, 0.001);          // Bamboo
  near(3600 / (rate({ farm: 'cactus' }).cactus / 4) / 60, 18.2, 0.01);       // Cactus: 18 minutes
  near(3 / (Calc.picks(3) * 0.1) * 60, 34.13, 0.001);                        // Nether wart: minutes until ripe
  near(4 / (Calc.picks(3) / 30) * 3600, 8192, 0.001);                        // Budding amethyst: seconds for a full cluster
  assert.equal(Calc.golemTicks(0), 600);
  assert.equal(rate({ farm: 'eggs' }).egg / 24, 8);                          // Chicken: every 7.5 minutes
});

test('growth chance on farmland matches the table in the crop farming tutorial', () => {
  const wet = [14.29, 16.67, 20, 20, 25, 25, 33.33, 33.33, 33.33], dry = [7.69, 8.33, 9.09, 10, 11.11, 12.5, 12.5, 14.29, 14.29];
  const around = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  for (let n = 0; n <= 8; n++) {
    const land = [[0, 0], ...around.slice(0, n)].map(([x, z]) => ({ x, y: 0, z, id: 'farmland' })), plant = { x: 0, y: 1, z: 0, id: 'wheat' };
    near(Calc.growthChance(Calc.growthPoints([...land, plant], plant)) * 100, dry[n], 0.001);
    near(Calc.growthChance(Calc.growthPoints([...land, plant, { x: 3, y: 0, z: 0, id: 'water' }], plant)) * 100, wet[n], 0.001);
  }
});

test('neighbours of the same crop halve the points, but not in a single row', () => {
  const all = Plans.field('wheat', ''), rows = Plans.field('wheat', 'carrot'), at = (l, x, z) => l.find((b) => b.x === x && b.z === z && b.y === 1);
  assert.equal(Calc.growthPoints(all, at(all, 2, 2)), 5);
  assert.equal(Calc.growthPoints(rows, at(rows, 2, 2)), 10);
  assert.equal(Calc.growthPoints(all, at(all, 0, 0)), 3.125);
  assert.ok(rate({ farm: 'crops', beside: 'carrot' }).wheat > rate({ farm: 'crops' }).wheat * 44 / 80 * 1.2);
});

test('drops match the averages on the wiki', () => {
  const loot = (...a) => Object.fromEntries(Calc.loot(...a));
  near(loot('witch', 0, false).redstone, 6); near(loot('witch', 3, false).redstone, 7.5);
  near(loot('spider', 0, true).spider_eye, 1 / 3); assert.equal(loot('spider', 0, false).spider_eye, undefined);
  near(loot('wither_skeleton', 0, true).wither_skeleton_skull, 0.025); near(loot('wither_skeleton', 3, true).wither_skeleton_skull, 0.055);
  assert.deepEqual(loot('iron_golem', 3, true), { poppy: 1, iron_ingot: 4 });
  near(loot('slime', 0, false).slime_ball, 1); near(loot('magma_cube', 0, false).magma_cream, 0.25);
  near(Calc.oreFactor(3), 2.2); near(Calc.melonSlices(0), 5);
  near(1 + Calc.cropExtra(0) + 1, 3.714); // carrots from one plant
});

// ---------- played out step by step with random numbers ----------

test('sugar cane: the row with one observer, simulated pick by pick', () => {
  const rnd = random(1), cane = Array.from({ length: 8 }, () => ({ high: 1, age: 0 }));
  let items = 0, picks = 0;
  const total = 6e6;
  while (picks < total) {
    picks++;
    const i = Math.floor(rnd() * 8), c = cane[i];
    if (c.high === 3) continue;
    if (c.age < 15) { c.age++; continue; }
    c.high++; c.age = 0;
    if (i === 3 && c.high === 3) for (const k of cane) if (k.high > 1) { items += k.high - 1; k.high = 1; k.age = 0; }
  }
  near(items / (total / 8) * Calc.picks(3), rate({ farm: 'sugar_cane' }).sugar_cane, 0.01);
});

test('harvest at fixed times: simulated for wheat and lava', () => {
  const rnd = random(2);
  for (const [stages, perHour, every] of [[7, 8.8, 1], [7, 8.8, 0.25], [1, 3.09, 1], [4, 1.76, 2]]) {
    let ripeAt = 0, count = 0, now = 0;
    const plant = () => { ripeAt = now; for (let i = 0; i < stages; i++) ripeAt -= Math.log(1 - rnd()) / perHour; };
    plant();
    const visits = 200000;
    for (let i = 0; i < visits; i++) { now += every; if (ripeAt <= now) { count++; plant(); } }
    near(count / (visits * every), Calc.harvests(stages, perHour, every), 0.015);
  }
  near(Calc.ripe(7, 8.8 * Calc.timeUntil([[1, 7, 8.8]], 0.95)), 0.95, 1e-6);
});

test('spawner: simulated tick by tick', () => {
  const rnd = random(3);
  for (const success of [1, 0.4, 0.05]) {
    let ticks = 0, mobs = 0;
    for (let i = 0; i < 60000; i++) {
      ticks += 200 + Math.floor(rnd() * 600);
      for (let some = false; !some; ticks++) for (let k = 0; k < 4; k++) if (rnd() < success) { mobs++; some = true; }
    }
    near(mobs / ticks * 72000, Calc.spawner(success), 0.01);
  }
});

// ---------- the building plans follow the rules of the game ----------

const SIDES = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };
const planned = Object.keys(Calc.FARMS).filter((f) => Calc.FARMS[f].plan);
for (const farm of planned) test(`plan: ${farm}`, () => {
  const blocks = Calc.FARMS[farm].plan(Calc.DEFAULTS), map = new Map(blocks.map((b) => [`${b.x},${b.y},${b.z}`, b]));
  assert.equal(map.size, blocks.length, 'two blocks in one place');
  const at = (b, side, times = 1) => map.get([b.x, b.y, b.z].map((v, i) => v + SIDES[side][i] * times).join()), id = (...a) => at(...a)?.id;
  const flat = ['+x', '-x', '+z', '-z'], full = (n) => n === 'cobblestone' || n === 'observer';
  const every = (n, check) => blocks.filter((b) => b.id === n).forEach((b) => assert.ok(check(b), `${n} at ${b.x},${b.y},${b.z}`));
  every('water', (b) => id(b, '-y') !== undefined || farm === 'crops'); // something below it; a field lies on the ground
  if (farm !== 'crops') every('water', (b) => flat.every((s) => id(b, s) !== undefined)); // closed on all sides
  every('lava', (b) => full(id(b, '-y')) && flat.every((s) => id(b, s) !== undefined) && id(b, '-y', 2) === 'pointed_dripstone' && id(b, '-y', 4) === 'cauldron');
  every('sugar_cane', (b) => id(b, '-y') === 'sugar_cane' || (id(b, '-y') === 'mud' && flat.some((s) => id(at(b, '-y'), s) === 'water')));
  every('bamboo', (b) => ['bamboo', 'mud'].includes(id(b, '-y')));
  every('cactus', (b) => id(b, '-y') === 'sand' && flat.every((s) => !at(b, s)) && !at(b, '+y') && flat.some((s) => id({ ...b, y: b.y + 1 }, s) === 'oak_fence'));
  every('sand', (b) => at(b, '-y'));
  every('nether_wart', (b) => id(b, '-y') === 'soul_sand');
  every('redstone', (b) => full(id(b, '-y')));
  // every piston sits below or beside a block with redstone on it, and that redstone can be reached from an observer within 15 blocks
  const lit = new Map(blocks.filter((b) => b.id === 'observer').map((b) => { const [x, y, z] = SIDES[b.to]; return map.get(`${b.x - x},${b.y - y},${b.z - z}`); }).map((b) => [b, 15]));
  for (const [b, power] of lit) { assert.equal(b?.id, 'redstone', 'an observer without redstone behind it'); if (power > 1) for (const s of flat) { const n = at(b, s); if (n?.id === 'redstone' && !lit.has(n)) lit.set(n, power - 1); } }
  every('piston', (b) => Object.keys(SIDES).some((s) => s !== b.to && id(b, s) === 'cobblestone' && lit.has(at(at(b, s), '+y'))));
  every('piston', (b) => [undefined, 'sugar_cane', 'bamboo', 'melon', 'pumpkin'].includes(id(b, b.to)));
  // every hopper leads to the barrel
  every('hopper', (b) => { let h = b; for (let i = 0; h?.id === 'hopper' && i < 20; i++) h = at(h, h.to); return h?.id === 'barrel'; });
  for (const fruit of ['melon', 'pumpkin']) every(`${fruit}_stem`, (b) => id(b, '-y') === 'farmland' && id(b, '+y') === 'observer' && at(b, '+y').to === '-y'
    && flat.filter((s) => { const n = at(b, s), under = at(at(b, s) ?? { ...b, x: b.x + SIDES[s][0], z: b.z + SIDES[s][2] }, '-y'); return (!n || n.id === fruit) && ['mud', 'farmland', 'dirt'].includes(under?.id); }).length === 1);
  if (Calc.FARMS[farm].plants > 1 && farm !== 'eggs') {
    const crop = { crops: 'wheat', lava: 'pointed_dripstone', melon: 'melon_stem', pumpkin: 'pumpkin_stem' }[farm] ?? farm;
    assert.equal(blocks.filter((b) => b.id === crop && b.as !== null).length, Calc.FARMS[farm].plants);
  }
});

test('goal: the farm that is advised is just big enough', () => {
  for (const farm of Object.keys(Calc.FARMS)) for (const goal of ['rate', 'total']) {
    const o = { ...Calc.DEFAULTS, farm, goal, want: 5000, hours: 7, loss: 10 }, r = Calc.run(o), need = goal === 'rate' ? 5000 : 5000 / 7;
    assert.ok(r.items[0][1] >= need - 1e-6 && (r.n === 1 || r.items[0][1] * (r.n - 1) / r.n < need), farm);
  }
});

test('raw materials: whole crafting rounds', () => {
  assert.deepEqual(Object.fromEntries(Calc.raw(new Map([['oak_fence', 4]]))), { oak_log: 3 }); // 2 rounds: 8 planks and 4 sticks (2 planks), so 10 planks
  assert.deepEqual(Object.fromEntries(Calc.raw(new Map([['hopper', 1], ['water_bucket', 8]]))), { iron_ingot: 11, oak_log: 2 });
  for (const f of planned) for (const id of Calc.raw(Calc.run({ ...Calc.DEFAULTS, farm: f }).needs).keys()) assert.ok(!(id in Data.recipes), id);
});

test('every farm has its texts, names and pictures', () => {
  globalThis.document = { createElement: () => { throw new Error('no drawing in the test'); } };
  require('./draw.js');
  for (const [f, { plan, options }] of Object.entries(Calc.FARMS)) {
    for (const l of ['nl', 'en']) {
      for (const k of [`farm_${f}`, `unit_${f}`, `how_${f}`, ...options]) assert.ok(TEXT[l][k], `${l} ${k}`);
      for (const [id] of Calc.run({ ...Calc.DEFAULTS, farm: f }).items) assert.ok(Data.names[l][id], id);
      if (plan) for (const id of Calc.materials(plan(Calc.DEFAULTS), 1).keys()) assert.ok(Data.names[l][id], id);
    }
    if (!plan) assert.ok(Draw.SCENES[f], f);
    if (plan) { const m = Calc.materials(plan(Calc.DEFAULTS), 1); for (const id of [...m.keys(), ...Calc.raw(m).keys()]) assert.ok(Draw.known(id), `no picture: ${id}`); }
    for (const [id] of Calc.run({ ...Calc.DEFAULTS, farm: f }).items) assert.ok(Draw.known(id), `no picture: ${id}`);
  }
  for (const d of Object.values(Data.mobs).flat()) assert.ok(Draw.known(d.item), `no picture: ${d.item}`);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html');
  const kit = read('kit.js').replace(/function onFiles[\s\S]*?\n  }\n/, ''); // this tool opens no files
  for (const [, id] of (read('app.js') + kit).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
