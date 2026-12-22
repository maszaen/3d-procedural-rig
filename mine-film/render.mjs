import {build} from 'esbuild'
import fs from 'node:fs'
import http from 'node:http'
import {spawn} from 'node:child_process'
import path from 'node:path'
const preview=!process.argv.includes('full')
const js=(await build({entryPoints:['film.js'],bundle:true,minify:true,write:false})).outputFiles[0].text
const html='<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#132736;display:grid;place-items:center}canvas{width:min(100vw,177.777vh)}</style><canvas></canvas><script>onerror=(m,u,l,c,e)=>fetch("/error",{method:"POST",body:m+" at "+l+","+c+" "+e?.stack})</script><script>'+js.replaceAll('</script','<\\/script')+'</script>'
fs.writeFileSync('Gold Mine.html',html)
const dir=preview?'tests':'frames'
fs.mkdirSync(dir,{recursive:true})
let proc
const server=http.createServer(async(req,res)=>{
 if(req.url==='/done'){res.end();proc.kill();server.close();return}
 if(req.method==='POST'){
 let b=[];for await(const c of req)b.push(c)
 const n=req.url.slice(1)
 if(n==='error'){console.log(Buffer.concat(b).toString());proc.kill();server.close()}
 else{fs.writeFileSync(dir+'/'+n+'.jpg',Buffer.concat(b));if(preview||n%48===0)console.log(n,new Date())}
 res.end();return}
 res.setHeader('Content-Type','text/html; charset=UTF-8');res.end(html)
}).listen(0,'127.0.0.1',()=>{
proc=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--enable-logging=stderr','--disable-background-timer-throttling','--no-first-run','--enable-unsafe-swiftshader','--user-data-dir='+path.resolve('.chrome'),'http://127.0.0.1:'+server.address().port+'/?'+(preview?'preview':'full')+(process.argv[3]?'#'+process.argv[3]:'')],{windowsHide:true})
proc.stderr.on('data',d=>{if(String(d).includes('CONSOLE'))console.log(String(d))})
})


