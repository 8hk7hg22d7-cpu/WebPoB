// #75 proof in a real Edge page: dual price columns, timestamps, triangles, and prices.json mutation refresh.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect } from './cdp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const URL = 'http://127.0.0.1:4173/';
const c = await connect();
await c.send('Runtime.enable');
await c.send('Page.enable');
await c.send('Network.enable');
await c.send('Network.setCacheDisabled', { cacheDisabled: true });
await c.send('Log.enable');
await c.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1400, deviceScaleFactor: 1, mobile: false });

const clickButton = (label) => c.evaluate(`(() => {
  const want = ${JSON.stringify(label)};
  const b = [...document.querySelectorAll('button')].find((el) => [(el.innerText || '').replace(/\\s+/g, ' ').trim(), el.getAttribute('title') || '', el.getAttribute('aria-label') || ''].includes(want));
  if (!b) throw new Error('button not found: ' + want);
  b.click();
  return true;
})()`);

async function openEquipment(url) {
  await c.navigate(url);
  await c.waitFor('document.title.includes("流放PoB2")', { timeout: 45000 });
  await c.sleep(1200);
  if (!(await c.evaluate('!!document.querySelector("[data-testid=gear-compare-table]")'))) await clickButton('装备');
  await c.waitFor('!!document.querySelector("[data-testid=gear-compare-table]")', { timeout: 20000 });
  await c.sleep(600);
}

async function readState() {
  return c.evaluate(`(() => {
    const table = document.querySelector('[data-testid="gear-compare-table"]');
    const section = document.querySelector('[data-testid="gear-compare-section"]');
    if (!table || !section) return null;
    const rows = [...table.querySelectorAll('tbody tr')].map((tr) => {
      const slot = (tr.getAttribute('data-testid') || '').replace('gear-row-', '');
      const cell = (kind) => {
        const el = tr.querySelector('[data-testid="price-' + kind + '-' + slot + '"]');
        return el ? el.innerText.replace(/\\s+/g, ' ').trim() : null;
      };
      const tri = tr.querySelector('[data-testid="price-mismatch-' + slot + '"]');
      return {
        slot,
        mismatch: tr.getAttribute('data-price-mismatch'),
        aggregate: cell('aggregate'),
        actual: cell('actual'),
        triangle: !!tri,
        tooltip: tri ? tri.getAttribute('title') : null,
      };
    });
    const sectionText = section.innerText;
    return {
      heading: (section.querySelector('div')?.innerText || '').split('\\n')[0],
      columns: [...table.querySelectorAll('thead th')].map((th) => th.innerText.replace(/\\s+/g, ' ').trim()),
      rows,
      triangleCount: table.querySelectorAll('[data-testid^="price-mismatch-"]').length,
      sectionHasRealtimeChinese: /实时|刚刚/.test(sectionText),
      sectionHasRealtimeEnglish: /\\b(realtime|live)\\b/i.test(sectionText),
      pageHasRealtimeChinese: /实时|刚刚/.test(document.body.innerText),
      footer: [...section.querySelectorAll('div')].map((d) => d.innerText).find((t) => t.startsWith('聚合价与实盘价')) || null,
    };
  })()`);
}

const report = { url: URL, capturedAt: new Date().toISOString(), baseline: null, mutation: {}, screenshots: {}, events: {} };
await openEquipment(URL);
report.baseline = await readState();
await c.evaluate(`(() => {
  const s = document.querySelector('[data-testid="gear-compare-section"]');
  s.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -64);
  return true;
})()`);
await c.sleep(500);
report.screenshots.dualPrice = await c.screenshot(path.join(ROOT, 'docs', 'compare-dual-price.png'));
const sectionRect = await c.evaluate(`(() => { const r = document.querySelector('[data-testid="gear-compare-section"]').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height), scrollY: Math.round(window.scrollY) }; })()`);
report.screenshots.sectionRect = sectionRect;

// Counterfactual: edit ONLY the built prices.json (source untouched), reload and prove
// the chest triangle disappears when both sources now quote 5 ex, then return.
const distPrices = path.join(ROOT, 'apps', 'web', 'dist', 'data', 'prices.json');
const sourcePrices = path.join(ROOT, 'apps', 'web', 'public', 'data', 'prices.json');
const original = fs.readFileSync(distPrices);
const sourceBefore = fs.readFileSync(sourcePrices);
try {
  const doc = JSON.parse(original.toString('utf8'));
  const chest = doc.slots.find((s) => s.slot === '胸甲');
  chest.medianDiv = 5 * doc.currencyRatesDiv.exalted; // 5 ex in divine units; exact same quote as checkup actual
  fs.writeFileSync(distPrices, JSON.stringify(doc, null, 2), 'utf8');
  await openEquipment(`${URL}?probe=mutated-chest-${Date.now()}`);
  const fetched = await c.evaluate(`fetch('data/prices.json', { cache: 'no-store' }).then(r => r.json()).then(j => ({ chestMedianDiv: j.slots.find(s => s.slot === '胸甲').medianDiv, exRate: j.currencyRatesDiv.exalted }))`);
  const afterMutation = await readState();
  report.mutation = {
    changed: `built data/prices.json chest.medianDiv -> ${chest.medianDiv} (5 ex at ${doc.currencyRatesDiv.exalted} div/ex); source public/data/prices.json untouched`,
    fetched,
    chest: afterMutation.rows.find((r) => r.slot === '胸甲'),
    triangleCountBefore: report.baseline.triangleCount,
    triangleCountAfterMutation: afterMutation.triangleCount,
    allTriangles: afterMutation.rows.filter((r) => r.triangle).map((r) => r.slot),
  };
} finally {
  fs.writeFileSync(distPrices, original);
  const sourceUnchanged = fs.readFileSync(sourcePrices).equals(sourceBefore);
  report.mutation.sourceUnchanged = sourceUnchanged;
}
await openEquipment(`${URL}?probe=restored-${Date.now()}`);
const restored = await readState();
report.mutation.restored = { triangleCount: restored.triangleCount, chest: restored.rows.find((r) => r.slot === '胸甲') };
report.events = { exceptions: c.events.exceptions, logs: c.events.logs.filter((l) => l.level === 'error'), consoleErrors: c.events.console.filter((l) => l.type === 'error'), failedRequests: c.events.failedRequests.filter((r) => !r.canceled).slice(0, 5) };
fs.writeFileSync(path.join(HERE, 'capture-report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));
c.close();
