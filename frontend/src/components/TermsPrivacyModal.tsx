import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { X, ShieldCheck, AlertTriangle } from 'lucide-react';
import { CLINIC_CONFIG } from '../utils/clinicConfig';

interface TermsPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'terms' | 'privacy' | 'safety';
}

const TABS: Array<{ id: 'terms' | 'privacy' | 'safety'; label: string }> = [
  { id: 'terms', label: 'Syarat layanan' },
  { id: 'privacy', label: 'Kebijakan privasi' },
  { id: 'safety', label: 'Keamanan medis' },
];

export default function TermsPrivacyModal({
  isOpen,
  onClose,
  defaultTab = 'terms',
}: TermsPrivacyModalProps) {
  const [activeTab, setActiveTab] = useState<'terms' | 'privacy' | 'safety'>(defaultTab);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useDialogFocus(isOpen, dialogRef, onClose, closeBtnRef);

  if (!isOpen) return null;

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextIdx =
        e.key === 'ArrowRight'
          ? (idx + 1) % TABS.length
          : (idx - 1 + TABS.length) % TABS.length;
      setActiveTab(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'var(--backdrop)' }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="w-full max-w-2xl max-h-[92dvh] sm:max-h-[85vh] rounded-t-[22px] sm:rounded-[20px] border flex flex-col overflow-hidden animate-sheet"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--rule)',
          boxShadow: 'var(--sheet-shadow)',
        }}
      >
        {/* ── Header ── */}
        <div
          className="px-5 py-4 sm:px-6 border-b flex items-start justify-between gap-3"
          style={{ borderColor: 'var(--rule)' }}
        >
          <div>
            <p className="text-[12.5px] font-semibold" style={{ color: 'var(--mauve-deep)' }}>
              ArisMom · {CLINIC_CONFIG.clinicName}
            </p>
            <h2
              id="modal-title"
              className="font-editorial text-[21px] sm:text-[23px] font-medium leading-tight mt-0.5"
              style={{ color: 'var(--ink)' }}
            >
              Ketentuan layanan, privasi & keamanan medis
            </h2>
            <p className="text-[13px] mt-0.5" style={{ color: 'var(--muted)' }}>
              {CLINIC_CONFIG.doctorName}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela ketentuan"
            className="tap-target pressable rounded-[10px] border -mr-1 shrink-0"
            style={{
              backgroundColor: 'var(--paper)',
              borderColor: 'var(--rule)',
              color: 'var(--ink)',
            }}
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        {/* ── Accessible WAI-ARIA Tablist (Mobile-Reflow Safe, R-03 & R-39) ── */}
        <div
          role="tablist"
          aria-label="Bagian informasi hukum dan keamanan"
          className="flex overflow-x-auto border-b px-4 sm:px-6 gap-1"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--paper)' }}
        >
          {TABS.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => onTabKeyDown(e, idx)}
                className="tap-target px-3 sm:px-4 text-[13.5px] sm:text-[14px] font-bold border-b-2 whitespace-nowrap transition-colors"
                style={{
                  borderColor: isActive ? 'var(--mauve-deep)' : 'transparent',
                  color: isActive ? 'var(--mauve-deep)' : 'var(--muted)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ── Scrollable Tab Panels ── */}
        <div
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          tabIndex={0}
          className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6 text-[14px] sm:text-[14.5px] leading-relaxed space-y-4"
          style={{ color: 'var(--ink)' }}
        >
          {activeTab === 'terms' && (
            <div className="space-y-4 animate-rise">
              <div
                className="rounded-[14px] p-4 border space-y-1"
                style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)' }}
              >
                <h3 className="font-bold text-[14.5px]" style={{ color: 'var(--ink)' }}>
                  1. Sifat layanan edukasi awal
                </h3>
                <p style={{ color: 'var(--muted)' }}>
                  ArisMom adalah ruang informasi dan triase edukasi kebidanan serta kandungan untuk mendampingi pasien{' '}
                  <strong style={{ color: 'var(--ink)' }}>{CLINIC_CONFIG.doctorName}</strong> di {CLINIC_CONFIG.clinicName}. Layanan ini membantu menjelaskan keluhan awal, istilah medis, serta mengarahkan jadwal pemeriksaan langsung di klinik.
                </p>
              </div>

              <div
                className="rounded-[14px] p-4 border flex items-start gap-3"
                style={{
                  backgroundColor: 'var(--amber-bg)',
                  borderColor: 'var(--amber-rule)',
                  color: 'var(--amber-ink)',
                }}
              >
                <AlertTriangle aria-hidden="true" className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-bold text-[14.5px]">
                    2. Bukan pengganti diagnosis maupun resep dokter
                  </h3>
                  <p className="text-[13.5px] leading-relaxed">
                    Penjelasan yang ditampilkan di layar ini bukan merupakan diagnosis medis pasti, resep obat, maupun keputusan terapi akhir. Pemeriksaan fisik langsung dan pembacaan USG oleh dokter spesialis kandungan tetap wajib dilakukan untuk kepastian medis.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-bold text-[14.5px]" style={{ color: 'var(--ink)' }}>
                  3. Batasan penggunaan layanan
                </h3>
                <ul className="list-disc pl-5 space-y-1.5" style={{ color: 'var(--muted)' }}>
                  <li>Layanan tidak melayani permintaan resep obat keras, antibiotik terarah, narkotika, maupun obat penggugur kandungan mandiri.</li>
                  <li>Pengguna dilarang menyalahgunakan sistem dengan instruksi manipulasi keamanan.</li>
                  <li>Sampaikan kondisi gejala secara jujur agar panduan triase awal tetap relevan dan aman.</li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-bold text-[14.5px]" style={{ color: 'var(--ink)' }}>
                  4. Kondisi gawat darurat kebidanan
                </h3>
                <p style={{ color: 'var(--muted)' }}>
                  Apabila Mommy mengalami perdarahan banyak, nyeri perut hebat, ketuban pecah atau merembes, pandangan kabur, pingsan, atau kejang, jangan menunggu jawaban chat: langsung menuju Instalasi Gawat Darurat (IGD) terdekat atau hubungi nomor darurat <strong style={{ color: 'var(--red)' }}>119</strong>.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4 animate-rise">
              <div
                className="rounded-[14px] p-4 border flex items-start gap-3"
                style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--mauve)' }}
              >
                <ShieldCheck
                  aria-hidden="true"
                  className="w-5 h-5 shrink-0 mt-0.5"
                  style={{ color: 'var(--mauve-deep)' }}
                />
                <div className="space-y-1">
                  <h3 className="font-bold text-[14.5px]" style={{ color: 'var(--ink)' }}>
                    Pelindungan data sesuai UU No. 27 Tahun 2022 (UU PDP)
                  </h3>
                  <p className="text-[13.5px]" style={{ color: 'var(--muted)' }}>
                    Kami menghormati kerahasiaan data kesehatan pribadi Mommy sesuai ketentuan Undang-Undang Pelindungan Data Pribadi Republik Indonesia.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    1. Minimisasi identitas pribadi
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    Kami tidak pernah meminta Nomor Induk Kependudukan (NIK), foto KTP, alamat rumah, nomor BPJS, maupun kartu pembayaran. Mommy bebas memakai nama panggilan atau inisial.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    2. Pemrosesan sementara selama sesi berlangsung
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    Teks keluhan dan foto yang Mommy lampirkan hanya diproses sementara di memori sesi untuk menyusun panduan triase edukasi, serta tidak diperjualbelikan kepada pihak ketiga maupun pengiklan.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    3. Hak membersihkan sesi kapan saja
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    Mommy dapat menghapus seluruh percakapan dari layar kapan saja menggunakan tombol <strong style={{ color: 'var(--ink)' }}>Ulangi</strong> pada bagian atas halaman.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    4. Penyaringan otomatis & keamanan jaringan (UU PDP Pasal 56)
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    Seluruh koneksi menggunakan enkripsi HTTPS (TLS 1.3). Sebelum diproses oleh layanan inferensi awan (Google Cloud & Modal), server kami menyamarkan pola nomor sensitif (NIK, nomor telepon, nomor kartu, email, dan BPJS) secara otomatis tanpa penyimpanan permanen.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    5. Pasien di bawah 18 tahun (UU PDP Pasal 25)
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    Bagi pasien berusia di bawah 18 tahun, konsultasi disarankan didampingi atau diketahui oleh orang tua, wali sah, atau suami.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'safety' && (
            <div className="space-y-4 animate-rise">
              <div
                className="rounded-[14px] p-4 border space-y-1"
                style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)' }}
              >
                <h3 className="font-bold text-[14.5px]" style={{ color: 'var(--ink)' }}>
                  Pagar keamanan klinis berlapis
                </h3>
                <p style={{ color: 'var(--muted)' }}>
                  ArisMom dirancang mengikuti batasan etika komunikasi kebidanan agar informasi tetap aman bagi ibu dan janin.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    1. Pencegahan dosis obat keras tanpa pemeriksaan fisik
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    Server menyaring pemberian dosis obat keras, antibiotik, dan obat berisiko pada kehamilan karena terapi farmakologis ibu hamil wajib disesuaikan langsung oleh dokter.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    2. Deteksi dini tanda bahaya kehamilan
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    Saat terdeteksi kata kunci gejala darurat (seperti perdarahan banyak, gerak janin berkurang, atau ketuban pecah), sistem langsung menampilkan akses cepat telepon 119 dan rujukan IGD.
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-[14px]" style={{ color: 'var(--ink)' }}>
                    3. Pembacaan USG langsung oleh dokter spesialis
                  </h4>
                  <p style={{ color: 'var(--muted)' }}>
                    AI tidak menginterpretasikan foto hasil USG agar tidak terjadi salah baca ukuran maupun kondisi janin. Kami membantu Mommy meneruskan ringkasan keluhan ke WhatsApp {CLINIC_CONFIG.clinicName} untuk pemeriksaan bersama <strong style={{ color: 'var(--ink)' }}>{CLINIC_CONFIG.doctorName}</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div
          className="px-5 py-3.5 sm:px-6 border-t flex items-center justify-between gap-3 pb-[max(env(safe-area-inset-bottom,14px),14px)]"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--paper)' }}
        >
          <span className="text-[12px]" style={{ color: 'var(--muted)' }}>
            Klinik Arissa · Palembang
          </span>
          <button
            type="button"
            onClick={onClose}
            className="tap-target pressable px-5 rounded-[12px] font-bold text-[14px]"
            style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
          >
            Saya mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
