"""Lolos · suara adegan ini. Mesinnya scripts/suara/campur.py, bunyi airnya scripts/suara/air.py.

    npm run suara -- at_first_light/lolos projects/at_first_light/media/lolos.mp3
"""
import numpy as np

from air import cebur, dalam_air, debur, derau_jatuh, gelembung, gergaji, muncul, peluru_air, percik, tetes, urat
from campur import AUDIO, FPS, Mix, R, cut, edge, one, read, rec, strike
from efek import bp, hp, lp, mix, norm

m = Mix(loud={'kapten': 1.5, 'sersan': 5, 'istri': 1.6, 'jack': 3.2, 'rekrut': 5}, ride=0.7)
shot = {n: (a, a + d) for n, a, d in m.plan['shots']}
at = lambda name, i=0: m.of(name)[i][0]
start = lambda name: shot[name][0]
end = m.frames
m.voices()

#: Di dalam air dunia di atas hilang: yang tersisa gemuruh rendah dan detak jantungnya.
#: Pertama kali ia muncul bunyinya baru terbuka waktu kepalanya menembus permukaannya, belum waktu gambarnya berganti.
under = [start('diseret'), start('muncul') + 16], [start('menyelam'), shot['menyelam'][1]], [start('melepas jerat'), shot['ke tepi'][1]], [start('jerat kosong'), shot['jerat kosong'][1]]
wet = lambda t: any(a <= t < b for a, b in under)
hoof = strike('run_wood_bridge', (2.57, 3.07, 3.32, 3.57, 3.84, 4.35, 4.62, 4.87, 5.14, 5.41), 0.24, -6)
none = lambda t, i, g: None


def shoot(t, i, g):
    """Letusan di atas. Dari dalam air yang terdengar hanya dentumnya, lalu pelurunya."""
    x = rec('rifle_shot_echo', semi=(i % 4 - 1.5) * 0.8)
    if wet(t):
        m.put('efek', t, lp(x, 340) * 2.2, 0.75)
        m.put('efek', t + 1, peluru_air(i), 0.75, (-0.5, 0.4, 0.1, -0.2)[i % 4])
    else:
        m.put('efek', t, x, 1.15 * g, (-0.45, 0.3, -0.2, 0.4)[i % 4])
        m.put('efek', t + 2, percik(i), 0.2)


#: Satu detak dari musik detak jantung, tanpa bunyi lain di atasnya.
beat = edge(lp(read(f'{AUDIO}/music/stealth_heartbeat.mp3')[int(0.17 * R):int(1.0 * R)], 260), 0.004, 0.2)


def heart(t, i, g):
    m.put('efek', t, beat, 1.25 * g)


