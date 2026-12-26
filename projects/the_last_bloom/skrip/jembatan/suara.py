"""Jembatan · suara adegan ini. Mesinnya scripts/suara/campur.py.

    npm run suara -- the_last_bloom/jembatan projects/the_last_bloom/media/jembatan.mp3
"""
from campur import Mix, edge, rec

m = Mix(loud={'kapten': 1.5, 'sersan': 1.15}, ride=0.7)
m.voices()
#: Waktu ia terdorong, sepatunya menyeret di papan.
scuff = [(0.78, 1.35), (1.55, 2.2), (2.33, 3.25), (3.66, 4.3)]
m.effects()

shot = {n: (a, a + d) for n, a, d in m.plan['shots']}
at = lambda name, i=0: m.of(name)[i][0]
push, face, end = shot['dorong'], shot['jack'][0], m.frames
lean = at('kaget')                                     # tumitnya lewat ujung papan
lift, back = at('derit papan', len([t for t, _ in m.of('derit papan') if t < face])), at('injak', len([t for t, _ in m.of('injak') if t < shot['hormat'][0]]))
for i, (t, _) in enumerate([q for q in m.of('kain') if q[0] < face]):
    m.put('efek', t + 3, edge(rec('struggle_on_plank', *scuff[i % 4]), 0.01, 0.1), 1.5)

#: Di atas awan hanya angin tinggi. Begitu kameranya tembus, lembahnya naik: sungai, air terjun, lalu orang-orangnya.
m.bed('suasana', 'wind_above_clouds', [[0, 0], [10, 0.62], [92, 0.5], [118, 0.62], [150, 0.3], [214, 0]], start=1.0)
#: Sungai dan air terjun: penuh di gambar lebar, menipis saat hanya ada jari dan napasnya.
hands, near = face + 150, shot['jari'][0]
m.bed('suasana', 'river_falls_loop', [[0, 0], [110, 0], [136, 0.12], [200, 0.36], [262, 0.42], [lean - 30, 0.4], [lean - 4, 0.5], [lean + 40, 0.42], [hands - 40, 0.4], [hands + 10, 0.2], [face + 268, 0.2], [face + 318, 0.36], [shot['hormat'][0], 0.38], [lift + 6, 0.38], [back + 8, 0.19], [back + 34, 0.19], [back + 52, 0.38], [shot['koin'][0], 0.38], [shot['koin'][0] + 60, 0.3], [shot['diam'][0], 0.32], [near, 0.18], [near + 24, 0.2], [near + 50, 0.34], [near + 124, 0.34], [near + 138, 0.18], [near + 172, 0.18], [near + 200, 0.32], [end, 0.16]])
m.birds(0.03, lambda t: 170 < t < push[1] - 60 or face < t < face + 130 or shot['hormat'][0] < t < lift - 40 or shot['koin'][0] < t < shot['koin'][0] + 40)

#: Napas Jack, sedekat kameranya.
m.bed('efek', 'scared_breathing', [[lean + 8, 0], [lean + 16, 0.9], [lean + 60, 0.8], [lean + 78, 0.35], [face - 4, 0.35], [face, 0.95], [face + 118, 0.85], [face + 150, 0.45], [face + 262, 0.45], [face + 280, 0]])
m.bed('efek', 'scared_breathing', [[back + 3, 0], [back + 9, 1.8], [back + 34, 1.6], [back + 52, 0.6], [back + 76, 0]], start=2.0)
m.bed('efek', 'scared_breathing_slow', [[shot['diam'][0] - 1, 0], [shot['diam'][0], 0.95], [shot['diam'][1], 0.85], [near + 24, 0.45], [near + 34, 0]], start=0.1)
m.bed('efek', 'scared_breathing', [[near + 126, 0], [near + 134, 0.5], [near + 172, 0.5], [near + 184, 0]], start=3.0)
#: Tali di lehernya berderit tiap ia bergerak.
for i, t in enumerate((lean + 26, lean + 64, face + 22, face + 132, face + 248, face + 560, face + 836, face + 1064)):
    m.put('efek', t, rec('rope_creaks', *((0.1, 1.1), (1.35, 2.75))[i % 2]), 0.26, 0.15)

#: Cello yang nanti ikut Jack memohon sudah terdengar di atas awan, dan putus begitu sersannya membentak. Musiknya baru masuk di
#: muka Jack, berhenti mendadak bersama papan itu, kembali saat kapten melangkah lagi, memuncak saat kameranya sampai di koin, dan
#: yang tersisa di atas koin itu satu nada yang menggantung.
coin = near + 252
sync = lambda t: t / 24 + 48.0 - coin / 24
shout = next(t for t, name, who, gain in m.plan['voices'] if name == 's_jalan')
begin = max(face, coin - 47.9 * 24)
m.music([(6, shout - 2, 'begging_cello', 0, [[6, 0.3], [90, 0.42], [130, 0.42], [shout - 30, 0.3]], 0.3, 1.0),
         (begin, lift, 'dawn_dread', sync(begin), [[begin, 0.24], [face + 90, 0.34], [lift, 0.5]], 1.4, 0.1),
         (back + 48, coin, 'dawn_dread', sync(back + 48), [[back + 48, 0.22], [shot['koin'][0], 0.34], [shot['diam'][0], 0.4], [near + 170, 0.5], [coin, 0.8]], 2.2, 0.35),
         (coin - 6, end, 'dawn_dread', 50.9, 1.5, 0.3, 0.04)])
m.finish(-17.0)
