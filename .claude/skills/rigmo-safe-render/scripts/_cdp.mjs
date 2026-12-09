// Koneksi CDP ke Chrome headless terisolasi (:9444) dengan SEMUA tulis /__rigmo_cine DIBLOKIR di level jaringan.
export async function connect(port = 9444) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const st = { blocked: 0 };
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
        send('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, body: 'e30=' });
      } else send('Fetch.continueRequest', { requestId: m.params.requestId });
      return;
    }
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  };
  await new Promise((r) => (ws.onopen = r));
  await send('Fetch.enable', { patterns: [{ urlPattern: '*__rigmo_cine*' }] });
  const ev = async (x, timeout = 600000) => {
    const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, timeout });
    return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description;
  };
  // tutup browser SELAGI pemblokir masih aktif (jangan pernah lepas koneksi dulu)
  const close = async () => {
    console.log('blocked writes:', st.blocked);
    await send('Browser.close').catch(() => {});
    process.exit(0);
  };
  return { send, ev, close, st };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const openProject = (pack, project) => `(async()=>{const R=window.rigmo;const S=R.session;if(S.file.map.id!=='${pack}'){S.loadBuiltinPack('${pack}');}
for(let i=0;i<600;i++){const p=S.file.projects.find(p=>p.id==='${project}');if(p&&S.project.id!==p.id)S.selectProject(p.id);if(S.project.id==='${project}')break;await new Promise(r=>setTimeout(r,100));}
S.setStudioMode('animate');S.setViewMode('viewfinder',false);S.pause();await new Promise(r=>setTimeout(r,3000));return [S.file.map.id,S.project.id,S.project.duration]})()`;
