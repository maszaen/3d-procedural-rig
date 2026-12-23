# -*- coding: utf-8 -*-
"""Builds BEFORE THE ROPE screenplay as two print-ready HTML files (EN, ID).
Edit the data below, run:  python build_screenplay.py
then print each HTML to PDF (see render.sh)."""
import html, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)

TITLE = "BEFORE THE ROPE"

META = {
    "en": {
        "studio": "RIGMO STUDIO",
        "genre": "A Western Thriller-Drama",
        "draft": "First draft / American English",
        "place": "COPPER VALLEY / 1887",
        "count": "20 SCENES / RUNNING TIME ≈ 26:05",
        "logline": "Her younger brother will hang at sunrise for a train robbery that left a guard dead. A horse breaker has one night to find the man who really pulled the trigger, and learns that her brother's reason for the robbery was her.",
        "why": "Logic",
        "story": "STORY TIME",
        "timing": "TIMING",
        "mood": "MOOD",
        "chars_h": "CHARACTERS",
        "tone_h": "TONE MAP",
        "rules_h": "WORLD RULES",
        "prod_h": "PRODUCTION NOTES",
        "end": "FADE OUT.",
    },
    "id": {
        "studio": "RIGMO STUDIO",
        "genre": "Western Thriller-Drama",
        "draft": "Draf pertama / terjemahan bahasa Indonesia (dialog film tetap bahasa Inggris)",
        "place": "COPPER VALLEY / 1887",
        "count": "20 SCENE / DURASI ≈ 26:05",
        "logline": "Adiknya akan digantung saat matahari terbit karena perampokan kereta yang menewaskan seorang penjaga. Seorang pelatih kuda punya waktu satu malam untuk menemukan siapa yang sebenarnya menarik pelatuk, lalu mendapati alasan adiknya ikut merampok adalah dirinya sendiri.",
        "why": "Logika",
        "story": "WAKTU CERITA",
        "timing": "TIMING",
        "mood": "SUASANA",
        "chars_h": "TOKOH",
        "tone_h": "PETA SUASANA",
        "rules_h": "ATURAN DUNIA",
        "prod_h": "CATATAN PRODUKSI",
        "end": "FADE OUT.",
    },
}

CHARS = [
    ("NORA HALE (28)", "Horse breaker. Raised Billy since she was 17. Quiet, practical, reads tracks and horses. Lies to protect Billy. Goal: save him before 6:10. Need: stop covering for him.",
     "Pelatih kuda. Membesarkan Billy sejak umur 17. Pendiam, praktis, pandai membaca jejak dan kuda. Suka berbohong demi Billy. Tujuan: menyelamatkannya sebelum 06.10. Kebutuhan: berhenti menutupi kesalahannya."),
    ("BILLY HALE (19)", "Livery hand. Held the horses in the robbery for $300 to save the ranch. Stays silent because Sutter threatened to burn the ranch with Nora in it. Hands never still.",
     "Pekerja istal. Menjaga kuda dalam perampokan demi $300 untuk menyelamatkan peternakan. Diam karena Sutter mengancam membakar peternakan bersama Nora. Tangannya tidak pernah diam."),
    ("WADE SUTTER (38)", "Railroad express messenger, hailed as the hero who caught Billy. Gambling debts. Shot Tomás from behind, framed Billy, kills Cole tonight, and plans to carry the gold out on the 6:10 under company seal. Polite, smiling, unhurried.",
     "Kurir ekspres perusahaan rel, dipuja sebagai pahlawan yang menangkap Billy. Terlilit utang judi. Menembak Tomás dari belakang, menjebak Billy, membunuh Cole malam ini, dan berencana membawa emas lewat kereta 06.10 di bawah segel perusahaan. Sopan, murah senyum, tidak pernah terburu-buru."),
    ("MARSHAL ELIAS CRANE (56)", "Honest, tired, pressed by the railroad and the mob. Won't release Billy without the judge. Can only buy minutes.",
     "Jujur, lelah, ditekan perusahaan rel dan massa. Tidak akan melepas Billy tanpa hakim. Hanya bisa mengulur beberapa menit."),
    ("LUCIA ORTEGA (34)", "Widow of the murdered guard, two small children. Holds Tomás's route book. Hostile until Nora is honest.",
     "Janda penjaga yang dibunuh, punya dua anak kecil. Menyimpan buku catatan rute Tomás. Bermusuhan sampai Nora jujur."),
    ("COLE BRIGGS (30)", "Drifter who stopped the train. Illiterate, signs with an X. Murdered tonight and staged as a suicide.",
     "Pengembara yang menghentikan kereta. Buta huruf, menandatangani dengan X. Dibunuh malam ini dan dibuat seolah bunuh diri."),
    ("GUS MABRY (60s)", "Livery owner, Billy's boss. Talkative, loves horses more than people. Owner of Duchess.",
     "Pemilik istal, bos Billy. Cerewet, lebih sayang kuda daripada manusia. Pemilik Duchess."),
    ("DOC PELL (50s)", "Town doctor and coroner. Dry, eats while he works.",
     "Dokter sekaligus pemeriksa mayat kota. Kering, makan sambil bekerja."),
    ("JUDGE AMOS HOLLIS (60s)", "Circuit judge, close to the railroad. Leaves on the 6:10. The only man who can stay the execution.",
     "Hakim keliling, dekat dengan perusahaan rel. Berangkat dengan kereta 06.10. Satu-satunya yang bisa menunda eksekusi."),
    ("SUPPORTING", "Deputy Ned Pruitt, telegraph operator Harlan Teague, Murphy (railroad man), the hangman, carpenters, townsfolk.",
     "Deputi Ned Pruitt, petugas telegraf Harlan Teague, Murphy (pekerja rel), algojo, tukang kayu, warga kota."),
]

TONE = [
    ("Tense", "Tegang", "01, 03, 04, 07, 08, 10, 12, 15, 17, 18, 19", "01, 03, 04, 07, 08, 10, 12, 15, 17, 18, 19"),
    ("Jumpscare", "Jumpscare", "11 (Cole's body), 16 (the match)", "11 (mayat Cole), 16 (korek api)"),
    ("Calm", "Santai", "02 (ranch at dusk), 14 (moonlit ride), 20 (ending)", "02 (peternakan saat senja), 14 (berkuda di bawah bulan), 20 (penutup)"),
    ("Sad", "Sedih", "06 (Lucia), 13 (Billy's confession), 20 (farewell)", "06 (Lucia), 13 (pengakuan Billy), 20 (perpisahan)"),
    ("Laugh", "Tawa", "05 (Doc Pell), 09 (Gus and Duchess)", "05 (Doc Pell), 09 (Gus dan Duchess)"),
]

RULES = [
    ("Sunrise is 5:52. Judge Hollis leaves on the 6:10. Only he can stay the execution; Crane can only delay it by minutes.",
     "Matahari terbit pukul 05.52. Hakim Hollis berangkat dengan kereta 06.10. Hanya dia yang bisa menunda eksekusi; Crane hanya bisa mengulur beberapa menit."),
    ("Felony murder: anyone taking part in a robbery that causes a death can hang.",
     "Felony murder: siapa pun yang ikut perampokan yang menyebabkan kematian bisa digantung."),
    ("A close shot leaves a powder burn on clothing. Single-action revolvers are cocked for every shot.",
     "Tembakan jarak dekat meninggalkan bekas mesiu di pakaian. Revolver single action dikokang untuk setiap tembakan."),
    ("A pale horse shows in moonlight; a dark one does not. A horse cannot gallop for long.",
     "Kuda berwarna terang terlihat di bawah bulan; kuda gelap tidak. Kuda tidak bisa gallop lama."),
    ("Night is lit only by the moon, lanterns and oil lamps. A cave is totally black beyond the lantern.",
     "Malam hanya diterangi bulan, lentera dan lampu minyak. Di gua, di luar jangkauan lentera gelap total."),
    ("$11,000 in gold coin weighs about 18 kg: one man can carry it in saddlebags.",
     "$11.000 koin emas beratnya sekitar 18 kg: satu orang bisa membawanya dalam tas pelana."),
]

