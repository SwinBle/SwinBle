// Drives the built site in Chrome: every component, keyboard, touch, reduced motion, no WebGL, no JavaScript.
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

const shots = process.argv[2];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true };

const site = await serve();
const browser = await puppeteer.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal'] });
const noWebgl = await puppeteer.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu', '--disable-3d-apis'] });

let failures = 0;
function check(name, passed, detail = '') {
  if (!passed) failures += 1;
  console.log(passed ? 'PASS' : 'FAIL', name, detail);
}

async function openPage(opened, hash, { viewport = DESKTOP, from = browser, prepare } = {}) {
  const context = await from.createBrowserContext();
  opened.push(context);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => check('no page error', false, error.message));
  await page.setViewport(viewport);
  await prepare?.(page);
  await page.goto(site.url + hash, { waitUntil: 'load' });
  await wait(3500);
  return page;
}

const text = (page, selector) => page.$eval(selector, (node) => node.textContent);
const focused = (page) => page.evaluate(() => document.activeElement.id);
const shoot = (page, name) => (shots ? page.screenshot({ path: `${shots}/${name}.png` }) : null);

const scenarios = {
  async home(open) {
    const page = await open('');
    await wait(2500);
    await shoot(page, 'd-me');
    const links = await page.$$eval('nav a', (all) => all.map((link) => link.hash));
    for (const hash of links) {
      await page.click(`nav a[href="${hash}"]`);
      const opened = await page.waitForSelector(`${hash}[data-open]`, { timeout: 3000 }).catch(() => null);
      check(`bar opens ${hash}`, opened);
    }
  },
  async ports(open) {
    const page = await open('#killerport');
    for (let i = 0; i < 4; i++) await page.click('.ports button');
    check('ports empty', (await text(page, '#ports .status')) === 'Every port is free.');
    check('focus moves to the reset button', (await focused(page)) === 'ports-reset');
    await page.keyboard.press('Enter');
    check('ports come back', (await page.$$('.ports li')).length === 4);
    await wait(2000);
    await shoot(page, 'd-killerport');
  },
  async swap(open) {
    const page = await open('#kidneyloop');
    for (let i = 0; i < 3; i++) await page.click('#swap-next');
    const room = await page.$eval('main', (node) => node.clientHeight - node.scrollHeight);
    check('the finished swap fits without scrolling', room >= 0, room);
    check('loop closes', (await text(page, '#swap .status')).startsWith('The loop is closed'));
    await wait(2000);
    await shoot(page, 'd-kidneyloop');
  },
  async topEdge(open) {
    const page = await open('#work');
    const press = async (selector) => {
      const box = await (await page.$(selector)).boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + 2);
      await page.mouse.down();
      await wait(60);
      await page.mouse.up();
      await wait(60);
    };
    await press('#ship-next');
    check('top edge of a demo button works', (await text(page, '#ship-next')) !== 'Book the ship');
    await press('#work .slot:nth-of-type(2)');
    check('top edge of a slot works', await page.$eval('#work .shelf > li:nth-child(2)', (item) => !item.hidden));
    await press('#time');
    check('top edge of a switch works', (await text(page, '#time')) === 'Switch to night');
    await page.click('nav a[href="#killerport"]');
    await wait(300);
    await press('.ports button');
    check('top edge of Stop works', (await page.$$('.ports li')).length === 3);
  },
  async work(open) {
    const page = await open('#work');
    for (let i = 0; i < 4; i++) await page.click('#ship-next');
    check('shipment arrives', (await text(page, '#ship [role=status]')) === 'The goods are in stock.');
    await wait(2500);
    await shoot(page, 'd-work');
    await page.focus('#work .slot input');
    await page.keyboard.press('ArrowRight');
    check('arrow key opens the next job', await page.$eval('#work .shelf > li:nth-child(2)', (item) => !item.hidden));
  },
  async brokenLoads(open) {
    const block = (pattern) => async (page) => {
      await page.setRequestInterception(true);
      page.on('request', (request) => (pattern.test(request.url()) ? request.abort() : request.continue()));
    };
    const noScript = await open('', { prepare: block(/main\.js/) });
    check('a failed script still shows every section', (await noScript.$$eval('.panel', (all) => all.filter((node) => node.offsetHeight).length)) === 6);
    const noFonts = await open('#play', { prepare: block(/woff2/) });
    check('failed fonts keep the game', await noFonts.$eval('#game', (game) => !game.hidden));
  },
  async shelf(open) {
    const page = await open('#shelf');
    await page.focus('#shelf .slot input');
    await page.keyboard.press('ArrowRight');
    const open_ = await page.$$eval('#shelf .shelf li:not([hidden]) h3', (all) => all.map((node) => node.textContent));
    check('arrow key opens the next crate', open_.join() === 'Pet shop');
    await wait(1500);
    await shoot(page, 'd-shelf');
  },
  async game(open) {
    const page = await open('#play');
    await page.focus('#play-start');
    await page.keyboard.press('Enter');
    for (let i = 0; i < 34; i++) {
      const key = i % 2 ? 'ArrowLeft' : 'ArrowRight';
      await page.keyboard.down(key);
      await wait(900);
      await page.keyboard.up(key);
      if (i === 20) await shoot(page, 'd-play');
    }
    await page.waitForFunction(() => document.querySelector('#game .status').textContent, { timeout: 25000 }).catch(() => {});
    const result = await text(page, '#game .status');
    check('a round ends with a score', /caught \d+ of \d+/i.test(result), result);
    check('focus moves to Play again', (await focused(page)) === 'play-start');
  },
  async letGoAfterRound(open) {
    const page = await open('#play', { prepare: (p) => p.evaluateOnNewDocument(() => {
      const real = requestAnimationFrame.bind(window);
      let ahead = 0;
      window.requestAnimationFrame = (run) => real((time) => run(time + (ahead += window.rush ? 40 : 0)));
    }) });
    await page.click('#play-start');
    await page.mouse.move(700, 500);
    await page.mouse.down();
    await page.evaluate(() => { window.rush = true; });
    await page.waitForFunction(() => document.querySelector('#play-start').hidden === false, { timeout: 30000 });
    await page.mouse.up();
    await wait(300);
    check('letting go after a round stays on the game', (await page.evaluate(() => location.hash)) === '#play');
    await page.click('#play-start');
    await wait(2500);
    await page.evaluate(() => { location.hash = 'me'; });
    await wait(200);
    check('leaving a round resets the score', (await text(page, '#score-time')) === '30');
  },
  async motionButton(open) {
    const page = await open('');
    await page.click('#motion');
    await wait(800);
    const island = () => page.$eval('#world', (node) => new Promise((done) => requestAnimationFrame(() => done(node.toDataURL()))));
    const before = await page.screenshot({ encoding: 'base64' });
    await wait(800);
    check('Pause motion stops the island', before === (await page.screenshot({ encoding: 'base64' })));
    await page.click('#motion');
    await wait(300);
    const moving = await island();
    await wait(500);
    check('Resume motion starts it again', moving !== (await island()));
  },
  async contextLoss(open) {
    const page = await open('', { prepare: (p) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]) });
    const shoot_ = async () => (await (await page.$('#world')).screenshot({ encoding: 'base64' })).length;
    const before = await shoot_();
    await page.evaluate(async () => {
      const lost = document.querySelector('#world').getContext('webgl2').getExtension('WEBGL_lose_context');
      lost.loseContext();
      await new Promise((done) => setTimeout(done, 300));
      lost.restoreContext();
    });
    await wait(1200);
    check('the island comes back after a lost context', (await shoot_()) > before * 0.8);
  },
  async print(open) {
    const page = await open('');
    await page.emulateMediaType('print');
    check('print shows every section', (await page.$$eval('.panel', (all) => all.filter((node) => node.offsetHeight).length)) === 6);
  },
  async phone(open) {
    const page = await open('', { viewport: PHONE });
    await page.tap('nav a[href="#play"]');
    await wait(400);
    await page.tap('#play-start');
    await wait(5000);
    const box = await (await page.$('#world')).boundingBox();
    check('phone keeps the island in view while playing', box.y >= -1 && box.height > 250);
    check('phone has no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shoot(page, 'm-play');
  },
  async phoneLink(open) {
    const page = await open('#kidneyloop', { viewport: PHONE });
    const top = await page.evaluate(() => scrollY);
    check('phone deep link starts at the top', top === 0, top);
    await shoot(page, 'm-kidneyloop');
  },
  async reducedMotion(open) {
    const page = await open('', { prepare: (p) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]) });
    const before = await page.screenshot({ encoding: 'base64' });
    await wait(1500);
    check('reduced motion stays still', before === (await page.screenshot({ encoding: 'base64' })));
    await page.click('#time');
    await wait(1000);
    await shoot(page, 'd-day');
  },
  async withoutWebgl(open) {
    const page = await open('#play', { from: noWebgl });
    check('no WebGL shows the picture and hides the game', await page.evaluate(() =>
      document.documentElement.classList.contains('no-3d') && document.querySelector('#game').hidden));
    await shoot(page, 'd-nogl');
  },
  async withoutJavascript(open) {
    const page = await open('', { prepare: (p) => p.setJavaScriptEnabled(false) });
    check('no JavaScript shows every section', (await page.$$eval('.panel', (all) => all.filter((node) => node.offsetHeight).length)) === 6);
  },
};

