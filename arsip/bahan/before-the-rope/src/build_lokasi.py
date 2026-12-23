"""Lembar referensi lokasi Before the Rope (Draf 04.3).
Pakai: python build_lokasi.py <folder scratch loc>   → ../lokasi/img/*.jpg + ../lokasi/referensi-lokasi.html
Screenshot diambil dari peta Wild West (render headless, siang hari, tanpa aktor)."""
import sys, os, json, glob, html
from PIL import Image, ImageDraw, ImageFont

SRC = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'lokasi'))
IMG = os.path.join(OUT, 'img')
os.makedirs(IMG, exist_ok=True)
KARST_DOCS = os.path.normpath(os.path.join(HERE, '..', '..', 'karst-timur'))

ORDER = ['out_b4', 'out_b3', 'out_b2', 'out_b1', 'out_top']
CAMS = {}
for jf in ['top.json', 'b1.json', 'b2.json', 'b3.json', 'b4.json']:
    p = os.path.join(SRC, jf)
    if os.path.exists(p):
        for s in json.load(open(p)):
            if 'name' in s:
                CAMS[s['name']] = s


def find(name):
    if name.startswith('doc:'):
        return os.path.join(KARST_DOCS, name[4:] + '.jpg')
    for d in ORDER:
        p = os.path.join(SRC, d, name + '.jpg')
        if os.path.exists(p):
            return p
    raise SystemExit('tidak ada gambar: ' + name)


try:
    FONT = ImageFont.truetype('arialbd.ttf', 15)
    FONT_S = ImageFont.truetype('arialbd.ttf', 13)
except Exception:
    FONT = FONT_S = ImageFont.load_default()


def annotate(src_name, out_name, frame, labels, font=None):
    """frame = (x0, z0, ppm); labels = [(teks, x, z)]"""
    im = Image.open(find(src_name)).convert('RGB')
    d = ImageDraw.Draw(im)
    x0, z0, ppm = frame
    f = font or FONT
    for i, lab in enumerate(labels, 1):
        t, x, z = lab[:3]
        side = lab[3] if len(lab) > 3 else 'R'
        px, py = (x - x0) * ppm, (z - z0) * ppm
        r = 6
        d.ellipse([px - r, py - r, px + r, py + r], fill=(220, 30, 30), outline='white', width=2)
        tw = d.textlength(t, font=f)
        bx, by = px + 9, py - 10
        if side == 'L' or bx + tw + 8 > im.width:
            bx = px - 9 - tw - 8
        d.rectangle([bx, by, bx + tw + 8, by + 20], fill=(255, 255, 255))
        d.text((bx + 4, by + 2), t, fill=(20, 20, 20), font=f)
    im.save(os.path.join(IMG, out_name + '.jpg'), quality=86)
    return out_name


def copy(name):
    out = name.replace('doc:', 'karstdoc_')
    dst = os.path.join(IMG, out + '.jpg')
    im = Image.open(find(name)).convert('RGB')
    if im.width > 1600:
        im = im.resize((1600, round(im.height * 1600 / im.width)))
    im.save(dst, quality=84)
    return out


def cam_text(name):
    s = CAMS.get(name)
    if not s:
        return 'Foto referensi dari docs/karst-timur.' if name.startswith('doc:') else ''
    if 'top' in s:
        t = s['top']
        return f"Tampak atas ortografik · x {t['x0']}…{t['x1']}, z {t['z0']}…{t['z1']} · atas gambar = −z (utara)"
    p, l = s['pos'], s['look']
    if s.get('abs'):
        pt = f"({p[0]:g}, y {p[1]:g}, {p[2]:g})"
        lt = f"({l[0]:.0f}, y {l[1]:.0f}, {l[2]:.0f})"
    else:
        pt = f"({p[0]:g}, {p[2]:g}) tinggi {p[1]:g} m"
        lt = f"({l[0]:g}, {l[2]:g})"
    ex = ' · exposure dinaikkan' if s.get('exposure') else ''
    return f"Kamera {pt} → melihat {lt} · {s.get('focal', 24)} mm{ex}"


