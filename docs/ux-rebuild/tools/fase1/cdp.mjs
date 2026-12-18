// CDP ke Chromium :9444 dengan SEMUA tulis (non-GET) ke endpoint dev server Rigmo DIBLOKIR di level jaringan.
import fs from 'node:fs';
export const BLOCK = ['__rigmo_cine', '__rigmo_anim', '__rigmo_anomaly', '__rigmo_render'];
export async function connect(port = 9444) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const st = { blocked: 0, blockedUrls: [], logs: [] };
  const send = (method, params = {}) =>
    new Promise((res) => {
      const i = ++id;
      pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Fetch.requestPaused') {
      const rq = m.params.request;
      if (rq.method !== 'GET') {
        st.blocked++;
        st.blockedUrls.push(rq.method + ' ' + rq.url.replace(/^https?:\/\/[^/]+/, ''));
        send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, body: 'e30=' });
      } else send('Fetch.continueRequest', { requestId: m.params.requestId });
      return;
    }
    if (m.method === 'Runtime.exceptionThrown') st.logs.push('EXC ' + (m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).slice(0, 400));
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error')) st.logs.push('ERR ' + m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  };
  await new Promise((r) => (ws.onopen = r));
  await send('Fetch.enable', { patterns: BLOCK.map((b) => ({ urlPattern: `*${b}*` })) });
  await send('Runtime.enable');
  const ev = async (x, timeout = 600000) => {
    const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, timeout });
    if (r.result?.exceptionDetails) return 'EXC: ' + (r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  const key = async (k, type = 'press') => {
    const map = { w: ['KeyW', 87], a: ['KeyA', 65], s: ['KeyS', 83], d: ['KeyD', 68], e: ['KeyE', 69], F9: ['F9', 120], Backspace: ['Backspace', 8], Shift: ['ShiftLeft', 16], ' ': ['Space', 32], z: ['KeyZ', 90] };
    const [code, vk] = map[k] ?? [k, 0];
    const base = { key: k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'e' || k === 'z' ? k : k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    if (type === 'down' || type === 'press') await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: k.length === 1 ? k : undefined });
    if (type === 'up' || type === 'press') await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  };
  const ctrlZ = async () => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17, modifiers: 2 });
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 });
  };
  const click = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  /** klik elemen DOM pertama yang teksnya cocok (regex string), opsional di dalam selector */
  const clickText = async (re, within = 'body') => {
    const r = await ev(`(()=>{const re=new RegExp(${JSON.stringify(re)});const els=[...document.querySelector(${JSON.stringify(within)}).querySelectorAll('button,[role=button],div,span')].filter(e=>e.offsetParent!==null&&re.test((e.innerText||'').trim()));
      els.sort((a,b)=>(a.innerText||'').length-(b.innerText||'').length);const el=els[0];if(!el)return null;const b=el.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2,(el.innerText||'').trim().slice(0,60)]})()`);
    if (!r) return null;
    await click(r[0], r[1]);
    return r[2];
  };
  const shot = async (file, fmt = 'jpeg') => {
    const r = await send('Page.captureScreenshot', { format: fmt, quality: 82 });
    if (r.result?.data) fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
    return !!r.result?.data;
  };
  // tutup browser SELAGI pemblokir masih aktif (jangan pernah lepas koneksi dulu)
  const close = async () => {
    console.log('blocked writes:', st.blocked, JSON.stringify(st.blockedUrls.slice(0, 20)));
    await send('Browser.close').catch(() => {});
    setTimeout(() => process.exit(0), 300);
  };
  return { send, ev, key, ctrlZ, click, clickText, shot, close, st };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
