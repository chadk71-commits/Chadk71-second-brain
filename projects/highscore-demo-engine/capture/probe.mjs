// Dev tool: open the app, click a path of labels, save a 1x screenshot and print visible buttons.
//   node capture/probe.mjs <role> "Arena>Rewards" [out.png] [--full] [--eval "js"]
import { openApp, clickText, settle } from './lib/harness.mjs';
const [role = 'owner', steps = '', out = '/tmp/probe.png', ...rest] = process.argv.slice(2);
const { browser, page, errors } = await openApp({ role, dpr: 1, css: process.env.CAP_CSS || '' });
for (const s of steps.split('>').filter(Boolean)) {
  try {
    if (s.startsWith('css:')) await page.locator(s.slice(4)).first().click({ timeout: 4000 });
    else if (s.startsWith('wait:')) await page.waitForTimeout(Number(s.slice(5)));
    else if (s.startsWith('js:')) await page.evaluate(s.slice(3));
    else await clickText(page, s);
    await settle(page);
  } catch (e) { console.log('STEP FAIL', s, String(e).split('\n')[0]); }
}
const ei = rest.indexOf('--eval');
if (ei >= 0) console.log('EVAL', JSON.stringify(await page.evaluate(rest[ei + 1])));
await page.screenshot({ path: out, fullPage: rest.includes('--full') });
const btns = await page.evaluate(() => [...new Set([...document.querySelectorAll('button,[role=tab],select')].filter((e) => e.offsetParent).map((e) => (e.innerText || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 28)).filter(Boolean))]);
console.log(JSON.stringify(btns.slice(0, 140)));
console.log('ERRORS', errors.slice(0, 8));
await browser.close();