PROD = [
    ("Existing on the Wild West map: Main Street, saloon (interior), sheriff office and jail (interior), family house (interior, used as the Ortega house), ranch with red barn (interior), old mine and cave (interiors), station platform with train, plaza with fountain, church bell, Fort Redrock.",
     "Sudah ada di peta Wild West: Main Street, saloon (interior), kantor sheriff dan penjara (interior), rumah keluarga (interior, dipakai sebagai rumah Ortega), peternakan dengan lumbung merah (interior), tambang tua dan gua (interior), peron stasiun dengan kereta, plaza dengan air mancur, lonceng gereja, Benteng Redrock."),
    ("To build or upgrade: water tank on the line and a ridge (scene 01), express car interior with safe (01), undertaker back room (05), telegraph office interior with crew board (07), livery corral behind Main Street (09), hoist house interior in the old mine (11), gold cache and low passage in the cave (15, 16), gallows on the plaza (03, 18).",
     "Perlu dibangun atau ditingkatkan: tangki air di jalur rel dan punggung bukit (scene 01), interior gerbong ekspres dengan brankas (01), ruang belakang rumah duka (05), interior kantor telegraf dengan papan jadwal awak (07), kandang istal di belakang Main Street (09), interior rumah mesin derek di tambang tua (11), tempat persembunyian emas dan lorong rendah di gua (15, 16), tiang gantungan di plaza (03, 18)."),
    ("Distances on the map are short (100–400 m). The night is long because of investigation and the cave search, not travel.",
     "Jarak di peta pendek (100–400 m). Malam terasa panjang karena penyelidikan dan pencarian di gua, bukan karena perjalanan."),
]