# ───────── peta berlabel ─────────
MAPS = [
    annotate('top_world', 'peta_00_dunia', (-900, -800, 0.6), [
        ('Kota Copper Valley', 10, -5), ('Peternakan Hale', -112, 0, 'L'), ('Tambang + Silver Cut', 55, -140),
        ('Gua kecil', -56, -130, 'L'), ('Air Terjun Cedar', -59, -268),
        ('Benteng Redrock', 219, -90), ('Mulut Gua Karst', 452, 182),
        ('Willow Bend', 0, 206), ('Granite City', -212, 900), ('Port Belle Rive', 1000, -50)], FONT_S),
    annotate('T_town', 'peta_01_kota', (-60, -92, 6), [
        ('Plaza', 0, -29), ('Balai Kota (jam)', 12, -33), ('Pos Pemadam', -12, -29, 'L'), ('Taman', -45, -82),
        ('Kantor Sheriff', 38, -14), ('Saloon', -12.5, 13), ('Rumah Miller', -14.8, -51), ('Gereja', 0, -84),
        ('Stasiun DUST CREEK', 75, 0), ('Gudang FREIGHT', 75, -19), ('Menara air', 81.5, -38),
        ('Union Market', 40, -74), ('STABLES + COACH OFFICE (fasad)', 43, 12), ('Perlintasan rel', 85, 24)], FONT_S),
    annotate('top_south', 'peta_02_utara_kota', (-120, -320, 3), [
        ('Gua kecil', -56, -130), ('Tambang Tua', 45, -144), ('Silver Cut (muat bijih)', 80, -130),
        ('Tikungan rel', 119, -223), ('Terowongan Redrock', 205, -265), ('Air Terjun Cedar', -78, -285),
        ('Benteng Redrock', 219, -90), ('Sungai kecil', -78, -200)], FONT_S),
    annotate('top_station', 'peta_03_stasiun', (30, -70, 8), [
        ('Stasiun', 75, 0), ('Gudang FREIGHT', 75, -19), ('Menara air', 81.5, -38), ('Rel utama x 85.2', 86, 15),
        ('Rumah sisi rel (asrama?)', 74, -52), ('Menara air kecil', 52, -28)], FONT_S),
]

