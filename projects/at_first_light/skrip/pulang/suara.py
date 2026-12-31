"""Pulang · suara adegan ini. Mesinnya scripts/suara/campur.py, bunyi guanya scripts/suara/gua.py, bunyi airnya scripts/suara/air.py.

    npm run suara -- at_first_light/pulang projects/at_first_light/media/pulang.mp3
"""
import numpy as np

from air import debur, percik, urat
from campur import FPS, ISYARAT, Mix, R, edge, one, rec, strike
from efek import bp, hp, lp, mix, norm
from gua import klik_batu, tetes_gua, tumbuk

m = Mix(loud={'jack': 1.6, 'pemburu': 1.0, 'bunga': 1.4}, ride=0.7)
shot = {n: (a, a + d) for n, a, d in m.plan['shots']}
start = lambda name: shot[name][0]
at = lambda name, i=0: m.of(name)[i][0]
line = {name: t for t, name, who, gain in m.plan['voices']}
end = m.frames
m.voices()

none = lambda t, i, g: None
#: Bot di batu: badannya dari rekaman lari di tanah, haknya kering di atasnya.
DIRT = (0.57, 0.98, 1.2, 1.39, 1.59, 2.01, 2.23, 2.44, 2.66, 3.11, 3.32, 3.54, 3.74, 3.96, 4.57, 4.77, 4.98, 5.18, 5.44)
dirt = strike('run_dirt_fast', DIRT, 0.19, -3)
stone = lambda i, s: norm(mix((0, dirt(i, s), 0.7), (0, klik_batu(i, 0.5 if s in ('bangun', 'masuk') else 0.2), 0.75)))
grass = strike('running_tall_grass', (0.92, 1.32, 1.71, 2.05, 2.34, 2.71, 3.11, 4.46, 5.15, 5.58, 6.71, 7.41, 7.7, 8.08, 8.35, 8.78, 9.55, 9.87, 10.24, 10.54), 0.3, -1)
palm = lambda i, s: norm(mix((0, lp(rec('cheek_slap', semi=-6), 1500), 1), (0, percik(i, 0.3), 0.3)))
#: Di gambar yang sangat lebar ia cuma satu titik: langkahnya kecil, gema ruangnya yang besar.
NEAR = {'balairung': 0.32, 'langit': 0.24, 'naik': 0.8}


def boots(t, i, g):
    here = next((n for n, (a, b) in shot.items() if a <= t < b), '')
    m.put('efek', t, stone(i, here), 0.62 * g * NEAR.get(here, 1), 0.2 * np.sin(i * 2.4))


