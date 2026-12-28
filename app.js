'use strict';
// The screen. kit.js supplies $, el, t, num, download, recall, remember and start.
let o = { ...Calc.DEFAULTS, ...recall('settings', {}) };
if (!Calc.FARMS[o.farm]) o = { ...Calc.DEFAULTS };
let turn = 2, layer = null, raw = false;
const NIL = { spawner: 'spawner' };
const name = (id) => Data.names[lang][id] ?? id;
const unit = (n) => TEXT[lang][`unit_${o.farm}`][n === 1 ? 0 : 1];
const minutes = (h) => num(h * 60, 0);
const amount = (r) => num(r, r < 10 ? 2 : r < 100 ? 1 : 0);

function icon(id) {
  const c = el('canvas', { className: 'icon', width: 32, height: 32, ariaHidden: 'true' });
  Draw.paint(c, [{ x: 0, y: 0, z: 0, id: NIL[id] ?? id }], { turn: 0, pad: 1 });
  return c;
}
const FIELDS = {
  n: { min: 1, max: 10000, whole: true }, want: { min: 1, max: 1e8 }, hours: { min: 0.1, max: 10000 }, speed: { min: 1, max: 4096, whole: true, hint: 'speedHint' }, loss: { min: 0, max: 99, hint: 'lossHint' },
  every: { min: 1, max: 10000 }, kills: { min: 1, max: 1e6, hint: 'killsHint' }, success: { min: 1, max: 100, hint: 'successHint' }, alive: { min: 0, max: 600 }, faces: { min: 1, max: 5000, whole: true, hint: 'facesHint' },
  fortune: { list: () => [0, 1, 2, 3] }, looting: { list: () => [0, 1, 2, 3] },
  crop: { list: () => Calc.CROPS.map((c) => [c, name(c)]) }, beside: { list: () => [['', t('none')], ...Calc.CROPS.filter((c) => c !== o.crop).map((c) => [c, name(c)])] },
  mob: { list: () => Object.keys(Data.mobs).map((m) => [m, name(`mob_${m}`)]).sort((a, b) => a[1].localeCompare(b[1])) }, spawnMob: { list: () => Calc.SPAWNER_MOBS.map((m) => [m, name(`mob_${m}`)]) },
  player: { tick: true },
};
function set(key, value) { o[key] = value; if (key === 'crop' && o.beside === value) o.beside = ''; remember('settings', o); }
function field(key, label) {
  const f = FIELDS[key];
  if (f.tick) return el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: o[key], onchange: (e) => { set(key, e.target.checked); show(); } }), el('span', {}, label));
  let input;
  if (f.list) {
    input = el('select', { onchange: (e) => { const v = e.target.value; set(key, typeof Calc.DEFAULTS[key] === 'number' ? Number(v) : v); layer = null; fields(); show(); $(`f_${key}`).focus(); } },
      ...f.list().map((x) => (Array.isArray(x) ? el('option', { value: x[0] }, x[1]) : el('option', { value: x }, String(x)))));
    input.value = o[key];
  } else {
    const valid = (v) => Number.isFinite(v) && v >= f.min && v <= f.max;
    input = el('input', { type: 'number', min: f.min, max: f.max, step: f.whole ? 1 : 'any', value: o[key],
      oninput: (e) => { const v = f.whole ? Math.round(e.target.valueAsNumber) : e.target.valueAsNumber; if (valid(v)) { set(key, v); show(); } },
      onchange: (e) => { e.target.value = o[key]; } });
  }
  input.id = `f_${key}`;
  return el('label', {}, el('span', {}, label), input, ...(f.hint || key === 'n' ? [el('small', {}, key === 'n' ? unit(o.n) : t(f.hint))] : []));
}
function fields() {
  $('goals').querySelectorAll('label').forEach((x) => x.remove());
  for (const g of ['build', 'rate', 'total']) $('goals').append(el('label', {}, el('input', { type: 'radio', name: 'goal', checked: o.goal === g, onchange: () => { set('goal', g); goalFields(); show(); } }), el('span', {}, t(`goal_${g}`))));
  goalFields();
  const uses = Calc.FARMS[o.farm].options, grows = !['eggs', 'iron', 'spawner', 'mobs'].includes(o.farm);
  $('options').replaceChildren(...[...uses, ...(grows ? ['speed'] : []), 'loss'].map((k) => field(k, t(k))));
}
function goalFields() {
  $('goalFields').replaceChildren(...(o.goal === 'build' ? [field('n', t('n'))] : [field('want', t(`want_${o.goal}`))]), field('hours', t('hours')));
}
function pickFarm(id) {
  set('farm', id); layer = null;
  document.querySelectorAll('#farms button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.farm === id));
  fields(); show();
}

function drawView(r) {
  const blocks = r.blocks ?? Draw.SCENES[o.farm], ys = blocks.map((b) => b.y), low = Math.min(...ys), all = Math.max(...ys) - low + 1;
  const shown = Math.min(layer ?? all, all);
  $('layerBox').hidden = !r.blocks;
  $('layer').min = 1; $('layer').max = all; $('layer').value = shown;
  $('layerText').textContent = t('layer', { n: shown, all });
  $('caption').textContent = r.blocks ? t('caption', { unit: unit(1) }) : t('captionNone');
  $('view').setAttribute('aria-label', t(r.blocks ? 'view' : 'scene', { farm: t(`farm_${o.farm}`), n: all }));
  Draw.paint($('view'), blocks, { turn, layer: low + shown - 1, pad: 12 });
}
function notes(r) {
  const list = [], add = (key, vars) => list.push(t(key, vars)), uses = Calc.FARMS[o.farm].options;
  if (r.kills) add('note_kills', { n: num(r.kills, 0) });
  if (o.farm === 'spawner') add('note_upper');
  if (r.half && o.farm !== 'lava') add('note_ripe', { half: minutes(r.half), most: minutes(r.most) });
  if (r.share) add('note_cane', { p: num(r.share * 100, 0) });
  if (['crops', 'nether_wart'].includes(o.farm)) add('note_seeds');
  if (o.farm === 'cactus') add('note_loss');
  if (o.farm === 'lava') add('note_lavaBuckets');
  if (o.farm === 'eggs') add('note_hens');
  const mob = uses.includes('mob') ? o.mob : uses.includes('spawnMob') ? o.spawnMob : '';
  if (mob === 'slime') add('note_slime');
  if (mob === 'magma_cube') add('note_magma');
  if (r.chestHours) add('note_chest', { h: num(r.chestHours, 1) });
  const total = r.items.reduce((s, [, n]) => s + n, 0);
  if (total > 9000) add('note_hopper', { n: num(Math.ceil(total / 9000), 0) });
  return list;
}
function stacks(id, n) {
  const size = Calc.stackSize(id), s = Math.floor(n / size), r = n % size;
  return size === 1 ? '' : !s ? t('loose') : t(r ? 'stackRest' : 'stack', { s: num(s, 0), size, r });
}
const needed = (r) => [...(raw ? Calc.raw(r.needs) : r.needs)].sort((a, b) => b[1] - a[1]);
const WIKI = {
  sugar_cane: ['Sugar_Cane', 'Tick', 'Observer', 'Mud'], bamboo: ['Bamboo', 'Tick', 'Mud'], cactus: ['Cactus', 'Tutorial:Cactus_farming', 'Tick'], melon: ['Tutorial:Pumpkin_and_melon_farming', 'Tutorial:Crop_farming', 'Mud'], pumpkin: ['Tutorial:Pumpkin_and_melon_farming', 'Tutorial:Crop_farming', 'Mud'],
  crops: ['Tutorial:Crop_farming', 'Beetroot_Seeds', 'Tick'], nether_wart: ['Nether_Wart', 'Tick'], kelp: ['Kelp', 'Tick'], amethyst: ['Budding_Amethyst', 'Tick'], lava: ['Pointed_Dripstone', 'Tick'], eggs: ['Chicken', 'Game_rule'], iron: ['Iron_Golem', 'Tutorial:Iron_golem_farming'], spawner: ['Monster_Spawner', 'Looting'], mobs: ['Looting'],
};
const IN_CODE = ['sugar_cane', 'bamboo', 'cactus', 'melon', 'pumpkin', 'crops', 'nether_wart', 'spawner'];
function link(text, href) { return el('li', {}, el('a', { href, target: '_blank', rel: 'noreferrer' }, text)); }

function show() {
  const r = Calc.run(o), first = r.items[0] ?? null;
  $('big').textContent = first ? amount(first[1]) : '0';
  $('what').textContent = first ? t('answer', { item: name(first[0]).toLowerCase() }) : '';
  $('build').textContent = t(o.goal === 'build' ? 'build' : 'buildNeed', { n: num(r.n, 0), unit: unit(r.n) });
  drawView(r);

  $('perOne').textContent = t('perOne', { unit: unit(1) });
  $('inHours').textContent = t('inHours', { h: num(o.hours, 1) });
  $('out').replaceChildren(...r.items.map(([id, n], i) => el('tr', {}, el('th', { scope: 'row' }, el('span', { className: 'name' }, icon(id), name(id))),
    ...[amount(r.each[i][1]), amount(n), num(n * o.hours, 0), num(n * o.hours / Calc.stackSize(id), 1)].map((x) => el('td', { className: 'n' }, x)))));
  $('notes').replaceChildren(...notes(r).map((x) => el('li', {}, x)));

  $('matTools').hidden = !r.needs;
  const spaced = ['sugar_cane', 'bamboo', 'cactus', 'melon', 'pumpkin'].includes(o.farm);
  $('matText').textContent = !r.needs ? t('matNone') : [t(spaced ? 'matText' : 'matSingle', { n: num(r.n, 0), unit: unit(r.n) }), r.needs.has('cobblestone') ? t('note_solid') : '', r.needs.has('mud') ? t('note_mud') : '', r.needs.has('water_bucket') ? t('note_buckets') : '', o.farm === 'cactus' ? t('note_fence') : ''].filter(Boolean).join(' ');
  $('mats').replaceChildren(...(r.needs ? needed(r) : []).map(([id, n]) => el('li', {}, icon(id), el('span', {}, name(id)), el('b', {}, num(n, 0)), el('small', {}, stacks(id, n)))));

  const grows = !['eggs', 'iron', 'spawner', 'mobs'].includes(o.farm);
  $('howText').textContent = [grows ? t('howGrow', { speed: o.speed, picks: num(Calc.picks(o.speed), 1) }) : '', t(`how_${o.farm}`)].filter(Boolean).join(' ');
  $('sources').replaceChildren(link(t('src_data', { v: Data.version }), 'https://github.com/misode/mcmeta/tree/data'),
    ...(IN_CODE.includes(o.farm) ? [link(t('src_code', { v: Data.version }), 'https://github.com/PaperMC/Paper/tree/main/paper-server/patches/sources/net/minecraft/world/level')] : []),
    ...WIKI[o.farm].map((p) => link(t('src_wiki', { page: p.replaceAll('_', ' ') }), `https://minecraft.wiki/w/${p}`)));
}
function render() { // at the start and after a change of language
  $('farms').querySelectorAll('button').forEach((x) => x.remove());
  for (const [id, f] of Object.entries(Calc.FARMS)) {
    const b = el('button', { type: 'button', onclick: () => pickFarm(id) }, icon(f.icon), t(`farm_${id}`));
    b.dataset.farm = id; b.setAttribute('aria-pressed', id === o.farm);
    $('farms').append(b);
  }
  fields(); show();
}
$('turn').onclick = () => { turn = (turn + 1) % 4; show(); };
$('layer').oninput = (e) => { layer = Number(e.target.value); show(); };
$('rawToggle').onchange = (e) => { raw = e.target.checked; show(); };
$('save').onclick = () => { const r = Calc.run(o); download(t('outFile'), Kit.toCsv([['matItem', 'matCount', 'matStacks'].map((k) => t(k)), ...needed(r).map(([id, n]) => [name(id), n, stacks(id, n)])], lang)); };
addEventListener('resize', () => drawView(Calc.run(o)));
if (innerWidth < 1080) $('more').open = false;
start();
$('clear').onclick = () => { o = { ...Calc.DEFAULTS }; layer = null; turn = 2; raw = false; $('rawToggle').checked = false; remember('settings', o); render(); };