m.effects(own={'tembakan': shoot, 'jantung': heart, 'di dalam air': none, 'gemuruh': none, 'air terjun': none, 'angin lembah': none, 'di balik air terjun': none},
          more={
    'koin digesek': (0.5, one('coin_turning', 0, 0)), 'koin dijentik': (0.95, one('coin_flick', 0, 0)), 'koin kena jari': (0.7, one('coin_catch', 3, 0)), 'koin': (0.5, one('coin_set_down', 2, 0)),
    'koin masuk air': (0.4, lambda i, s: percik(i, 0.5)), 'koin berkilau': (0.22, one('sparkle_ting', -5, 0)), 'tambur berhenti': (0.4, lambda i, s: rec('field_drum_hits', 0.045, 0.3)),
    'gigit': (0.5, lambda i, s: rec('corn_munching_loop', 3.7, 3.95)), 'gema tembakan': (0.4, lambda i, s: edge(lp(rec('rifle_shot_echo'), 700), 0.05, 0.6)),
    'ringkik': (0.95, one('horse_neigh_3', 0, 0)), 'hentak kayu': (0.95, one('door_slam_wood', -3, 0)), 'kuku di kayu': (0.75, hoof), 'tabrak': (0.95, one('body_thud_wood', -1, 0)),
    'topi jatuh': (0.3, one('coat_pocket', -2, 0)), 'tangan lepas': (0.8, lambda i, s: norm(mix((0, rec('rope_slip', 0.4, 1.2), 1), (0.1, rec('rubber_snap', semi=-6), 0.35)))),
    'papan jatuh': (0.9, one('plank_creak_long', -3, 0)), 'papan masuk air': (0.5, lambda i, s: cebur(2.2, 0.8)), 'tali tegang': (0.95, lambda i, s: norm(mix((0, rec('rope_strain', 1.15, 2.6), 1), (0, urat(1), 0.5)))),
    'kaki menendang': (0.35, one('fast_whoosh', -8, 0)), 'balok berderit': (0.5, cut('rope_creaks', (0.1, 1.35), 1.3)), 'topi ditepuk': (0.5, one('boot_heels_snap', 3, 0)), 'pisau dicabut': (0.35, one('pen_scratching', 5, 0)),
    'gergaji tali': (0.6, lambda i, s: gergaji(i)), 'urat putus': (0.95, lambda i, s: urat(i)), 'tali putus': (1.1, lambda i, s: urat(0, True)), 'angin jatuh': (0.65, lambda i, s: derau_jatuh(1.62)),
    'badan masuk air': (1.25, lambda i, s: cebur()), 'botol digenggam': (0.3, one('glass_taps_drop', -4, 0)), 'tali berderit': (0.5, cut('rope_creaks', (0.1, 1.35, 2.25), 0.8)), 'gelembung': (0.7, lambda i, s: gelembung(1.6, 40)),
    'muncul': (0.8, lambda i, s: muncul()), 'mengisi senapan': (0.7, cut('rifle_cocked', (0.42, 1.48), 0.3)), 'batuk prajurit': (0.4, lambda i, s: rec('child_coughs', 0.0, 1.0, -9)), 'napas pelan': (0.7, lambda i, s: edge(rec('scared_breathing_slow', *((0.15, 1.9), (3.05, 4.8))[i % 2]), 0.05, 0.2)),
    'napas panjang': (0.9, one('man_gasp', -1, 0)), 'tali di air': (0.35, lambda i, s: percik(i, 0.9)), 'lengan robek': (0.8, lambda i, s: gergaji(3, 0.22)), 'tali terlepas': (0.8, one('rope_slip', 0, 0)), 'tali tersangkut': (0.95, lambda i, s: norm(mix((0, rec('rope_strain', 1.15, 2.4), 1), (0, percik(2), 0.6)))),
    'sepatu di batu': (0.8, strike('boot_stomp_plank', (0.0,), 0.5, 2)), 'tali digenggam': (0.6, cut('rope_knot_tugs', (3.28, 4.28), 0.6)), 'tetes': (0.3, lambda i, s: norm(tetes(1.6, 9, 1400, 3200))), 'tangan di batu': (1.0, lambda i, s: norm(mix((0, rec('cheek_slap', semi=-5), 1), (0, rec('body_thud_wood', semi=-5), 0.7), (0.01, percik(1), 0.8)))),
    'jerat lepas': (0.7, one('rope_slip', 3, 0)), 'tali disentak': (0.8, one('fast_whoosh', -3, 0)),
})
#: Tiap kayuhannya di arus.
for i, t in enumerate(range(start('melawan') + 6, start('batu terakhir') + 18, 10)):
    m.put('efek', t, percik(i), 0.5, 0.3 * (-1) ** i)

#: Suasananya: angin dan sungai jauh di bawah jembatan. Di muka air sungainya dekat. Di dalam air semuanya hilang. Menuju bibirnya jadi gemuruh.
fall, out, dive, roar, clutch, over, wide = under[0][0], under[0][1], under[1][0], start('gemuruh'), start('batu terakhir') + 22, start('lewat bibir'), start('air terjun')


def above(points):
    """Kurva kerasnya bunyi di atas air: nol selama kameranya di bawah permukaan."""
    ts, gs = zip(*points)
    level = lambda t: float(np.interp(t, ts, gs))
    rows = [q for q in points if not any(a <= q[0] < b for a, b in under)]
    for a, b in under:
        rows += [[a - 1, level(a - 1)], [a, 0], [b - 1, 0], [b, level(b)]]
    return sorted(rows)


