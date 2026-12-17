// Minimal Chrome DevTools Protocol client for local tree-1.0 screenshots.
// Uses only Node built-ins (global WebSocket + fetch), no npm dependencies.
import fs from 'node:fs';

export async function connect(port = 9223) {
  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
  const target = targets.find((t) => t.type === 'page');
  if (!target) throw new Error('No page target on CDP port ' + port);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('CDP websocket failed'));
  });
  let seq = 0;
  const pending = new Map();
  const events = { exceptions: [], console: [], logs: [], failedRequests: [] };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
    if (msg.id) {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(`${msg.error.message} (${JSON.stringify(msg.error.data ?? '')})`));
      else p.resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      events.exceptions.push(d.exception?.description || d.text);
    } else if (msg.method === 'Runtime.consoleAPICalled') {
      events.console.push({ type: msg.params.type, text: msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ') });
    } else if (msg.method === 'Log.entryAdded') {
      events.logs.push({ level: msg.params.entry.level, text: msg.params.entry.text, source: msg.params.entry.source });
    } else if (msg.method === 'Network.loadingFailed') {
      events.failedRequests.push({ url: msg.params.requestId, error: msg.params.errorText, canceled: msg.params.canceled });
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) {
      throw new Error('evaluate failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    }
    return r.result.value;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (expression, { timeout = 30000, interval = 250 } = {}) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const v = await evaluate(expression);
      if (v) return v;
      await sleep(interval);
    }
    throw new Error('waitFor timed out: ' + expression);
  };
  const navigate = async (url) => {
    await send('Page.navigate', { url });
    await waitFor('document.readyState === "complete"', { timeout: 30000 });
    await sleep(1200);
  };
  const screenshot = async (path) => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, fromSurface: true });
    fs.writeFileSync(path, Buffer.from(r.data, 'base64'));
    return fs.statSync(path).size;
  };
  const mouse = async (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra });
  return { ws, send, evaluate, sleep, waitFor, navigate, screenshot, events, mouse, close: () => ws.close() };
}
