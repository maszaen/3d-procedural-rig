"""Semalam · suara adegan ini. Mesinnya scripts/suara/campur.py.

    npm run suara -- the_last_bloom/semalam projects/the_last_bloom/media/semalam.mp3
"""
from campur import Mix, edge, rec, strike

m = Mix(loud={'kapten': 1.5, 'bunga': 0.5}, ride=0.7)
shot = {n: (a, a + d) for n, a, d in m.plan['shots']}
at = lambda name, i=0: m.of(name)[i][0]
koin, senja, rumah, ngendap, curi, lari, kepung = (shot[n][0] for n in ('koin', 'senja', 'rumah', 'ngendap', 'curi', 'lari', 'kepung'))
end = m.frames
knees, shake = at('lutut jatuh'), at('dadu kocok')
inside, shut, leave, closed = at('pintu kamar'), at('gerendel', 1), at('pintu kamar', 1), at('gerendel', 3)
latch, board, resume, paid = at('gerendel', 4), at('papan derit'), 0, at('koin ditaruh', 1)
resume = next(t for t, g in m.of('dengkur') if t > board + 60)
gust, bell, brake = at('angin masuk'), at('lonceng'), at('mengerem')
line = {name: t for t, name, who, gain in m.plan['voices']}

m.voices()
none = lambda t, i, g: None
#: Di gudang malam langkahnya di papan, bukan di pasir. Dengkurnya di seberang meja, bukan di telinga.
sand, board_step = strike('sneak_steps_sand', (0.98, 1.75, 2.55, 3.36, 4.18, 5.0, 5.95, 6.8, 9.31, 10.02, 10.72, 11.32, 12.55, 13.15, 13.78, 14.4, 15.05, 15.7, 16.32), 0.5), strike('slipper_steps_wood', (0.77, 1.46, 2.2, 2.94, 3.61, 4.41, 5.16, 6.08), 0.42, -4)
m.effects(more={'langkah endap': (0.42, lambda i, s: board_step(i, s) if s == 'curi' else sand(i, s)), 'dengkur': (0.34, lambda i, s: rec('old_man_snore', semi=-4 + 0.7 * (i % 3)))},
          own={'lonceng': none, 'terengah': none, 'derap': none})

amb = lambda name, env, **k: m.bed('suasana', name, env, even=True, **k)
#: Sore: halaman benteng dari pintu yang terbuka. Begitu Jack berlutut, dunia di luar menjauh.
amb('fort_evening_loop', [[0, 0], [8, 0.22], [806, 0.22], [1000, 0.4], [1062, 0.4], [1146, 0.28], [knees, 0.14], [1560, 0.1], [1802, 0.18], [senja - 4, 0.26], [senja, 0]])
amb('river_falls_loop', [[senja - 1, 0], [senja, 0.26], [rumah - 3, 0.24], [rumah, 0]], start=4.0)
amb('bridge_wind_night_loop', [[senja - 1, 0], [senja, 0.24], [rumah - 3, 0.24], [rumah, 0]], start=8.0)
#: Rumah: jangkrik di beranda, api tungku di dalam. Dadu di api unggun terdengar sebelum bentengnya terlihat.
amb('countryside_night_crickets', [[rumah - 1, 0], [rumah, 0.3], [inside, 0.3], [inside + 8, 0.34], [shut, 0.24], [shut + 8, 0.05], [leave - 4, 0.05], [leave + 8, 0.3], [closed - 6, 0.26], [closed, 0.05], [ngendap - 40, 0.05], [ngendap, 0.24], [latch, 0.24], [latch + 40, 0.2], [curi, 0.12], [at('gerendel', 5) - 50, 0.08], [gust, 0.16], [bell, 0.16], [lari, 0.2], [lari + 196, 0.1], [lari + 200, 0]], start=20.0)
amb('stove_fire_loop', [[inside, 0], [inside + 4, 0.2], [ngendap - 6, 0.2], [ngendap, 0]])
amb('campfire_night_loop', [[shake - 4, 0], [ngendap - 1, 0.05], [ngendap, 0.16], [ngendap + 149, 0.16], [ngendap + 150, 0.34], [ngendap + 261, 0.34], [ngendap + 262, 0.14], [ngendap + 990, 0.08], [ngendap + 1160, 0.1], [ngendap + 1261, 0.14], [ngendap + 1262, 0.5], [ngendap + 1419, 0.46], [ngendap + 1420, 0.24], [ngendap + 1499, 0.24], [ngendap + 1500, 0.36], [ngendap + 1647, 0.36], [ngendap + 1648, 0.18], [curi - 4, 0.08], [curi, 0]])
#: Gudang malam: papan dan angin. Waktu dengkurnya berhenti, semuanya ikut menahan napas.
amb('storeroom_night_loop', [[curi - 1, 0], [curi, 0.34], [board, 0.34], [board + 30, 0.12], [resume - 6, 0.12], [resume + 20, 0.3], [gust, 0.3], [bell, 0.2], [lari - 1, 0.2], [lari, 0]])
#: Jembatan malam: sungai jauh di bawah dan angin di rangka bajanya.
amb('river_falls_loop', [[lari + 199, 0], [lari + 200, 0.22], [kepung, 0.26], [end - 60, 0.24], [end, 0.14]], start=6.0)
amb('bridge_wind_night_loop', [[lari + 199, 0], [lari + 200, 0.14], [kepung, 0.28], [end - 66, 0.36], [end, 0.2]])