m.bed('suasana', 'river_falls_loop', above([[0, 0.36], [start('jatuh'), 0.36], [fall - 28, 0.55], [fall - 1, 0.6], [out, 0.64], [out + 90, 0.5], [start('dia masih hidup') - 1, 0.5], [start('dia masih hidup'), 0.32], [start('ujung talinya'), 0.34], [start('lingkaran kosong'), 0.38], [roar - 1, 0.42], [roar, 0.72], [end, 0.72]]))
m.bed('suasana', 'wind_gust_long', [[start('mati') - 6, 0], [start('mati') + 20, 2.6], [start('disuruh'), 2.0], [start('jatuh'), 0.8], [fall, 0]], start=0.2)
m.birds(0.03, lambda t: t < 560 or start('topi') < t < start('disuruh'))
for a, b in under:
    m.bus['suasana'][int(a / FPS * R):int(a / FPS * R) + int((b - a) / FPS * R)] += dalam_air((b - a) / FPS)[:int((b - a) / FPS * R)] * 0.2
#: Gemuruhnya datang dari jauh, dan di batu terakhir tidak ada bunyi lain lagi. Dari lembah ia dalam dan lambat.
x = debur((end - roar) / FPS)
t = np.arange(len(x)) / R * FPS + roar
g = np.interp(t, [roar, roar + 50, start('melawan'), start('melawan') + 90, clutch, over, over + 30, wide - 1, wide, end - 30, end], [0.03, 0.08, 0.11, 0.17, 0.24, 0.3, 0.4, 0.34, 0.26, 0.24, 0.12])
i = int(roar / FPS * R)
m.bus['suasana'][i:i + len(x)] += (x * g[:, None])[:m.n - i]

#: Napasnya, sedekat kameranya.
m.bed('efek', 'scared_breathing', [[start('jempol') - 40, 0], [start('jempol') - 30, 0.5], [start('jauh'), 0.3], [start('dengar'), 0]])
m.bed('efek', 'scared_breathing', [[out + 48, 0], [out + 56, 0.7], [start('dia masih hidup') - 1, 0.6], [start('dia masih hidup'), 0]], start=2.0)

#: Musik: yang sama dengan akhir scene 1 sampai koinnya naik. Berlari bersama kudanya. Hilang waktu dia mati. Kembali di mata pisau itu.
#: Di dalam air cuma jantungnya, sampai jeratnya lewat di atas kepalanya: di situ cello yang semalam menemaninya memohon.
hang = at('papan jatuh')
snap = at('tali putus')
free = at('jerat lepas')
gone = at('tali terlepas')
m.music([(0, at('koin dijentik'), 'dawn_dread', 6.0, [[0, 0.3], [start('dengar'), 0.3], [start('biar dia lihat'), 0.42], [at('koin dijentik'), 0.55]], 0.6, 0.06),
         (at('ringkik') - 4, start('koinnya') + 8, 'bridge_chase', 0.0, [[at('ringkik'), 0.42], [start('koinnya') - 16, 0.46], [start('koinnya') + 8, 0.2]], 0.2, 0.7),
         (start('tarik') + 26, hang, 'bridge_chase', 5.6, [[start('tarik') + 26, 0.16], [start('turun'), 0.44], [hang, 0.58]], 1.0, 0.05),
         (start('pisaunya menempel') + 10, snap, 'low_strings_surrounded', 2.0, [[start('pisaunya menempel') + 10, 0.18], [start('memotong'), 0.28], [start('satu helai'), 0.3], [start('meronta'), 0.42], [snap, 0.5]], 2.0, 0.04),
         (start('tembak') + 30, dive, 'bridge_chase', 4.0, 0.34, 0.3, 0.05), (start('asapnya'), start('melepas jerat'), 'low_strings_surrounded', 20.0, 0.2, 0.6, 0.2),
         (free - 6, start('ke tepi') + 150, 'begging_cello', 0.0, [[free - 6, 0.16], [start('ke tepi'), 0.34], [start('ke tepi') + 120, 0.4], [start('ke tepi') + 150, 0.2]], 1.0, 1.2),
         (start('ujung talinya'), start('salvo kedua') + 18, 'low_strings_surrounded', 26.0, [[start('ujung talinya'), 0.18], [start('salvo kedua') + 18, 0.32]], 0.8, 0.05),
         (start('lingkaran kosong') + 30, roar - 6, 'low_strings_surrounded', 34.0, 0.26, 1.2, 1.2), (start('melawan'), gone, 'bridge_chase', 2.0, [[start('melawan'), 0.28], [clutch, 0.42], [gone, 0.5]], 0.8, 0.05)])
m.finish(-17.0)
