import { useState, lazy, Suspense } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Activity, Shield, Image as ImageIcon, HeartPulse, MessageCircle, Clock, Lock, ShieldCheck } from 'lucide-react';
import logo from '../image/arismomlogo-512.webp';
import { CLINIC_CONFIG, buildWhatsAppAppointmentUrl } from '../utils/clinicConfig';

const TermsPrivacyModal = lazy(() => import('./TermsPrivacyModal'));

interface LandingPageProps {
  onStart: () => void;
  onErrorTrigger?: (code: number) => void;
}

export default function LandingPage({ onStart, onErrorTrigger }: LandingPageProps) {
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsTab, setTermsTab] = useState<'terms' | 'privacy' | 'safety'>('terms');

  const openTerms = (tab: 'terms' | 'privacy' | 'safety') => {
    setTermsTab(tab);
    setShowTermsModal(true);
  };

  return (
    <div className="min-h-[100dvh] text-text-primary flex flex-col font-sans relative overflow-hidden">
      {/* Decorative ambient spheres for warm depth */}
      <div aria-hidden="true" className="absolute top-[-25%] left-[-20%] w-[550px] h-[550px] rounded-full bg-brand-pink-200/8 blur-3xl pointer-events-none animate-breathe" />
      <div aria-hidden="true" className="absolute bottom-[-20%] right-[-15%] w-[500px] h-[500px] rounded-full bg-brand-indigo-100/8 blur-3xl pointer-events-none animate-breathe [animation-delay:1.5s]" />

      {/* ── Glassmorphic Header ── */}
      <header className="px-4 sm:px-6 py-4 glassmorphism sticky top-0 z-40 border-b border-brand-pink-200/15">
        <div className="max-w-6xl mx-auto flex justify-between items-center w-full">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white border border-brand-pink-200/25 shadow-soft-md flex items-center justify-center p-1.5 shrink-0">
              <img
                src={logo}
                alt="ArisMom Logo"
                width={44}
                height={44}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <span className="font-heading text-base sm:text-lg font-bold text-brand-indigo-700 leading-tight block">ArisMom</span>
              <p className="text-[11px] text-brand-pink-600 font-bold uppercase tracking-wider mt-0.5">
                {CLINIC_CONFIG.doctorName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={buildWhatsAppAppointmentUrl(null, "Halo admin, saya dari link Instagram bio ingin tanya jadwal dokter.")}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat WhatsApp Klinik Arissa (buka di tab baru)"
              className="tap-target hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-brand-pink-700 bg-brand-pink-50 border border-brand-pink-200/30 px-3.5 py-2 rounded-2xl hover:bg-brand-pink-100 transition-colors focus-ring"
            >
              <MessageCircle aria-hidden="true" className="w-3.5 h-3.5 text-brand-pink-600" />
              Chat WhatsApp
            </a>
            <button
              onClick={onStart}
              className="tap-target text-xs sm:text-sm font-bold bg-brand-pink-600 text-white hover:bg-brand-pink-700 transition-all cursor-pointer px-4 py-2.5 rounded-2xl shadow-btn-rose focus-ring press-feedback"
            >
              Mulai Konsultasi
            </button>
          </div>
        </div>
      </header>

      {/* ── Hero Section ── */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-10 sm:py-16 z-10">
        <div className="max-w-6xl mx-auto w-full">
          <div className="flex flex-col lg:flex-row gap-10 lg:gap-16 items-center">

            {/* Left: Copy */}
            <div className="flex-1 text-center lg:text-left">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-6">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-pink-50/90 border border-brand-pink-200/40 text-brand-pink-700 text-[10px] sm:text-xs font-bold uppercase tracking-wide backdrop-blur-sm shadow-soft-md">
                    <Activity aria-hidden="true" className="w-3.5 h-3.5 text-brand-pink-500 animate-breathe" />
                    AI MedGemma & Gemini
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/40 text-emerald-800 text-[10px] sm:text-xs font-bold uppercase tracking-wide">
                    <Lock aria-hidden="true" className="w-3 h-3 text-emerald-600" />
                    Privasi UU PDP No. 27/2022
                  </div>
                </div>

                <h1 className="font-heading text-3xl sm:text-5xl lg:text-6xl font-extrabold text-brand-indigo-700 mb-5 leading-tight tracking-tight">
                  Triage & Analisis <br className="hidden sm:block" />
                  <span className="text-brand-pink-600 italic font-medium">Kesehatan Wanita</span> <br className="hidden sm:block" />
                  secara Pintar.
                </h1>

                <p className="text-text-secondary text-sm sm:text-base lg:text-lg max-w-2xl mx-auto lg:mx-0 mb-6 leading-relaxed font-medium">
                  Selamat datang Mommy dari bio Instagram! Dapatkan edukasi medis awal, arahan pemeriksaan USG langsung di klinik, serta panduan praktis kehamilan langsung bersama asisten AI terpercaya <strong>{CLINIC_CONFIG.doctorName}</strong> di {CLINIC_CONFIG.clinicName}.
                </p>

                {/* Clinic schedule card */}
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/80 border border-brand-pink-200/30 text-xs text-text-primary mb-8 shadow-soft-md">
                  <Clock aria-hidden="true" className="w-4 h-4 text-brand-pink-600 shrink-0" />
                  <span>Praktik: <strong>{CLINIC_CONFIG.schedule}</strong></span>
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start">
                  <button
                    onClick={onStart}
                    className="tap-target inline-flex items-center justify-center gap-3 bg-brand-pink-600 hover:bg-brand-pink-700 text-white px-8 py-4 rounded-[24px] font-bold text-base sm:text-lg transition-all shadow-btn-rose focus-ring press-feedback cursor-pointer hover:scale-[1.02]"
                  >
                    Mulai Konsultasi AI <ArrowRight aria-hidden="true" className="w-5 h-5" />
                  </button>
                  <a
                    href={buildWhatsAppAppointmentUrl(null, "Halo Admin Klinik Arissa, saya ingin reservasi jadwal kontrol/USG dengan dr. Kemas Anhar.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Reservasi via WhatsApp dengan dr. Kemas Anhar di Klinik Arissa (buka di tab baru)"
                    className="tap-target inline-flex items-center justify-center gap-2.5 bg-white border-2 border-brand-pink-200/50 hover:bg-brand-pink-50/50 text-brand-indigo-700 px-6 py-4 rounded-[24px] font-bold text-sm sm:text-base transition-all shadow-soft-md press-feedback focus-ring cursor-pointer"
                  >
                    <MessageCircle aria-hidden="true" className="w-5 h-5 text-brand-pink-600" />
                    Reservasi via WhatsApp
                  </a>
                </div>
              </motion.div>
            </div>

            {/* Right: Feature Cards */}
            <motion.div
              className="flex-1 w-full max-w-md lg:max-w-none grid grid-cols-1 sm:grid-cols-2 gap-4"
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: { staggerChildren: 0.1 }
                }
              }}
            >
              {[
                {
                  icon: Shield,
                  title: "Keamanan Medis Utama",
                  description: "Membatasi konsultasi pada topik kebidanan & kandungan, dan langsung merujuk ke dokter spesialis jika terdeteksi keluhan darurat."
                },
                {
                  icon: ImageIcon,
                  title: "Arahan Pemeriksaan USG",
                  description: `Punya foto hasil USG? Demi akurasi, hasil USG dibaca langsung oleh ${CLINIC_CONFIG.doctorName} di ${CLINIC_CONFIG.clinicName}. Kami bantu Mommy membuat janji periksa via WhatsApp.`
                },
                {
                  icon: HeartPulse,
                  title: "Panduan Ibu Hamil",
                  description: "Dapatkan tips harian nutrisi kehamilan, asuhan vitamin dasar, dan panduan praktis kebugaran Mommy di setiap trimester."
                },
                {
                  icon: ShieldCheck,
                  title: "Privasi Transien Terjaga",
                  description: "Data keluhan dan foto diproses dalam memori sesi sesuai UU PDP No. 27/2022 tanpa pelacakan pihak ketiga."
                }
              ].map((feature, i) => (
                <motion.div
                  key={i}
                  variants={{
                    hidden: { opacity: 0, y: 15 },
                    visible: { opacity: 1, y: 0 }
                  }}
                  className="glass-card p-5 sm:p-6 rounded-[24px] shadow-soft-md hover:shadow-soft-lg transition-shadow duration-300"
                >
                  <div className="w-10 h-10 rounded-2xl bg-brand-pink-50/80 border border-brand-pink-200/25 flex items-center justify-center text-brand-pink-600 mb-3.5">
                    <feature.icon aria-hidden="true" className="w-5 h-5" />
                  </div>
                  <h2 className="font-heading text-sm sm:text-base font-bold text-brand-indigo-700 mb-1.5">{feature.title}</h2>
                  <p className="text-xs sm:text-sm text-text-secondary font-medium leading-relaxed">{feature.description}</p>
                </motion.div>
              ))}
            </motion.div>

          </div>
        </div>
      </main>

      {/* ── Footer ── */}
      <footer className="text-center py-6 px-4 bg-brand-pink-50/80 text-[11px] sm:text-xs text-brand-indigo-700 border-t border-brand-pink-200/20 backdrop-blur-sm space-y-2">
        <nav aria-label="Informasi Kebijakan dan Layanan" className="flex flex-wrap justify-center items-center gap-1.5 sm:gap-4 font-bold text-brand-pink-700">
          <button
            type="button"
            onClick={() => openTerms('terms')}
            className="py-1.5 px-2.5 rounded-lg hover:bg-brand-pink-100/60 hover:underline cursor-pointer focus-ring"
          >
            Syarat & Ketentuan Layanan
          </button>
          <span aria-hidden="true" className="text-brand-pink-300 select-none">•</span>
          <button
            type="button"
            onClick={() => openTerms('privacy')}
            className="py-1.5 px-2.5 rounded-lg hover:bg-brand-pink-100/60 hover:underline cursor-pointer focus-ring"
          >
            Kebijakan Privasi (UU PDP)
          </button>
          <span aria-hidden="true" className="text-brand-pink-300 select-none">•</span>
          <button
            type="button"
            onClick={() => openTerms('safety')}
            className="py-1.5 px-2.5 rounded-lg hover:bg-brand-pink-100/60 hover:underline cursor-pointer focus-ring"
          >
            Pedoman Keamanan Medis AI
          </button>
          {onErrorTrigger && (
            <>
              <span aria-hidden="true" className="text-brand-pink-300 select-none">•</span>
              <button
                type="button"
                onClick={() => onErrorTrigger(404)}
                className="py-1.5 px-2.5 rounded-lg hover:underline cursor-pointer text-text-secondary hover:text-brand-pink-600 focus-ring"
                title="Lihat Halaman Kendala Sistem & Error (4xx / 5xx)"
              >
                Pusat Kendala (4xx/5xx)
              </button>
            </>
          )}
        </nav>
        <p className="max-w-3xl mx-auto uppercase tracking-wider text-[11px] text-text-secondary font-semibold pt-1">
          PENTING: ASISTEN AI INI UNTUK EDUKASI DAN BUKAN PENGGANTI PEMERIKSAAN LANGSUNG DENGAN DOKTER SPESIALIS KANDUNGAN.
        </p>
      </footer>

      {/* ── Modal (Lazy Loaded) ── */}
      {showTermsModal && (
        <Suspense fallback={null}>
          <TermsPrivacyModal
            isOpen={showTermsModal}
            onClose={() => setShowTermsModal(false)}
            defaultTab={termsTab}
          />
        </Suspense>
      )}
    </div>
  );
}
