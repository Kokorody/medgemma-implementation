import { useState } from 'react';
import { X, ShieldCheck, Lock, FileText, AlertTriangle, CheckCircle, Scale, Sparkles } from 'lucide-react';

interface TermsPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'terms' | 'privacy' | 'safety';
}

export default function TermsPrivacyModal({
  isOpen,
  onClose,
  defaultTab = 'terms'
}: TermsPrivacyModalProps) {
  const [activeTab, setActiveTab] = useState<'terms' | 'privacy' | 'safety'>(defaultTab);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-brand-indigo-900/40 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn">
      <div 
        className="bg-white w-full max-w-2xl max-h-[92dvh] sm:max-h-[85vh] rounded-t-[32px] sm:rounded-[28px] shadow-soft-xl border border-brand-pink-200/30 flex flex-col overflow-hidden animate-slideUp"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* ── Header ── */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-brand-pink-200/20 flex items-center justify-between bg-brand-pink-50/40">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-brand-pink-100/60 text-brand-pink-600 flex items-center justify-center border border-brand-pink-200/30">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="modal-title" className="font-heading text-base sm:text-lg font-bold text-brand-indigo-700 leading-tight">
                Privasi & Ketentuan Layanan
              </h2>
              <p className="text-[10px] sm:text-xs text-brand-pink-600 font-bold uppercase tracking-wider">
                ArisMom AI • dr. Kemas Anhar, SpOG (Klinik Arissa)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-text-secondary hover:text-brand-pink-600 hover:bg-brand-pink-50 rounded-full transition-colors cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── Tab Navigation ── */}
        <div className="flex border-b border-brand-pink-200/20 px-4 sm:px-6 gap-2 bg-white pt-2">
          {[
            { id: 'terms', label: 'Syarat & Ketentuan', icon: FileText },
            { id: 'privacy', label: 'Kebijakan Privasi (UU PDP)', icon: Lock },
            { id: 'safety', label: 'Keamanan Medis AI', icon: Scale },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`tap-target py-2.5 px-3 sm:px-4 text-xs sm:text-sm font-bold flex items-center gap-1.5 border-b-2 transition-all cursor-pointer ${
                  isActive
                    ? 'border-brand-pink-600 text-brand-pink-600 bg-brand-pink-50/40 rounded-t-xl'
                    : 'border-transparent text-text-secondary hover:text-brand-indigo-600'
                }`}
              >
                <TabIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── Scrollable Body ── */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 text-xs sm:text-sm text-text-primary space-y-4 leading-relaxed font-sans">
          
          {/* TAB 1: SYARAT & KETENTUAN */}
          {activeTab === 'terms' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-brand-indigo-50/60 p-4 rounded-2xl border border-brand-indigo-200/25">
                <span className="font-bold text-brand-indigo-700 block text-xs uppercase tracking-wider mb-1">
                  1. Sifat Layanan (Educational AI Triage)
                </span>
                <p className="text-text-secondary text-xs leading-relaxed">
                  ArisMom adalah asisten informasi klinis berbasis kecerdasan buatan (Google MedGemma & Gemini) yang dikembangkan untuk mendukung pasien <strong>dr. Kemas Anhar, SpOG, MARS di Klinik Arissa</strong>. Layanan ini bertujuan memberikan edukasi awal, triase gejala kebidanan & kandungan, serta mengarahkan pemeriksaan USG langsung ke dokter spesialis.
                </p>
              </div>

              <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200/30">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-800 block text-xs uppercase tracking-wider mb-1">
                      2. Bukan Pengganti Diagnosis Medis Langsung
                    </span>
                    <p className="text-amber-900/80 text-xs leading-relaxed">
                      Informasi yang disajikan oleh sistem AI ini <strong>BUKAN merupakan diagnosis definitif, resep obat klinis resmi, ataupun saran terapi medis final</strong>. Keputusan klinis yang akurat wajib ditegakkan melalui pemeriksaan fisik langsung, palpasi, dan pemeriksaan USG oleh dokter spesialis obstetri & ginekologi.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  3. Batasan Penggunaan & Perilaku Pengguna
                </h4>
                <ul className="list-disc pl-4 space-y-1.5 text-text-secondary text-xs">
                  <li>Pengguna dilarang menggunakan platform untuk memohon resep obat keras, narkotika, atau obat penggugur kandungan mandiri (misoprostol/cytotec).</li>
                  <li>Pengguna dilarang melakukan upaya injeksi instruksi (prompt injection/jailbreak) atau eksploitasi sistem.</li>
                  <li>Pengguna disarankan untuk memberikan informasi gejala yang sejujur-jujurnya agar triase dapat berjalan secara optimal.</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  4. Penanganan Gawat Darurat (Red Flags)
                </h4>
                <p className="text-text-secondary text-xs">
                  Jika Mommy mengalami perdarahan banyak, nyeri hebat, ketuban pecah, pingsan, atau kejang, <strong>SEGERA hubungi layanan darurat 119 atau langsung menuju ke Instalasi Gawat Darurat (IGD) rumah sakit terdekat</strong> tanpa menunggu jawaban dari sistem AI ini.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: KEBIJAKAN PRIVASI (UU PDP NO. 27/2022) */}
          {activeTab === 'privacy' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/30">
                <div className="flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-emerald-800 block text-xs uppercase tracking-wider mb-1">
                      Kepatuhan UU No. 27 Tahun 2022 (UU PDP)
                    </span>
                    <p className="text-emerald-900/80 text-xs leading-relaxed">
                      Kami menghormati dan melindungi hak privasi serta data kesehatan pribadi Mommy sesuai dengan ketentuan peraturan perundang-undangan Republik Indonesia tentang Pelindungan Data Pribadi (UU PDP).
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  1. Prinsip Minimisasi Data (Data Minimization)
                </h4>
                <p className="text-text-secondary text-xs">
                  Kami <strong>tidak pernah meminta Nomor Induk Kependudukan (NIK), foto KTP, alamat rumah, atau nomor kartu kredit</strong>. Mommy bebas menggunakan nama panggilan atau inisial untuk berkonsultasi.
                </p>

                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  2. Pemrosesan Data Transien & Aman (In-Memory Processing)
                </h4>
                <p className="text-text-secondary text-xs">
                  Data keluhan kesehatan dan foto medis yang Mommy unggah hanya diproses sementara dalam memori server untuk menghasilkan ringkasan triase dan penjelasan istilah medis. Kami <strong>tidak memperjualbelikan data Mommy kepada pihak ketiga, broker data, ataupun pengiklan komersial</strong>.
                </p>

                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  3. Hak Pengguna untuk Menghapus Data (Right to Erasure)
                </h4>
                <p className="text-text-secondary text-xs">
                  Mommy memiliki hak penuh untuk mereset dan menghapus riwayat konsultasi sesi kapan pun dengan menekan tombol <strong>"Ulangi Konsultasi"</strong> di bagian atas layar.
                </p>

                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  4. Enkripsi dan Keamanan Jaringan
                </h4>
                <p className="text-text-secondary text-xs">
                  Seluruh komunikasi antara perangkat ponsel Mommy (termasuk dari browser Instagram/Linktree) dan peladen diproteksi menggunakan protokol enkripsi standar industri HTTPS (TLS 1.3) serta perlindungan header keamanan ketat.
                </p>

                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  5. Transfer Data Pemrosesan AI Lintas Batas (UU PDP Pasal 56)
                </h4>
                <p className="text-text-secondary text-xs">
                  Untuk penalaran klinis dan inferensi model medis terspesialisasi (MedGemma), sistem memanfaatkan infrastruktur Google Cloud, Google GenAI, dan Modal Inc. (serverless GPU compute). Sebelum dikirimkan, teks keluhan disaring secara ketat oleh gerbang peladen kami untuk menyamarkan seluruh identitas sensitif (NIK, nomor telepon, kartu identitas/kredit, BPJS). Pemrosesan lintas batas tunduk pada standar kontrak kepatuhan, transmisi terenkripsi TLS 1.3, dan kebijakan tanpa retensi data permanen di peladen inferensi pihak ketiga.
                </p>

                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  6. Pasien Remaja & Pendampingan Wali (UU PDP Pasal 25)
                </h4>
                <p className="text-text-secondary text-xs">
                  Bagi pasien berusia di bawah 18 tahun (ibu hamil usia muda), penggunaan layanan triase ini disarankan mendapatkan persetujuan atau didampingi oleh orang tua, wali sah, atau suami.
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: KEAMANAN MEDIS AI */}
          {activeTab === 'safety' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-brand-pink-50/70 p-4 rounded-2xl border border-brand-pink-200/30">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-brand-pink-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-brand-pink-700 block text-xs uppercase tracking-wider mb-1">
                      Arsitektur AI Berpagar Medis (Safety Guardrails)
                    </span>
                    <p className="text-text-secondary text-xs leading-relaxed">
                      Sistem ini dirancang khusus dengan 4 lapis perlindungan berjenjang untuk mencegah halusinasi medis dan mematuhi etika kedokteran spesialis kebidanan.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  1. Filter Resep Farmakologis Otomatis
                </h4>
                <p className="text-text-secondary text-xs">
                  Sistem dilengkapi filter regex sisi server yang otomatis memblokir dan menyensor pemberian dosis obat keras, antibiotik terarah, dan obat-obatan risiko tinggi yang memerlukan resep dokter fisik.
                </p>

                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  2. Triase Otomatis Kondisi Darurat (Emergency SBAR)
                </h4>
                <p className="text-text-secondary text-xs">
                  Jika algoritma mendeteksi kata kunci tanda bahaya kehamilan, sistem akan langsung memotong alur chat dan memberikan kartu rujukan darurat ke IGD terdekat atau kontak darurat 119.
                </p>

                <h4 className="font-bold text-brand-indigo-700 text-xs uppercase tracking-wider">
                  3. Integrasi Langsung ke Dokter Spesialis
                </h4>
                <p className="text-text-secondary text-xs">
                  Setelah triase selesai, Mommy dapat langsung melanjutkan hasil ringkasan ke nomor WhatsApp resmi Klinik Arissa untuk menjadwalkan pemeriksaan USG 4D dan konsultasi langsung dengan <strong>dr. Kemas Anhar, SpOG, MARS</strong>.
                </p>
              </div>
            </div>
          )}

        </div>

        {/* ── Footer ── */}
        <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-t border-brand-pink-200/20 bg-brand-pink-50/30 flex items-center justify-between gap-3">
          <span className="text-[10px] text-text-secondary">
            Diperbarui: Oktober 2026 • Versi 1.1.0 (UU PDP Compliant)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="tap-target px-6 py-2.5 bg-brand-pink-600 hover:bg-brand-pink-700 text-white font-bold text-xs sm:text-sm rounded-2xl transition-all shadow-btn-rose press-feedback cursor-pointer focus-ring"
          >
            Saya Paham & Setuju
          </button>
        </div>
      </div>
    </div>
  );
}