S = lambda *n: list(n)
SCENES = [
    dict(id='L1', title='Bukit air, rel, tangki air, panggung pompa, gerbong', scenes='Adegan 1, 19, dan bagian panggung pompa di Adegan 14',
         place='Kandidat utama: Silver Cut · muat bijih (74, −129), rel di utara kota. Rel terus melengkung ke timur laut lewat lembah berhutan (tikungan 119, −223) sampai Terowongan Redrock.',
         ada=['Rel melengkung, platform muat kayu, rambu, tiang telegraf', 'Bukit rendah berhutan dan tebing gunung di latar', 'Kereta Copper Valley (lokomotif, tender, gerbong datar, coach, dining, sleeper, parlor); interior gerbong makan ada'],
         belum=['Tangki air kayu di sisi rel (bentuk acuan: menara air di utara stasiun)', 'Panggung pompa berperancah setinggi punggung bukit + jalan setapak pendek ke lereng', 'Tangga panjang yang menempel di perancah, semak lebat di kakinya', 'Punggung bukit tempat Billy menunggu dengan tiga kuda (medan di Silver Cut datar)', 'Gerbong barang berharga dengan pintu geser, papan tugas, enam kantong uang'],
         note='Naskah meminta crane turun dari udara ke punggung bukit. Di Silver Cut medan datar, jadi bukit harus dibangun atau adegan digeser ke tikungan rel yang berada di lembah.',
         imgs=S('A_silvercut', 'T_silvercut_mine', 's01_silver_from_hill', 's01_silver_platform', 's01_silver_rail', 'A_railbend', 's01_railbend_on_track', 's18_watertower', 's01_train_side', 's01_train_car_a')),
    dict(id='L2', title='Peternakan Hale', scenes='Adegan 2 dan 21',
         place='Peternakan di barat sungai kecil (x −146…−84, z −32…26). Satu-satunya jalan masuk: gerbang RANCH di jembatan sungai (−83.8, 0).',
         ada=['Rumah peternak (−104, −12), lumbung merah STABLES dengan interior (−126, −2)', 'Gerbang RANCH, pagar keliling, corral, ladang, kincir angin, kandang ayam', 'Kota terlihat di cakrawala timur dari depan lumbung'],
         belum=['Kawanan sapi dan dua tali tuntun', 'Keran air dan ember (Adegan 2)', 'Meja tulis di lumbung, paku untuk topi Billy (Adegan 21)'],
         note='Kota ada di timur. Matahari senja ada di barat. Kalau kamera menghadap kota, Nora diterangi dari depan, bukan backlight. Backlight golden hour butuh kamera menghadap barat, ke lumbung dan gunung.',
         imgs=S('A_ranch', 'T_ranch', 's02_gate', 's02_barn_front', 's02_corral', 's02_barn_to_town')),
    dict(id='L3', title='Plaza, tiang gantungan, jam', scenes='Adegan 3, 16, 17, 20',
         place='Plaza air mancur (0, −29) di belakang deretan toko utara Main Street. Balai Kota berjam di sisi timur (12, −29), Pos Pemadam di barat, jalan lurus ke gereja (0, −84).',
         ada=['Plaza, air mancur, tiang bendera, lampu jalan', 'Balai Kota dengan jam di pediment', 'Gereja di ujung jalan'],
         belum=['Tiang gantungan dari papan', 'Jam di gereja (gereja tidak punya jam; jam hanya di Balai Kota)', 'Kerumunan dan lentera tambahan'],
         note='Kantor sheriff ada di Main Street (38, −14), sekitar 35–40 m dari plaza dan terhalang deretan toko. Dari pintu atau jendela kantor, plaza tidak terlihat, dan dinding belakangnya bata polos. Ini memengaruhi Adegan 3 (tiang gantungan di belakang Jack), Adegan 4 (Henry menunjuk tali lewat jendela), dan Adegan 16. Perlu keputusan: pindahkan tiang gantungan ke Main Street di depan kantor, atau bangun kantor marshal yang menghadap plaza.',
         imgs=S('A_plaza', 's03_plaza_eye', 's03_townhall_clock', 's17_plaza_to_church', 's17_church', 's03_sheriff_back_to_plaza')),
    dict(id='L4', title='Kantor marshal dan sel', scenes='Adegan 3 (pintu), 4, 11, 12, 13, 21',
         place='SHERIFF di deretan utara Main Street, x 34.1…42.1, z −8.4…−19.4 (lebar 8 m, dalam 11 m), dua lantai. Jeruji sel ±6.7 m dari pintu depan.',
         ada=['Meja dengan lampu minyak dan borgol, dua kursi, rak senapan, poster buronan, peta', 'Kompor, rak buku, gantungan mantel, bangku', 'Dua sel berjeruji dengan pintu, dipan, dan ember; tangga ke lantai 2'],
         belum=['Pintu belakang (Adegan 11 didobrak, Adegan 13 Henry keluar lewat sini); dinding belakang polos', 'Jendela sel untuk cahaya bulan (Adegan 12)', 'Palang pintu, lemari arsip, papan bukti, kerai jendela'],
         note='',
         imgs=S('s03_sheriff_front', 's04_office_from_door', 's04_desk', 's04_cells', 's04_cell_inside_out', 's03_sheriff_rear')),
    dict(id='L5', title='Halaman rel dan asrama pekerja', scenes='Adegan 5, sebagian 20',
         place='Sekitar stasiun: gudang FREIGHT (75, −19), deretan rumah kayu di sisi rel (x 70–78, z −65…−30), Union Market (40, −74).',
         ada=['Gudang FREIGHT dengan dermaga muat (eksterior saja)', 'Deretan rumah kayu berpagar di sisi rel yang bisa jadi asrama regu barat (eksterior saja)', 'Kereta terparkir dan rel cabang'],
         belum=['Tumpukan barang dari tangki air dan lima kotak makan merah', 'Interior asrama (dipan, paku, kartu)'],
         note='',
         imgs=S('A_station', 'peta_03_stasiun', 's05_freight', 's05_yard_houses', 's05_union_market')),
    dict(id='L6', title='Rumah Miller (kamar Murphy, dapur)', scenes='Adegan 5 dan 6',
         place='Rumah keluarga (−14.8, −51) di Oak Avenue. Satu-satunya rumah dengan interior.',
         ada=['Ruang tamu dengan sofa merah dan perapian', 'Dapur, kamar tidur bersekat, pojok belajar', 'Teras dan pagar kayu putih'],
         belum=['Meja setrika, kotak jahit, kursi untuk anak', 'Kamar Murphy terpisah (bisa memakai kamar tidur)'],
         note='Rumah ini di Oak Avenue, sedangkan saloon di Main Street. Dari jendelanya, Frank yang menyeret koper di depan saloon tidak terlihat (akhir Adegan 6). Shot itu perlu dipindah ke jalan.',
         imgs=S('A_house', 's06_house_ext', 's06_house_in1', 's06_house_in2', 's06_house_in3')),
    dict(id='L7', title='Saloon, Main Street, kereta pos', scenes='Adegan 6 (akhir), 7, 8 (awal)',
         place='SALOON di deretan selatan Main Street, x −18.5…−6.5, z 8.4…17.4, dua lantai. COACH OFFICE (fasad) di samping STABLES, x ±36–42.',
         ada=['Bar panjang, rak botol, cermin bar, kursi tinggi, meja bundar, karpet, tangga ke lantai 2', 'Main Street lengkap dengan boardwalk, lampu, gerobak', 'Fasad COACH OFFICE untuk kereta pos'],
         belum=['Lonceng makan di atas bar', 'Papan keberangkatan kereta pos dan kereta posnya', 'Koper Frank, baju anak-anak'],
         note='',
         imgs=S('A_mainst', 's07_mainst_eye', 's07_mainst_saloon', 's07_saloon_door', 's07_saloon_back', 's07_coach_office')),
    dict(id='L8', title='Istal Gus', scenes='Adegan 8',
         place='Interior istal hanya ada di lumbung peternakan (−126, −2). STABLES di Main Street (42.3…48.3) hanya fasad 6 m tanpa ruang dalam.',
         ada=['Lorong tengah berjerami, 4 bilik, ruang pelana, loteng, lentera gantung (lumbung peternakan)'],
         belum=['Interior istal di kota', 'Buku sewa, foto pekerja di depan papan REDROCK MINE'],
         note='Lumbung yang sama sudah dipakai sebagai lumbung keluarga Hale (Adegan 2, 21). Kalau istal Gus juga di sana, penonton akan mengira itu tempat yang sama. Opsi: bangun interior di balik fasad STABLES Main Street (sejalan dengan kuda belang yang pulang ke kota), atau dressing ulang lumbung.',
         imgs=S('s08_stables_facade', 's08_barn_aisle', 's08_barn_out')),
    dict(id='L9', title='Lereng tambang Redrock dan rumah mesin', scenes='Adegan 9 dan 10',
         place='Tambang Tua (45, −144), sekitar 30 m di barat Silver Cut. Berdiri di dataran datar.',
         ada=['Gundukan batu dengan portal kayu MINE', 'Terowongan pendek dengan rel lori, lori bijih, papan bahaya', 'Gubuk penambang, tumpukan bijih, tong air'],
         belum=['Lereng dan jalan atas, amblesan dengan debu putih, jurang', 'Rumah mesin (hoist house) yang lantainya miring lalu runtuh', 'Papan merah REDROCK MINE, bukit kapur putih', 'Persimpangan dengan tiang penunjuk, halaman pemuatan, tangga pendek'],
         note='Nama "Redrock" di peta sudah dipakai untuk benteng, ngarai, dan jembatan besar di timur (mesa merah). Tambang ini ada di utara. Pertimbangkan nama tambang lain supaya penonton tidak bingung.',
         imgs=S('A_mine', 's09_mine_portal', 's09_mine_shack', 's10_mine_inside')),
    dict(id='L10', title='Stasiun, gudang bagasi, hotel stasiun', scenes='Adegan 4 (hotel disebut), 13',
         place='Stasiun DUST CREEK (72, 0) menghadap barat. Sayap TICKETS dan BAGGAGE mengapit selasar tembus ke peron. Bangunan PARCELS di sebelahnya.',
         ada=['Bangunan stasiun dengan papan TICKETS dan BAGGAGE, selasar ke peron', 'Peron kayu dengan kereta bagasi dan koper, jam peron, lampu'],
         belum=['Interior gudang bagasi (sayap BAGGAGE hanya fasad)', 'Peti 17, papan pengumuman berkaca, lembar tugas Jack', 'Hotel di dekat stasiun (Grand Hotel ada di Main Street, x 6.5…18.5)'],
         note='',
         imgs=S('s13_station_front', 's13_baggage_a', 's13_baggage_b', 's13_platform_north')),
    dict(id='L11', title='Gua sungai', scenes='Adegan 14 dan 15',
         place='Karst Timur: mulut gua (452, y −218, 182) di lembah timur Willow Bend. Lorong Senja → Aula Pilar → Sungai Bawah Tanah → Tebing Air Terjun → Simpang Tiga. Alternatif dekat kota: gua kecil (−56, −130) di tepi sungai kecil.',
         ada=['Mulut gua selebar 64 m, sungai bawah tanah dengan teras kering', 'Air terjun di patahan batu, percabangan Simpang Tiga (cocok dengan sketsa dua cabang Cole)', 'Danau Pucat, Danau Cermin, pilar kalsit', 'Gua kecil 6×9 m dekat kota, Air Terjun Cedar di hulu sungai kecil'],
         belum=['Jembatan kayu tua di atas arus deras (Adegan 15)', 'Tirai air yang bisa dilewati, tali tambat di batu', 'Celah langit-langit dengan cahaya bulan ke enam kantong', 'Batu berbentuk gigi, saluran keluar dangkal di hilir'],
         note='Mulut karst ±500 m dari kota dan 218 m di bawah permukaan kota, lewat Willow Bend. Ini mendukung logika naskah (pencarian makan waktu 01.00–04.40), tapi perjalanan Nora dari kota ke gua perlu ditunjukkan. Foto dalam gua gelap karena cahayanya memang redup; versi "terang" dinaikkan exposure-nya.',
         imgs=S('s14k_mouth_aerial', 's14k_mouth_exterior', 'doc:entrance', 'doc:river', 'doc:fall', 'doc:simpang', 'doc:pool', 'doc:danau',
                's14k_650_Sungai_Bawah_Tanah_terang_-70', 's14k_838_Tebing_Air_Terjun_terang_-70', 's14k_922_Simpang_Tiga_terang_+0', 's14k_416_Aula_Pilar',
                'A_cave_small', 's14_cave_small_out', 's14_cave_small_in', 's14_creek_by_cave', 's14_cedarfalls_eye')),
    dict(id='L12', title='Jalan lembah, kawanan sapi, persimpangan', scenes='Adegan 16',
         place='Jalan Redrock (z 22.5): dari Benteng Redrock lewat ngarai, Jembatan Besar Redrock (dek x 134–178), perlintasan rel (85, 22.5), lalu Jalan Tepi Danau ke kota.',
         ada=['Ngarai bertebing merah, jembatan besar berangka baja, jalan gurun', 'Perlintasan rel dekat stasiun: stasiun di utara jalan, kota di barat; titik paling masuk akal untuk cabang "kiri ke stasiun, kanan ke plaza"', 'Jalan Tepi Danau di belakang deretan toko selatan'],
         belum=['Kawanan sapi Fort Redrock dan penggiringnya', 'Pagar kayu sejajar jalan sampai titik cabang', 'Turunan panjang (jalan ini datar; hanya tanjakan jembatan)'],
         note='Kereta yang terparkir di stasiun sekarang melintang di perlintasan rel. Untuk adegan ini kereta harus maju atau perlintasannya kosong.',
         imgs=S('A_fort', 's16_canyon', 's16_valley_road', 's16_redbridge', 'A_crossing', 's16_crossing_eye', 's16_lakeside_road')),
    dict(id='L13', title='Peron, menara air, pagar tambatan', scenes='Adegan 17, 18, 20',
         place='Peron di sisi rel x ±80–84. Menara air kayu di utara peron (81.5, −38), ±40 m dari bangunan stasiun.',
         ada=['Peron kayu panjang, bangku, kereta bagasi dengan koper, lampu', 'Kereta Copper Valley terparkir, lokomotif di utara', 'Menara air di depan lokomotif: cocok dengan "kereta berhenti sekali lagi di depan menara air"'],
         belum=['Pagar tambatan di stasiun', 'Troli porter, kanopi peron', 'Kereta dokter (bisa memakai gerobak yang ada)'],
         note='',
         imgs=S('s13_platform_north', 's18_watertower', 's01_train_side', 'A_station')),
]

