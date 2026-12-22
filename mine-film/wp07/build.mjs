import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const mode = process.argv[2] || 'test';
const js = (
  await build({
    absWorkingDir: process.cwd(),
    entryPoints: [mode === 'check' ? './check.ts' : './viewer.ts'],
    bundle: true,
    minify: mode !== 'check',
    write: false,
  })
).outputFiles[0].text;
const html =
  '<!doctype html><meta charset="utf-8"><title>Gold Mine · W.Pit 07</title><style>body{margin:0;overflow:hidden;background:#cde2e8}canvas{display:block}</style><script>onerror=(m,u,l,c,e)=>{if(location.search)fetch("/error",{method:"POST",body:m+" "+e?.stack})}</script><body><script>' +
  js.replaceAll('</script', '<\\/script') +
  '</script>';
if (mode !== 'check') fs.writeFileSync('W.Pit-07.html', html);
if (mode === 'bundle') process.exit(0);
const dir = mode === 'test' ? 'test' : 'views';
fs.mkdirSync(dir, { recursive: true });
let proc;
const server = http
  .createServer(async (req, res) => {
    if (req.url === '/done') {
      res.end();
      proc.kill();
      server.close();
      return;
    }
    if (req.url === '/bloom/rye.ttf') {
      res.setHeader('Content-Type', 'font/ttf');
      res.end(fs.readFileSync('../../public/bloom/rye.ttf'));
      return;
    }
    if (req.method === 'POST') {
      let b = [];
      for await (const c of req) b.push(c);
      const n = req.url.slice(1);
      if (n === 'error') {
        console.log(Buffer.concat(b).toString());
        process.exitCode = 1;
        proc.kill();
        server.close();
      } else if (mode === 'check' && n === 'pack') {
        fs.writeFileSync('W.Pit-07.rigmo', Buffer.concat(b));
        console.log('Pack OK');
      } else if (/^[0-9]{1,2}$/.test(n)) {
        fs.writeFileSync(dir + '/' + n + '.jpg', Buffer.concat(b));
        console.log(n, new Date());
      }
      res.end();
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=UTF-8');
    res.end(html);
  })
  .listen(0, '127.0.0.1', () => {
    proc = spawn(
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      [
        '--headless=new',
        '--enable-logging=stderr',
        '--no-first-run',
        '--enable-unsafe-swiftshader',
        '--user-data-dir=' + path.resolve('.chrome'),
        'http://127.0.0.1:' +
          server.address().port +
          '/?render=' +
          mode +
          (process.argv[3] ? '#' + process.argv[3] : ''),
      ],
      { windowsHide: true },
    );
    proc.stderr.on('data', (d) => {
      if (String(d).includes('CONSOLE') && !String(d).includes('bumpMap')) console.log(String(d));
    });
  });
