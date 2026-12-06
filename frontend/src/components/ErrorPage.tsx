/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Home,
  Loader2,
  MessageCircle,
  Moon,
  Phone,
  RotateCcw,
  SlidersHorizontal,
  Sun,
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
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export default function ErrorPage({
  statusCode = 404,
  customTitle,
  customMessage,
  errorDetail,
  patientContext,
  onRetry,
  onReset,
  allowTestingSwitcher = Boolean(import.meta.env.DEV),
  theme = 'light',
  onToggleTheme,
}: ErrorPageProps) {
  const [activeCode, setActiveCode] = useState<number>(statusCode);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [showTesterTools, setShowTesterTools] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  React.useEffect(() => {
    setActiveCode(statusCode);
  }, [statusCode]);

  const details = getErrorDetails(activeCode);

  React.useEffect(() => {
    const pageTitle = customTitle || details.title;
    document.title = `${pageTitle} · ArisMom ${CLINIC_CONFIG.clinicName}`;
  }, [activeCode, customTitle, details.title]);

  const whatsappUrl = React.useMemo(() => {
    return buildWhatsAppAppointmentUrl(
      patientContext || undefined,
      `Saya menemui kendala akses di halaman web (kode ${activeCode}: ${details.title}).`
    );
  }, [patientContext, activeCode, details.title]);

  const handleCopyDiagnostics = () => {
    const diagnosticPayload = {
      statusCode: activeCode,
      category: details.category,
      title: customTitle || details.title,
      url: window.location.href,
      timestamp: new Date().toISOString(),
      detail: errorDetail || details.technicalHelp,
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(JSON.stringify(diagnosticPayload, null, 2))
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        })
        .catch(() => setCopied(false));
    }
  };

  const handlePrimaryAction = () => {
    setIsRetrying(true);
    if (details.primaryAction === 'retry') {
      if (onRetry) {
        onRetry();
        setTimeout(() => setIsRetrying(false), 1200);
      } else {
        window.location.reload();
      }
    } else if (onReset) {
      onReset();
    } else {
      window.location.href = '/';
    }
  };

  return (
    <div
      className="min-h-[100dvh] flex flex-col justify-between pb-[max(env(safe-area-inset-bottom,20px),20px)]"
      style={{ backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
    >
      <div role="alert" aria-live="assertive" className="sr-only-clean">
        {`${customTitle || details.title}. ${customMessage || details.description}`}
      </div>

      {/* ── Masthead ── */}
      <header
        className="border-b px-4 sm:px-6"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)' }}
      >
        <div className="max-w-[600px] mx-auto py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-[11px] border p-1 shrink-0 overflow-hidden"
              style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--rule)' }}
            >
              <img
                src={logo}
                alt="Logo ArisMom Klinik Arissa"
                width={40}
                height={40}
                className="w-full h-full object-contain block"
              />
            </div>
            <div className="min-w-0">
              <span className="font-editorial text-[19px] font-semibold block leading-tight">
                ArisMom
              </span>
              <span className="block text-[12.5px] truncate" style={{ color: 'var(--muted)' }}>
                {CLINIC_CONFIG.clinicName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-pressed={theme === 'dark'}
                aria-label={theme === 'dark' ? 'Beralih ke tampilan terang' : 'Beralih ke tampilan malam'}
                className="tap-target pressable rounded-[10px] border"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--rule)',
                  color: 'var(--ink)',
                }}
              >
                {theme === 'dark' ? (
                  <Sun aria-hidden="true" className="w-4 h-4" />
                ) : (
                  <Moon aria-hidden="true" className="w-4 h-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => (onReset ? onReset() : (window.location.href = '/'))}
              className="tap-target pressable px-3 rounded-[10px] border text-[13.5px] font-semibold inline-flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--rule)',
                color: 'var(--ink)',
              }}
            >
              <Home aria-hidden="true" className="w-4 h-4" />
              <span>Beranda</span>
            </button>

            <a
              href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
              aria-label="Telepon darurat 119"
              className="tap-target pressable px-3 rounded-[10px] border text-[13.5px] font-bold inline-flex items-center gap-1.5 no-underline"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--red-rule)',
                color: 'var(--red)',
              }}
            >
              <Phone aria-hidden="true" className="w-4 h-4" />
              <span>119</span>
            </a>
          </div>
        </div>
      </header>

      {/* ── Editorial Error Recovery Body ── */}
      <main className="flex-1 w-full px-5 sm:px-8 py-8 sm:py-12">
        <div className="max-w-[560px] mx-auto space-y-6">
          <div className="space-y-2">
            <p className="text-[13px] font-semibold" style={{ color: 'var(--mauve-deep)' }}>
              {details.categoryLabel} · kode {activeCode}
            </p>
            <h1
              className="font-editorial text-[clamp(28px,7vw,38px)] font-medium leading-[1.12]"
              style={{ color: 'var(--ink)' }}
            >
              {customTitle || details.title}
            </h1>
            <p className="text-[15.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
              {customMessage || details.description}
            </p>
          </div>

          <div
            className="rounded-[16px] p-4 sm:p-5 border space-y-2.5"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--rule)' }}
          >
            <h2 className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
              Langkah yang dapat Mommy lakukan:
            </h2>
            <ul className="space-y-2 text-[14.5px]" style={{ color: 'var(--muted)' }}>
              {details.suggestions.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 leading-snug">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full shrink-0 mt-2"
                    style={{ backgroundColor: 'var(--mauve-deep)' }}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={isRetrying}
              className="tap-target pressable flex-1 min-h-[48px] px-5 rounded-[12px] font-bold text-[15px] inline-flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
            >
              {isRetrying ? (
                <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
              ) : details.primaryAction === 'retry' ? (
                <RotateCcw aria-hidden="true" className="w-4 h-4" />
              ) : (
                <Home aria-hidden="true" className="w-4 h-4" />
              )}
              <span>{isRetrying ? 'Memproses...' : details.primaryActionLabel}</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target pressable flex-1 min-h-[48px] px-5 rounded-[12px] border font-bold text-[15px] inline-flex items-center justify-center gap-2 no-underline"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--mauve)',
                color: 'var(--mauve-deep)',
              }}
            >
              <MessageCircle aria-hidden="true" className="w-4 h-4" />
              <span>WhatsApp Klinik Arissa</span>
            </a>
          </div>

          {/* Emergency Safe Harbor */}
          <div
            className="rounded-[14px] p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--red-bg)',
              borderColor: 'var(--red-rule)',
              color: 'var(--ink)',
            }}
          >
            <div className="text-[14px] leading-snug">
              <strong className="block" style={{ color: 'var(--red)' }}>
                Sedang mengalami gejala gawat darurat?
              </strong>
              <span>Perdarahan banyak, kejang, nyeri perut hebat, atau ketuban pecah perlu penanganan langsung.</span>
            </div>
            <a
              href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
              className="tap-target pressable shrink-0 px-4 rounded-[10px] font-bold text-[14px] inline-flex items-center justify-center gap-1.5 no-underline"
              style={{ backgroundColor: 'var(--red-btn)', color: 'var(--red-btn-fg)' }}
            >
              <Phone aria-hidden="true" className="w-4 h-4" />
              <span>Telepon 119</span>
            </a>
          </div>

          {/* Collapsible Support Diagnostics */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
              aria-expanded={showTechnicalDetails}
              aria-controls="technical-diagnostics-panel"
              className="tap-target pressable -ml-2 px-2 text-[13px] font-semibold inline-flex items-center gap-1.5"
              style={{ color: 'var(--muted)' }}
            >
              <span>Detail diagnostik teknis</span>
              {showTechnicalDetails ? (
                <ChevronUp aria-hidden="true" className="w-4 h-4" />
              ) : (
                <ChevronDown aria-hidden="true" className="w-4 h-4" />
              )}
            </button>

            {showTechnicalDetails && (
              <div
                id="technical-diagnostics-panel"
                role="region"
                aria-label="Detail diagnostik teknis"
                className="mt-2 rounded-[12px] p-4 border text-[12.5px] font-mono space-y-2 animate-rise"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--rule)',
                  color: 'var(--ink)',
                }}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--rule)' }}>
                  <span className="font-sans font-bold text-[12.5px]">Catatan sesi</span>
                  <button
                    type="button"
                    onClick={handleCopyDiagnostics}
                    className="tap-target pressable px-3 rounded-[8px] border font-sans font-bold text-[12.5px] inline-flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--paper)',
                      borderColor: 'var(--rule)',
                      color: 'var(--ink)',
                    }}
                  >
                    {copied ? (
                      <Check aria-hidden="true" className="w-3.5 h-3.5" />
                    ) : (
                      <Copy aria-hidden="true" className="w-3.5 h-3.5" />
                    )}
                    <span>{copied ? 'Tersalin' : 'Salin catatan'}</span>
                  </button>
                </div>
                <p>Status: {activeCode} ({details.category})</p>
                <p>Waktu: {new Date().toLocaleString('id-ID')}</p>
                <p className="break-all">Halaman: {window.location.pathname || '/'}</p>
                <p className="break-words">Info: {errorDetail || details.technicalHelp}</p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ── Footer & Dev Switcher ── */}
      <footer
        className="px-5 sm:px-8 pt-4 border-t text-[13px]"
        style={{ borderColor: 'var(--rule)', color: 'var(--muted)' }}
      >
        <div className="max-w-[560px] mx-auto flex flex-col gap-3">
          <p>
            {CLINIC_CONFIG.clinicName} · {CLINIC_CONFIG.doctorName}
          </p>

          {allowTestingSwitcher && (
            <div>
              <button
                type="button"
                onClick={() => setShowTesterTools(!showTesterTools)}
                aria-expanded={showTesterTools}
                aria-controls="tester-tools-panel"
                className="tap-target pressable -ml-2 px-2 text-[12.5px] font-semibold inline-flex items-center gap-1.5"
                style={{ color: 'var(--mauve-deep)' }}
              >
                <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Simulasi status error (mode pengembang)</span>
              </button>

              {showTesterTools && (
                <div
                  id="tester-tools-panel"
                  role="region"
                  aria-label="Simulasi kode status"
                  className="mt-2 p-3.5 rounded-[12px] border flex flex-wrap gap-2 animate-rise"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--rule)' }}
                >
                  {[400, 403, 404, 429, 500, 502, 503, 504].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setActiveCode(c)}
                      aria-pressed={activeCode === c}
                      className="tap-target pressable px-3 rounded-[9px] border font-bold text-[13px]"
                      style={{
                        backgroundColor: activeCode === c ? 'var(--btn-bg)' : 'var(--paper)',
                        borderColor: activeCode === c ? 'var(--btn-bg)' : 'var(--rule)',
                        color: activeCode === c ? 'var(--btn-fg)' : 'var(--ink)',
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
