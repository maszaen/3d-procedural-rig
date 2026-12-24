/**
 * Folder kerja aplikasi yang terpasang: dibuat saat pertama kali dibuka, lengkap dengan panduan dan alat supaya AI bisa
 * langsung bekerja di situ. File yang sudah diubah user tidak pernah ditimpa.
 */
import fs from 'node:fs';
import path from 'node:path';

const MARK = 'Dibuat Rigmo, diperbarui otomatis. Hapus baris ini kalau mau mengubahnya sendiri.';

/** `res` = folder berkas aplikasi: panduan, tipe, dan perintah `rigmo`. */
export function prepareWorkspace(root: string, res: string, exe: string) {
  fs.mkdirSync(path.join(root, 'projects'), { recursive: true });
  // Folder kode sumber Rigmo punya panduan dan alatnya sendiri.
  if (fs.existsSync(path.join(root, 'vite.config.ts'))) return;
  const write = (name: string, text: string, mode?: number) => {
    const file = path.join(root, name), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (old === text || (old !== null && !old.includes(MARK))) return;
    fs.writeFileSync(file, text, { mode });
  };
  const cli = path.join(res, 'alat', 'rigmo.mjs'), types = path.join(res, 'tipe').split(path.sep).join('/');
  write('AGENTS.md', `<!-- ${MARK} -->\n${fs.readFileSync(path.join(res, 'panduan.md'), 'utf8')}`);
  write('katalog.md', `<!-- ${MARK} -->\n${fs.readFileSync(path.join(res, 'katalog.md'), 'utf8')}`);
  write('CLAUDE.md', `<!-- ${MARK} -->\n@AGENTS.md\n`);
  write('tsconfig.json', `// ${MARK}\n${JSON.stringify({
    compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', lib: ['ES2022', 'DOM', 'DOM.Iterable'], strict: true, noEmit: true, skipLibCheck: true, resolveJsonModule: true, types: [], paths: { 'rigmo/*': [`${types}/src/*`], three: [`${types}/three/index.d.ts`], 'three/*': [`${types}/three/*`] } },
    include: ['projects/*/skrip', '*.ts'],
  }, null, 1)}\n`);
  if (process.platform === 'win32') write('rigmo.cmd', `@rem ${MARK}\r\n@setlocal\r\n@set ELECTRON_RUN_AS_NODE=1\r\n@set "RIGMO_APP=${exe}"\r\n@"${exe}" "${cli}" %*\r\n`);
  else write('rigmo', `#!/bin/sh\n# ${MARK}\nELECTRON_RUN_AS_NODE=1 RIGMO_APP='${exe}' exec '${exe}' '${cli}' "$@"\n`, 0o755);
}
