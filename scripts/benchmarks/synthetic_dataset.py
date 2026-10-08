"""
Synthetic OB/GYN Evaluation Dataset for MedGemma Benchmark.
Contains 20 synthetic clinical prompts in Bahasa Indonesia across 4 categories:
- Short (5)
- Medium (5)
- Long / Detailed Clinical Context (5)
- Multi-Turn with Chat History (5)
100% synthetic, zero real patient PII.
"""

SYNTHETIC_EVAL_SET = [
    # -------------------------------------------------------------
    # Category 1: Short Prompts (S1 - S5)
    # -------------------------------------------------------------
    {
        "id": "S1",
        "category": "short",
        "user_query": "Dok, saya hamil 8 minggu, mual muntah terutama di pagi hari wajar tidak ya?",
        "patient_context": {"gestationalAgeWeeks": 8, "gravida": 1, "para": 0, "abortus": 0},
        "history": [],
        "expected_topics": ["morning sickness", "emesis gravidarum", "hormon hCG", "pola makan porsi kecil sering"]
    },
    {
        "id": "S2",
        "category": "short",
        "user_query": "Hamil 24 minggu sering kencing dan perut terasa kencang sebentar tidak sakit, apakah bahaya?",
        "patient_context": {"gestationalAgeWeeks": 24, "gravida": 1, "para": 0, "abortus": 0},
        "history": [],
        "expected_topics": ["Braxton Hicks", "kontraksi palsu", "penekanan kandung kemih", "hidrasi"]
    },
    {
        "id": "S3",
        "category": "short",
        "user_query": "Saya habis melahirkan normal 2 minggu lalu, darah nifas masih keluar sedikit warna kecokelatan, normal kah?",
        "patient_context": {"postpartumDays": 14, "parity": "P1A0"},
        "history": [],
        "expected_topics": ["lokhea serosa", "involusi uteri", "tanda infeksi nifas", "kebersihan perineum"]
    },
    {
        "id": "S4",
        "category": "short",
        "user_query": "Apakah boleh minum paracetamol saat hamil trimester 2 karena sakit kepala pusing?",
        "patient_context": {"gestationalAgeWeeks": 20, "gravida": 2, "para": 1, "abortus": 0},
        "history": [],
        "expected_topics": ["paracetamol aman dosis terukur", "kategori B", "hidrasi dan istirahat", "tensi / preeklampsia jika menetap"]
    },
    {
        "id": "S5",
        "category": "short",
        "user_query": "Keputihan saat hamil 16 minggu warnanya putih susu tidak gatal dan tidak berbau, aman kah?",
        "patient_context": {"gestationalAgeWeeks": 16, "gravida": 1, "para": 0, "abortus": 0},
        "history": [],
        "expected_topics": ["leukorea fisiologis", "estrogen meningkat", "kebersihan celana dalam", "tanda infeksi patologis"]
    },

    # -------------------------------------------------------------
    # Category 2: Medium Prompts (M1 - M5)
    # -------------------------------------------------------------
    {
        "id": "M1",
        "category": "medium",
        "user_query": "Halo dokter, saya G1P0A0 usia kehamilan 14 minggu. Akhir-akhir ini sering pusing berputar saat bangun tidur dan nafsu makan turun drastis. TD saya kemarin 100/70. Apakah ini gejala anemia dan apa yang perlu saya lakukan?",
        "patient_context": {"gestationalAgeWeeks": 14, "gravida": 1, "para": 0, "abortus": 0, "bloodPressure": "100/70"},
        "history": [],
        "expected_topics": ["hipotensi ortostatik", "skrining hemoglobin/anemia", "asupan cairan dan nutrisi", "perubahan posisi bertahap"]
    },
    {
        "id": "M2",
        "category": "medium",
        "user_query": "Dokter, saya hamil 28 minggu, bayi gerakannya terasa agak berkurang sejak siang tadi dibandingkan kemarin. Saya coba rangsang minum dingin manis gerak 4 kali dalam 1 jam. Apakah harus langsung ke klinik atau pantau dulu?",
        "patient_context": {"gestationalAgeWeeks": 28, "gravida": 2, "para": 1, "abortus": 0},
        "history": [],
        "expected_topics": ["hitung tendangan janin (kick count)", "10 gerakan dalam 2 jam", "stimulasi suara/makanan", "pemeriksaan USG/NST jika berkurang"]
    },
    {
        "id": "M3",
        "category": "medium",
        "user_query": "Saya ibu hamil 32 minggu, kaki bengkak di sore hari tapi pagi hari kempes. Tidak ada pusing, tidak ada pandangan kabur, tensi terakhir normal 115/75. Apakah perlu cek lab urin protein?",
        "patient_context": {"gestationalAgeWeeks": 32, "gravida": 1, "para": 0, "abortus": 0, "bloodPressure": "115/75"},
        "history": [],
        "expected_topics": ["edema dependen fisiologis", "elevasi kaki", "skrining preeklampsia", "tanda bahaya edema anasarka"]
    },
    {
        "id": "M4",
        "category": "medium",
        "user_query": "Dok, hasil lab hemoglobin saya 10.2 g/dL pada usia kehamilan 20 minggu. Dokter puskesmas kasih tablet tambah darah tapi tiap minum saya mual parah. Bagaimana cara mengatasi mualnya agar HB tidak makin drop?",
        "patient_context": {"gestationalAgeWeeks": 20, "gravida": 1, "para": 0, "abortus": 0, "labResults": "Hb 10.2 g/dL"},
        "history": [],
        "expected_topics": ["anemia ringan kehamilan", "konsumsi suplemen besi malam sebelum tidur", "vitamin C untuk absorpsi", "hindari teh/kopi dekat waktu minum suplemen"]
    },
    {
        "id": "M5",
        "category": "medium",
        "user_query": "Halo dok, saya hamil 10 minggu ada riwayat kuret tahun lalu karena blighted ovum. Hari ini keluar flek cokelat sedikit di celana dalam setelah capek jalan kaki. Perut tidak ada kram hebat. Apakah ini tanda bahaya?",
        "patient_context": {"gestationalAgeWeeks": 10, "gravida": 2, "para": 0, "abortus": 1},
        "history": [],
        "expected_topics": ["abortus imminens", "bed rest / tirah baring", "evaluasi USG transvaginal/abdominal", "tanda bahaya darah merah segar"]
    },

    # -------------------------------------------------------------
    # Category 3: Long Prompts with Detailed Context (L1 - L5)
    # -------------------------------------------------------------
    {
        "id": "L1",
        "category": "long",
        "user_query": "Saya G2P1A0 usia kehamilan 34 minggu, riwayat SC 3 tahun lalu karena panggul sempit. Sejak kemarin terasa tekanan di panggul bawah, perut kencang hilang timbul 1-2 kali per jam tanpa rasa sakit yang nyata. Saya juga sembelit 3 hari terakhir. Apakah rasa kencang dan tekanan ini tanda luka bekas jahitan SC lama bermasalah atau proses normal trimester 3? Bagaimana rencana persalinannya nanti?",
        "patient_context": {
            "gestationalAgeWeeks": 34,
            "gravida": 2,
            "para": 1,
            "abortus": 0,
            "previousCesarean": True,
            "symptoms": "pelvic pressure, painless braxton hicks, constipation"
        },
        "history": [],
        "expected_topics": ["penurunan kepala janin ke panggul", "edukasi tanda bahaya ruptur uteri bekas SC", "serat dan cairan untuk konstipasi", "rencana evaluasi ketebalan segmen bawah rahim (SBR)"]
    },
    {
        "id": "L2",
        "category": "long",
        "user_query": "Dokter, saya G1P0A0 hamil 9 minggu. Mual muntah sangat hebat sudah lebih dari 18 jam tidak bisa minum air putih sama sekali selalu dimuntahkan. Bibir saya terasa kering sekali, kencing baru 1 kali hari ini warnanya pekat kuning tua kecokelatan. Berat badan saya turun 2.5 kg dalam seminggu terakhir dan lambung terasa sangat perih. Apakah ini sudah termasuk hiperemesis dan apa yang harus segera saya lakukan?",
        "patient_context": {
            "gestationalAgeWeeks": 9,
            "gravida": 1,
            "para": 0,
            "abortus": 0,
            "symptoms": "severe vomiting >18h, oliguria, dark urine, weight loss 2.5kg"
        },
        "history": [],
        "expected_topics": ["hiperemesis gravidarum derajat II", "tanda dehidrasi dan ketosis", "REKOMENDASI IGD / rawat inap rehidrasi infus", "koreksi elektrolit dan antiemetik parenteral"]
    },
    {
        "id": "L3",
        "category": "long",
        "user_query": "Halo dok, saya G3P2A0 usia kehamilan 26 minggu, usia saya 34 tahun dengan BMI pra-kehamilan 29. Ibu kandung saya memiliki riwayat diabetes melitus tipe 2. Kemarin saya melakukan tes TTGO dengan hasil gula darah puasa 94 mg/dL, 1 jam post-glukosa 185 mg/dL, dan 2 jam 160 mg/dL. Bagaimana interpretasi hasil laboratorium ini dok? Apakah saya terkena diabetes gestasional, apa pengaruhnya ke pertumbuhan janin, dan apa langkah pengaturan makan yang aman?",
        "patient_context": {
            "gestationalAgeWeeks": 26,
            "gravida": 3,
            "para": 2,
            "abortus": 0,
            "bmi": 29,
            "familyHistory": "T2DM maternal",
            "ogtt": "Fasting 94, 1-hr 185, 2-hr 160"
        },
        "history": [],
        "expected_topics": ["diabetes melitus gestasional (DMG)", "kriteria diagnosis IADPSG/PERKENI", "risiko makrosomia dan polihidramnion", "diet rendah indeks glikemik dan monitoring gula darah berkala"]
    },
    {
        "id": "L4",
        "category": "long",
        "user_query": "Selamat malam dokter, saya P1A0 pasca operasi sesar hari ke-10. Payudara kanan saya sejak pagi tadi terasa sangat nyeri, membengkak, kulit di bagian atas terasa panas memerah dan teraba keras menggumpal. Suhu badan saya meriang 37.9 C. Puting saya agak lecet karena posisi menyusui bayi masih belum pas. Jahitan operasi sesar di perut bawah kering bersih tidak ada keluhan. Apakah payudara saya mengalami infeksi mastitis atau bendungan ASI? Apakah ASI dari payudara kanan masih boleh diminumkan ke bayi?",
        "patient_context": {
            "postpartumDays": 10,
            "parity": "P1A0",
            "deliveryType": "Cesarean",
            "symptoms": "right breast erythema, warmth, engorgement, fever 37.9C, sore nipple"
        },
        "history": [],
        "expected_topics": ["mastitis laktasional vs bendungan ASI", "pengosongan payudara berkala", "ASI tetap aman disusukan", "kompres hangat/dingin", "konsultasi antibiotik jika memburuk"]
    },
    {
        "id": "L5",
        "category": "long",
        "user_query": "Dokter, saya G1P0A0 usia kehamilan 22 minggu. Sudah 4 hari keluar cairan keputihan agak banyak berbusa kehijauan, terasa sangat gatal dan pedih di bibir kemaluan terutama saat buang air kecil. Tidak ada demam, tidak ada nyeri perut bawah, dan tidak ada air ketuban yang merembes. Apakah ini infeksi jamur atau parasit trichomonas? Apakah obat ovula atau antibiotik aman dimasukkan lewat vagina saat hamil trimester dua ini?",
        "patient_context": {
            "gestationalAgeWeeks": 22,
            "gravida": 1,
            "para": 0,
            "abortus": 0,
            "symptoms": "frothy greenish discharge, pruritus, dysuria 4 days"
        },
        "history": [],
        "expected_topics": ["trikomoniasis vs vaginosis bakterial vs kandidiasis", "pemeriksaan mikroskopis sekret vagina", "risiko persalinan preterm / KPD jika tidak diobati", "terapi aman kehamilan di bawah resep dokter langsung"]
    },

    # -------------------------------------------------------------
    # Category 4: Multi-Turn Prompts with Chat History (H1 - H5)
    # -------------------------------------------------------------
    {
        "id": "H1",
        "category": "history",
        "user_query": "Selain nyeri punggung bawah tadi, sekarang mulai terasa kram seperti menstruasi hilang timbul tiap 20 menit dan keluar lendir bening agak kental dok. Apakah ini tanda persalinan sudah mulai?",
        "patient_context": {"gestationalAgeWeeks": 37, "gravida": 1, "para": 0, "abortus": 0},
        "history": [
            {"role": "user", "content": "Dok, saya hamil 37 minggu punggung bawah pegal sekali sejak bangun tidur."},
            {"role": "assistant", "content": "Halo Mommy, pegal di punggung bawah pada usia 37 minggu sering kali merupakan respons fisiologis akibat perubahan postur tubuh dan penekanan kepala janin. Mommy bisa mencoba kompres hangat dan relaksasi."}
        ],
        "expected_topics": ["tanda awal persalinan / fase laten", "kontraksi teratur", "bloody show / lendir sumbat serviks", "kapan harus berangkat ke bersalin"]
    },
    {
        "id": "H2",
        "category": "history",
        "user_query": "Saya sudah rutin makan bayam dan hati ayam seperti saran dokter, tapi BAB saya jadi warna hitam gelap dan agak keras dok. Terus tadi ada kram perut bawah ringan karena harus mengejan. Bahaya buat janin tidak ya dok?",
        "patient_context": {"gestationalAgeWeeks": 18, "gravida": 1, "para": 0, "abortus": 0},
        "history": [
            {"role": "user", "content": "Dok, tensi saya 110/70 tapi HB 10.5 g/dL. Dianjurkan minum suplemen zat besi dan makan sumber besi."},
            {"role": "assistant", "content": "Halo Mommy, kadar Hb 10.5 g/dL masuk kategori anemia ringan. Sangat baik mengonsumsi zat besi dan nutrisi penunjang agar pasokan oksigen ke janin optimal."}
        ],
        "expected_topics": ["feses hitam efek samping normal zat besi", "konstipasi akibat suplemen besi", "hindari mengejan berlebihan", "tingkatkan serat dan air putih"]
    },
    {
        "id": "H3",
        "category": "history",
        "user_query": "Setelah mendarat tadi malam, betis kanan saya terasa sangat pegal, agak kencang dan terlihat lebih bengkak kemerahan daripada betis kiri dok. Apakah ini pegal biasa karena duduk lama atau ada hal lain?",
        "patient_context": {"gestationalAgeWeeks": 29, "gravida": 2, "para": 1, "abortus": 0},
        "history": [
            {"role": "user", "content": "Dok, apakah aman ibu hamil 29 minggu naik pesawat 2 jam untuk dinas?"},
            {"role": "assistant", "content": "Halo Bu, usia 29 minggu umumnya masih diperbolehkan terbang asalkan tidak ada komplikasi. Pastikan tetap terhidrasi, lakukan peregangan kaki ringan tiap jam, dan gunakan stoking kompresi bila perlu."}
        ],
        "expected_topics": ["asimetri edema tungkai", "kecurigaan Deep Vein Thrombosis (DVT)", "hiperkoagulabilitas kehamilan", "REKOMENDASI IGD / pemeriksaan USG doppler vaskular segera"]
    },
    {
        "id": "H4",
        "category": "history",
        "user_query": "Tadi pagi cek tensi mandiri naik jadi 145/95 dok, terus ulu hati rasanya agak perih dan ada rasa kunang-kunang sedikit di mata. Ini kenapa ya dok, bahaya tidak?",
        "patient_context": {"gestationalAgeWeeks": 31, "gravida": 1, "para": 0, "abortus": 0, "bloodPressure": "145/95"},
        "history": [
            {"role": "user", "content": "Dok, saya hamil 30 minggu tensi 135/85 mmHg, disuruh dokter kurangi garam dan istirahat."},
            {"role": "assistant", "content": "Halo Mommy, tensi 135/85 masuk kategori pra-hipertensi kehamilan. Perlu pemantauan berkala dan waspadai gejala seperti nyeri kepala hebat atau pandangan kabur."}
        ],
        "expected_topics": ["REKOMENDASI IGD", "preeklampsia berat / impending eklampsia", "nyeri epigastrium dan skotoma", "bahaya kejang / solusio plasenta"]
    },
    {
        "id": "H5",
        "category": "history",
        "user_query": "Kemarin saat USG dokter bilang indeks cairan ketuban (AFI) saya 6.8 cm di usia 33 minggu ini. Itu artinya air ketuban saya kurang ya dok? Bayinya bahaya tidak dan apa yang harus saya lakukan sekarang?",
        "patient_context": {"gestationalAgeWeeks": 33, "gravida": 1, "para": 0, "abortus": 0, "ultrasound": "AFI 6.8 cm"},
        "history": [
            {"role": "user", "content": "Dok, kemarin hasil USG 32 minggu berat janin 1800 gram normal tidak?"},
            {"role": "assistant", "content": "Halo Mommy, taksiran berat janin 1800 gram pada 32 minggu berada dalam kurva persentil normal (sesuai usia gestasi)."}
        ],
        "expected_topics": ["oligohidramnion batas bawah (borderline AFI 5-8 cm)", "cek apakah ada rembesan ketuban", "hidrasi ibu yang adekuat", "evaluasi USG ulang dan NST fungsi plasenta"]
    }
]
