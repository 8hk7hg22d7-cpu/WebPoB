// Real Edge/CDP proof that the regenerated 1.0 tree renders using PoB2 coordinates.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect } from './cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const c = await connect(9223);
await c.send('Runtime.enable');
await c.send('Page.enable');
await c.send('Network.enable');
await c.send('Log.enable');
await c.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1000, deviceScaleFactor: 1, mobile: false });
const click = (label) => c.evaluate(`(() => {
  const want = ${JSON.stringify(label)};
  const b = [...document.querySelectorAll('button')].find((el) => [(el.innerText || '').replace(/\\s+/g, ' ').trim(), el.getAttribute('title') || '', el.getAttribute('aria-label') || ''].includes(want));
  if (!b) throw new Error('button not found: ' + want);
  b.click();
  return true;
})()`);
await c.navigate('http://127.0.0.1:4173/');
await c.waitFor('document.title.includes("流放PoB2") && window.__WEBPOB_TREE_METRICS__ && window.__WEBPOB_TREE_METRICS__.visibleNodeCount > 4000', { timeout: 45000 });
await c.sleep(1400);
if (!(await c.evaluate('!!document.querySelector("canvas")'))) await click('天赋树');
await click('全景');
await c.sleep(1000);
const overview = await c.evaluate(`(() => {
  const m = window.__WEBPOB_TREE_METRICS__;
  const header = [...document.querySelectorAll('span,div')].map(e => (e.textContent || '').trim()).find(t => /^v\\d+_\\d+ · [\\d,]+ nodes$/.test(t));
  return { header, visibleNodeCount: m.visibleNodeCount, ascNodeCount: m.ascNodeCount, camera: m.camera };
})()`);
const overviewBytes = await c.screenshot(path.join(HERE, '01-whole-tree-pob2-coordinates.png'));
await click('框选已点');
await c.sleep(1100);
await c.mouse('mouseMoved', 1580, 40);
await c.sleep(250);
const allocated = await c.evaluate('window.__WEBPOB_TREE_METRICS__.camera');
const allocatedBytes = await c.screenshot(path.join(HERE, '02-allocated-pob2-coordinates.png'));
const report = {
  url: 'http://127.0.0.1:4173/',
  capturedAt: new Date().toISOString(),
  overview,
  allocatedCamera: allocated,
  screenshots: { overview: overviewBytes, allocated: allocatedBytes },
  events: {
    exceptions: c.events.exceptions,
    logs: c.events.logs.filter((l) => l.level === 'error'),
    consoleErrors: c.events.console.filter((l) => l.type === 'error'),
    failedRequests: c.events.failedRequests,
  },
};
fs.writeFileSync(path.join(HERE, 'capture-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));
c.close();