for (const [width, height] of [[1440, 900], [1280, 720], [768, 1024], [390, 844], [360, 640], [320, 640], [720, 450], [1280, 540], [1024, 1366]]) {
  scenarios[`${width}x${height}`] = async (open) => {
    const page = await open('', { viewport: { width, height, isMobile: width < 700, hasTouch: width < 700 } });
    if (width > height && width > 1000) check(`${width}x${height} island fills the window`, await page.$eval('#world', (node) => node.clientHeight === innerHeight));
    const scrolled = [];
    for (const place of ['me', 'work', 'killerport', 'kidneyloop', 'shelf', 'play']) {
      await page.evaluate((id) => { location.hash = id; }, place);
      await wait(shots ? 1100 : 300);
      const extra = await page.evaluate((limit) => {
        const main = document.querySelector('main');
        return Math.max(document.documentElement.scrollWidth - limit, main.scrollWidth - main.clientWidth);
      }, width);
      const box = await (await page.$('.panel[data-open] .button:not([hidden])')).boundingBox();
      const bar = await (await page.$('nav')).boundingBox();
      if (width > 1000 && height > 700) check(`${width}x${height} ${place} shows its button`, box.y + box.height <= bar.y - 20);
      check(`${width}x${height} ${place} fits the width`, extra <= 0, extra || '');
      if (await page.$eval('main', (node) => node.scrollHeight > node.clientHeight)) scrolled.push(place);
      await shoot(page, `${width}-${place}`);
    }
    if (width === 1440) check('every panel fits without scrolling', !scrolled.length, scrolled.join());
  };
}

const deadline = setTimeout(async () => {
  console.log('FAIL the check did not finish in 70 seconds');
  await Promise.race([Promise.all([browser.close(), noWebgl.close()]), wait(3000)]);
  process.exit(1);
}, 70000);
// The round is the longest scenario, so it starts first. Six pages at a time keep the frame rate honest.
const queue = Object.entries(scenarios).sort(([a], [b]) => (b === 'game') - (a === 'game'));
await Promise.all(Array.from({ length: 6 }, async () => {
  while (queue.length) {
    const [name, run] = queue.shift();
    // Every open page keeps drawing the island, so each scenario closes its own.
    const opened = [];
    try { await run((...options) => openPage(opened, ...options)); } catch (error) { check(name, false, error.message); }
    await Promise.all(opened.map((context) => context.close().catch(() => {})));
  }
}));
await browser.close();
await noWebgl.close();
site.close();
clearTimeout(deadline);
process.exit(failures ? 1 : 0);
