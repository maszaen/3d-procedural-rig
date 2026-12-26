"""Semalam · suara adegan ini. Mesinnya scripts/suara/campur.py.

    npm run suara -- the_last_bloom/semalam projects/the_last_bloom/media/semalam.mp3
"""
from campur import Mix, edge, rec

m = Mix(loud={'kapten': 1.5, 'bunga': 0.5}, ride=0.7)
shot = {n: (a, a + d) for n, a, d in m.plan['shots']}
at = lambda name, i=0: m.of(name)[i][0]
koin, bunga, gudang, lari, kepung = (shot[n][0] for n in ('koin', 'bunga', 'gudang', 'lari', 'kepung'))
end = m.frames
caught, door, shut, leave = at('koin ditangkap'), at('pintu kamar'), at('gerendel', 1), at('pintu kamar', 1)
duck, look, fall, bell = at('lutut', 2), at('bot geser'), at('koin jatuh'), at('lonceng')
stop, hoof, snort = at('terengah') + 10, at('derap'), at('dengus kuda')

m.voices()
#: Loncengnya satu rekaman panjang, bukan pukulan satu-satu. Napas dan derap kuda juga menyambung.
#: Dengkurnya di seberang meja, bukan di telinga.
m.effects(more={'dengkur': (0.34, lambda i, s: rec('old_man_snore', semi=-4 + 0.7 * (i % 3)))}, own={'lonceng': lambda t, i, g: None, 'terengah': lambda t, i, g: None, 'derap': lambda t, i, g: None, 'suasana': lambda t, i, g: None})
m.put('efek', bell, edge(rec('alarm_bell', 0.28, 2.0), 0.002, 0.12), 0.85, 0.25)
m.bed('efek', 'alarm_bell', [[lari - 1, 0], [lari, 0.34], [lari + 70, 0.24], [stop, 0.13], [kepung + 40, 0.07], [kepung + 90, 0]], start=2.2)

#: Halaman benteng sore hari lewat pintu yang terbuka, api tungku di kamar, jangkrik di malam hari, sungai di bawah jembatan.
m.bed('suasana', 'fort_evening_loop', [[koin, 0.42], [bunga - 40, 0.34], [bunga - 3, 0.3], [bunga, 0]])
m.bed('suasana', 'stove_fire_loop', [[bunga - 1, 0], [bunga + 2, 0.34], [gudang - 3, 0.34], [gudang, 0]])
m.bed('suasana', 'countryside_night_crickets', [[bunga - 1, 0], [bunga + 2, 0.06], [door, 0.06], [door + 12, 0.24], [shut, 0.2], [shut + 8, 0.06], [leave, 0.06], [leave + 10, 0.24], [leave + 34, 0.2], [leave + 42, 0.06], [gudang, 0.2], [lari - 2, 0.24], [lari, 0]], start=20.0)
m.bed('suasana', 'river_falls_loop', [[lari - 1, 0], [lari, 0.3], [kepung, 0.32], [end - 60, 0.26], [end, 0.16]], start=6.0)

#: Napas Jack di gudang: ditahan waktu lentera itu menengok ke dalam.
m.bed('efek', 'scared_breathing', [[gudang + 60, 0], [gudang + 76, 0.26], [duck, 0.4], [look - 10, 0.5], [look - 5, 0], [look + 14, 0], [look + 20, 0.8], [look + 44, 0.3], [fall - 100, 0.24], [fall - 60, 0]], start=1.0)
m.bed('efek', 'man_panting', [[lari - 1, 0], [lari, 0.45], [stop - 20, 0.6], [stop, 1.0], [kepung + 34, 0.7], [kepung + 80, 0.3], [kepung + 130, 0]], start=2.0)
#: Kuda kapten datang dari belakang, lalu berhenti.
m.bed('efek', 'horse_gallop_dirt', [[hoof - 6, 0], [hoof + 10, 0.1], [snort - 14, 0.5], [snort - 6, 0.42], [snort, 0]], start=1.0)
m.bed('efek', 'lantern_squeak', [[lari + 100, 0], [lari + 130, 0.12], [kepung + 10, 0.16], [kepung + 40, 0.05], [end - 60, 0.05], [end - 50, 0]])

#: Lagu untuk Bunga mulai begitu koin itu kembali ke tangan Jack. Di gudang cuma bas yang berjinjit, dan ia mati bersama koin yang
#: jatuh. Kejar-kejarannya mulai di teriakan sersan dan putus saat Jack mengerem.
shout = at('kursi jatuh') - 6
coin = kepung + 284
sync = lambda t: t / 24 + 48.0 - coin / 24
m.music([(caught + 14, gudang + 4, 'bedside_lullaby', 0, [[caught + 14, 0.3], [bunga, 0.5], [shut, 0.4], [leave - 60, 0.5], [gudang, 0.62]], 0.6, 0.9),
         (gudang + 24, fall, 'night_sneak', 0, [[gudang + 24, 0.4], [duck, 0.5], [fall, 0.62]], 0.3, 0.05),
         (shout, stop - 16, 'bridge_chase', 0, [[shout, 0.55], [lari, 0.72], [stop - 16, 0.8]], 0.05, 0.12),
         (kepung + 62, coin, 'dawn_dread', sync(kepung + 62), [[kepung + 62, 0.2], [kepung + 150, 0.4], [coin, 0.75]], 2.0, 0.35),
         (coin - 6, end, 'dawn_dread', 50.9, 1.4, 0.3, 0.04)])
m.finish(-17.0)
