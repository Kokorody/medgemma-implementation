/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import Disclaimer from './components/Disclaimer';
import ChatBubble from './components/ChatBubble';
import ChatInput from './components/ChatInput';
import LandingPage from './components/LandingPage';

// Lazy-load non-landing flows to optimize initial homepage load & TTI
const OnboardingForm = lazy(() => import('./components/OnboardingForm'));
const TermsPrivacyModal = lazy(() => import('./components/TermsPrivacyModal'));
const ErrorPage = lazy(() => import('./components/ErrorPage'));
import { ChatMessage, PatientContext } from './types';
import { fetchAIResponse } from './services/apiService';
import { CLINIC_CONFIG, buildWhatsAppAppointmentUrl } from './utils/clinicConfig';
import { Activity, RotateCcw, Phone, Pill, Search, HeartPulse, CalendarCheck, MessageCircle, ShieldCheck } from 'lucide-react';
import logo from './image/arismomlogo-512.webp';

/**
 * Detects if the current URL points to an error code or unrecognized path.
 * Supports /404, /500, /429, /error/503, ?error=404, or unrecognized URLs.
 */
function parseErrorFromUrl(): number | null {
  if (typeof window === 'undefined') return null;

  // 1. Check search params: ?error=404 or ?status=500
  const params = new URLSearchParams(window.location.search);
  const errorParam = params.get('error') || params.get('status') || params.get('code');
  if (errorParam) {
    const code = parseInt(errorParam, 10);
    if (!isNaN(code) && code >= 400 && code < 600) {
      return code;
    }
    return 404;
  }

  // 2. Check path: /404, /500, /error, or unknown paths
  const path = window.location.pathname.toLowerCase().replace(/^\/+|\/+$/g, '');
  if (path && path !== 'index.html') {
    const directCode = parseInt(path, 10);
    if (!isNaN(directCode) && directCode >= 400 && directCode < 600) {
      return directCode;
    }
    if (path.startsWith('error')) {
      const parts = path.split('/');
      if (parts.length > 1) {
        const subCode = parseInt(parts[1], 10);
        if (!isNaN(subCode) && subCode >= 400 && subCode < 600) {
          return subCode;
        }
      }
      return 404;
    }
    // Any unrecognized path (e.g. broken Linktree or expired Instagram bio link) -> 404
    return 404;
  }

  return null;
}

