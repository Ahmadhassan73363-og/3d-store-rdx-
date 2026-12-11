import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:5199/';
const out = process.argv[3] || '.shots/shot.png';
const waitMs = Number(process.argv[4] || 6000);
const width = Number(process.env.SHOT_W || 1600);
const height = Number(process.env.SHOT_H || 1000);

fs.mkdirSync(path.dirname(out), { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox',
  ],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
page.on('console', (msg) => console.log(`[console:${msg.type()}]`, msg.text()));
page.on('pageerror', (err) => console.log('[pageerror]', err.message));
page.on('requestfailed', (req) => console.log('[requestfailed]', req.url(), req.failure()?.errorText));
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(waitMs);
if (process.env.CLICK) {
  await page.getByText(process.env.CLICK, { exact: true }).first().click();
  await page.waitForTimeout(2500);
}
await page.screenshot({ path: out });
console.log('SHOT', out);
await browser.close();
