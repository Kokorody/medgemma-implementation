/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ArisMom AI - Comprehensive Error Page
 * Handles both Client-Side (4xx) and Server-Side (5xx) error states.
 * Designed for mobile Instagram/Linktree WebView with medical reassurance,
 * zero layout shift, low asset footprint, and instant clinic fallback.
 */

import React, { useState } from 'react';
import { 
  AlertTriangle, 
  SearchX, 
  Clock, 
  ServerCrash, 
  WifiOff, 
  ShieldAlert, 
  Radio, 
  RotateCcw, 
  Home, 
  MessageCircle, 
  Phone, 
  Copy, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  SlidersHorizontal,
  HeartPulse,
  Loader2
} from 'lucide-react';
import { getErrorDetails } from '../utils/errorCatalog';
import { CLINIC_CONFIG, buildWhatsAppAppointmentUrl } from '../utils/clinicConfig';
import { PatientContext } from '../types';
import logo from '../image/arismomlogo-512.webp';

export interface ErrorPageProps {
  statusCode?: number;
  customTitle?: string;
  customMessage?: string;
  errorDetail?: string;
  patientContext?: PatientContext | null;
  onRetry?: () => void;
  onReset?: () => void;
  allowTestingSwitcher?: boolean;
}

export default function ErrorPage({
  statusCode = 404,
  customTitle,
  customMessage,
  errorDetail,
  patientContext,
  onRetry,
  onReset,
  allowTestingSwitcher = Boolean(import.meta.env.DEV)
}: ErrorPageProps) {
  const [activeCode, setActiveCode] = useState<number>(statusCode);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [showTesterTools, setShowTesterTools] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  // Sync active code if prop changes
  React.useEffect(() => {
    setActiveCode(statusCode);
  }, [statusCode]);

  const details = getErrorDetails(activeCode);
  const isServerSide = details.category === 'server';

  // Synchronize document title for accessibility and browser tabs
  React.useEffect(() => {
    const pageTitle = customTitle || details.title;
    document.title = `Kesalahan ${activeCode}: ${pageTitle} • ${CLINIC_CONFIG.clinicName}`;
  }, [activeCode, customTitle, details.title]);

  // Select appropriate icon
  const renderIcon = () => {
    const iconProps = { 
      className: "w-10 h-10 sm:w-12 sm:h-12", 
      "aria-hidden": true 
    };
    switch (activeCode) {
      case 400:
        return <AlertTriangle {...iconProps} className={`${iconProps.className} text-amber-500`} />;
      case 403:
        return <ShieldAlert {...iconProps} className={`${iconProps.className} text-rose-500`} />;
      case 404:
        return <SearchX {...iconProps} className={`${iconProps.className} text-brand-pink-600`} />;
      case 429:
        return <Clock {...iconProps} className={`${iconProps.className} text-amber-600`} />;
      case 500:
        return <ServerCrash {...iconProps} className={`${iconProps.className} text-red-600`} />;
      case 502:
        return <WifiOff {...iconProps} className={`${iconProps.className} text-indigo-600`} />;
      case 503:
        return <Radio {...iconProps} className={`${iconProps.className} text-rose-600`} />;
      case 504:
        return <Clock {...iconProps} className={`${iconProps.className} text-orange-600`} />;
      default:
        return isServerSide 
          ? <ServerCrash {...iconProps} className={`${iconProps.className} text-red-600`} />
          : <AlertTriangle {...iconProps} className={`${iconProps.className} text-brand-pink-600`} />;
    }
  };

  // WhatsApp prefilled message containing error code
  const whatsappUrl = React.useMemo(() => {
    const baseUrl = buildWhatsAppAppointmentUrl(patientContext || undefined);
    const errorNote = encodeURIComponent(`\n\n(Catatan: Saya menemui kendala di web dengan Kode Error: ${activeCode} - ${details.title})`);
    return `${baseUrl}${errorNote}`;
  }, [patientContext, activeCode, details.title]);

  const handleCopyDiagnostics = () => {
    const diagnosticPayload = {
      statusCode: activeCode,
      category: details.category,
      title: customTitle || details.title,
      url: window.location.href,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      errorDetail: errorDetail || details.technicalHelp
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(JSON.stringify(diagnosticPayload, null, 2))
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        })
        .catch(() => {
          setCopied(false);
        });
    }
  };

  const handlePrimaryAction = () => {
    setIsRetrying(true);
    if (details.primaryAction === 'retry') {
      if (onRetry) {
        onRetry();
        setTimeout(() => setIsRetrying(false), 1500);
      } else {
        window.location.reload();
      }
    } else {
      if (onReset) {
        onReset();
      } else {
        window.location.href = '/';
      }
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-between font-sans text-text-primary bg-gradient-to-b from-brand-pink-50/60 via-white to-brand-pink-50/30 px-3 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto">
      
      {/* Hidden Live Region for Screen Readers */}
      <div role="alert" aria-live="assertive" className="sr-only">
        {`Terjadi kendala pada halaman: Kode status ${activeCode}, ${customTitle || details.title}. ${customMessage || details.description}`}
      </div>

      {/* ═══ Header Bar ═══ */}
      <header className="w-full max-w-2xl mx-auto flex items-center justify-between py-2 px-3 glassmorphism rounded-[20px] shadow-soft-md shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-white shadow-soft-sm border border-brand-pink-200/20 overflow-hidden">
            <img src={logo} alt="Logo ArisMom AI" className="w-full h-full object-contain p-1" />
          </div>
          <div>
            <span className="font-heading text-sm font-bold text-brand-indigo-700 block leading-tight">ArisMom AI</span>
            <span className="text-[10px] text-brand-pink-700 font-bold block">{CLINIC_CONFIG.clinicName}</span>
          </div>
        </div>

        {/* Quick Emergency / Home Shortcut */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onReset ? onReset() : (window.location.href = '/')}
            className="tap-target min-w-[44px] min-h-[44px] px-3 py-1.5 text-xs font-bold text-brand-indigo-700 hover:text-brand-pink-700 rounded-xl hover:bg-brand-pink-50/50 transition-all flex items-center justify-center gap-1 cursor-pointer focus-ring press-feedback"
            aria-label="Kembali ke Beranda"
            title="Kembali ke Beranda"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Beranda</span>
          </button>

          <a
            href="tel:119"
            className="tap-target min-w-[44px] min-h-[44px] px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl transition-all text-xs font-bold flex items-center justify-center gap-1 focus-ring press-feedback"
            aria-label="Panggilan Darurat IGD 119"
            title="Panggilan Darurat IGD 119"
          >
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>IGD 119</span>
          </a>
        </div>
      </header>

      {/* ═══ Main Error Card ═══ */}
      <main 
        role="region" 
        aria-label="Detail Kendala Layanan"
        className="w-full max-w-xl mx-auto my-auto py-6 sm:py-8 flex flex-col items-center text-center"
      >
        
        {/* Visual Badge + Glow */}
        <div className="relative mb-5 flex items-center justify-center">
          <div 
            className={`absolute -inset-4 rounded-full blur-2xl opacity-40 motion-reduce:animate-none animate-pulse ${
              isServerSide ? 'bg-red-300' : 'bg-brand-pink-300'
            }`} 
            aria-hidden="true"
          />
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-white shadow-soft-xl border border-brand-pink-200/40 flex items-center justify-center p-4">
            {renderIcon()}
          </div>
        </div>

        {/* Category Pill */}
        <div 
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold tracking-wide uppercase mb-3 shadow-soft-sm border transition-all ${
            isServerSide 
              ? 'bg-red-50 border-red-200 text-red-700' 
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <span 
            className={`w-2 h-2 rounded-full motion-reduce:animate-none ${
              isServerSide ? 'bg-red-500 animate-ping' : 'bg-amber-500'
            }`} 
            aria-hidden="true"
          />
          <span>{details.categoryLabel}</span>
        </div>

        {/* Big Status Code & Title */}
        <h1 className="font-heading tracking-tight mb-2">
          <span className="sr-only">Kode Status: </span>
          <span className="text-4xl sm:text-5xl font-extrabold text-brand-indigo-700 block mb-1">
            {activeCode}
          </span>
          <span className="text-xl sm:text-2xl font-bold text-text-primary block">
            {customTitle || details.title}
          </span>
        </h1>

        <p className="text-xs sm:text-sm font-bold text-brand-pink-700 mb-3">
          {details.subtitle}
        </p>

        {/* Reassurance Message (Contrast hardened text) */}
        <p className="text-xs sm:text-sm text-[#5a4c4f] leading-relaxed max-w-md mb-6 font-medium px-2">
          {customMessage || details.description}
        </p>

        {/* Helpful Suggestions Card */}
        <div className="w-full bg-white/85 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-brand-pink-200/30 shadow-soft-md text-left mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-brand-indigo-700 mb-2.5 flex items-center gap-1.5">
            <HeartPulse className="w-4 h-4 text-brand-pink-600" aria-hidden="true" />
            <span>Langkah yang Dapat Mommy Lakukan:</span>
          </h2>
          <ul className="space-y-2">
            {details.suggestions.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-[#5a4c4f] font-medium leading-snug">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-pink-600 shrink-0 mt-1.5" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* ═══ Action Buttons (Mobile-first >= 52px) ═══ */}
        <div className="w-full flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4">
          
          {/* Primary Action Button */}
          <button
            type="button"
            onClick={handlePrimaryAction}
            disabled={isRetrying}
            className="tap-target flex-1 px-5 py-3.5 bg-brand-pink-600 hover:bg-brand-pink-700 active:bg-brand-pink-800 disabled:opacity-75 disabled:cursor-not-allowed text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-btn-rose press-feedback cursor-pointer focus-ring flex items-center justify-center gap-2"
          >
            {isRetrying ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : details.primaryAction === 'retry' ? (
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Home className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{isRetrying ? 'Memproses...' : details.primaryActionLabel}</span>
          </button>

          {/* Secondary Action: WhatsApp Klinik */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat WhatsApp Klinik (Membuka aplikasi WhatsApp di tab baru)"
            className="tap-target flex-1 px-5 py-3.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-soft-md press-feedback cursor-pointer focus-ring flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Chat WhatsApp Klinik</span>
          </a>

        </div>

        {/* Emergency Medical Safe Harbor Notice */}
        <div className="w-full bg-red-50/95 border border-red-200 rounded-2xl p-3.5 text-left flex items-center justify-between gap-3 shadow-soft-sm mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-bold text-red-900">Mommy Mengalami Gejala Gawat Darurat?</p>
              <p className="text-[11px] text-red-800 font-medium leading-tight">Pendarahan hebat, nyeri perut akut, atau ketuban merembes butuh penanganan langsung.</p>
            </div>
          </div>
          <a
            href="tel:119"
            aria-label="Panggil Darurat IGD 119"
            className="tap-target shrink-0 min-h-[44px] px-3.5 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-xs font-bold rounded-xl transition-all shadow-sm focus-ring press-feedback flex items-center justify-center"
          >
            Hubungi 119
          </a>
        </div>

        {/* ═══ Collapsible Technical Diagnostics (for Support/Dev) ═══ */}
        <div className="w-full mt-2">
          <button
            type="button"
            onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
            aria-expanded={showTechnicalDetails}
            aria-controls="technical-diagnostics-panel"
            className="tap-target min-h-[44px] px-3 py-1.5 text-xs text-[#5a4c4f] hover:text-brand-pink-700 font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer rounded-xl focus-ring"
          >
            <span>Informasi Diagnostik & Dukungan Teknis</span>
            {showTechnicalDetails ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          {showTechnicalDetails && (
            <div 
              id="technical-diagnostics-panel"
              role="region"
              aria-label="Panel Diagnostik Teknis"
              className="mt-3 w-full bg-brand-indigo-900 text-brand-indigo-100 rounded-2xl p-4 text-left text-xs font-mono shadow-soft-xl border border-brand-indigo-700 motion-reduce:animate-none animate-slideUp"
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-brand-indigo-700/60">
                <span className="text-[10px] uppercase tracking-wider text-brand-indigo-200 font-bold">Diagnostik Sesi</span>
                <button
                  type="button"
                  onClick={handleCopyDiagnostics}
                  aria-label={copied ? "Informasi diagnostik berhasil disalin" : "Salin laporan diagnostik"}
                  className="min-h-[36px] px-3 py-1.5 bg-brand-indigo-700 hover:bg-brand-indigo-600 active:bg-brand-indigo-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all focus-ring press-feedback"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Tersalin' : 'Salin Laporan'}</span>
                </button>
              </div>
              
              <div aria-live="polite" className="sr-only">
                {copied ? 'Laporan diagnostik berhasil disalin ke papan klip.' : ''}
              </div>

              <div className="space-y-1 text-[11px]">
                <p><span className="text-brand-pink-200 font-semibold">Status Code:</span> {activeCode} ({details.category})</p>
                <p><span className="text-brand-pink-200 font-semibold">Timestamp:</span> {new Date().toLocaleString('id-ID')}</p>
                <p className="truncate"><span className="text-brand-pink-200 font-semibold">Path:</span> {window.location.pathname || '/'}</p>
                <p><span className="text-brand-pink-200 font-semibold">Detail:</span> {errorDetail || details.technicalHelp}</p>
              </div>
            </div>
          )}
        </div>

      </main>

      {/* ═══ Footer & Interactive Testing Switcher ═══ */}
      <footer className="w-full max-w-2xl mx-auto pt-4 border-t border-brand-pink-200/20 text-center shrink-0">
        <p className="text-xs text-[#5a4c4f] font-medium mb-2">
          {CLINIC_CONFIG.clinicName} • Praktek {CLINIC_CONFIG.doctorName}
        </p>

        {/* Quick Testing Switcher (Accessible QA / Verification for 4xx & 5xx) */}
        {allowTestingSwitcher && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowTesterTools(!showTesterTools)}
              aria-expanded={showTesterTools}
              aria-controls="tester-tools-panel"
              className="text-[11px] font-bold uppercase tracking-wider text-brand-indigo-700 hover:text-brand-pink-700 inline-flex items-center gap-1 cursor-pointer px-3 py-1.5 rounded-lg hover:bg-white/60 transition-all focus-ring"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simulasi Uji Error (4xx & 5xx)</span>
            </button>

            {showTesterTools && (
              <div 
                id="tester-tools-panel"
                role="region"
                aria-label="Panel Simulasi Uji Status Error"
                className="mt-3 p-3.5 bg-white/95 backdrop-blur-md rounded-2xl border border-brand-pink-200/40 shadow-soft-sm max-w-lg mx-auto motion-reduce:animate-none animate-fadeIn"
              >
                <p className="text-xs font-bold text-text-primary mb-2.5 text-left">Pilih Kode Status untuk Simulasi Tampilan:</p>
                
                {/* 4xx Client Errors */}
                <div className="mb-3 text-left">
                  <span className="text-[10px] font-extrabold text-amber-900 uppercase tracking-wider block mb-1.5">Client Errors (4xx):</span>
                  <div className="flex flex-wrap gap-2">
                    {[400, 403, 404, 429].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setActiveCode(c)}
                        aria-pressed={activeCode === c}
                        className={`min-h-[36px] min-w-[50px] px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer focus-ring press-feedback ${
                          activeCode === c 
                            ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-400' 
                            : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5xx Server Errors */}
                <div className="text-left">
                  <span className="text-[10px] font-extrabold text-red-900 uppercase tracking-wider block mb-1.5">Server Errors (5xx):</span>
                  <div className="flex flex-wrap gap-2">
                    {[500, 502, 503, 504].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setActiveCode(c)}
                        aria-pressed={activeCode === c}
                        className={`min-h-[36px] min-w-[50px] px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer focus-ring press-feedback ${
                          activeCode === c 
                            ? 'bg-red-600 text-white shadow-sm ring-2 ring-red-400' 
                            : 'bg-red-50 text-red-900 hover:bg-red-100 border border-red-200'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </footer>

    </div>
  );
}
