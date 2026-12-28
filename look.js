// node look.js    (needs Playwright, which is not part of the tool)
// Opens the finished program in a real browser, visits every farm and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a page that is wider than the screen or a text that was not filled in.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  await Promise.all([['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1440, 900], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]].map(async ([locale, colorScheme, width, height]) => {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 1 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    for (const farm of await page.$$eval('#farms button', (l) => l.map((b) => b.dataset.farm))) {
      await page.click(`[data-farm=${farm}]`);
      const [over, body] = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.body.innerText]);
      if (over > 0) problems.push(`${name} ${farm}: ${over} px too wide`);
      if (/undefined|NaN|Infinity|\{\w+\}/.test(body)) problems.push(`${name} ${farm}: ${body.match(/.*(undefined|NaN|Infinity|\{\w+\}).*/)[0]}`);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${farm}.png`, fullPage: ['sugar_cane', 'crops', 'spawner'].includes(farm) });
    }
    // use the controls once
    const text = (id) => page.textContent(`#${id}`), expect = (what, ok) => { if (!ok) problems.push(`${name}: ${what}`); };
    await page.click('[data-farm=sugar_cane]');
    await page.check('#goals label:nth-of-type(3) input');
    await page.fill('#f_want', '5000');
    await page.fill('#f_hours', '10');
    expect('goal: 25 rows', /\b25\b/.test(await text('build')) && (await text('mats')).includes('200'));
    await page.check('#rawToggle');
    expect('raw materials', !/Zuiger|Piston/.test(await text('mats')) && /IJzerstaaf|Iron Ingot/.test(await text('mats')));
    await page.fill('#f_want', '-3');
    expect('a wrong number is ignored', /\b25\b/.test(await text('build')));
    await page.click('#turn');
    await page.locator('#layer').fill('2');
    expect('layers', /\b2 (van|of) 6/.test(await text('layerText')));
    await page.screenshot({ path: `${__dirname}/shots/${name}-layers.png` });
    const title = await page.title();
    await page.click('#lang');
    expect('language', (await page.title()) !== title);
    await page.click('#lang');
    await page.waitForTimeout(500); // Chromium writes storage to disk a moment later; an instant reload can miss it
    await page.reload();
    expect('settings are kept', /\b25\b/.test(await text('build')));
    await page.click('#clear');
    expect('start over', !/\b25\b/.test(await text('build')));
    await page.click('#help');
    await page.screenshot({ path: `${__dirname}/shots/${name}-help.png` });
    await context.close();
  }));
  await browser.close();
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
