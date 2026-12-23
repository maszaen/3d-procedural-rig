/** Pintasan: tidak ada yang bentrok, tidak ada yang direbut browser, dan dokumennya mutakhir.
 *  npm test shortcuts [-- --tulis] */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { chordOf, findShortcut, hint, isTyping, keyLabel, overlap, shortcutProblems, shortcutsMarkdown, SHORTCUT_IDS, SHORTCUTS } from '../src/studio/shortcuts';

assert.deepEqual(shortcutProblems(), [], 'pintasan bentrok');
assert.ok(overlap('studio', 'terbang') && overlap('umum', 'pose') && !overlap('studio', 'jalan') && !overlap('kuda', 'jalan'));
// Yang dulu bikin salah tekan.
const ev = (code: string, m = '') => ({ code, ctrlKey: m.includes('c'), metaKey: false, altKey: m.includes('a'), shiftKey: m.includes('s') });
assert.equal(findShortcut(chordOf(ev('Space')), ['terbang', 'studio']), 'play', 'Spasi tetap putar / jeda saat kamera diterbangkan');
assert.equal(findShortcut(chordOf(ev('KeyN')), ['kendaraan', 'playtest']), undefined, 'N di truk tidak menutup panel');
assert.equal(findShortcut(chordOf(ev('KeyZ', 'cs')), ['studio']), 'redo');
assert.equal(findShortcut(chordOf(ev('Slash', 's')), ['playtest', 'jalan']), 'help');
assert.equal(findShortcut(chordOf(ev('KeyC')), ['kereta', 'playtest']), 'cruise');
assert.equal(findShortcut(chordOf(ev('KeyC')), ['jalan', 'playtest']), 'crouch');
assert.ok(!SHORTCUT_IDS.some((id) => SHORTCUTS[id].hold && SHORTCUTS[id].keys.some((k) => k === 'Control' || k === 'Alt')));
assert.equal(keyLabel('undo'), 'Ctrl+Z');
assert.equal(keyLabel('flyMove'), 'W A S D');
assert.equal(hint('play'), 'Putar / jeda (Spasi)');
assert.ok(isTyping({ tagName: 'INPUT', type: 'text' } as never) && !isTyping({ tagName: 'INPUT', type: 'range' } as never));

const doc = `${process.cwd()}/docs/pintasan.md`;
if (process.argv.includes('--tulis')) writeFileSync(doc, shortcutsMarkdown());
assert.equal(readFileSync(doc, 'utf8'), shortcutsMarkdown(), 'docs/pintasan.md basi, jalankan npm test shortcuts -- --tulis');
console.log(`pintasan ok: ${SHORTCUT_IDS.length} fungsi`);
