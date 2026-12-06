/**
 * Plain-Indonesian OB/GYN patient glossary for interactive tap-to-define terms in ArisMom notes.
 * Educational definitions only; never diagnostic.
 */

export interface GlossaryEntry {
  term: string;
  definition: string;
}

const RAW_GLOSSARY: Array<{ keys: string[]; title: string; definition: string }> = [
  {
    keys: ['usg'],
    title: 'USG (Ultrasonografi)',
    definition: 'Pemeriksaan menggunakan gelombang suara (tanpa radiasi) untuk memantau kondisi rahim, plasenta, air ketuban, dan tumbuh kembang janin secara langsung oleh dokter.'
  },
  {
    keys: ['hpht'],
    title: 'HPHT (Hari Pertama Haid Terakhir)',
    definition: 'Tanggal hari pertama keluarnya darah pada siklus haid terakhir Mommy, digunakan sebagai patokan awal menghitung usia kehamilan dan perkiraan lahir.'
  },
  {
    keys: ['trimester', 'tm1', 'tm2', 'tm3'],
    title: 'Trimester Kehamilan',
    definition: 'Pembagian masa kehamilan menjadi tiga tahap sekitar 3 bulan: Trimester 1 (0 sampai 13 minggu), Trimester 2 (14 sampai 27 minggu), dan Trimester 3 (28 minggu hingga persalinan).'
  },
  {
    keys: ['janin', 'fetal'],
    title: 'Janin',
    definition: 'Calon bayi yang sedang berkembang di dalam rahim selama masa kehamilan.'
  },
  {
    keys: ['plasenta', 'placenta'],
    title: 'Plasenta (Ari-ari)',
    definition: 'Organ di dalam rahim yang menyalurkan oksigen dan nutrisi dari tubuh Mommy ke janin melalui tali pusat.'
  },
  {
    keys: ['previa'],
    title: 'Plasenta Previa',
    definition: 'Kondisi ketika letak ari-ari berada di bagian bawah rahim sehingga menutupi sebagian atau seluruh jalan lahir, dipastikan lewat USG oleh dokter.'
  },
  {
    keys: ['serviks', 'cervix'],
    title: 'Serviks (Leher Rahim)',
    definition: 'Bagian bawah rahim yang terhubung ke jalan lahir; selama hamil tetap menutup rapat dan akan membuka saat persalinan.'
  },
  {
    keys: ['kontraksi'],
    title: 'Kontraksi Rahim',
    definition: 'Mengencang dan mengendurnya otot rahim. Kontraksi asli menjelang persalinan terasa makin teratur, makin kuat, dan tidak hilang saat istirahat.'
  },
  {
    keys: ['dilatasi'],
    title: 'Dilatasi (Pembukaan)',
    definition: 'Ukuran membukanya leher rahim (1 sampai 10 cm) saat proses persalinan berlangsung.'
  },
  {
    keys: ['caesar', 'sc'],
    title: 'Operasi Caesar (Sectio Caesarea)',
    definition: 'Tindakan persalinan melalui sayatan pada dinding perut dan rahim atas indikasi medis demi keselamatan ibu dan bayi.'
  },
  {
    keys: ['preeklampsia'],
    title: 'Preeklampsia',
    definition: 'Komplikasi kehamilan yang ditandai tekanan darah tinggi disertai tanda gangguan organ (seperti protein di urin, nyeri ulu hati, atau pandangan kabur) yang wajib dipantau ketat oleh dokter.'
  },
  {
    keys: ['eklampsia'],
    title: 'Eklampsia',
    definition: 'Kondisi gawat darurat berupa kejang pada ibu hamil akibat preeklampsia berat; membutuhkan penanganan segera di IGD.'
  },
  {
    keys: ['anemia', 'hemoglobin', 'hb'],
    title: 'Hemoglobin (Hb) & Anemia',
    definition: 'Hemoglobin adalah protein sel darah merah pembawa oksigen. Jika kadar Hb rendah (anemia), ibu hamil mudah lemas dan berisiko saat persalinan.'
  },
  {
    keys: ['ketuban', 'amnion', 'amniotic'],
    title: 'Air Ketuban (Cairan Amnion)',
    definition: 'Cairan pelindung yang mengelilingi janin di dalam kantung kehamilan. Jika merembes atau pecah sebelum waktunya, segera periksa ke dokter atau IGD.'
  },
  {
    keys: ['letak sungsang'],
    title: 'Letak Sungsang',
    definition: 'Posisi janin memanjang dengan bokong atau kaki berada di bagian bawah rahim (bukan kepala).'
  },
  {
    keys: ['letak lintang'],
    title: 'Letak Lintang',
    definition: 'Posisi tubuh janin melintang secara horizontal di dalam rahim, dievaluasi melalui pemeriksaan fisik dan USG.'
  },
  {
    keys: ['rahim', 'uterus'],
    title: 'Rahim (Uterus)',
    definition: 'Organ reproduksi wanita tempat janin tumbuh dan berkembang selama kehamilan.'
  },
  {
    keys: ['ovarium'],
    title: 'Ovarium (Indung Telur)',
    definition: 'Sepasang organ di kanan dan kiri rahim yang menghasilkan sel telur dan hormon kewanitaan.'
  },
  {
    keys: ['endometrium'],
    title: 'Endometrium (Dinding Rahim)',
    definition: 'Lapisan terdalam rahim tempat menempelnya hasil pembuahan pada awal kehamilan, atau yang luruh saat menstruasi.'
  },
  {
    keys: ['mioma'],
    title: 'Mioma Uteri',
    definition: 'Pertumbuhan jaringan otot jinak pada dinding rahim yang dipantau ukuran dan letaknya melalui pemeriksaan USG.'
  },
  {
    keys: ['flek'],
    title: 'Flek (Bercak Darah)',
    definition: 'Bercak darah sedikit berwarna merah muda atau kecokelatan. Saat hamil, setiap bercak darah sebaiknya dikonsultasikan agar penyebabnya jelas.'
  },
  {
    keys: ['pendarahan', 'perdarahan'],
    title: 'Perdarahan Jalan Lahir',
    definition: 'Keluarnya darah dari jalan lahir. Bila darah segar mengalir banyak atau disertai nyeri perut dan pusing, segera ke IGD.'
  },
  {
    keys: ['keguguran', 'abortus'],
    title: 'Keguguran (Abortus)',
    definition: 'Berhentinya kehamilan secara alami sebelum usia kehamilan mencapai 20 minggu.'
  },
  {
    keys: ['ektopik'],
    title: 'Kehamilan Ektopik',
    definition: 'Kehamilan yang tumbuh di luar rongga rahim (paling sering di saluran tuba), dapat memicu nyeri perut satu sisi dan membutuhkan evaluasi dokter segera.'
  },
  {
    keys: ['igd'],
    title: 'IGD (Instalasi Gawat Darurat)',
    definition: 'Unit layanan darurat 24 jam di rumah sakit untuk penanganan cepat kondisi medis mendesak.'
  },
  {
    keys: ['gerd', 'gastritis'],
    title: 'GERD & Gastritis (Asam Lambung)',
    definition: 'Naiknya asam lambung atau iritasi dinding lambung yang sering memicu rasa perih di ulu hati dan mual selama kehamilan.'
  },
  {
    keys: ['morning sickness'],
    title: 'Morning Sickness',
    definition: 'Mual dan muntah yang umum terjadi pada awal kehamilan akibat perubahan hormon, meski bisa terasa kapan saja sepanjang hari.'
  },
];

export const GLOSSARY_MAP = new Map<string, GlossaryEntry>();
for (const item of RAW_GLOSSARY) {
  for (const key of item.keys) {
    GLOSSARY_MAP.set(key.toLowerCase(), {
      term: item.title,
      definition: item.definition,
    });
  }
}

export const GLOSSARY_TERMS = Array.from(GLOSSARY_MAP.keys()).sort((a, b) => b.length - a.length);