m.effects(own={'langkah batu': boots, 'gemuruh dekat': none, 'musik pulang': none, 'api kecil': none, 'api unggun': none, 'gua besar': none, 'angin lubang': none, 'malam hutan': none, 'kamar': none, 'burung pagi': none},
          more={
    'telapak basah': (0.5, palm), 'lutut batu': (0.7, lambda i, s: tumbuk(i, 0.7, 0.4)), 'botol': (0.5, one('glass_taps_drop', -3, 0)),
    'langkah tua': (0.42, lambda i, s: norm(mix((0, strike('run_dirt_fast', DIRT, 0.19, -6)(i, s), 1), (0, klik_batu(i, 0), 0.3)))), 'langkah rumput': (0.42, lambda i, s: norm(mix((0, grass(i, s), 1), (0, dirt(i, s), 0.6)))),
    'telapak dinding': (0.3, lambda i, s: norm(mix((0, lp(rec('cheek_slap', semi=-9), 900), 1), (0.03, hp(rec('sneak_steps_sand', 0.98, 1.4), 1200), 0.4)))),
    'bahu batu': (0.8, lambda i, s: tumbuk(i, 0.9, 0.7)), 'badan batu': (1.1, lambda i, s: norm(mix((0, tumbuk(i, 1.5, 1), 1), (0, rec('belly_flop_dirt', semi=-2), 0.7)))),
    'kening batu': (0.95, lambda i, s: norm(mix((0, lp(rec('door_knocks', 0.765, 1.02, -3), 1300), 1), (0, tumbuk(i, 0.6, 0.8), 0.8)))), 'j aduh': (0.55, lambda i, s: edge(rec('man_gasp', semi=-3), 0.01, 0.1)),
    'raut kayu': (0.3, lambda i, s: norm(edge(bp(rec('pen_scratching', *((0.86, 1.2), (2.86, 3.2), (5.12, 5.5))[i % 3], -5), 500, 5200), 0.03, 0.08))),
    'lampu besi': (0.42, lambda i, s: norm(mix((0, edge(rec('lantern_squeak', *((4.9, 5.5), (8.4, 9.0), (6.85, 7.4))[i % 3]), 0.01, 0.15), 1), (0.02, edge(rec('glass_taps_drop', 0.07, 0.34, -5), 0.002, 0.1), 0.3)))),
    'lutut kayu': (0.7, lambda i, s: norm(edge(rec('knees_drop_wood', *((0.6, 1.3), (2.34, 3.0))[i % 2]), 0.004, 0.2))), 'badan kayu': (1.1, lambda i, s: norm(mix((0, rec('body_thud_wood', semi=-3), 1), (0.05, rec('knees_drop_wood', 2.34, 3.2, -2), 0.7)))),
    'tali kecil putus': (0.55, lambda i, s: norm(mix((0, rec('rope_slip', 0.9, 1.15, 4), 0.6), (0.06, hp(urat(2), 700), 1)))), 'gabus': (0.7, one('cork_pop', -2, 0)), 'teguk': (0.42, lambda i, s: edge(lp(rec('big_gulp', semi=4 + (i % 2)), 2600), 0.004, 0.08)),
})
sfx = lambda t, name, gain, **k: m.put('efek', t, ISYARAT[name][1](k.get('i', 0), ''), gain, k.get('pan', 0.0))

#: Air terjun dari baliknya. Makin dalam ia masuk makin jauh: desisnya hilang duluan, lalu gemuruhnya.
deep = start('kemah')
x = debur(deep / FPS)
t = np.arange(len(x)) / R * FPS
far = np.stack([lp(x[:, c], 420, 3) for c in (0, 1)], 1) * 1.5
u = np.interp(t, [start('masuk') - 60, start('meraba')], [0, 1])[:, None]
g = np.interp(t, [0, 92, start('masuk') - 64, start('masuk') + 88, start('meraba'), start('kening'), start('tersungkur'), start('cahaya'), deep], [0.3, 0.36, 0.26, 0.17, 0.1, 0.06, 0.035, 0.012, 0])[:, None]
m.bus['suasana'][:len(x)] += ((x * (1 - u) + far * u) * g).astype(np.float32)

amb = lambda name, env, **k: m.bed('suasana', name, env, even=True, **k)
hall, up, sky, woods, home, door, room = (start(n) for n in ('balairung', 'naik', 'langit', 'hutan', 'jendela', 'pintu', 'rumah'))
#: Udara di lorong yang panjang, sungai bawah tanah di balairungnya, angin di lubang langit, dan malam di hutan.
amb('bridge_wind_night_loop', [[start('masuk'), 0], [start('meraba'), 0.07], [deep, 0.05], [start('terang'), 0.09], [hall, 0.17], [up, 0.12], [sky - 1, 0.14], [sky, 0.3], [woods - 1, 0.3], [woods, 0.05], [door, 0.03], [room, 0]], start=5.0)
amb('river_falls_loop', [[start('kemah') + 606, 0], [start('terang'), 0.05], [hall - 1, 0.07], [hall, 0.2], [up - 1, 0.18], [up, 0.05], [sky, 0]], start=9.0)
amb('stove_fire_loop', [[start('cahaya') + 30, 0], [deep - 1, 0.07], [deep, 0.3], [deep + 118, 0.2], [deep + 196, 0.26], [deep + 504, 0.26], [deep + 606, 0.32], [start('terang') - 1, 0.22], [start('terang'), 0]])
amb('countryside_night_crickets', [[sky - 1, 0], [sky, 0.05], [woods - 1, 0.06], [woods, 0.24], [door, 0.24], [room - 1, 0.22], [room, 0.1], [room + 40, 0.05], [at('burung pagi') - 60, 0.05], [at('burung pagi'), 0]])
amb('wind_tall_grass', [[woods - 1, 0], [woods, 0.1], [door, 0.08], [room, 0]], start=3.0)
amb('stove_fire_loop', [[door - 1, 0], [door, 0.05], [room - 1, 0.07], [room, 0.24], [end, 0.24]], start=6.0)
#: Tetesnya sendiri-sendiri, dan guanya yang menjawab.
rng, q = np.random.default_rng(41), start('masuk') + 40.0
while q < sky - 30:
    loud = 0.1 if deep < q < start('terang') else 0.2
    m.put('efek', q, tetes_gua(int(q)), loud * rng.uniform(0.5, 1.1), rng.uniform(-0.8, 0.8))
    q += rng.uniform(26, 78)