# Beat types: A = action, D = dialogue, I = insert, T = title/transition
SCENES = [
 dict(n="01", tc="00:00", dur="1:40", time="THU 10:40 · ONE DAY EARLIER", time_id="KAMIS 10.40 · SEHARI SEBELUMNYA",
      head="EXT. COPPER VALLEY LINE – WATER TANK – DAY / INT. EXPRESS CAR",
      mood="Tense", mood_id="Tegang",
      why="Show the crime in pieces: a guard dies inside the car and Billy is on the ridge, but we never see who fires.",
      why_id="Tunjukkan kejahatannya sepotong-sepotong: seorang penjaga tewas di dalam gerbong dan Billy ada di punggung bukit, tapi kita tidak pernah melihat siapa yang menembak.",
      beats=[
  ("A", "A locomotive sighs to a stop beneath a wooden water tank. The fireman swings the spout over the tender. Water thunders down.",
        "Lokomotif berhenti mendesah di bawah tangki air kayu. Juru api mengayunkan corong ke atas tender. Air mengalir deras."),
  ("A", "On the ridge above, BILLY HALE (19) holds three saddled horses behind a boulder. His thumb worries the reins. He looks down at the train, then away, then down again.",
        "Di punggung bukit di atasnya, BILLY HALE (19) memegang tiga kuda berpelana di balik batu besar. Ibu jarinya memilin tali kekang. Dia melihat ke kereta, berpaling, lalu melihat lagi."),
  ("A", "A man in a dust-colored bandana, COLE BRIGGS (30), walks along the cars at an easy pace. Nobody looks twice. At the express car he knocks: twice, then once.",
        "Seorang pria berbandana warna debu, COLE BRIGGS (30), berjalan santai menyusuri gerbong. Tidak ada yang memperhatikan. Di gerbong ekspres dia mengetuk: dua kali, lalu sekali."),
  ("A", "INSIDE THE EXPRESS CAR. TOMÁS ORTEGA (45) looks up from his route book, pencil behind his ear. By the safe, WADE SUTTER (38) is already moving toward the door.",
        "DI DALAM GERBONG EKSPRES. TOMÁS ORTEGA (45) mengangkat kepala dari buku catatan rutenya, pensil terselip di telinga. Di dekat brankas, WADE SUTTER (38) sudah bergerak ke pintu."),
  ("D", "TOMÁS", "", "", "That's not the conductor.", "Itu bukan kondektur."),
  ("A", "Sutter slides the door open. Cole's revolver comes in first. Sutter's hands go up, a beat too easily.",
        "Sutter menggeser pintu. Revolver Cole masuk lebih dulu. Tangan Sutter terangkat, sedikit terlalu mudah."),
  ("D", "COLE", "", "", "Open it.", "Buka."),
  ("A", "Sutter kneels at the safe. His fingers find the dial without looking. Click. Click. Click.",
        "Sutter berlutut di depan brankas. Jarinya menemukan putaran kunci tanpa melihat. Klik. Klik. Klik."),
  ("A", "Tomás watches those fingers. His eyes go to the shotgun on the rack, then to Sutter's back.",
        "Tomás memperhatikan jari-jari itu. Matanya beralih ke senapan di rak, lalu ke punggung Sutter."),
  ("A", "THE RIDGE. Billy hears only water. Then a single flat shot from inside the car. The horses shy. Billy hauls them down, white-faced.",
        "PUNGGUNG BUKIT. Billy hanya mendengar air. Lalu satu tembakan datar dari dalam gerbong. Kuda-kuda tersentak. Billy menarik mereka turun, wajahnya pucat."),
  ("A", "Below, the water spout swings away. Steam rolls across the frame.",
        "Di bawah, corong air berayun menjauh. Uap bergulung menutupi frame."),
  ("T", "BEFORE THE ROPE", "BEFORE THE ROPE"),
 ]),
 dict(n="02", tc="01:40", dur="1:30", time="FRI 18:20", time_id="JUMAT 18.20",
      head="EXT. HALE RANCH – CORRAL AND RED BARN – DUSK",
      mood="Calm → shock", mood_id="Santai → kaget",
      why="Establish Nora's skill, her care for animals and the ranch she is about to lose, then break the news. The calm before the night.",
      why_id="Tunjukkan keahlian Nora, kepeduliannya pada hewan, dan peternakan yang hampir disita, lalu sampaikan kabarnya. Ketenangan sebelum malam panjang.",
      beats=[
  ("A", "NORA HALE (28) rides in on PENNY, a lathered palomino, trailing two empty lead ropes. Two horses sold at Fort Redrock. A cash pouch at her belt.",
        "NORA HALE (28) masuk menunggangi PENNY, kuda palomino yang berkeringat, menyeret dua tali tuntun kosong. Dua kuda terjual di Benteng Redrock. Kantong uang di sabuknya."),
  ("A", "She swings down, runs a hand along Penny's foreleg, lifts the hoof, checks the shoe. Leads her into the red barn and starts brushing the sweat off her neck.",
        "Dia turun, mengusap kaki depan Penny, mengangkat kukunya, memeriksa ladam. Menuntunnya ke lumbung merah dan mulai menyikat keringat di lehernya."),
  ("A", "The water trough is dry. Billy's chore. The hay fork lies where it was dropped. Nora's jaw sets. She fills the bucket herself.",
        "Palung air kering. Itu tugas Billy. Garpu jerami tergeletak di tempat dijatuhkan. Rahang Nora mengeras. Dia mengisi ember sendiri."),
  ("I", "From her coat: a folded letter. FIRST TERRITORIAL BANK — NOTICE OF FORECLOSURE. She reads one line, folds it smaller and pushes it deep into the pocket.",
        "Dari mantelnya: sepucuk surat terlipat. FIRST TERRITORIAL BANK — PEMBERITAHUAN PENYITAAN. Dia membaca satu baris, melipatnya lebih kecil dan menyelipkannya dalam-dalam ke saku."),
  ("A", "Hoofbeats, fast. GUS MABRY (60s) reins up at the gate on a mule, hat already in his hand.",
        "Derap kaki, cepat. GUS MABRY (60-an) menghentikan bagal di gerbang, topinya sudah di tangan."),
  ("D", "GUS", "", "", "Nora. Where you been?", "Nora. Kau ke mana saja?"),
  ("D", "NORA", "", "", "Redrock. Sold the grays. What's wrong?", "Redrock. Menjual kuda abu-abu. Ada apa?"),
  ("D", "GUS", "", "", "They took Billy. Thursday. The payroll train.", "Mereka menangkap Billy. Kamis. Kereta gaji."),
  ("A", "Nora stops pouring. Water runs over the lip of the bucket.",
        "Nora berhenti menuang. Air meluap dari bibir ember."),
  ("D", "GUS", "", "", "There was a trial today. Judge says sunrise.", "Tadi siang ada sidang. Hakim bilang saat matahari terbit."),
  ("D", "NORA", "", "", "Sunrise what?", "Saat matahari terbit apa?"),
  ("A", "Gus can't say it. He looks up at the rafters. That is enough.",
        "Gus tidak sanggup mengatakannya. Dia menatap kasau atap. Itu sudah cukup."),
  ("A", "Nora drops the bucket and grabs Penny's bridle, but the mare is blowing, spent. Nora feels the heat in her neck and lets go. She snatches her gun belt from the peg and walks out past Gus toward the town road.",
        "Nora menjatuhkan ember dan meraih tali kekang Penny, tapi kudanya terengah, kehabisan tenaga. Nora merasakan panas di lehernya dan melepasnya. Dia menyambar sabuk pistolnya dari gantungan dan berjalan melewati Gus menuju jalan ke kota."),
  ("D", "GUS", "", "", "Take the mule!", "Bawa bagalnya!"),
  ("A", "She's already running.", "Dia sudah berlari."),
 ]),
 dict(n="03", tc="03:10", dur="0:40", time="FRI 19:00", time_id="JUMAT 19.00",
      head="EXT. MAIN STREET / PLAZA – NIGHT",
      mood="Tense", mood_id="Tegang",
      why="Make the deadline physical: the gallows is being built. Plant Sutter as the town's hero before we know who he is.",
      why_id="Jadikan batas waktu terlihat: tiang gantungan sedang dibangun. Tanam Sutter sebagai pahlawan kota sebelum kita tahu siapa dia.",
      beats=[
  ("A", "Lamps along the boardwalk. On the plaza by the fountain, two CARPENTERS raise the frame of a gallows. A hammer blow. Another. The sound carries down the whole street.",
        "Lampu di sepanjang trotoar kayu. Di plaza dekat air mancur, dua TUKANG KAYU mendirikan rangka tiang gantungan. Satu pukulan palu. Satu lagi. Suaranya terdengar sampai ujung jalan."),
  ("A", "Railroad men lean on the hitch rails, watching the work like a show.",
        "Para pekerja rel bersandar di pagar tambatan, menonton seperti pertunjukan."),
  ("A", "Nora walks past them, out of breath. One of them spits near her boots.",
        "Nora berjalan melewati mereka, napasnya tersengal. Salah satu meludah di dekat sepatunya."),
  ("A", "On the hotel steps, a man in a clean messenger's coat touches his hat brim to her. WADE SUTTER, kind eyes. Nora doesn't know him. She nods and keeps walking.",
        "Di tangga hotel, seorang pria bermantel kurir yang bersih menyentuh pinggiran topinya untuk Nora. WADE SUTTER, matanya ramah. Nora tidak mengenalnya. Dia mengangguk dan terus berjalan."),
  ("A", "She reaches the SHERIFF's door. The church bell strikes seven.",
        "Dia sampai di pintu SHERIFF. Lonceng gereja berdentang tujuh kali."),
 ]),
 dict(n="04", tc="03:50", dur="1:45", time="FRI 19:10", time_id="JUMAT 19.10",
      head="INT. SHERIFF'S OFFICE AND JAIL – NIGHT",
      mood="Tense", mood_id="Tegang",
      why="Billy won't talk, and Sutter's arrival silences him. Crane sets the rules and the deadline.",
      why_id="Billy tidak mau bicara, dan kedatangan Sutter membuatnya bungkam. Crane menetapkan aturan dan batas waktu.",
      beats=[
  ("A", "MARSHAL ELIAS CRANE (56) writes under a wall clock. DEPUTY NED PRUITT (20s) watches the street from the window.",
        "MARSHAL ELIAS CRANE (56) menulis di bawah jam dinding. DEPUTI NED PRUITT (20-an) mengawasi jalan dari jendela."),
  ("D", "NORA", "", "", "I want to see him.", "Aku mau menemuinya."),
  ("A", "Crane holds out his hand. Nora unbuckles her gun belt and gives it to him. He hangs it on a peg and waves her through.",
        "Crane mengulurkan tangan. Nora melepas sabuk pistolnya dan menyerahkannya. Crane menggantungnya di pasak dan mempersilakannya masuk."),
  ("A", "The cell. Billy sits on the cot, knees up. He sees her and turns his face to the wall.",
        "Sel. Billy duduk di dipan, lutut terangkat. Dia melihat Nora dan memalingkan wajah ke dinding."),
  ("D", "NORA", "", "", "Billy. Look at me.", "Billy. Lihat aku."),
  ("D", "BILLY", "", "", "Go home, Nora.", "Pulanglah, Nora."),
  ("D", "NORA", "", "", "Tell me what happened.", "Ceritakan apa yang terjadi."),
  ("A", "Boots in the office. Sutter enters, hat in hand, a paper for Crane.",
        "Suara sepatu di kantor. Sutter masuk, topi di tangan, membawa kertas untuk Crane."),
  ("D", "SUTTER", "", "", "Marshal. My statement, signed.", "Marshal. Pernyataanku, sudah kutandatangani."),
  ("A", "In the cell, Billy goes still. His hands, which never stop moving, stop. His eyes find Sutter, then drop. Nora sees it.",
        "Di dalam sel, Billy membeku. Tangannya, yang tidak pernah diam, berhenti. Matanya menemukan Sutter, lalu turun. Nora melihatnya."),
  ("D", "BILLY", "quietly", "pelan", "Go home.", "Pulanglah."),
  ("A", "Sutter stops at the bars and speaks gently to Nora.",
        "Sutter berhenti di depan jeruji dan berbicara lembut pada Nora."),
  ("D", "SUTTER", "", "", "Ma'am, I'm sorry it's come to this. He's young. Young men listen to the wrong people.",
        "Bu, saya turut menyesal sampai begini. Dia masih muda. Anak muda sering mendengarkan orang yang salah."),
  ("A", "He leaves. The door closes. Only then does Billy breathe out.",
        "Dia pergi. Pintu tertutup. Baru saat itu Billy menghembuskan napas."),
  ("D", "CRANE", "", "", "Sunrise is eight minutes to six. Judge Hollis leaves on the six-ten. He's the only man who can stop it.",
        "Matahari terbit jam enam kurang delapan menit. Hakim Hollis berangkat dengan kereta enam lewat sepuluh. Hanya dia yang bisa menghentikannya."),
  ("D", "NORA", "", "", "Then I'll talk to him.", "Kalau begitu aku akan bicara dengannya."),
  ("D", "CRANE", "", "", "He heard the case today. He won't hear it again for a sister's feelings. Bring me something I can put in front of the judge.",
        "Dia sudah mendengar perkaranya hari ini. Dia tidak akan mendengarnya lagi hanya karena perasaan seorang kakak. Bawakan aku sesuatu yang bisa kutaruh di depan hakim."),
  ("A", "Nora looks at the clock: 7:16. She takes her gun belt off the peg and goes.",
        "Nora melihat jam: 7.16. Dia mengambil sabuk pistolnya dari pasak dan pergi."),
 ]),
 dict(n="05", tc="05:35", dur="1:15", time="FRI 19:50", time_id="JUMAT 19.50",
      head="INT. UNDERTAKER'S BACK ROOM – NIGHT",
      mood="Tense / one laugh", mood_id="Tegang / satu tawa",
      why="Nora starts with the body because it can't lie. The wound proves the shooter stood inside the car.",
      why_id="Nora mulai dari mayatnya karena mayat tidak bisa berbohong. Lukanya membuktikan penembaknya berdiri di dalam gerbong.",
      beats=[
  ("A", "One lamp. Tomás Ortega lies under a sheet on the table, his coat folded on a chair. DOC PELL (50s) eats a sandwich at the window while he writes the death certificate.",
        "Satu lampu. Tomás Ortega terbaring di bawah kain di atas meja, mantelnya terlipat di kursi. DOC PELL (50-an) makan roti lapis di dekat jendela sambil menulis surat kematian."),
  ("D", "DOC", "", "", "Funeral's at ten. Family wants him decent.", "Pemakaman jam sepuluh. Keluarganya ingin dia rapi."),
  ("D", "NORA", "", "", "I need to see where he was shot.", "Aku perlu melihat di mana dia ditembak."),
  ("D", "DOC", "chewing", "sambil mengunyah", "He won't mind. I asked.", "Dia tidak akan keberatan. Sudah kutanya."),
  ("A", "He sets down the sandwich, lifts the coat to the lamp and turns it. Between the shoulder blades, a hole. Around it, a gray-black ring burned into the wool.",
        "Dia meletakkan roti lapisnya, mengangkat mantel ke dekat lampu dan membaliknya. Di antara tulang belikat, sebuah lubang. Di sekelilingnya, lingkaran abu-abu kehitaman terbakar di wol."),
  ("D", "DOC", "", "", "Powder burn. Gun was a foot away, maybe less. From behind.",
        "Bekas mesiu. Pistolnya sekitar tiga puluh senti, mungkin kurang. Dari belakang."),
  ("D", "NORA", "", "", "Sutter's statement says Billy shot from the ridge.", "Pernyataan Sutter bilang Billy menembak dari punggung bukit."),
  ("D", "DOC", "", "", "Then your brother's arm is sixty yards long.", "Berarti lengan adikmu panjangnya lima puluh meter."),
  ("D", "DOC", "", "", "That's not proof of who. It's proof of where. Inside that car.", "Itu bukan bukti siapa. Itu bukti di mana. Di dalam gerbong itu."),
  ("A", "Nora touches the burned ring with two fingers. Outside, the hammering goes on.",
        "Nora menyentuh lingkaran terbakar itu dengan dua jari. Di luar, suara palu terus terdengar."),
 ]),
 dict(n="06", tc="06:50", dur="2:00", time="FRI 20:20", time_id="JUMAT 20.20",
      head="INT. ORTEGA HOUSE – NIGHT",
      mood="Sad", mood_id="Sedih",
      why="Lucia holds what Tomás knew. Nora gets it only by being honest that Billy was there.",
      why_id="Lucia menyimpan apa yang Tomás ketahui. Nora hanya bisa mendapatkannya dengan jujur bahwa Billy ada di sana.",
      beats=[
  ("A", "Nora knocks. The door opens a hand's width on its chain. A rifle barrel rests on the chain. LUCIA ORTEGA (34) behind it.",
        "Nora mengetuk. Pintu terbuka selebar telapak tangan, tertahan rantai. Laras senapan bertumpu di rantai. LUCIA ORTEGA (34) di baliknya."),
  ("D", "LUCIA", "", "", "You're the sister.", "Kau kakaknya."),
  ("D", "NORA", "", "", "Yes, ma'am.", "Ya, Bu."),
  ("D", "LUCIA", "", "", "Go away.", "Pergi."),
  ("A", "Upstairs, two small faces between the banister posts.",
        "Di lantai atas, dua wajah kecil mengintip di antara tiang pegangan tangga."),
  ("D", "NORA", "", "", "My brother was on that ridge. I don't know what he did yet. But your husband was shot from behind, inside the car, by somebody standing next to him.",
        "Adikku ada di punggung bukit itu. Aku belum tahu apa yang dia lakukan. Tapi suamimu ditembak dari belakang, di dalam gerbong, oleh seseorang yang berdiri di sebelahnya."),
  ("A", "A long silence. The rifle lowers. The chain comes off.",
        "Hening yang panjang. Senapan diturunkan. Rantai dilepas."),
  ("A", "Inside, an iron heats on the stove. A white shirt lies across the ironing board. Lucia goes back to it and irons, as if her hands need something to do.",
        "Di dalam, setrika dipanaskan di atas tungku. Sehelai kemeja putih terbentang di papan setrika. Lucia kembali menyetrika, seolah tangannya butuh sesuatu untuk dikerjakan."),
  ("D", "LUCIA", "", "", "Tomás never turned his back on strangers.", "Tomás tidak pernah membelakangi orang asing."),
  ("D", "NORA", "", "", "Then it wasn't a stranger.", "Kalau begitu pelakunya bukan orang asing."),
  ("A", "Lucia stops. She takes a small leather route book from Tomás's coat on the hook, turns to the last page and holds it under the lamp.",
        "Lucia berhenti. Dia mengambil buku catatan rute kecil dari kulit dari mantel Tomás di gantungan, membuka halaman terakhir dan memegangnya di bawah lampu."),
  ("I", "In pencil: “W.S. asked to trade shifts. Third time. Why?”",
        "Dengan pensil: “W.S. asked to trade shifts. Third time. Why?” (W.S. minta tukar giliran. Ketiga kalinya. Kenapa?)"),
  ("D", "NORA", "", "", "W.S.", "W.S."),
  ("D", "LUCIA", "", "", "Wade Sutter. He ate supper at this table.", "Wade Sutter. Dia pernah makan malam di meja ini."),
  ("D", "CHILD (6)", "from the stairs", "dari tangga", "Mama, is Papa's shirt ready?", "Mama, kemeja Papa sudah siap?"),
  ("A", "Lucia can't answer. She goes to the child. Nora picks up the iron and finishes the collar while Lucia holds her son.",
        "Lucia tidak sanggup menjawab. Dia menghampiri anaknya. Nora mengambil setrika dan menyelesaikan kerahnya sementara Lucia memeluk putranya."),
  ("D", "LUCIA", "quietly", "pelan", "Take the book. Bring it back.", "Bawa bukunya. Kembalikan nanti."),
 ]),
 dict(n="07", tc="08:50", dur="0:50", time="FRI 20:55", time_id="JUMAT 20.55",
      head="INT. STATION – TELEGRAPH OFFICE – NIGHT",
      mood="Tense", mood_id="Tegang",
      why="Nora checks why Sutter keeps trading shifts and learns where he will be at dawn.",
      why_id="Nora mencari tahu kenapa Sutter terus menukar giliran dan mengetahui di mana dia akan berada saat fajar.",
      beats=[
  ("A", "The night operator, HARLAN TEAGUE, dozes over his telegraph key. On the wall, a chalk crew board for SATURDAY.",
        "Petugas jaga malam, HARLAN TEAGUE, terkantuk di depan kunci telegrafnya. Di dinding, papan kapur jadwal awak untuk hari SABTU."),
  ("I", "Nora runs her finger down it. 6:10 GRANITE CITY EXPRESS — MESSENGER: W. SUTTER. The name above it has been rubbed out.",
        "Nora menelusurinya dengan jari. 6:10 GRANITE CITY EXPRESS — KURIR: W. SUTTER. Nama di atasnya sudah dihapus."),
  ("D", "NORA", "", "", "Who had the six-ten?", "Siapa yang tadinya bertugas di kereta enam lewat sepuluh?"),
  ("D", "TEAGUE", "", "", "Fella named Coombs. Sutter asked for it this afternoon. Says he wants to ride guard on the judge's train, after what happened.",
        "Orang bernama Coombs. Sutter memintanya tadi siang. Katanya dia mau mengawal kereta hakim, setelah kejadian kemarin."),
  ("A", "Through the window: the express car on the siding, its door closed with a company lead seal.",
        "Lewat jendela: gerbong ekspres di jalur samping, pintunya tertutup segel timah perusahaan."),
  ("A", "Nora looks from the car to the board. She writes 6:10 on her palm with the chalk and leaves.",
        "Nora melihat dari gerbong ke papan. Dia menulis 6:10 di telapak tangannya dengan kapur lalu pergi."),
 ]),
 dict(n="08", tc="09:40", dur="1:30", time="FRI 21:40", time_id="JUMAT 21.40",
      head="INT. SALOON – NIGHT",
      mood="Tense", mood_id="Tegang",
      why="Nora needs to see Sutter up close and know where he goes tonight. The mob shows the hanging could come before sunrise, which keeps Crane tied to the jail.",
      why_id="Nora perlu melihat Sutter dari dekat dan tahu ke mana dia pergi malam ini. Massa menunjukkan penggantungan bisa terjadi sebelum matahari terbit, sehingga Crane harus tetap di penjara.",
      beats=[
  ("A", "Smoke, a piano, railroad men three deep at the bar. Sutter buys a round and tells the story of the chase. Men laugh. A big man, MURPHY, slaps the bar.",
        "Asap, piano, pekerja rel berjejal tiga lapis di bar. Sutter mentraktir satu putaran dan menceritakan pengejaran itu. Orang-orang tertawa. Seorang pria besar, MURPHY, menepuk meja bar."),
  ("D", "MURPHY", "", "", "Why wait for sunrise? The rope's ready.", "Kenapa menunggu matahari terbit? Talinya sudah siap."),
  ("A", "Some cheer. Sutter raises a calming hand, and lets the idea hang in the air.",
        "Beberapa bersorak. Sutter mengangkat tangan menenangkan, dan membiarkan gagasan itu menggantung."),
  ("A", "The doors swing. Nora walks in. The room goes quiet. She goes straight to Sutter.",
        "Pintu berayun. Nora masuk. Ruangan hening. Dia langsung menghampiri Sutter."),
  ("D", "NORA", "", "", "You said you caught him with a gun.", "Kau bilang kau menangkapnya dengan pistol."),
  ("D", "SUTTER", "", "", "In the dirt beside him. A forty-four.", "Di tanah di sebelahnya. Kaliber empat puluh empat."),
  ("D", "NORA", "", "", "Billy's never owned a gun.", "Billy tidak pernah punya pistol."),
  ("A", "Murphy grabs her arm. She twists free; he grabs again. Sutter catches Murphy's wrist, easily.",
        "Murphy mencengkeram lengannya. Nora memutar lepas; Murphy mencengkeram lagi. Sutter menangkap pergelangan Murphy dengan mudah."),
  ("D", "SUTTER", "", "", "Let her be. She's lost enough tonight.", "Biarkan dia. Dia sudah cukup kehilangan malam ini."),
  ("A", "Murphy lets go. Nora's eyes drop to Sutter's holster: a forty-four with an ivory grip.",
        "Murphy melepaskan. Mata Nora turun ke sarung pistol Sutter: kaliber empat puluh empat bergagang gading."),
  ("A", "Sutter checks his pocket watch, smiles at her, puts on his hat and goes out through the back door.",
        "Sutter melihat jam sakunya, tersenyum padanya, memakai topi dan keluar lewat pintu belakang."),
  ("A", "Nora counts three breaths. Then follows.",
        "Nora menghitung tiga tarikan napas. Lalu mengikutinya."),
 ]),
 dict(n="09", tc="11:10", dur="0:50", time="FRI 22:05", time_id="JUMAT 22.05",
      head="EXT. LIVERY CORRAL – BEHIND MAIN STREET – NIGHT",
      mood="Light / laugh", mood_id="Ringan / tawa",
      why="To follow Sutter by moonlight she needs a dark horse; Penny's pale coat would shine. The only laugh in the middle of the night.",
      why_id="Untuk membuntuti Sutter di bawah cahaya bulan dia butuh kuda gelap; bulu Penny yang terang akan berkilau. Satu-satunya tawa di tengah malam.",
      beats=[
  ("A", "Beyond the buildings, Sutter's lantern bobs north out of town on a bay horse.",
        "Di balik bangunan, lentera Sutter bergoyang ke utara keluar kota di atas kuda cokelat."),
  ("A", "Nora vaults the livery fence. Gus sits up on a hay bale.",
        "Nora melompati pagar istal. Gus bangun dari tumpukan jerami."),
  ("D", "NORA", "", "", "I need a dark horse. Now.", "Aku butuh kuda gelap. Sekarang."),
  ("A", "Gus points with his chin at the last stall. DUCHESS, a black mare, ears pinned back.",
        "Gus menunjuk dengan dagu ke kandang terakhir. DUCHESS, kuda betina hitam, telinganya rebah ke belakang."),
  ("D", "GUS", "", "", "Duchess. Fastest thing in the valley. She bites.", "Duchess. Paling cepat di lembah ini. Dia suka menggigit."),
  ("D", "NORA", "", "", "People?", "Orang?"),
  ("D", "GUS", "", "", "Not people. Mostly.", "Bukan orang. Biasanya."),
  ("A", "Duchess bites the brim of Gus's hat and pulls it off his head. He doesn't even react.",
        "Duchess menggigit pinggiran topi Gus dan menariknya dari kepalanya. Gus bahkan tidak bereaksi."),
  ("A", "Nora saddles fast. Duchess walks off before Nora's second foot finds the stirrup. Nora swings up anyway.",
        "Nora memasang pelana dengan cepat. Duchess sudah berjalan sebelum kaki kedua Nora menemukan sanggurdi. Nora tetap naik."),
  ("D", "GUS", "to his hat", "ke topinya", "Every time.", "Selalu begitu."),
 ]),
 dict(n="10", tc="12:00", dur="0:50", time="FRI 22:15", time_id="JUMAT 22.15",
      head="EXT. OLD MINE ROAD – NIGHT",
      mood="Tense", mood_id="Tegang",
      why="Nora tails Sutter at a distance and must not be seen or heard.",
      why_id="Nora membuntuti Sutter dari jauh dan tidak boleh terlihat atau terdengar.",
      beats=[
  ("A", "Moonlight on the road north. Far ahead, Sutter's lantern. Nora keeps two hundred yards back and walks Duchess on the soft verge so the hooves don't ring.",
        "Cahaya bulan di jalan ke utara. Jauh di depan, lentera Sutter. Nora menjaga jarak sekitar dua ratus meter dan menjalankan Duchess di tepi jalan yang lunak supaya kukunya tidak berbunyi."),
  ("A", "The lantern turns off toward the old mine, into the trees, and is gone.",
        "Lentera berbelok ke arah tambang tua, masuk ke pepohonan, lalu hilang."),
  ("A", "Nora stops. Waits. Wind. An owl.",
        "Nora berhenti. Menunggu. Angin. Seekor burung hantu."),
  ("A", "Then, far away, a horse leaving at a trot on the other trail, back toward town. Sutter's light, moving fast.",
        "Lalu, jauh di sana, seekor kuda pergi dengan trot di jalur lain, kembali ke arah kota. Cahaya Sutter, bergerak cepat."),
  ("A", "Nora looks at the dark shapes of the mine buildings. She rides in.",
        "Nora memandang siluet gelap bangunan tambang. Dia masuk."),
 ]),
 dict(n="11", tc="12:50", dur="1:40", time="FRI 22:40", time_id="JUMAT 22.40",
      head="INT. OLD MINE – HOIST HOUSE – NIGHT",
      mood="Jumpscare / tense", mood_id="Jumpscare / tegang",
      why="Sutter came here for a reason. What he left behind is the second robber, killed to close the case.",
      why_id="Sutter datang ke sini dengan alasan. Yang dia tinggalkan adalah perampok kedua, dibunuh untuk menutup kasus.",
      beats=[
  ("A", "Nora ties Duchess to the rail and lights her lantern. The hoist house door stands ajar, knocking softly in the wind.",
        "Nora menambatkan Duchess di pagar dan menyalakan lenteranya. Pintu rumah mesin derek terbuka sedikit, mengetuk pelan tertiup angin."),
  ("A", "Inside: the great winding drum, cable, dust. Her light finds fresh bootprints. Two sets going in. One set coming out.",
        "Di dalam: drum penggulung besar, kabel, debu. Cahayanya menemukan jejak sepatu baru. Dua pasang masuk. Satu pasang keluar."),
  ("A", "An inner door. She pushes. It sticks. She puts her shoulder to it—",
        "Pintu dalam. Dia mendorong. Macet. Dia mendorongnya dengan bahu—"),
  ("A", "A BODY swings into the lantern light, face first, a foot from hers. COLE BRIGGS, hanged from a beam.",
        "Sebuah MAYAT berayun masuk ke cahaya lentera, wajahnya hanya tiga puluh senti dari wajah Nora. COLE BRIGGS, tergantung di balok."),
  ("A", "Nora falls back against the drum. The lantern swings wildly; shadows lurch across the walls.",
        "Nora terjatuh ke belakang menabrak drum. Lentera berayun liar; bayangan melonjak di dinding."),
  ("A", "Silence. The rope creaks.", "Hening. Tali berderit."),
  ("A", "She makes herself look. A chair stands upright under him, a full foot short of his boots; nobody kicked it away. Red rope marks around his wrists. A paper pinned to his coat.",
        "Dia memaksa diri melihat. Sebuah kursi berdiri tegak di bawahnya, tiga puluh senti di bawah sepatunya; tidak ada yang menendangnya. Bekas tali merah di pergelangan tangannya. Selembar kertas tersemat di mantelnya."),
  ("I", "Neat, slanted handwriting: “I SHOT THE GUARD. THE BOY HELD THE HORSES.”",
        "Tulisan tangan miring yang rapi: “I SHOT THE GUARD. THE BOY HELD THE HORSES.” (AKU MENEMBAK PENJAGA. ANAK ITU MEMEGANG KUDA.)"),
  ("A", "Nora reads it twice. Her face falls. This hangs Billy for certain.",
        "Nora membacanya dua kali. Wajahnya runtuh. Ini membuat Billy pasti digantung."),
  ("A", "Cole's right boot gapes at the seam. She works two fingers inside and draws out a gold coin stamped COPPER VALLEY R.R., and a folded scrap: a pencil sketch of a cave mouth, three tall stones, a wavy line, an X.",
        "Sepatu kanan Cole menganga di jahitannya. Dia menyelipkan dua jari dan mengeluarkan sekeping koin emas berstempel COPPER VALLEY R.R., dan secarik kertas terlipat: sketsa pensil mulut gua, tiga batu tinggi, garis bergelombang, dan tanda X."),
  ("A", "She pockets both, takes the note and backs out.",
        "Dia mengantongi keduanya, mengambil surat itu dan mundur keluar."),
 ]),
 dict(n="12", tc="14:30", dur="0:50", time="FRI 23:30", time_id="JUMAT 23.30",
      head="EXT. MAIN STREET / INT. SHERIFF'S OFFICE – NIGHT",
      mood="Tense", mood_id="Tegang",
      why="Sutter has already gone back to be seen in public. The note seems to finish Billy, so Crane must decide whether to listen.",
      why_id="Sutter sudah kembali agar terlihat di depan umum. Surat itu seolah menamatkan Billy, jadi Crane harus memutuskan apakah mau mendengarkan.",
      beats=[
  ("A", "Nora rides Duchess back down Main Street. Outside the saloon, Sutter's bay stands at the rail, still steaming with sweat. Through the window, Sutter laughs at the bar as if he never left.",
        "Nora kembali menyusuri Main Street dengan Duchess. Di depan saloon, kuda cokelat Sutter tertambat, masih beruap keringat. Lewat jendela, Sutter tertawa di bar seolah tidak pernah pergi."),
  ("A", "She doesn't stop.", "Dia tidak berhenti."),
  ("A", "SHERIFF'S OFFICE. Crane reads the note under the lamp.",
        "KANTOR SHERIFF. Crane membaca surat itu di bawah lampu."),
  ("D", "CRANE", "", "", "Cole Briggs. So there was a second man.", "Cole Briggs. Jadi memang ada orang kedua."),
  ("D", "NORA", "", "", "Read the last line.", "Baca baris terakhir."),
  ("D", "CRANE", "", "", "“The boy held the horses.” Nora, that's felony murder. This doesn't save him. It finishes it.",
        "“Anak itu memegang kuda.” Nora, itu felony murder. Ini tidak menyelamatkannya. Ini menamatkannya."),
  ("D", "NORA", "", "", "Then let me ask Billy one thing. Who wrote it.", "Kalau begitu biarkan aku menanyakan satu hal pada Billy. Siapa yang menulisnya."),
 ]),
 dict(n="13", tc="15:20", dur="2:00", time="FRI 23:40", time_id="JUMAT 23.40",
      head="INT. JAIL CELL – NIGHT",
      mood="Sad", mood_id="Sedih",
      why="Billy's silence breaks when Nora shows him Sutter is erasing everyone who knows. The truth hurts both of them.",
      why_id="Kebisuan Billy pecah saat Nora menunjukkan bahwa Sutter sedang menghapus semua orang yang tahu. Kebenarannya menyakiti mereka berdua.",
      beats=[
  ("A", "Nora holds the note to the bars. Billy reads it and laughs, a short broken sound.",
        "Nora menyodorkan surat itu ke jeruji. Billy membacanya dan tertawa, suara pendek yang patah."),
  ("D", "BILLY", "", "", "Cole couldn't write his own name. He signed Gus's book with an X.",
        "Cole tidak bisa menulis namanya sendiri. Dia menandatangani buku Gus dengan tanda X."),
  ("D", "NORA", "", "", "Then who wrote this?", "Lalu siapa yang menulis ini?"),
  ("A", "Billy looks past her. Crane stands in the doorway.",
        "Billy melihat melewati bahu Nora. Crane berdiri di ambang pintu."),
  ("D", "NORA", "", "", "Billy. He's killing everybody who knows. You're next. At sunrise.",
        "Billy. Dia membunuh semua orang yang tahu. Kau berikutnya. Saat matahari terbit."),
  ("A", "Billy's hands start moving again, twisting the blanket.",
        "Tangan Billy mulai bergerak lagi, memilin selimut."),
  ("D", "BILLY", "", "", "I held the horses. That's all I did. He said nobody'd get hurt. Company's insured. Three hundred dollars.",
        "Aku memegang kuda. Cuma itu yang kulakukan. Dia bilang tidak akan ada yang terluka. Perusahaannya diasuransikan. Tiga ratus dolar."),
  ("D", "NORA", "", "", "Who said?", "Siapa yang bilang?"),
  ("D", "BILLY", "", "", "Sutter.", "Sutter."),
  ("A", "In the doorway, Crane doesn't move.", "Di ambang pintu, Crane tidak bergerak."),
  ("D", "NORA", "", "", "Why, Billy?", "Kenapa, Billy?"),
  ("A", "Billy pulls a folded paper from his shirt and passes it through the bars. The bank's notice of foreclosure.",
        "Billy mengeluarkan kertas terlipat dari bajunya dan menyodorkannya lewat jeruji. Surat penyitaan dari bank."),
  ("D", "BILLY", "", "", "Found it in your drawer. You were gonna lose the place and not tell me.",
        "Kutemukan di lacimu. Kau akan kehilangan tempat itu dan tidak memberitahuku."),
  ("A", "Nora takes her own copy from her pocket. Two notices, side by side.",
        "Nora mengeluarkan salinannya sendiri dari saku. Dua surat, berdampingan."),
  ("D", "NORA", "", "", "I was trying to protect you.", "Aku mencoba melindungimu."),
  ("D", "BILLY", "", "", "Me too.", "Aku juga."),
  ("A", "She reaches through the bars. He grips her hand.",
        "Dia mengulurkan tangan lewat jeruji. Billy menggenggamnya."),
  ("D", "BILLY", "", "", "He said if I talked, he'd burn the ranch with you in it.",
        "Dia bilang kalau aku bicara, dia akan membakar peternakan bersamamu di dalamnya."),
  ("A", "Crane steps in.", "Crane masuk."),
  ("D", "CRANE", "", "", "A condemned man's word against the company's hero. Hollis won't stop a hanging on that.",
        "Kata-kata terpidana mati melawan pahlawan perusahaan. Hollis tidak akan menghentikan eksekusi hanya karena itu."),
  ("D", "NORA", "", "", "Then I'll bring him the gold.", "Kalau begitu aku akan membawakannya emasnya."),
  ("A", "She unfolds Cole's sketch.", "Dia membuka sketsa milik Cole."),
 ]),
 dict(n="14", tc="17:20", dur="0:40", time="SAT 00:25", time_id="SABTU 00.25",
      head="EXT. SHERIFF'S OFFICE / CAVE TRAIL – NIGHT",
      mood="Calm / quiet tension", mood_id="Santai / tegang tersembunyi",
      why="A breath. Nora goes alone because Crane can't leave the jail with the mob outside.",
      why_id="Tarikan napas. Nora pergi sendiri karena Crane tidak bisa meninggalkan penjara dengan massa di luar.",
      beats=[
  ("A", "At the door, Crane hands her a box of matches and a full can of lamp oil. Behind him, Ned loads a shotgun, watching the saloon.",
        "Di pintu, Crane menyerahkan sekotak korek api dan sekaleng penuh minyak lampu. Di belakangnya, Ned mengisi senapan sambil mengawasi saloon."),
  ("A", "Under a high moon, Nora rides Duchess out of town at an easy trot. The country is silver and silent. Only the mare's breath. Nora's hand on her neck.",
        "Di bawah bulan yang tinggi, Nora membawa Duchess keluar kota dengan trot santai. Daratan berwarna perak dan sunyi. Hanya napas kuda. Tangan Nora di lehernya."),
  ("A", "The cave mouth. Three tall stones beside it, exactly as in the sketch.",
        "Mulut gua. Tiga batu tinggi di sampingnya, persis seperti di sketsa."),
 ]),
 dict(n="15", tc="18:00", dur="1:15", time="SAT 00:50 – 04:10", time_id="SABTU 00.50 – 04.10",
      head="INT. CAVE – NIGHT",
      mood="Tense", mood_id="Tegang",
      why="The sketch is rough and the cave is a maze; finding the cache takes most of the night. Gold alone proves nothing about who hid it, so she must catch Sutter taking it.",
      why_id="Sketsanya kasar dan guanya seperti labirin; menemukan emasnya memakan hampir sepanjang malam. Emas saja tidak membuktikan siapa yang menyembunyikannya, jadi dia harus memergoki Sutter mengambilnya.",
      beats=[
  ("A", "Lantern light on wet rock. Nora holds the sketch beside it. The wavy line means water. She follows the sound of dripping.",
        "Cahaya lentera di batu basah. Nora memegang sketsa di sampingnya. Garis bergelombang berarti air. Dia mengikuti suara tetesan."),
  ("A", "Dead ends. A fork. Each time she turns, she scratches an arrow into the rock with the coin.",
        "Jalan buntu. Percabangan. Setiap kali berbelok, dia menggores tanda panah di batu dengan koin."),
  ("A", "Later. The flame gutters. She refills the lantern from the can, her hands shaking with cold.",
        "Beberapa jam kemudian. Nyala api meredup. Dia mengisi ulang lentera dari kaleng, tangannya gemetar kedinginan."),
  ("A", "A low passage. She crawls through. On the far side, a pile of rocks too neat to be natural.",
        "Lorong rendah. Dia merangkak melewatinya. Di sisi lain, tumpukan batu yang terlalu rapi untuk terbentuk alami."),
  ("I", "She lifts the top stones. Canvas sacks, stenciled: COPPER VALLEY R.R. — PAYROLL.",
        "Dia mengangkat batu-batu teratas. Karung kanvas bertuliskan: COPPER VALLEY R.R. — PAYROLL."),
  ("A", "Her watch: 4:10. She takes ONE sack, restacks the stones, blows out the lantern and backs into a side niche. Total darkness.",
        "Jam sakunya: 4.10. Dia mengambil SATU karung, menyusun kembali batu-batunya, meniup lentera dan mundur ke ceruk samping. Gelap total."),
  ("A", "She waits.", "Dia menunggu."),
 ]),
 dict(n="16", tc="19:15", dur="1:40", time="SAT 04:35", time_id="SABTU 04.35",
      head="INT. CAVE – NIGHT",
      mood="Tense / jumpscare", mood_id="Tegang / jumpscare",
      why="Sutter must move the gold before he boards the 6:10 as messenger. Nora sees him take it.",
      why_id="Sutter harus memindahkan emasnya sebelum naik kereta 06.10 sebagai kurir. Nora melihatnya mengambil emas itu.",
      beats=[
  ("A", "A glow grows in the passage. Sutter, with a lantern and empty saddlebags. He goes straight to the rock pile, pulls the stones away and loads the sacks. He counts. Stops.",
        "Cahaya membesar di lorong. Sutter, membawa lentera dan tas pelana kosong. Dia langsung menuju tumpukan batu, menyingkirkannya dan memasukkan karung-karung. Dia menghitung. Berhenti."),
  ("A", "One short.", "Kurang satu."),
  ("A", "He straightens slowly and lifts the lantern. The light crawls along the wall toward Nora's niche.",
        "Dia berdiri perlahan dan mengangkat lentera. Cahayanya merayap di dinding menuju ceruk Nora."),
  ("A", "Outside, faintly, Duchess snorts.", "Di luar, samar-samar, Duchess mendengus."),
  ("A", "Sutter blows out his lantern. Black. Total.", "Sutter meniup lenteranya. Hitam. Total."),
  ("A", "Nora holds her breath. Nothing. Dripping water.", "Nora menahan napas. Tidak ada apa-apa. Tetesan air."),
  ("A", "A match flares RIGHT IN FRONT OF HER FACE. Sutter, inches away.",
        "Sebatang korek menyala TEPAT DI DEPAN WAJAHNYA. Sutter, hanya beberapa senti darinya."),
  ("D", "SUTTER", "", "", "You should've gone home.", "Harusnya kau pulang."),
  ("A", "Nora swings the payroll sack into his jaw. The match dies. A shot; the muzzle flash shows her already running. Another flash: bare rock where she stood.",
        "Nora mengayunkan karung gaji ke rahangnya. Korek padam. Satu tembakan; kilatan moncong memperlihatkan dia sudah berlari. Kilatan lagi: batu kosong di tempat dia tadi berdiri."),
  ("A", "She scrambles through the low passage, feeling for her scratched arrows in the dark.",
        "Dia merangkak cepat melewati lorong rendah, meraba tanda panah yang dia gores dalam gelap."),
  ("A", "Behind her, a man lifting heavy saddlebags. He doesn't follow. He doesn't have the time.",
        "Di belakangnya, suara seseorang mengangkat tas pelana yang berat. Dia tidak mengejar. Dia tidak punya waktu."),
 ]),
 dict(n="17", tc="20:55", dur="0:40", time="SAT 05:30", time_id="SABTU 05.30",
      head="EXT. CAVE MOUTH / OPEN COUNTRY – DAWN",
      mood="Tense", mood_id="Tegang",
      why="Two races begin: Sutter to the train, Nora to the gallows. Sutter bets that nobody will believe a condemned man's sister before the train leaves.",
      why_id="Dua perlombaan dimulai: Sutter ke kereta, Nora ke tiang gantungan. Sutter bertaruh tidak ada yang akan mempercayai kakak seorang terpidana sebelum kereta berangkat.",
      beats=[
  ("A", "Gray light in the east. Nora bursts out of the cave with the sack and swings onto Duchess.",
        "Cahaya kelabu di timur. Nora menerobos keluar dari gua membawa karung dan melompat ke punggung Duchess."),
  ("A", "Across the slope, Sutter's bay is already loping toward the station road, saddlebags heavy. He glances at the sky, then at his watch, and doesn't look back.",
        "Di seberang lereng, kuda cokelat Sutter sudah berlari menuju jalan stasiun, tas pelananya berat. Dia melirik langit, lalu jam sakunya, dan tidak menoleh."),
  ("A", "In town, the church bell rings the half hour. Nora turns Duchess for the plaza and gallops.",
        "Di kota, lonceng gereja berdentang setengah jam. Nora memutar Duchess ke arah plaza dan memacunya."),
 ]),
 dict(n="18", tc="21:35", dur="1:20", time="SAT 05:44 – 05:52", time_id="SABTU 05.44 – 05.52",
      head="EXT. PLAZA – GALLOWS – DAWN",
      mood="Tense / sad", mood_id="Tegang / sedih",
      why="Crane buys minutes with a lawful excuse. Nora arrives with proof just before sunrise.",
      why_id="Crane mengulur beberapa menit dengan alasan yang sah. Nora tiba membawa bukti tepat sebelum matahari terbit.",
      beats=[
  ("A", "A small crowd. Railroad men at the front. At the back, Lucia in black with her children.",
        "Kerumunan kecil. Pekerja rel di depan. Di belakang, Lucia berpakaian hitam bersama anak-anaknya."),
  ("A", "Ned walks Billy up the steps, hands tied. The HANGMAN fits the hood over Billy's head.",
        "Ned menggiring Billy menaiki tangga, tangannya terikat. ALGOJO memasang kerudung di kepala Billy."),
  ("A", "Crane looks east. The sky is turning pink. He climbs up and takes the knot in his hand.",
        "Crane memandang ke timur. Langit mulai merah muda. Dia naik dan memegang simpul tali."),
  ("D", "CRANE", "", "", "Knot's wrong. Do it again.", "Simpulnya salah. Ulangi."),
  ("D", "HANGMAN", "", "", "It's fine.", "Sudah benar."),
  ("D", "CRANE", "", "", "Do it again.", "Ulangi."),
  ("A", "The hangman reties it, angry. Every second is long.",
        "Algojo mengikat ulang dengan marah. Setiap detik terasa panjang."),
  ("A", "Hooves. Duchess comes around the fountain at full gallop. Nora throws the sack. It hits the planks and splits. Gold coins spill across the scaffold at Billy's feet.",
        "Derap kaki. Duchess memutari air mancur dengan gallop penuh. Nora melempar karung. Karung menghantam papan dan robek. Koin emas berhamburan di panggung, di kaki Billy."),
  ("D", "NORA", "", "", "The payroll! Sutter's taking the rest out on the six-ten!", "Uang gajinya! Sutter membawa sisanya di kereta enam lewat sepuluh!"),
  ("A", "The crowd surges. Crane picks up a coin and reads the stamp.",
        "Kerumunan bergemuruh. Crane memungut satu koin dan membaca stempelnya."),
  ("D", "CRANE", "", "", "Ned. Nobody touches that lever.", "Ned. Tidak ada yang boleh menyentuh tuas itu."),
  ("A", "He's off the scaffold and running. Lucia stares at the coins, then at Nora. A small nod.",
        "Dia turun dari panggung dan berlari. Lucia menatap koin-koin itu, lalu menatap Nora. Anggukan kecil."),
 ]),
 dict(n="19", tc="22:55", dur="1:50", time="SAT 05:58 – 06:12", time_id="SABTU 05.58 – 06.12",
      head="EXT. STATION PLATFORM – DAWN",
      mood="Tense / action", mood_id="Tegang / aksi",
      why="The judge and the gold are on the same platform. Only opening the bags in front of Hollis ends it.",
      why_id="Hakim dan emasnya ada di peron yang sama. Hanya membuka tas itu di depan Hollis yang bisa mengakhirinya.",
      beats=[
  ("A", "Steam. The 6:10 hisses at the platform. JUDGE AMOS HOLLIS (60s) climbs onto the coach step with his valise.",
        "Uap. Kereta 06.10 mendesis di peron. HAKIM AMOS HOLLIS (60-an) naik ke tangga gerbong penumpang dengan kopernya."),
  ("A", "At the express car, Sutter hands up his saddlebags to be locked in the safe.",
        "Di gerbong ekspres, Sutter menyerahkan tas pelananya untuk dikunci di brankas."),
  ("A", "Crane and Nora come fast down the platform.", "Crane dan Nora bergegas menyusuri peron."),
  ("D", "CRANE", "", "", "Judge. Hold the train.", "Hakim. Tahan keretanya."),
  ("D", "HOLLIS", "", "", "Marshal, I have a court in Granite City at noon.", "Marshal, aku ada sidang di Granite City siang ini."),
  ("D", "CRANE", "", "", "You have a hanging here at sunrise. Wade, open the bags.", "Anda punya eksekusi di sini saat matahari terbit. Wade, buka tasnya."),
  ("D", "SUTTER", "", "", "Company property under seal, Marshal. You know I can't.", "Barang perusahaan di bawah segel, Marshal. Kau tahu aku tidak bisa."),
  ("D", "HOLLIS", "after a beat", "setelah jeda", "Open them.", "Buka."),
  ("A", "Sutter's hand drifts toward his holster. Crane's hand is already on his.",
        "Tangan Sutter bergeser ke sarung pistolnya. Tangan Crane sudah di pistolnya sendiri."),
  ("A", "Nora steps in, grabs the saddlebag strap and yanks. The bag drops, the buckle bursts, and gold coins pour across the boards and roll under the train.",
        "Nora maju, meraih tali tas pelana dan menariknya. Tasnya jatuh, gespernya jebol, dan koin emas tumpah di papan peron dan menggelinding ke bawah kereta."),
  ("A", "Sutter draws. Crane fires first. Sutter spins against the express car; his gun clatters away. Nora kicks it off the platform edge.",
        "Sutter mencabut pistol. Crane menembak lebih dulu. Sutter terpelanting ke gerbong ekspres; pistolnya terlempar. Nora menendangnya keluar dari tepi peron."),
  ("A", "Sutter sits on the boards, clutching his shoulder. Hollis looks at the coins, then at Crane.",
        "Sutter terduduk di papan, memegangi bahunya. Hollis memandang koin-koin itu, lalu Crane."),
  ("D", "HOLLIS", "", "", "The execution is stayed.", "Eksekusi ditunda."),
  ("A", "The engine whistle blows. 6:12. The train waits.",
        "Peluit lokomotif berbunyi. 6.12. Kereta menunggu."),
 ]),
 dict(n="20", tc="24:45", dur="1:20", time="TUE · THREE DAYS LATER", time_id="SELASA · TIGA HARI KEMUDIAN",
      head="INT. JAIL CELL – DAY / EXT. HALE RANCH – SUNSET",
      mood="Sad / calm", mood_id="Sedih / tenang",
      why="The truth saves Billy's life, not his freedom. Nora lets him take responsibility, and the reward that saves the ranch shows he never had to rob anyone.",
      why_id="Kebenaran menyelamatkan nyawa Billy, bukan kebebasannya. Nora membiarkannya bertanggung jawab, dan hadiah yang menyelamatkan peternakan menunjukkan bahwa Billy sebenarnya tidak perlu merampok.",
      beats=[
  ("A", "The cell. Billy, shaved, in clean clothes. A prison transfer order on the stool: five years.",
        "Sel. Billy, sudah bercukur, berpakaian bersih. Surat pemindahan penjara di atas bangku: lima tahun."),
  ("A", "Nora on the other side of the bars with an envelope. The railroad's reward for recovering the payroll: five hundred dollars.",
        "Nora di sisi lain jeruji membawa amplop. Hadiah dari perusahaan rel karena uang gaji ditemukan: lima ratus dolar."),
  ("D", "NORA", "", "", "It covers the bank.", "Cukup untuk membayar bank."),
  ("D", "BILLY", "", "", "So I didn't have to.", "Jadi aku tidak perlu melakukannya."),
  ("D", "NORA", "", "", "No. You didn't.", "Tidak. Kau tidak perlu."),
  ("A", "He takes that in. He puts his hand through the bars. This time he looks at her.",
        "Billy mencerna kata-kata itu. Dia mengulurkan tangan lewat jeruji. Kali ini dia menatap Nora."),
  ("D", "BILLY", "", "", "Keep my mule fed.", "Jaga bagalku tetap makan."),
  ("A", "EXT. ORTEGA HOUSE. Nora hangs Tomás's route book on the gate post and walks on.",
        "EXT. RUMAH ORTEGA. Nora menggantung buku catatan rute Tomás di tiang pagar lalu berjalan pergi."),
  ("A", "EXT. HALE RANCH – SUNSET. Nora fills the trough and brushes Penny. Billy's hat hangs on a nail in the barn. She leaves it there.",
        "EXT. PETERNAKAN HALE – SENJA. Nora mengisi palung air dan menyikat Penny. Topi Billy tergantung di paku di lumbung. Dia membiarkannya di sana."),
  ("A", "Far off, a train whistle. She doesn't look up. She keeps brushing.",
        "Di kejauhan, peluit kereta. Dia tidak menoleh. Dia terus menyikat."),
 ]),
]

