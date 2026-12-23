// Renders public/island.png, the share image and the picture shown when WebGL is off.
import { writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

const site = await serve();
const browser = await puppeteer.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
await page.evaluateOnNewDocument(() => {
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = 'header, main, body > nav { display: none !important } #world { --panel-space: 0px !important }';
    document.head.append(style);
  });
});
await page.goto(site.url, { waitUntil: 'load' });
await new Promise((done) => setTimeout(done, 6000));
await writeFile('public/island.png', await page.screenshot());
await browser.close();
site.close();