#: Napasnya: memburu di lorong, habis waktu ia jatuh, ditahan di muka pemburu itu, dan memburu lagi sampai lututnya kena lantai kamar.
breath = lambda name, env, **k: m.bed('efek', name, env, **k)
fell, stands = at('badan batu'), at('telapak basah', 2)
breath('man_panting', [[at('langkah batu') - 20, 0], [at('langkah batu'), 0.2], [start('masuk'), 0.42], [start('masuk') + 150, 0.4], [start('meraba') - 1, 0.32], [start('meraba'), 0]], start=2.0)
breath('scared_breathing', [[start('meraba') - 1, 0], [start('meraba'), 0.55], [at('kening batu') - 4, 0.6], [at('kening batu'), 0]], start=1.0)
breath('scared_breathing_slow', [[at('kening batu') + 22, 0], [at('kening batu') + 32, 0.6], [start('tersungkur') - 1, 0.5], [start('tersungkur'), 0]], start=0.6)
breath('man_panting', [[start('tersungkur') - 1, 0], [start('tersungkur'), 0.4], [fell - 6, 0.45], [fell, 0], [fell + 22, 0], [fell + 36, 0.85], [stands, 0.7], [start('cahaya'), 0.42], [deep, 0.36], [deep + 96, 0.5], [deep + 180, 0.4], [deep + 250, 0.14], [deep + 318, 0]], start=5.0)
breath('man_panting', [[deep + 600, 0], [deep + 640, 0.2], [start('terang') - 1, 0.24], [start('terang'), 0.3], [hall - 1, 0.28], [hall, 0.03], [up - 1, 0.03], [up, 0.32], [sky - 1, 0.3], [sky, 0.02], [woods - 1, 0.02], [woods, 0.28], [home - 1, 0.24], [home, 0.2], [door - 1, 0.1], [door, 0.05], [room - 12, 0.4], [room + 90, 0.5], [room + 140, 0.32], [room + 206, 0.2], [room + 290, 0]], start=1.0)
#: Tangisnya yang akhirnya boleh keluar, bareng ketawanya.
sfx(line['j_bentar'] - 34, 'menahan tangis', 0.42)
sfx(line['j_nggak'] - 26, 'tarik napas', 0.3)
sfx(at('lutut kayu', 2) - 6, 'selimut', 0.4)
sfx(at('lutut kayu', 3) - 18, 'tarik napas', 0.45, i=1)
#: Selimut kering yang jatuh dari tangan istrinya, dan kakinya yang lari.
sfx(at('badan kayu') + 6, 'selimut', 0.55)
#: Burung pertama persis waktu cahayanya masuk, lalu makin ramai.
dawn = at('burung pagi')
for k, (d, g) in enumerate(((0, 0.05), (34, 0.03), (78, 0.055), (118, 0.035), (170, 0.05), (214, 0.03), (262, 0.05))):
    m.put('suasana', dawn + d, m.bank['bird'], g, (-0.6, 0.3, -0.3, 0.7, -0.8, 0.1, -0.5)[k])

