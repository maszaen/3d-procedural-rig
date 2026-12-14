import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';

const result=await build({entryPoints:['intro.js'],bundle:true,minify:true,write:false});
const license=await readFile(new URL('../LICENSE',import.meta.resolve('three')),'utf8');
const page=`<!doctype html><html lang="id"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rigmo Studio · Klik untuk putar ulang</title>
<style>*{margin:0;background:#000}canvas{position:fixed;inset:0;margin:auto;width:min(100vw,177.77778vh);height:auto;cursor:pointer}</style>
<canvas aria-label="Rigmo Studio · Klik atau tekan Spasi untuk ulang"></canvas><script>
${result.outputFiles[0].text}</script></html>
<!--
${license}-->
`;
await writeFile('Rigmo-Studio.html',page);
