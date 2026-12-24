/** Dokumen dan skill tidak menunjuk ke berkas, perintah, atau alat yang sudah tidak ada, dan teks aplikasi rapi.
 *  npm test docs */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import ts from 'typescript';

const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const read = (f: string) => readFileSync(f, 'utf8');

const docs = ['README.md', 'AGENTS.md', ...['docs', 'projects', '.claude/skills', '.agents/skills'].flatMap(files).filter((f) => f.endsWith('.md'))];
const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
const tests = new Set(readdirSync('scripts').flatMap((f) => f.match(/^test-(.*)\.ts$/)?.[1] ?? []));
const gone: string[] = [];
for (const f of docs) {
  const text = read(f);
  for (const [, to] of text.matchAll(/\]\((?!https?:)([^)#\s]+)(?:#[^)]*)?\)/g)) if (!existsSync(normalize(join(dirname(f), to)))) gone.push(`${f}: tautan ${to}`);
  for (const [, to] of text.matchAll(/`((?:src|scripts|docs|public|arsip|server|desktop|projects)\/[\w./-]+\.\w+)`/g)) if (!existsSync(to)) gone.push(`${f}: berkas ${to}`);
  for (const [, cmd] of text.matchAll(/npm run (?:-s )?([\w:-]+)/g)) if (!scripts[cmd]) gone.push(`${f}: npm run ${cmd}`);
  for (const [, names] of text.matchAll(/npm test ([a-z][a-z -]*[a-z])/g)) for (const n of names.split(' ')) if (!n.startsWith('-') && !tests.has(n)) gone.push(`${f}: npm test ${n}`);
}
assert.deepEqual(gone, []);

/* Tidak ada tanda pisah panjang di teks yang dibaca pengguna. Komentar kode boleh. */
const dashes: string[] = [];
for (const f of files('src').filter((f) => /\.tsx?$/.test(f))) {
  const text = read(f);
  if (!text.includes('\u2014')) continue;
  const tree = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const walk = (n: ts.Node) => {
    if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n) || ts.isJsxText(n)) && n.text.includes('\u2014') && n.text !== '\u2014') dashes.push(`${f}:${tree.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${n.text.trim().slice(0, 60)}`);
    ts.forEachChild(n, walk);
  };
  walk(tree);
}
assert.deepEqual(dashes, []);
console.log(`dokumen ok: ${docs.length} berkas`);