# ───────── HTML ─────────
def esc(t):
    return html.escape(t)

css = """
@page { size: A4 landscape; margin: 11mm 12mm; }
body { font-family: 'Segoe UI', Arial, sans-serif; color: #1d1d1f; font-size: 10.5pt; margin: 0; }
h1 { font-size: 22pt; margin: 0 0 4px; letter-spacing: .5px; }
h2 { font-size: 15pt; margin: 0 0 2px; }
.sub { color: #6e6e73; font-size: 10pt; margin-bottom: 10px; }
.sec { page-break-before: always; }
.cols { display: flex; gap: 16px; margin: 8px 0 10px; }
.box { flex: 1; border-radius: 8px; padding: 8px 12px; }
.ada { background: #e9f6ec; } .belum { background: #fdecea; } .note { background: #fff6e0; border-radius: 8px; padding: 8px 12px; margin-bottom: 10px; }
.box b, .note b { display: block; margin-bottom: 3px; font-size: 9.5pt; letter-spacing: .4px; text-transform: uppercase; }
ul { margin: 0; padding-left: 16px; } li { margin: 1px 0; }
.grid { display: flex; flex-wrap: wrap; gap: 10px; }
figure { margin: 0; width: calc(50% - 5px); break-inside: avoid; page-break-inside: avoid; }
figure img { width: 100%; display: block; border-radius: 4px; }
figcaption { font-size: 8.5pt; color: #3a3a3c; margin-top: 2px; }
figcaption span { color: #86868b; }
.map figure { width: 100%; } .map img { max-height: 165mm; width: auto; max-width: 100%; }
table { border-collapse: collapse; width: 100%; font-size: 9.5pt; }
td, th { border-bottom: 1px solid #d2d2d7; padding: 4px 6px; text-align: left; vertical-align: top; }
th { background: #f5f5f7; }
"""
parts = [f"<!DOCTYPE html><html lang='id'><head><meta charset='utf-8'><title>Before the Rope · Referensi Lokasi</title><style>{css}</style></head><body>"]
parts.append("<h1>BEFORE THE ROPE · Referensi Lokasi</h1><div class='sub'>Draf 04.3 · peta Wild West (Rigmo Max) · screenshot siang hari tanpa aktor, rasio 2.39:1 · koordinat dalam meter (x ke timur, z ke selatan; atas peta = utara = −z)</div>")
parts.append("<p>Setiap lokasi naskah dipetakan ke tempat yang sudah ada di peta. Kotak hijau berisi yang sudah ada; kotak merah berisi yang belum ada dan perlu dibangun sebelum syuting. Di bawah setiap foto tertulis posisi kamera, titik yang dilihat, dan lensa, supaya shot bisa diulang di editor.</p>")
parts.append("<table><tr><th>Lokasi</th><th>Adegan</th><th>Tempat di peta</th><th>Perlu dibangun</th></tr>")
for s in SCENES:
    parts.append(f"<tr><td><b>{s['id']}</b> {esc(s['title'])}</td><td>{esc(s['scenes'])}</td><td>{esc(s['place'].split('. ')[0])}</td><td>{len(s['belum'])} item</td></tr>")