CSS = """
@page { size: Letter; margin: 0.9in 1in 0.9in 1.3in; }
* { box-sizing: border-box; }
body { font-family: 'Courier New', Courier, monospace; font-size: 11.5pt; line-height: 1.35; color: #111; margin: 0; }
.page { page-break-after: always; }
.cover { text-align: center; padding-top: 2.2in; }
.cover .studio { letter-spacing: .4em; font-size: 10pt; }
.cover h1 { font-size: 30pt; letter-spacing: .08em; margin: .5in 0 .1in; }
.cover .genre { font-style: italic; }
.cover .meta { margin-top: .6in; font-size: 10pt; line-height: 1.8; }
.cover .log { margin: .6in auto 0; width: 80%; font-size: 10.5pt; text-align: left; border-top: 1px solid #999; padding-top: .2in; }
h2 { font-size: 13pt; letter-spacing: .15em; border-bottom: 1px solid #222; padding-bottom: 4px; margin: 0 0 .15in; }
.ch { margin: 0 0 .12in; font-size: 10.5pt; }
.ch b { display: block; }
table { border-collapse: collapse; width: 100%; font-size: 10pt; margin-bottom: .25in; }
td, th { border: 1px solid #aaa; padding: 4px 6px; text-align: left; vertical-align: top; }
ul { padding-left: 1.1em; font-size: 10pt; margin-top: 0; }
li { margin-bottom: 4px; }
.run { display: flex; justify-content: space-between; font-size: 9pt; color: #555; border-bottom: 1px solid #ccc; padding-bottom: 3px; margin-bottom: .18in; }
.slug { font-weight: bold; text-transform: uppercase; margin: 0 0 4px; }
.tags { font-size: 9.5pt; color: #333; margin-bottom: .1in; }
.why { font-size: 9.5pt; background: #f1efe9; border-left: 3px solid #8a7b5c; padding: 6px 9px; margin: 0 0 .2in; font-family: Georgia, serif; }
.a { margin: 0 0 .13in; }
.ins { margin: 0 0 .13in; font-weight: bold; }
.d { margin: 0 0 .13in 1.4in; width: 3.6in; }
.d .n { margin-left: 1in; font-weight: bold; }
.d .p { margin-left: .6in; font-style: italic; }
.d .orig { color: #777; font-size: 9.5pt; font-style: italic; }
.t { text-align: center; font-weight: bold; letter-spacing: .3em; margin: .3in 0; font-size: 14pt; }
.end { text-align: right; font-weight: bold; margin-top: .3in; }
"""

