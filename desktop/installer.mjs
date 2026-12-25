/**
 * Membuat installer.   npm run installer            untuk komputer ini
 *                      npm run installer -- --win    installer Windows, dari sistem mana pun
 *                      npm run installer -- --folder folder aplikasinya saja, tanpa dibungkus
 * Hasilnya di `dist-app/`. electron-builder diambil saat dibutuhkan, jadi tidak ikut `npm install`.
 *
 *   aplikasi/   main.mjs, preload.cjs, halaman/       isi aplikasinya
 *   sumber/     publik/  alat/  tipe/  panduan.md     di luar arsip, dibaca langsung dari disk
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build as bundle } from 'esbuild';
import { build } from 'vite';

const has = (f) => process.argv.includes(f), win = has('--win') || process.platform === 'win32', out = 'dist-app', app = join(out, 'aplikasi'), res = join(out, 'sumber');
const { version, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8')), started = Date.now();
const step = (text) => console.log(`[${((Date.now() - started) / 1000).toFixed(0)} dtk] ${text}`);

for (const d of [app, res]) rmSync(d, { recursive: true, force: true });
for (const d of [app, join(res, 'alat'), join(res, 'tipe')]) mkdirSync(d, { recursive: true });

step('Building the page');
await build({ logLevel: 'warn', build: { outDir: join(app, 'halaman'), emptyOutDir: true, copyPublicDir: false, reportCompressedSize: false } });
const shared = { bundle: true, platform: 'node', logLevel: 'warning' };
await bundle({
  ...shared, entryPoints: ['desktop/main.ts'], outfile: join(app, 'main.mjs'), format: 'esm', external: ['electron'], minifySyntax: true,
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
cpSync('desktop/preload.cjs', join(app, 'preload.cjs'));
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'rigmo-max', productName: 'Rigmo Max', description: 'Procedural 3D film studio', author: 'Rigmo', version, type: 'module', main: 'main.mjs' }));

step('Preparing assets, types and tools');
cpSync('public', join(res, 'publik'), { recursive: true });
cpSync('docs/folder-kerja.md', join(res, 'panduan.md'));
cpSync('docs/katalog.md', join(res, 'katalog.md'));
cpSync('scripts/rigmo.mjs', join(res, 'alat', 'rigmo.mjs'));
cpSync('node_modules/esbuild/lib/main.js', join(res, 'alat', 'esbuild.cjs'));
/** Program pendamping: penyusun skrip film, dan pengode video (server/encoder.ts). */
const system = win ? 'win32-x64' : `${process.platform}-${process.arch}`, about = (p) => JSON.parse(readFileSync(join('node_modules', p, 'package.json'), 'utf8'));
for (const [name, pkg, version, here] of [
  ['esbuild', `@esbuild/${system}`, about('esbuild').version, win ? 'node_modules/@esbuild/win32-x64/esbuild.exe' : 'node_modules/esbuild/bin/esbuild'],
  ['ffmpeg', `@ffmpeg-installer/${system}`, about('@ffmpeg-installer/ffmpeg').optionalDependencies[`@ffmpeg-installer/${system}`], `node_modules/@ffmpeg-installer/${system}/ffmpeg${win ? '.exe' : ''}`],
]) {
  const file = win ? `${name}.exe` : name, tool = join(res, 'alat', file);
  if (win && process.platform !== 'win32') {
    // Membuat installer Windows dari sistem lain: ambil versi Windows-nya.
    const dir = join(out, 'alat-win');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    execFileSync('npm', ['pack', `${pkg}@${version}`, '--silent'], { cwd: dir });
    execFileSync('tar', ['xzf', `${pkg.slice(1).replace('/', '-')}-${version}.tgz`], { cwd: dir });
    cpSync(join(dir, 'package', file), tool);
    rmSync(dir, { recursive: true, force: true });
  } else cpSync(here, tool, { dereference: true });
  if (!win) chmodSync(tool, 0o755);
}
// Tipe seluruh mesin, supaya skrip film bisa diperiksa tanpa kode sumbernya.
const types = join(out, 'tsconfig.tipe.json');
writeFileSync(types, JSON.stringify({ extends: '../tsconfig.json', compilerOptions: { noEmit: false, declaration: true, emitDeclarationOnly: true, allowImportingTsExtensions: false, baseUrl: '..', rootDir: '..', outDir: 'sumber/tipe' }, include: ['../src'], exclude: ['../src/**/*.tsx'] }));
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', types], { stdio: 'inherit' });
rmSync(types);
cpSync('node_modules/@types/three', join(res, 'tipe', 'three'), { recursive: true });

step('Packaging');
const config = join(out, 'electron-builder.json');
writeFileSync(config, JSON.stringify({
  appId: 'id.rigmo.max', productName: 'Rigmo Max', electronVersion: devDependencies.electron, npmRebuild: false, compression: 'normal',
  directories: { app, output: out, buildResources: 'desktop/ikon' }, icon: 'desktop/ikon/rigmo.png', files: ['**/*', '!**/node_modules/**'], extraResources: [{ from: res, to: '.' }],
  fileAssociations: [{ ext: 'rigmo', name: 'Rigmo Project', role: 'Editor' }],
  win: { target: 'nsis', icon: 'public/rigmo.ico' }, linux: { target: 'AppImage', category: 'AudioVideo' }, mac: { target: 'dmg', category: 'public.app-category.video' },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, artifactName: 'Rigmo Max Setup ${version}.${ext}', language: '1033' },
}));
const { status } = spawnSync(`npx --yes electron-builder@26.18.0 --config ${config} --publish never ${win ? '--win --x64' : ''} ${has('--folder') ? '--dir' : ''}`, { stdio: 'inherit', shell: true, env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });
rmSync(config);
if (status) process.exit(status);
step(`Done. The result is in the folder ${out}`);
