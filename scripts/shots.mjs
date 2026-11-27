// Screenshot headless via Chrome DevTools Protocol. node scripts/shots.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url = pathToFileURL(resolve('dist/index.html')).href;
const outDir = resolve('scripts/shots');
mkdirSync(outDir, { recursive: true });
const port = 9333;
const proc = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  '--window-size=1500,860',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--user-data-dir=' + resolve('scripts/.chrome'),
  'about:blank',
]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find((t) => t.type === 'page');
    if (page) {
      ws = new WebSocket(page.webSocketDebuggerUrl);
      break;
    }
  } catch {}
  await sleep(250);
}
console.log('chrome connected');
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) console.log('ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 400));
  return r.result?.result?.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url });
await sleep(15000);

const shots = JSON.parse((await import('node:fs')).readFileSync(resolve('scripts/shots.json'), 'utf8'));
for (const s of shots) {
  await evaluate(`(() => { const e = window.stickmanEngine; ${s.js}; return 1; })()`);
  await sleep(s.wait ?? 2500);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(resolve(outDir, s.name + '.png'), Buffer.from(r.result.data, 'base64'));
  console.log('saved', s.name, await evaluate(`JSON.stringify({fps: window.stickmanEngine.getTelemetry().fps, zone: window.stickmanEngine.getTelemetry().zoneName})`));
}
ws.close();
proc.kill();
