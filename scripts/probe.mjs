// Probe headless: node scripts/probe.mjs <steps.mjs> [url]
// steps.mjs mengekspor array { js?: string, shot?: string, wait?: number }. Hasil js dicetak, shot disimpan ke scripts/shots/probe.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const steps = (await import(pathToFileURL(resolve(process.argv[2])).href)).default;
const url = process.argv[3] ?? 'http://localhost:5199/';
const outDir = resolve('scripts/shots/probe');
mkdirSync(outDir, { recursive: true });
const port = 9334;
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, '--window-size=1500,860',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--user-data-dir=' + resolve(tmpdir(), 'stickman-probe-chrome'), 'about:blank']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch {}
  await sleep(250);
}
console.log('chrome', !!ws);
setTimeout(() => { console.log('TIMEOUT'); proc.kill(); process.exit(1); }, +(process.env.PROBE_TIMEOUT ?? 170000));
if (ws.readyState !== 1) await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.method === 'Runtime.exceptionThrown') console.log('PAGE ERR', JSON.stringify(d.params.exceptionDetails).slice(0, 600));
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') console.log('CONSOLE', JSON.stringify(d.params.args).slice(0, 400));
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url });
for (let i = 0; i < 120; i++) {
  const r = await send('Runtime.evaluate', { expression: '!!window.stickmanEngine', returnByValue: true });
  if (r.result?.result?.value) break;
  await sleep(500);
}
console.log('engine ready');
await sleep(1500);
for (const s of steps) {
  if (s.js) {
    const r = await send('Runtime.evaluate', { expression: `(async () => { while (!window.stickmanEngine) await new Promise(r => setTimeout(r, 200)); const e = window.stickmanEngine; ${s.js} })()`, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) console.log('ERR', JSON.stringify(r.result.exceptionDetails).slice(0, 800));
    else if (r.result?.result?.value !== undefined) console.log(JSON.stringify(r.result.result.value));
  }
  if (s.wait) await sleep(s.wait);
  if (s.shot) {
    const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
    writeFileSync(resolve(outDir, s.shot + '.jpg'), Buffer.from(r.result.data, 'base64'));
    console.log('saved', s.shot);
  }
}
ws.close();
proc.kill();
process.exit(0);