def esc(s): return html.escape(s, quote=False)

def build(lang):
    m = META[lang]
    L = lang == "id"
    out = [f"<!DOCTYPE html><html lang='{lang}'><head><meta charset='utf-8'><title>{TITLE} ({lang.upper()})</title><style>{CSS}</style></head><body>"]
    out.append(f"<div class='page cover'><div class='studio'>{m['studio']}</div><h1>{TITLE}</h1>"
               f"<div class='genre'>{m['genre']}</div><div class='meta'>{m['draft']}<br>{m['place']}<br>{m['count']}</div>"
               f"<div class='log'>{esc(m['logline'])}</div></div>")
    # characters
    out.append(f"<div class='page'><h2>{m['chars_h']}</h2>")
    for name, en, idd in CHARS:
        out.append(f"<div class='ch'><b>{esc(name)}</b>{esc(idd if L else en)}</div>")
    out.append("</div>")
    # tone + rules + production
    out.append(f"<div class='page'><h2>{m['tone_h']}</h2><table>")
    for en, idd, sc_en, sc_id in TONE:
        out.append(f"<tr><th>{esc(idd if L else en)}</th><td>{esc(sc_id if L else sc_en)}</td></tr>")
    out.append(f"</table><h2>{m['rules_h']}</h2><ul>")
    for en, idd in RULES:
        out.append(f"<li>{esc(idd if L else en)}</li>")
    out.append(f"</ul><h2>{m['prod_h']}</h2><ul>")
    for en, idd in PROD:
        out.append(f"<li>{esc(idd if L else en)}</li>")
    out.append("</ul></div>")
    for s in SCENES:
        out.append("<div class='page'>")
        out.append(f"<div class='run'><span>{TITLE}</span><span>SCENE {s['n']} / {s['tc']} / +{s['dur']}</span></div>")
        out.append(f"<div class='slug'>{s['n']}. {esc(s['head'])}</div>")
        out.append(f"<div class='tags'>{m['story']}: {esc(s['time_id'] if L else s['time'])} &nbsp;·&nbsp; {m['mood']}: {esc(s['mood_id'] if L else s['mood'])} &nbsp;·&nbsp; {m['timing']}: {s['tc']} (+{s['dur']})</div>")
        out.append(f"<div class='why'><b>{m['why']}:</b> {esc(s['why_id'] if L else s['why'])}</div>")
        for b in s["beats"]:
            k = b[0]
            if k == "A":
                out.append(f"<p class='a'>{esc(b[2] if L else b[1])}</p>")
            elif k == "I":
                out.append(f"<p class='ins'>{esc(b[2] if L else b[1])}</p>")
            elif k == "T":
                out.append(f"<p class='t'>{esc(b[2] if L else b[1])}</p>")
            elif k == "D":
                _, name, pen, pid, en, idd = b
                par = pid if L else pen
                line = f"<div class='d'><div class='n'>{esc(name)}</div>"
                if par: line += f"<div class='p'>({esc(par)})</div>"
                if L:
                    line += f"<div>{esc(idd)}</div><div class='orig'>{esc(en)}</div>"
                else:
                    line += f"<div>{esc(en)}</div>"
                out.append(line + "</div>")
        if s is SCENES[-1]:
            out.append(f"<p class='end'>{m['end']}</p>")
        out.append("</div>")
    out.append("</body></html>")
    path = os.path.join(HERE, f"before-the-rope-{lang}.html")
    with open(path, "w", encoding="utf-8") as f:
        f.write("".join(out))
    return path

if __name__ == "__main__":
    total = 0
    for s in SCENES:
        mm, ss = s["dur"].split(":"); total += int(mm) * 60 + int(ss)
    print("scenes", len(SCENES), "runtime", f"{total//60}:{total%60:02d}")
    for lang in ("en", "id"):
        print(build(lang))