#: Semuanya di dalam batu: lorong yang sempit, balairung yang besar, lalu lubang ke langit.
m.space(0, start('masuk'), 1.1, 0.16, 3200)
m.space(start('masuk'), start('meraba'), 2.0, 0.34)
m.space(start('meraba'), deep, 2.3, 0.4, 2300)
m.space(deep, start('terang'), 1.5, 0.2, 2400)
m.space(start('terang'), hall, 3.2, 0.36, 2300)
m.space(hall, up, 5.0, 0.7, 2100)
m.space(up, sky, 2.2, 0.34)
m.space(sky, woods, 2.8, 0.4, 2600)
m.space(room, end, 0.5, 0.1, 3600)

#: Musik perjalanannya satu lagu, 75 ketukan per menit: satu birama 76,8 frame. Dihitung mundur dari lututnya di lantai kamar, tempat nada
#: terakhirnya jatuh. Di dalam gelap ia terdengar dari jauh, di balik batu. Baru waktu lampunya di tangan Jack cello-nya terbuka.
BAR = 3.2 * FPS
last = at('lutut kayu') + 4
bar = lambda n: last - n * BAR
OPEN, INTRO, CELLO = 12, 0.0, 12.8
#: Lagu Bunga dihitung mundur juga: nada terakhirnya, 33,1 detik dari awalnya, jatuh persis waktu lutut ayahnya lepas.
lull = at('lutut kayu', 3) - 33.1 * FPS
behind = lambda s: np.stack([lp(s[:, c].astype(np.float64), 900) for c in (0, 1)], 1).astype(np.float32) * 1.25
begins = OPEN + 22
m.music([(bar(begins), bar(begins - 4), 'night_road', INTRO, [[bar(begins), 0.3], [bar(begins - 4), 0.4]], 0.2, 0.02),
         (bar(begins - 4), bar(begins - 8), 'night_road', CELLO, [[bar(begins - 4), 0.42], [at('kening batu'), 0.5], [at('kening batu') + 20, 0.32], [fell, 0.4], [fell + 6, 0.1]], 0.02, 0.05, behind),
         (bar(begins - 8), bar(begins - 12), 'night_road', INTRO, [[bar(begins - 8), 0.12], [stands, 0.2], [bar(begins - 12), 0.3]], 0.5, 0.02, behind),
         (bar(begins - 12), bar(begins - 14), 'night_road', CELLO, [[bar(begins - 12), 0.32], [deep, 0.36], [bar(begins - 14), 0.24]], 0.02, 0.6, behind),
         (bar(begins - 14), bar(begins - 18), 'night_road', INTRO, [[bar(begins - 14), 0.24], [bar(begins - 18), 0.15]], 0.3, 0.02),
         (bar(begins - 18), bar(OPEN), 'night_road', INTRO, [[bar(begins - 18), 0.15], [line['h_bawa'], 0.16], [at('lampu besi', 1), 0.24], [bar(OPEN), 0.42]], 0.02, 0.02),
         (bar(OPEN), last + 170, 'night_road', CELLO, [[bar(OPEN), 0.5], [hall, 0.68], [sky, 0.76], [home, 0.8], [door + 20, 0.86], [last, 0.6], [last + 170, 0.42]], 0.02, 1.2),
         # Lagu Bunga, yang semalam berhenti sebelum selesai. Sekarang ia sampai ke nada terakhirnya, dan di situ lututnya lepas.
         (lull, end, 'bedside_guitar', 0, [[lull, 0.24], [max(lull + 1, line['j_bentar']), 0.3], [line['j_nggak'], 0.34], [dawn + 40, 0.46], [at('lutut kayu', 3), 0.46], [at('badan kayu') + 30, 0.3]], 0.05, 0.7)])
m.finish(-17.0, duck=8.0, back=0.9)