export default function App() {
  const [errorCode, setErrorCode] = useState<number | null>(() => parseErrorFromUrl());
  const [showLanding, setShowLanding] = useState(true);
  const [patientContext, setPatientContext] = useState<PatientContext | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'ai',
      content: `Halo Mommy, selamat datang di ArisMom AI bersama ${CLINIC_CONFIG.doctorName} (${CLINIC_CONFIG.clinicName}). Ada yang bisa saya bantu hari ini seputar kehamilan, promil, atau keluhan kewanitaan Mommy? Mommy juga bisa mengunggah foto keluhan medis atau hasil USG untuk penjelasan medis awal bersama panduan dokter ya. 😊`,
      timestamp: new Date()
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputText, setInputText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Sync with browser back/forward history navigation
  useEffect(() => {
    const handlePopState = () => {
      setErrorCode(parseErrorFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleClearError = () => {
    setErrorCode(null);
    if (window.history && window.history.pushState) {
      window.history.pushState({}, '', '/');
    }
    setShowLanding(true);
  };

  const handleRetryError = () => {
    setErrorCode(null);
    if (window.history && window.history.pushState) {
      window.history.pushState({}, '', '/');
    }
    window.location.reload();
  };

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, isLoading]);

  const handleResetChat = () => {
    setPatientContext(null);
    setShowLanding(true);
    setShowResetConfirm(false);
    setInputText('');
    setMessages([
      {
        id: 'welcome-msg',
        role: 'ai',
        content: `Halo Mommy, selamat datang di ArisMom AI bersama ${CLINIC_CONFIG.doctorName} (${CLINIC_CONFIG.clinicName}). Ada yang bisa saya bantu hari ini seputar kehamilan, promil, atau keluhan kewanitaan Mommy? Mommy juga bisa mengunggah foto keluhan medis atau hasil USG untuk penjelasan medis awal bersama panduan dokter ya. 😊`,
        timestamp: new Date()
      }
    ]);
  };

  const handleSendMessage = async (
    text: string,
    hasImage: boolean,
    imageData?: string,
    mimeType?: string,
    overrideContext?: PatientContext
  ) => {
    // Add user message
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text || "Saya telah mengunggah foto keluhan medis ini, mohon analisis klinis awalnya.",
      timestamp: new Date(),
      hasImage,
      imageData,
      imageMimeType: mimeType
    };

    const currentMessages = [...messages, userMsg];
    setMessages(currentMessages);
    setIsLoading(true);

    const aiMsgId = (Date.now() + 1).toString();
    let hasCreatedAiMsg = false;

    try {
      const activeContext = overrideContext !== undefined ? overrideContext : patientContext;
      const response = await fetchAIResponse(
        currentMessages,
        hasImage,
        activeContext || undefined,
        (chunkText, chunkRole) => {
          if (!hasCreatedAiMsg) {
            hasCreatedAiMsg = true;
            setIsLoading(false);
            setMessages(prev => [
              ...prev,
              {
                id: aiMsgId,
                role: chunkRole || 'ai',
                content: chunkText,
                timestamp: new Date()
              }
            ]);
          } else {
            setMessages(prev =>
              prev.map(m => m.id === aiMsgId ? { ...m, content: chunkText, role: chunkRole || m.role } : m)
            );
          }
        }
      );

      if (hasCreatedAiMsg) {
        setMessages(prev =>
          prev.map(m => m.id === aiMsgId ? { ...m, content: response.content, role: response.role } : m)
        );
      } else {
        setMessages(prev => [...prev, response]);
      }
    } catch (error) {
      console.error("Failed to fetch response", error);
      if (!hasCreatedAiMsg) {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'system_triage',
          content: "Mohon maaf Mommy, terjadi kendala saat terhubung ke server. Jika Mommy membutuhkan bantuan cepat, silakan langsung hubungi kontak WhatsApp klinik kami ya.",
          timestamp: new Date()
        }]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleOnboardingComplete = (context: PatientContext) => {
    const cleanContext: PatientContext = {
      ...context,
      hasImage: false,
      imageData: undefined,
      imageMimeType: undefined,
    };
    setPatientContext(cleanContext);
    handleSendMessage(
      context.chiefComplaint,
      !!context.hasImage,
      context.imageData,
      context.imageMimeType,
      context
    );
  };

  // Smart Action Panel chips — populate input text field
  const smartActions = [
    { icon: Pill, label: "Vitamin Checkup", text: "Vitamin kehamilan apa saja yang bagus untuk perkembangan janin?" },
    { icon: Search, label: "Periksa USG", text: "Bisa tolong bantu analisis awal temuan dan istilah medis pada foto hasil USG ini?" },
    { icon: HeartPulse, label: "Gejala Trimester", text: "Bagaimana panduan keluhan umum di trimester saat ini?" },
    { icon: CalendarCheck, label: "Jadwal Praktik", text: "Kapan jadwal praktik dokter kandungan di klinik?" },
    { icon: MessageCircle, label: "Chat Admin WA", text: "Halo dokter, saya ingin info nomor WhatsApp untuk reservasi langsung di klinik." },
  ];

  const handleChipClick = (chipText: string) => {
    setInputText(chipText);
  };

  // ═══ Route & Error Page Interceptor ═══
  if (errorCode !== null) {
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-brand-pink-50/50"><div className="w-8 h-8 rounded-full border-2 border-brand-pink-600 border-t-transparent animate-spin" /></div>}>
        <ErrorPage
          statusCode={errorCode}
          patientContext={patientContext}
          onReset={handleClearError}
          onRetry={handleRetryError}
        />
      </Suspense>
    );
  }

  if (showLanding) {
    return (
      <LandingPage
        onStart={() => {
          setShowLanding(false);
        }}
        onErrorTrigger={(code) => setErrorCode(code)}
      />
    );
  }

  if (!patientContext) {
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-brand-pink-50/50"><div className="w-8 h-8 rounded-full border-2 border-brand-pink-600 border-t-transparent animate-spin" /></div>}>
        <OnboardingForm onComplete={handleOnboardingComplete} />
      </Suspense>
    );
  }

  return (
    <div className="flex flex-col h-[100dvh] font-sans text-text-primary relative">

      {/* ═══ Floating Glass Header (Section A) ═══ */}
      <div className="w-full max-w-4xl mx-auto px-3 py-2.5 sm:px-4 sm:py-3 shrink-0 z-40">
        <header className="flex items-center justify-between px-3.5 py-2.5 sm:px-5 sm:py-3.5 glassmorphism rounded-[24px] shadow-soft-lg">

          {/* Left: Logo + Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 flex items-center justify-center rounded-2xl overflow-hidden bg-white shadow-soft-md border border-brand-pink-200/20">
              <img src={logo} alt="ArisMom Logo" className="w-full h-full object-contain p-1" />
            </div>
            <div>
              <h1 className="font-heading text-sm sm:text-lg font-bold text-brand-indigo-700 leading-tight">ArisMom AI</h1>
              <p className="text-[9px] sm:text-[10px] text-brand-pink-600 font-bold uppercase tracking-wider mt-0.5 truncate max-w-[150px] sm:max-w-none">
                {CLINIC_CONFIG.doctorName}
              </p>
            </div>
          </div>

          {/* Right: WhatsApp + Reset + Emergency + Terms */}
          <div className="flex items-center gap-1 sm:gap-2">
            
            {/* WhatsApp Appointment CTA */}
            <a
              href={buildWhatsAppAppointmentUrl(patientContext)}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target hidden sm:flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/40 rounded-2xl transition-all text-[11px] font-bold press-feedback focus-ring"
              title="Chat WhatsApp Klinik Arissa"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp</span>
            </a>

            {/* Privacy & Terms Icon Button */}
            <button
              onClick={() => setShowTermsModal(true)}
              className="tap-target text-text-secondary hover:text-brand-pink-600 p-2 sm:px-3 sm:py-2 rounded-2xl hover:bg-brand-pink-50/50 transition-all cursor-pointer focus-ring text-[11px] font-bold flex items-center gap-1"
              title="Syarat, Ketentuan & Kebijakan Privasi"
              aria-label="Informasi Privasi"
            >
              <ShieldCheck className="w-4 h-4 text-brand-pink-500" />
              <span className="hidden md:inline">Privasi</span>
            </button>

            {/* Reset Button */}
            <button
              onClick={() => setShowResetConfirm(true)}
              disabled={isLoading}
              className="tap-target text-[10px] sm:text-[11px] uppercase tracking-wider font-bold text-text-secondary hover:text-brand-pink-600 flex items-center gap-1 transition-all p-2 sm:px-3 sm:py-2 rounded-2xl hover:bg-brand-pink-50/50 disabled:opacity-40 cursor-pointer focus-ring"
              title="Ulangi Konsultasi"
              aria-label="Ulangi Konsultasi"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Ulangi</span>
            </button>

            {/* Emergency Call CTA */}
            <a
              href="tel:119"
              className="tap-target flex items-center gap-1 px-2.5 py-1.5 sm:px-3.5 sm:py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/40 rounded-2xl transition-all text-[10px] sm:text-[11px] uppercase tracking-wider font-bold press-feedback focus-ring"
              title="Panggilan Darurat 119"
              aria-label="Panggilan Darurat 119"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>IGD</span>
            </a>
          </div>

        </header>
      </div>

      {/* ── Disclaimer Banner ── */}
      <Disclaimer />

      {/* ═══ Main Chat Area ═══ */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto w-full mx-auto p-3 sm:p-8 scroll-smooth bg-transparent">
        <div className="max-w-3xl mx-auto w-full pb-4">
          {messages.map((msg) => (
            <ChatBubble key={msg.id} message={msg} patientContext={patientContext} />
          ))}

          {/* ── Heartbeat Typing Indicator (Section C) ── */}
          {isLoading && (
            <div className="flex justify-start w-full mb-8 animate-fadeIn">
              <div className="flex gap-3.5 max-w-2xl w-full justify-start">
                {/* AI Avatar */}
                <div className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-brand-pink-600 text-white shrink-0 mt-1 shadow-soft-md border border-brand-pink-500/20">
                  <Activity className="w-4.5 h-4.5 sm:w-5 sm:h-5 animate-heartbeat" />
                </div>
                <div className="flex flex-col gap-1.5 w-full items-start">
                  <div className="flex items-center gap-2 mb-0.5 text-[11px] font-heading font-bold text-brand-pink-600 uppercase tracking-wider pl-1">
                    ArisMom AI • {CLINIC_CONFIG.doctorName}
                  </div>
                  {/* Heartbeat Pulse Container */}
                  <div className="glass-card px-6 py-5 rounded-[24px] rounded-tl-lg flex items-center gap-3 min-h-[62px]">
                    <div className="flex items-center gap-1">
                      <svg
                        viewBox="0 0 80 24"
                        className="w-16 h-6 animate-heartbeat"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          d="M2 12 L12 12 L16 4 L22 20 L28 8 L34 16 L38 12 L48 12 L52 4 L58 20 L64 8 L68 12 L78 12"
                          stroke="#a25c6c"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="opacity-60"
                        />
                      </svg>
                    </div>
                    <span className="text-xs text-text-secondary font-semibold">Menganalisis keluhan klinis...</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ═══ Smart Action Panel (Section D) ═══ */}
      <div className="w-full max-w-3xl mx-auto px-3 sm:px-8 pb-1">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide py-1.5">
          {smartActions.map((action, idx) => {
            const ActionIcon = action.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleChipClick(action.text)}
                disabled={isLoading}
                className="tap-target inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-brand-pink-200/25 hover:border-brand-pink-400 rounded-full text-xs font-semibold text-text-primary hover:bg-brand-pink-50/40 transition-all shadow-soft-md press-feedback cursor-pointer shrink-0 disabled:opacity-40 focus-ring whitespace-nowrap"
              >
                <ActionIcon className="w-3.5 h-3.5 text-brand-pink-500 shrink-0" />
                {action.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ Chat Input Bar (Section E) ═══ */}
      <ChatInput
        onSendMessage={handleSendMessage}
        isLoading={isLoading}
        allowImageUpload={true}
        externalText={inputText}
        onTextChange={setInputText}
      />

      {/* ═══ Reset Confirmation Modal ═══ */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-brand-indigo-900/30 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-[28px] p-6 sm:p-8 max-w-sm w-full shadow-soft-xl border border-brand-pink-200/20 text-center animate-slideUp relative">
            <div className="w-14 h-14 bg-brand-pink-50 text-brand-pink-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-brand-pink-200/20 shadow-soft-md">
              <RotateCcw className="w-6 h-6" />
            </div>
            <h3 className="font-heading text-lg font-bold text-brand-indigo-700 mb-2">Ulangi Konsultasi?</h3>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-6 font-medium">
              Seluruh riwayat obrolan dan data medis sesi akan langsung dibersihkan dari memori (Privacy Erasure). Lanjutkan?
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="tap-target flex-1 py-3 px-4 border-2 border-brand-pink-200/30 hover:bg-brand-pink-50/40 text-text-secondary font-bold rounded-[24px] text-xs transition-all press-feedback cursor-pointer focus-ring"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                className="tap-target flex-1 py-3 px-4 bg-brand-pink-600 hover:bg-brand-pink-700 text-white font-bold rounded-[24px] text-xs transition-all shadow-btn-rose press-feedback cursor-pointer focus-ring"
              >
                Ya, Bersihkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Terms & Privacy Modal ── */}
      <Suspense fallback={null}>
        <TermsPrivacyModal
          isOpen={showTermsModal}
          onClose={() => setShowTermsModal(false)}
        />
      </Suspense>

    </div>
  );
}