#: Napas Jack: pendek di balik tiang, pelan di gudang, putus waktu papannya berderit, lepas waktu dengkurnya kembali.
breath = lambda name, env, **k: m.bed('efek', name, env, **k)
breath('man_panting', [[ngendap + 850, 0], [ngendap + 853, 0.34], [ngendap + 930, 0.26], [ngendap + 990, 0]], start=3.0)
breath('scared_breathing_slow', [[curi, 0], [curi + 10, 0.34], [board - 2, 0.4], [board, 0]], start=0.6)
breath('scared_breathing', [[resume - 4, 0], [resume + 4, 0.9], [resume + 24, 0.45], [resume + 90, 0.34], [resume + 200, 0.3], [resume + 300, 0.16], [paid, 0.3], [paid + 40, 0]], start=0.5)
breath('man_panting', [[lari - 1, 0], [lari, 0.4], [lari + 200, 0.5], [brake, 0.7], [at('terengah'), 1.1], [kepung + 156, 0.8], [kepung + 268, 0.45], [kepung + 440, 0.22], [kepung + 480, 0]], start=2.0)
#: Lonceng, lalu kuda kapten datang dari belakang dan berhenti.
m.bed('efek', 'alarm_bell', [[bell - 1, 0], [bell, 0.8], [lari, 0.55], [lari + 84, 0.3], [lari + 200, 0.18], [brake, 0.1], [kepung + 60, 0.06], [kepung + 130, 0]], start=0.28, until=7.0)
hoof, snort = at('derap'), at('dengus kuda', 1)
m.bed('efek', 'horse_gallop_dirt', [[hoof - 10, 0], [hoof + 8, 0.14], [snort - 14, 0.55], [snort - 6, 0.4], [snort, 0]], start=1.0)
m.bed('efek', 'lantern_squeak', [[kepung + 150, 0], [kepung + 170, 0.12], [kepung + 420, 0.12], [kepung + 440, 0], [kepung + 876, 0], [kepung + 890, 0.12], [kepung + 1000, 0.05], [kepung + 1010, 0]])

#: Cello mulai di jeda sesudah "enam tahun" dan ikut Jack pulang sampai pintu rumah. Gitar untuk Bunga berhenti tepat sebelum
#: istrinya bicara. Detak di benteng putus di "Siapa itu?", kembali waktu sersannya bangun. Kejar-kejarannya berakhir di remnya.
begin, song = line['j_umurnya'] + 60, line['j_disini'] + 10
hush, thief, seen = line['p_siapa'] - 7, line['s_maling'] - 6, line['k_lihat'] - 18
coin = end - 66
m.music([(begin, begin + 1080, 'begging_cello', 0, [[begin, 0.22], [1668, 0.24], [1802, 0.34], [senja, 0.56], [rumah - 10, 0.54], [rumah + 90, 0.4], [begin + 1080, 0.2]], 0.2, 0.6),
         (song, line['i_pagi'] - 4, 'bedside_guitar', 0, [[song, 0.24], [line['b_janji'], 0.28], [line['j_janji'], 0.36], [line['i_pagi'], 0.26]], 0.05, 0.5),
         (closed + 12, ngendap + 110, 'begging_cello', 37.1, 0.6, 0.2, 1.2),
         (ngendap + 90, hush, 'stealth_heartbeat', 0, [[ngendap + 90, 0.07], [ngendap + 372, 0.13], [ngendap + 712, 0.22], [ngendap + 850, 0.15], [ngendap + 1160, 0.18], [ngendap + 1262, 0.23], [ngendap + 1420, 0.18], [hush, 0.22]], 3.0, 0.05),
         (paid - 40, paid + 110, 'begging_cello', 37.1, 0.5, 0.4, 1.0),
         (gust + 6, thief, 'stealth_heartbeat', 28.0, [[gust + 6, 0.16], [gust + 150, 0.24], [thief, 0.4]], 0.6, 0.04),
         (brake - 351, brake, 'bridge_chase', 0, [[brake - 351, 0.8], [lari + 200, 0.72], [brake, 0.95]], 0.02, 0.05),
         (seen - 744, coin - 4, 'low_strings_surrounded', 0, [[seen - 744, 0.16], [seen - 500, 0.22], [seen - 300, 0.17], [seen, 0.32], [seen + 190, 0.42], [coin - 4, 0.34]], 1.2, 0.3),
         (coin - 6, end, 'dawn_dread', 50.9, 1.0, 0.3, 0.04)])
m.finish(-17.0, duck=8.0, back=0.9)
