/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ArisMom Plain-Indonesian Error Configuration Catalog
 */

export interface ErrorDetails {
  code: number;
  category: 'client' | 'server';
  categoryLabel: string;
  title: string;
  subtitle: string;
  description: string;
  suggestions: string[];
  primaryAction: 'home' | 'retry';
  primaryActionLabel: string;
  technicalHelp: string;
}

export const ERROR_CATALOG: Record<number, ErrorDetails> = {
  400: {
    code: 400,
    category: 'client',
    categoryLabel: 'Kendala format kiriman',
    title: 'Data belum dapat diproses',
    subtitle: 'Ada isian atau foto yang perlu diperiksa kembali',
    description:
      'Sistem mendeteksi format foto atau isian yang belum lengkap. Tidak ada data pribadi Mommy yang hilang.',
    suggestions: [
      'Gunakan foto berformat JPG, PNG, atau WebP dengan ukuran di bawah 5 MB',
      'Periksa kembali kelengkapan teks pertanyaan Mommy',
      'Muat ulang halaman untuk memulai dari awal bila diperlukan',
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Coba kirim ulang',
    technicalHelp: 'HTTP 400 Bad Request: Payload validation mismatch.',
  },
  403: {
    code: 403,
    category: 'client',
    categoryLabel: 'Sesi ditutup demi privasi',
    title: 'Sesi konsultasi telah berakhir',
    subtitle: 'Sesi lama ditutup otomatis agar tetap aman',
    description:
      'Sesi yang sudah tidak aktif ditutup supaya percakapan Mommy tidak terbuka bagi orang lain.',
    suggestions: [
      'Mulai sesi konsultasi baru melalui tombol Beranda di bawah',
      'Buka alamat aris.mom langsung di browser Safari atau Chrome bila terkendala',
      'Hubungi admin WhatsApp Klinik Arissa bila ingin menjadwalkan kontrol',
    ],
    primaryAction: 'home',
    primaryActionLabel: 'Mulai sesi baru',
    technicalHelp: 'HTTP 403 Forbidden: Session expired.',
  },
  404: {
    code: 404,
    category: 'client',
    categoryLabel: 'Alamat tidak ditemukan',
    title: 'Halaman tidak ditemukan',
    subtitle: 'Tautan yang dibuka mungkin sudah berubah',
    description:
      'Tautan dari bio Instagram, pesan lama, atau pengetikan alamat mungkin sudah berpindah.',
    suggestions: [
      'Tekan tombol Kembali ke beranda untuk membuka ruang konsultasi ArisMom',
      'Periksa kembali alamat web di bilah browser',
      'Hubungi admin Klinik Arissa bila Mommy langsung ingin daftar periksa',
    ],
    primaryAction: 'home',
    primaryActionLabel: 'Kembali ke beranda',
    technicalHelp: 'HTTP 404 Not Found: Unmatched SPA route.',
  },
  429: {
    code: 429,
    category: 'client',
    categoryLabel: 'Jeda antrean pesan',
    title: 'Pesan terkirim terlalu berdekatan',
    subtitle: 'Mohon tunggu sebentar sebelum mengirim lagi',
    description:
      'Agar layanan tetap lancar bagi semua pasien, pengiriman pesan dibatasi beberapa kali setiap menit.',
    suggestions: [
      'Tunggu sekitar 30 sampai 60 detik sebelum mencoba kembali',
      'Rangkum keluhan Mommy dalam satu pesan yang jelas',
      'Untuk kondisi darurat medis, langsung hubungi IGD 119 tanpa menunggu',
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Coba lagi sekarang',
    technicalHelp: 'HTTP 429 Too Many Requests: Per-minute rate window active.',
  },
  500: {
    code: 500,
    category: 'server',
    categoryLabel: 'Gangguan sistem sementara',
    title: 'Layanan sedang mengalami kendala',
    subtitle: 'Pesan Mommy belum dapat dijawab saat ini',
    description:
      'Server ArisMom mengalami kendala sesaat ketika menyusun jawaban. Data keluhan Mommy tetap aman.',
    suggestions: [
      'Tunggu beberapa detik lalu tekan tombol Muat ulang di bawah',
      'Hubungi admin WhatsApp Klinik Arissa untuk jadwal konsultasi dokter',
      'Bila mengalami perdarahan banyak atau nyeri hebat, segera ke IGD atau telepon 119',
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Muat ulang halaman',
    technicalHelp: 'HTTP 500 Internal Server Error: Upstream exception.',
  },
  502: {
    code: 502,
    category: 'server',
    categoryLabel: 'Sambungan terputus sementara',
    title: 'Koneksi ke layanan belum terhubung',
    subtitle: 'Jaringan sedang memulihkan sambungan',
    description:
      'Sambungan ke server konsultasi terputus sementara sehingga balasan belum tampil.',
    suggestions: [
      'Periksa sinyal internet seluler atau Wi-Fi Mommy',
      'Tekan tombol Sambungkan ulang setelah beberapa saat',
      'Gunakan tombol WhatsApp klinik bila ingin langsung membuat janji periksa',
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Sambungkan ulang',
    technicalHelp: 'HTTP 502 Bad Gateway: Upstream worker unreachable.',
  },
  503: {
    code: 503,
    category: 'server',
    categoryLabel: 'Antrean penuh atau pemeliharaan',
    title: 'Layanan sedang padat atau dirawat',
    subtitle: 'Silakan coba kembali beberapa menit lagi',
    description:
      'Ruang konsultasi sedang melayani batas antrean penuh atau menjalani perawatan singkat.',
    suggestions: [
      'Coba buka kembali dalam beberapa menit ke depan',
      'Reservasi pemeriksaan tatap muka dokter tetap buka melalui WhatsApp klinik',
      'Simpan foto USG Mommy untuk ditunjukkan langsung saat jadwal periksa',
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Periksa kembali layanan',
    technicalHelp: 'HTTP 503 Service Unavailable: Maintenance or concurrency limit.',
  },
  504: {
    code: 504,
    category: 'server',
    categoryLabel: 'Waktu tunggu habis',
    title: 'Balasan memerlukan waktu terlalu lama',
    subtitle: 'Koneksi melewati batas waktu tunggu',
    description:
      'Proses pembacaan pesan atau pengiriman foto melebihi batas waktu jaringan.',
    suggestions: [
      'Pastikan sinyal internet stabil sebelum mengirim ulang',
      'Gunakan pertanyaan yang singkat dan jelas',
      'Hubungi WhatsApp klinik bila Mommy membutuhkan jadwal kontrol segera',
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Kirim ulang permintaan',
    technicalHelp: 'HTTP 504 Gateway Timeout: Upstream response timeout.',
  },
};

export function getErrorDetails(code: number | undefined | null): ErrorDetails {
  if (code && ERROR_CATALOG[code]) {
    return ERROR_CATALOG[code];
  }

  if (code && code >= 400 && code < 500) {
    return {
      code,
      category: 'client',
      categoryLabel: 'Kendala halaman',
      title: 'Permintaan belum dapat diproses',
      subtitle: 'Silakan kembali ke beranda atau muat ulang',
      description:
        'Halaman yang Mommy buka tidak dapat diselesaikan. Silakan kembali ke ruang konsultasi utama.',
      suggestions: [
        'Kembali ke halaman beranda konsultasi',
        'Muat ulang browser Mommy',
        'Hubungi WhatsApp Klinik Arissa bila memerlukan bantuan jadwal',
      ],
      primaryAction: 'home',
      primaryActionLabel: 'Kembali ke beranda',
      technicalHelp: `HTTP ${code}: Unclassified client status.`,
    };
  }

  const resolvedCode = code && code >= 500 ? code : 500;
  return {
    code: resolvedCode,
    category: 'server',
    categoryLabel: 'Gangguan sistem sementara',
    title: 'Layanan sedang memulihkan koneksi',
    subtitle: 'Silakan coba lagi sebentar lagi',
    description:
      'Terjadi kendala sementara pada server konsultasi. Mommy tetap dapat menghubungi klinik via WhatsApp.',
    suggestions: [
      'Tunggu beberapa detik lalu tekan Muat ulang halaman',
      'Hubungi admin WhatsApp Klinik Arissa untuk reservasi dokter',
      'Bila ada keluhan darurat, segera telepon 119',
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Muat ulang halaman',
    technicalHelp: `HTTP ${resolvedCode}: Unclassified server status.`,
  };
}