parts.append("</table>")
for m, cap in zip(MAPS, ['Seluruh dunia Wild West', 'Kota Copper Valley', 'Utara kota: tambang, Silver Cut, rel, gua kecil', 'Stasiun dan halaman rel']):
    parts.append(f"<div class='sec map'><h2>Peta · {cap}</h2><div class='grid'><figure><img src='img/{m}.jpg'></figure></div></div>")
for s in SCENES:
    parts.append(f"<div class='sec'><h2>{s['id']} · {esc(s['title'])}</h2><div class='sub'>{esc(s['scenes'])}</div><div>{esc(s['place'])}</div>")
    parts.append("<div class='cols'><div class='box ada'><b>Sudah ada</b><ul>" + ''.join(f"<li>{esc(a)}</li>" for a in s['ada']) + "</ul></div>")
    parts.append("<div class='box belum'><b>Belum ada</b><ul>" + ''.join(f"<li>{esc(a)}</li>" for a in s['belum']) + "</ul></div></div>")
    if s['note']:
        parts.append(f"<div class='note'><b>Catatan untuk kamera dan naskah</b>{esc(s['note'])}</div>")
    parts.append("<div class='grid'>")
    for n in s['imgs']:
        out = n if n.startswith('peta_') else copy(n)
        label = out.replace('_', ' ')
        parts.append(f"<figure><img src='img/{out}.jpg'><figcaption><b>{esc(label)}</b><br><span>{esc(cam_text(n))}</span></figcaption></figure>")
    parts.append("</div></div>")
parts.append("</body></html>")
open(os.path.join(OUT, 'referensi-lokasi.html'), 'w', encoding='utf-8').write('\n'.join(parts))
print('ok', len(os.listdir(IMG)), 'gambar')
