import { build } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const js = (await build({ entryPoints: ['film.js'], bundle: true, write: false, minify: true })).outputFiles[0]
  .text;
const mode = process.argv[2] || 'camera';
const html =
  '<!doctype html><meta charset="utf-8"><title>W.Pit 07 • Gold Mine</title><style>body{margin:0;background:#101b1f;display:grid;place-items:center;height:100vh}canvas{max-width:100vw;max-height:100vh}</style><body><script>onerror=(m,u,l,c,e)=>{if(location.search)fetch("/error",{method:"POST",body:m+" at "+l+","+c+" "+e?.stack})}</script><script>' +
  js.replaceAll('</script', '<\\/script') +
  '</script>';
fs.writeFileSync('W.Pit-07-Film.html', html);
if (mode === 'bundle') process.exit(0);
const dir = mode === 'full' ? 'plates' : 'plates/check';
fs.mkdirSync(dir, { recursive: true });
let chrome,
  count = 0;
const server = http
  .createServer(async (req, res) => {
    if (req.url === '/done') {
      res.end();
      console.log('OK', count);
      chrome.kill();
      server.close();
      return;
    }
    if (req.method === 'POST') {
      const chunks = [];
      for await (const a of req) chunks.push(a);
      const data = Buffer.concat(chunks),
        n = req.url.slice(1);
      if (n === 'error') {
        console.error(data.toString());
        process.exitCode = 1;
        chrome.kill();
        server.close();
      } else if (/^\d{1,4}$/.test(n)) {
        fs.writeFileSync(dir + '/' + n + '.jpg', data);
        count++;
        if (count === 1 || count % 48 === 0) console.log(n, count, new Date());
      }
      res.end();
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
  })
  .listen(0, '127.0.0.1', () => {
    chrome = spawn(
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      [
        '--headless=new',
        '--enable-logging=stderr',
        '--disable-background-timer-throttling',
        '--no-first-run',
        '--enable-unsafe-swiftshader',
        '--user-data-dir=' + path.resolve('.browser'),
        'http://127.0.0.1:' +
          server.address().port +
          '/?' +
          mode +
          (process.argv[3] ? '#' + process.argv[3] : ''),
      ],
      { windowsHide: true },
    );
    chrome.stderr.on('data', (d) => {
      if (String(d).includes('CONSOLE') && !String(d).includes('bumpMap')) console.log(String(d).slice(0, 900));
    });
  });
