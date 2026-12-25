"""Jembatan · suara adegan ini. Mesinnya scripts/suara/campur.py.

    npm run suara -- the_last_bloom/jembatan projects/the_last_bloom/media/jembatan.mp3
"""
from campur import Mix, rec

m = Mix(loud={'kapten': 1.5}, ride=0.7)
m.voices()
m.effects()

shot = {n: (a, a + d) for n, a, d in m.plan['shots']}
lift = m.of('derit papan')[0][0]                       # papannya terangkat
back = m.of('injak')[0][0]                             # dan kembali
face, end = shot['jack'][0], m.frames

#: Sungai dan air terjun: penuh di gambar lebar, menipis saat hanya ada jari dan napasnya.
hands, near = shot['jack'][0] + 150, shot['jari'][0]
m.bed('suasana', 'river_falls_loop', [[0, 0.42], [hands - 40, 0.4], [hands + 10, 0.2], [shot['jack'][0] + 268, 0.2], [shot['jack'][0] + 318, 0.36], [shot['hormat'][0], 0.38], [lift + 6, 0.38], [back + 8, 0.19], [back + 34, 0.19], [back + 52, 0.38], [shot['koin'][0], 0.38], [shot['koin'][0] + 60, 0.3], [shot['diam'][0], 0.32], [near, 0.18], [near + 24, 0.2], [near + 50, 0.34], [near + 124, 0.34], [near + 138, 0.18], [near + 172, 0.18], [near + 200, 0.32], [end, 0.16]])
m.birds(0.03, lambda t: t < 130 or shot['hormat'][0] < t < lift - 40 or shot['koin'][0] < t < shot['koin'][0] + 40)

#: Napas Jack, sedekat kameranya.
m.bed('efek', 'scared_breathing', [[face, 0.95], [118, 0.85], [150, 0.45], [262, 0.45], [280, 0]])
m.bed('efek', 'scared_breathing', [[back + 3, 0], [back + 9, 1.8], [back + 34, 1.6], [back + 52, 0.6], [back + 76, 0]], start=2.0)
m.bed('efek', 'scared_breathing_slow', [[shot['diam'][0] - 1, 0], [shot['diam'][0], 0.95], [shot['diam'][1], 0.85], [near + 24, 0.45], [near + 34, 0]], start=0.1)
m.bed('efek', 'scared_breathing', [[near + 126, 0], [near + 134, 0.5], [near + 172, 0.5], [near + 184, 0]], start=3.0)
#: Tali di lehernya berderit tiap ia bergerak.
for t in (22, 132, 248, 560, 836, 1064):
    m.put('efek', t, rec('rope_creaks', *((0.1, 1.1), (1.35, 2.75))[t // 4 % 2]), 0.26, 0.15)

#: Musiknya berhenti mendadak bersama papan itu, kembali saat kapten melangkah lagi, memuncak saat kameranya sampai di koin, dan
#: yang tersisa di atas koin itu satu nada yang menggantung.
coin = near + 252
sync = lambda t: t / 24 + 48.0 - coin / 24
m.music([(0, lift, 'dawn_dread', sync(0), [[0, 0.22], [90, 0.34], [lift, 0.5]], 1.4, 0.1),
         (back + 48, coin, 'dawn_dread', sync(back + 48), [[back + 48, 0.22], [shot['koin'][0], 0.34], [shot['diam'][0], 0.4], [near + 170, 0.5], [coin, 0.8]], 2.2, 0.35),
         (coin - 6, end, 'dawn_dread', 50.9, 1.5, 0.3, 0.04)])
m.finish(-17.0)
