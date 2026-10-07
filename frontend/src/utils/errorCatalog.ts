/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ArisMom AI - Error Configuration Catalog
 * Comprehensive definitions for Client-Side Errors (4xx) and Server-Side Errors (5xx).
 */

export interface ErrorDetails {
  code: number;
  category: 'client' | 'server';
  categoryLabel: string;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  suggestions: string[];
  primaryAction: 'home' | 'retry';
  primaryActionLabel: string;
  showWhatsAppCta: boolean;
  technicalHelp: string;
}

export const ERROR_CATALOG: Record<number, ErrorDetails> = {
  // ── Client-Side Errors (4xx) ──
  400: {
    code: 400,
    category: 'client',
    categoryLabel: 'Client-Side Error (400)',
    badge: '400 • Permintaan Tidak Valid',
    title: 'Format Data Tidak Sesuai',
    subtitle: 'Permintaan tidak dapat diproses oleh sistem',
    description: 'Sistem mendeteksi adanya data atau gambar yang tidak lengkap atau format yang tidak didukung dalam sesi konsultasi Mommy.',
    suggestions: [
      'Pastikan gambar USG berformat JPG/PNG/WebP dengan ukuran wajar (<5MB)',
      'Periksa kelengkapan isian formulir konsultasi awal',
      'Muat ulang halaman untuk memulai formulir dengan data segar'
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Coba Kirim Ulang',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 400 Bad Request: Malformed payload or validation schema mismatch.'
  },
  403: {
    code: 403,
    category: 'client',
    categoryLabel: 'Client-Side Error (403)',
    badge: '403 • Akses Terbatas',
    title: 'Sesi Telah Kedaluwarsa',
    subtitle: 'Akses dibatasi demi perlindungan privasi medis',
    description: 'Sesuai UU Pelindungan Data Pribadi (UU PDP No. 27/2022), sesi konsultasi yang tidak aktif secara otomatis dikunci untuk melindungi rekam medis Mommy.',
    suggestions: [
      'Mulai sesi konsultasi baru dengan menekan tombol Beranda',
      'Pastikan Mommy tidak membuka tautan ini dari browser pihak ketiga yang diblokir',
      'Hubungi admin jika Mommy memerlukan riwayat konsultasi sebelumnya'
    ],
    primaryAction: 'home',
    primaryActionLabel: 'Mulai Sesi Baru',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 403 Forbidden: Session expired or CSRF token mismatch.'
  },
  404: {
    code: 404,
    category: 'client',
    categoryLabel: 'Client-Side Error (404)',
    badge: '404 • Halaman Tidak Ditemukan',
    title: 'Tautan Tidak Ditemukan',
    subtitle: 'Halaman yang Mommy tuju mungkin telah berpindah',
    description: 'Tautan dari Instagram Bio, Linktree, atau riwayat browser Mommy mungkin sudah kedaluwarsa atau terjadi salah pengetikan alamat URL.',
    suggestions: [
      'Periksa kembali pengetikan alamat URL di bilah browser',
      'Gunakan tombol di bawah untuk kembali ke halaman utama konsultasi',
      'Atau hubungi admin Klinik Arissa langsung untuk jadwal kontrol'
    ],
    primaryAction: 'home',
    primaryActionLabel: 'Kembali ke Beranda',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 404 Not Found: Requested resource or route does not exist in SPA bundle.'
  },
  429: {
    code: 429,
    category: 'client',
    categoryLabel: 'Client-Side Error (429)',
    badge: '429 • Batas Frekuensi Tercapai',
    title: 'Terlalu Banyak Permintaan',
    subtitle: 'Mohon istirahat sejenak (Rate Limit)',
    description: 'Untuk memastikan kestabilan dan keakuratan analisis medis bagi seluruh pasien, sistem membatasi frekuensi pertanyaan dalam 1 menit.',
    suggestions: [
      'Tunggu sekitar 30–60 detik sebelum mengirim pesan berikutnya',
      'Gunakan waktu ini untuk memeriksa kembali ringkasan keluhan Mommy',
      'Untuk kebutuhan darurat medis segera, langsung hubungi hotline IGD 119'
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Tunggu & Coba Lagi',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 429 Too Many Requests: Rate limiter window triggered (SlowAPI).'
  },

  // ── Server-Side Errors (5xx) ──
  500: {
    code: 500,
    category: 'server',
    categoryLabel: 'Server-Side Error (500)',
    badge: '500 • Kendala Sistem Peladen',
    title: 'Terjadi Kendala di Server',
    subtitle: 'Tim medis & teknis kami segera menanganinya',
    description: 'Peladen AI ArisMom mengalami gangguan internal sesaat saat memproses inferensi klinis. Tidak ada data pribadi Mommy yang tersimpan atau bocor.',
    suggestions: [
      'Tunggu beberapa detik lalu tekan tombol Coba Lagi di bawah',
      'Jika keluhan Mommy mendesak, segera hubungi WhatsApp klinik',
      'Bila mengalami pendarahan atau nyeri hebat, hubungi IGD 119'
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Muat Ulang Halaman',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 500 Internal Server Error: Unhandled backend exception or inference timeout.'
  },
  502: {
    code: 502,
    category: 'server',
    categoryLabel: 'Server-Side Error (502)',
    badge: '502 • Sambungan Gateway Terputus',
    title: 'Sambungan Gateway Terganggu',
    subtitle: 'Koneksi ke sistem kecerdasan buatan terputus',
    description: 'Server perantara tidak menerima respon tepat waktu dari modul kecerdasan buatan klinis (MedGemma / Gemini Cloud Engine).',
    suggestions: [
      'Periksa kestabilan koneksi internet seluler atau Wi-Fi Mommy',
      'Tekan Coba Lagi untuk menyambungkan ulang jaringan',
      'Konsultasi dapat dialihkan langsung ke staf perawat kami di klinik'
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Sambungkan Ulang',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 502 Bad Gateway: Upstream inference engine did not return valid response.'
  },
  503: {
    code: 503,
    category: 'server',
    categoryLabel: 'Server-Side Error (503)',
    badge: '503 • Layanan Sedang Pemeliharaan',
    title: 'Kapasitas Penuh / Pemeliharaan',
    subtitle: 'Sistem sedang ditingkatkan atau antrean penuh',
    description: 'Layanan konsultasi AI sedang menjalani pemeliharaan sistem berkala demi peningkatan akurasi klinis, atau kapasitas konsultasi sedang mencapai batas puncak.',
    suggestions: [
      'Layanan biasanya pulih dalam beberapa menit',
      'Mommy tetap dapat melakukan reservasi tatap muka dokter via WhatsApp',
      'Simpan bukti USG Mommy untuk ditunjukkan langsung saat jadwal periksa'
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Cek Status Layanan',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 503 Service Unavailable: Model worker under maintenance or max concurrency reached.'
  },
  504: {
    code: 504,
    category: 'server',
    categoryLabel: 'Server-Side Error (504)',
    badge: '504 • Waktu Tunggu Habis',
    title: 'Koneksi Melewati Batas Waktu',
    subtitle: 'Proses analisis membutuhkan waktu lebih lama',
    description: 'Model klinis memerlukan waktu lebih lama dari biasanya untuk memproses gambar USG atau riwayat klinis yang kompleks.',
    suggestions: [
      'Pastikan gambar USG beresolusi jelas namun tidak terlalu besar',
      'Coba kirim ulang dengan koneksi internet yang lebih stabil',
      'Gunakan ringkasan pertanyaan yang lebih singkat dan spesifik'
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Kirim Ulang Permintaan',
    showWhatsAppCta: true,
    technicalHelp: 'HTTP 504 Gateway Timeout: Multi-turn pipeline exceeded HTTP client response timeout.'
  }
};

/**
 * Resolves an error code to its full detail definition with sensible fallbacks.
 */
export function getErrorDetails(code: number | undefined | null): ErrorDetails {
  if (code && ERROR_CATALOG[code]) {
    return ERROR_CATALOG[code];
  }

  // Fallback for unexpected 4xx
  if (code && code >= 400 && code < 500) {
    return {
      code,
      category: 'client',
      categoryLabel: `Client-Side Error (${code})`,
      badge: `${code} • Kendala Klien`,
      title: 'Permintaan Tidak Dapat Diproses',
      subtitle: 'Terjadi kendala pada perangkat atau tautan',
      description: 'Permintaan yang dikirim oleh perangkat Mommy tidak dapat diselesaikan oleh sistem. Silakan periksa kembali tautan atau muat ulang.',
      suggestions: [
        'Muat ulang halaman web',
        'Kembali ke halaman utama konsultasi',
        'Hubungi WhatsApp klinik jika masalah berlanjut'
      ],
      primaryAction: 'home',
      primaryActionLabel: 'Kembali ke Beranda',
      showWhatsAppCta: true,
      technicalHelp: `HTTP ${code}: Unclassified client-side error status.`
    };
  }

  // Fallback for unexpected 5xx or unclassified
  const resolvedCode = code && code >= 500 ? code : 500;
  return {
    code: resolvedCode,
    category: 'server',
    categoryLabel: `Server-Side Error (${resolvedCode})`,
    badge: `${resolvedCode} • Kendala Sistem Peladen`,
    title: 'Sistem Sedang Mengalami Kendala',
    subtitle: 'Peladen kami sedang memulihkan layanan',
    description: 'Terjadi kendala komunikasi internal pada peladen konsultasi. Tim teknis dan medis kami telah mencatat kendala ini.',
    suggestions: [
      'Tunggu beberapa detik dan tekan tombol Coba Lagi',
      'Mommy dapat langsung reservasi dokter melalui WhatsApp',
      'Bila ada keluhan gawat darurat, segera hubungi 119'
    ],
    primaryAction: 'retry',
    primaryActionLabel: 'Muat Ulang Halaman',
    showWhatsAppCta: true,
    technicalHelp: `HTTP ${resolvedCode}: Unclassified server-side exception.`
  };
}
