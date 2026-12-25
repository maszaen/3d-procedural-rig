"""Kunci · suara film ini: siapa sekeras apa, musik tiap adegan, dan bunyi yang hanya ada di sini. Mesinnya scripts/suara/campur.py.

    npm run suara -- jack_benny/kunci projects/jack_benny/media/the-key.mp3
"""
import numpy as np

from campur import Mix, rec

m = Mix(loud={'penjual': -4.5, 'walt': 0.5, 'clara': -0.5, 'billy': 0.5})
m.voices()


def snore(t, i, gain):
    """Dengkur Walt: jelas hanya selama ia terlihat, selebihnya jauh di belakang. Berhenti saat ia terjaga."""
    if any(m.book[n]['who'] == 'walt' and a - 30 < t + 40 and t < b + 26 for a, b, n in m.said):
        return
    side, deep = m.spot('walt', t + 20)
    near = deep > 0.4 and abs(side) < 1.1
    m.put('efek', t, rec('old_man_snore'), 0.20 * min(1.0, 4.5 / max(3.0, deep)) if near else 0.05, np.clip(side, -1, 1) * 0.5 if near else 0.25)


#: Di adegan ini yang mendarat telur, di adegan lain pai atau tomat.
EGGS = {'kocok', 'kena moe', 'kena rosa', 'kena billy', 'senapan'}
m.effects(own={'dengkur': snore}, mouths={'kikik': 'w_kikik', 'cekikik': 'c_kikik', 'nyam': 'b_nyam'}, more={
    'plok': (0.85, lambda i, s: rec('egg_splat' if s in EGGS else 'pie_splat', semi=(i * 5 % 7 - 3) * 0.7)),
    'tepuk': (0.72, lambda i, s: rec('cheek_slap', semi=-5 if s == 'semua korban' else 0)),
})
# Kunci di udara: siulnya berhenti tepat saat kunci tertangkap.
m.whistle('peluit naik', 'slide_whistle_up', (5437, 9384), 0.5, 0.06)
m.whistle('peluit turun', 'slide_whistle_down', (5451, 9417), 0.55, 0.04)
# Pura-pura tidak tahu.
for t, g in m.of('siul moe'):
    m.put('efek', t, rec('innocent_whistling', 0.8, 2.3, 2), 0.3 * g, 0.4)
for t, g in m.of('siul ramai'):
    m.put('efek', t, rec('innocent_whistling'), 0.5 * g, -0.1)
m.rolls()
for t in (4286, 4374):
    m.put('efek', t, rec('dizzy_birds'), 0.3, -0.2)
m.loops()

#: Pasar menahan napas saat gerombolan datang, kembali ramai sesudahnya.
CALM = [[0, 0.5], [20, 0.34], [150, 0.3], [2400, 0.3], [4211, 0.3], [4238, 0.12], [4330, 0.26], [5453, 0.26], [5470, 0.1], [5660, 0.12], [5700, 0.3], [7700, 0.32], [7728, 0.03], [8180, 0.03], [8260, 0.3], [8600, 0.3], [8620, 0.1], [9040, 0.1], [9130, 0.3], [9600, 0.26], [9840, 0.2], [10030, 0.12], [10180, 0.26], [10650, 0.3], [10680, 0.08], [10900, 0.08], [10950, 0.3], [m.frames, 0.34]]
m.bed('suasana', 'market_crowd_loop', CALM)
m.birds(0.035, lambda t: not 7700 < t < 8200)

#: Judul, puncak, dan penutup lebih lantang.
m.music([
    (0, 604, 'market_morning', 0.0, [[0, 1.9], [112, 1.9], [138, 1.0]], 0.02, 0.5),
    (742, 1120, 'sneaky_plan', 0.0, 0.95, 0.3, 0.6), (1187, 1486, 'rubber_tension', 0.0, 1.0, 0.4, 0.06),
    (1622, 1704, 'sneaky_plan', 34.0, 0.8, 0.4, 0.06), (1842, 1943, 'rubber_tension', 24.0, 0.95, 0.15, 0.05),
    (2184, 2459, 'sneaky_plan', 18.0, 0.95, 0.3, 0.05), (2486, 2572, 'rubber_tension', 28.0, 0.75, 0.2, 0.08), (2642, 2736, 'sneaky_plan', 56.0, 0.9, 0.15, 0.05),
    (2850, 2968, 'market_morning', 16.0, 0.9, 0.15, 0.6), (3028, 3074, 'sneaky_plan', 14.0, 0.75, 0.25, 0.05), (3172, 3374, 'silly_romance', 0.3, 1.1, 0.3, 0.05), (3462, 3550, 'silly_romance', 20.0, 1.0, 0.25, 0.05),
    (3629, 3696, 'sneaky_plan', 38.0, 0.8, 0.3, 0.08), (3798, 4212, 'rubber_tension', 17.0, 0.95, 0.15, 0.05),
    (4480, 4596, 'cozy_relief', 0.4, 0.8, 0.5, 0.8), (4614, 4720, 'sneaky_plan', 7.0, 0.8, 0.3, 0.1), (4850, 5061, 'sneaky_plan', 60.0, 0.95, 0.25, 0.05), (5156, 5404, 'sneaky_plan', 30.0, 0.85, 0.5, 0.06),
    (5700, 6031, 'wild_chase', 4.0, 0.95, 0.06, 0.06), (6098, 6604, 'egg_battle', 0.2, 1.1, 0.1, 0.06), (6681, 6775, 'rubber_tension', 26.0, 0.95, 0.2, 0.05),
    (6936, 7176, 'freedom_parade', 2.2, 1.0, 0.05, 0.7), (7186, 7346, 'sneaky_plan', 72.0, 0.8, 0.3, 0.05), (7428, 7727, 'freedom_parade', 20.0, [[7428, 1.1], [7630, 1.1], [7650, 1.5]], 0.1, 0.05), (7734, 8112, 'angry_mob', 0.2, 1.0, 0.6, 0.06),
    (8222, 8572, 'wild_chase', 0.4, 1.3, 0.04, 0.05), (8622, 8712, 'angry_mob', 10.0, 0.8, 0.3, 0.4), (8762, 8904, 'cozy_relief', 0.4, 0.9, 0.4, 0.05), (8944, 9096, 'wild_chase', 60.0, 1.25, 0.05, 0.05),
    (9206, 9338, 'market_morning', 32.0, 0.95, 0.1, 0.06), (9634, 9838, 'egg_battle', 20.0, 1.4, 0.06, 0.06),
    (10148, 10226, 'cozy_relief', 0.4, 0.85, 0.4, 0.4), (10300, 10652, 'cozy_relief', 7.6, 0.95, 0.5, 0.05), (10662, 10846, 'rubber_tension', 0.4, 0.7, 0.5, 0.06),
    (10940, 11188, 'wild_chase', 26.0, 1.0, 0.04, 0.35), (11210, 11272, 'rubber_tension', 26.0, 0.7, 0.3, 0.05), (11340, m.frames, 'market_morning', -1, [[11340, 1.0], [11414, 1.0], [11432, 1.7]], 0.3, 0.2),
])
m.finish()
