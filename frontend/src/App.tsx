/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, lazy, Suspense, FormEvent } from 'react';
import { Calendar, Moon, Phone, RotateCcw, ShieldCheck, SlidersHorizontal, Sun, X } from 'lucide-react';
import { useDialogFocus } from './hooks/useDialogFocus';
import ChatBubble from './components/ChatBubble';
import ChatInput from './components/ChatInput';
// Eagerly loaded so '/' renders on frame 1 with zero blank lazy flash on mobile networks (R-27, R-40).
import ConversationStart, { TermsTab } from './components/ConversationStart';
import { ChatMessage, PatientContext } from './types';
import { fetchAIResponse, connectionErrorText, resetSessionToken } from './services/apiService';
import { CLINIC_CONFIG, getClinicLiveStatusWIB } from './utils/clinicConfig';
import { calculateGestationalInfo } from './utils/pregnancyUtils';
import logo from './image/arismomlogo-512.webp';

// Secondary modals and error routes lazy-loaded out of initial critical bundle
const TermsPrivacyModal = lazy(() => import('./components/TermsPrivacyModal'));
const ClinicDrawer = lazy(() => import('./components/ClinicDrawer'));
const ErrorPage = lazy(() => import('./components/ErrorPage'));

const doctorShort = CLINIC_CONFIG.doctorShortName.replace('dr. ', 'dr.\u00A0');

/**
 * Detects if the current URL points to an error code or unrecognized path.
 */
function parseErrorFromUrl(): number | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const errorParam = params.get('error') || params.get('status') || params.get('code');
  if (errorParam) {
    const code = parseInt(errorParam, 10);
    if (!isNaN(code) && code >= 400 && code < 600) {
      return code;
    }
    return 404;
  }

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
    return 404;
  }

  return null;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem('arismom-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage restriction in strict webviews
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [errorCode, setErrorCode] = useState<number | null>(() => parseErrorFromUrl());
  const [patientContext, setPatientContext] = useState<PatientContext | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [inputText, setInputText] = useState('');

  // Dialog & Drawer states
  const [termsModalTab, setTermsModalTab] = useState<TermsTab | null>(null);
  const [showClinicDrawer, setShowClinicDrawer] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showContextEditor, setShowContextEditor] = useState(false);

  // Context editor draft fields
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editPregnant, setEditPregnant] = useState(false);
  const [editLmp, setEditLmp] = useState('');
  const [editAgeError, setEditAgeError] = useState('');
  const [editChildCount, setEditChildCount] = useState('');
  const [editChildCountError, setEditChildCountError] = useState('');
  const [editCSection, setEditCSection] = useState(false);
  const [editMiscarriage, setEditMiscarriage] = useState(false);

  const [clinicStatus, setClinicStatus] = useState(() => getClinicLiveStatusWIB());

  const scrollRef = useRef<HTMLElement>(null);
  const resetDialogRef = useRef<HTMLDivElement>(null);
  const resetCancelRef = useRef<HTMLButtonElement>(null);
  const editDialogRef = useRef<HTMLDivElement>(null);
  const editCloseRef = useRef<HTMLButtonElement>(null);

  useDialogFocus(showResetConfirm, resetDialogRef, () => setShowResetConfirm(false), resetCancelRef);
  useDialogFocus(showContextEditor, editDialogRef, () => setShowContextEditor(false), editCloseRef);

  // Apply light / night-lamp theme to document root & mobile browser chrome (R-21, R-34)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#1A1316' : '#FBF7F4');
    }
    try {
      window.localStorage.setItem('arismom-theme', theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  // Refresh WIB clinic status once a minute while page is open
  useEffect(() => {
    const id = window.setInterval(() => {
      setClinicStatus(getClinicLiveStatusWIB());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setErrorCode(parseErrorFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (scrollRef.current && patientContext) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: reduce ? 'auto' : 'smooth',
      });
    }
  }, [messages, isLoading, patientContext]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleClearError = () => {
    setErrorCode(null);
    if (window.history && window.history.pushState) {
      window.history.pushState({}, '', '/');
    }
  };

  const handleRetryError = () => {
    setErrorCode(null);
    if (window.history && window.history.pushState) {
      window.history.pushState({}, '', '/');
    }
    window.location.reload();
  };

  const handleResetChat = () => {
    fetch('/api/privacy/purge', { method: 'POST' }).catch(() => { });
    resetSessionToken();
    setPatientContext(null);
    setShowResetConfirm(false);
    setInputText('');
    setMessages([]);
  };

  const openContextEditor = () => {
    if (!patientContext) return;
    setEditName(patientContext.name || '');
    setEditAge(String(patientContext.age));
    setEditPregnant(patientContext.isPregnant);
    setEditLmp(patientContext.lmp || '');
    setEditAgeError('');
    setEditChildCount(patientContext.childCount ? String(patientContext.childCount) : '');
    setEditChildCountError('');
    setEditCSection(!!patientContext.historyOfCSection);
    setEditMiscarriage(!!patientContext.historyOfMiscarriage);
    setShowContextEditor(true);
  };

  const saveContextEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!patientContext) return;
    const n = Number(editAge);
    if (!editAge || !Number.isInteger(n) || n < 10 || n > 100) {
      setEditAgeError('Isi usia dengan angka 10 sampai 100.');
      return;
    }
    const children = editChildCount ? Number(editChildCount) : undefined;
    if (editPregnant && children !== undefined && (!Number.isInteger(children) || children < 1 || children > 20)) {
      setEditChildCountError('Isi dengan angka 1 sampai 20, atau kosongkan.');
      return;
    }
    setPatientContext({
      ...patientContext,
      name: editName.trim(),
      age: n,
      isPregnant: editPregnant,
      lmp: editPregnant && editLmp ? editLmp : undefined,
      childCount: editPregnant ? children : undefined,
      historyOfCSection: editPregnant ? editCSection && children !== 1 : undefined,
      historyOfMiscarriage: editPregnant ? editMiscarriage : undefined,
    });
    setShowContextEditor(false);
  };

  const requestReply = async (
    currentMessages: ChatMessage[],
    hasImage: boolean,
    activeContext: PatientContext | null
  ) => {
    setIsLoading(true);
    const aiMsgId = (Date.now() + 1).toString();
    let hasCreatedAiMsg = false;

    try {
      const response = await fetchAIResponse(
        currentMessages,
        hasImage,
        activeContext || undefined,
        (chunkText, chunkRole) => {
          if (!hasCreatedAiMsg) {
            hasCreatedAiMsg = true;
            setIsLoading(false);
            setMessages((prev) => [
              ...prev,
              {
                id: aiMsgId,
                role: chunkRole || 'ai',
                content: chunkText,
                timestamp: new Date(),
              },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === aiMsgId
                  ? { ...m, content: chunkText, role: chunkRole || m.role }
                  : m
              )
            );
          }
        }
      );

      if (hasCreatedAiMsg) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, content: response.content, role: response.role }
              : m
          )
        );
      } else {
        setMessages((prev) => [...prev, response]);
      }
    } catch (error) {
      console.error('Failed to fetch response', error);
      if (!hasCreatedAiMsg) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            role: 'system_error',
            content: connectionErrorText(error),
            timestamp: new Date(),
          },
        ]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (
    text: string,
    hasImage: boolean,
    imageData?: string,
    mimeType?: string,
    overrideContext?: PatientContext,
    baseHistory?: ChatMessage[]
  ) => {
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text || 'Saya melampirkan foto keluhan ini, mohon panduan edukasi awalnya.',
      timestamp: new Date(),
      hasImage,
      imageData,
      imageMimeType: mimeType,
    };

    const currentMessages = [...(baseHistory ?? messages), userMsg];
    setMessages(currentMessages);
    const activeContext = overrideContext !== undefined ? overrideContext : patientContext;
    await requestReply(currentMessages, hasImage, activeContext);
  };

  const handleRetry = (errorId: string) => {
    const history = messages.filter((m) => m.id !== errorId);
    const lastUser = [...history].reverse().find((m) => m.role === 'user');
    setMessages(history);
    requestReply(history, !!lastUser?.hasImage, patientContext);
  };

  // B1: Seamless handoff from Conversational Intake onto the exact same sheet.
  // The intake photo rides on the first user message (the backend reads the last message's
  // image), so it is not kept on the context that is re-sent with every later turn.
  const handleIntakeComplete = (context: PatientContext) => {
    const cleanContext: PatientContext = {
      ...context,
      hasImage: false,
      imageData: undefined,
      imageMimeType: undefined,
    };
    setPatientContext(cleanContext);
    handleSendMessage(
      context.chiefComplaint,
      !!context.imageData,
      context.imageData,
      context.imageMimeType,
      cleanContext,
      []
    );
  };

  const followUpPrompts = [
    {
      label: 'Tanda bahaya yang perlu dipantau',
      text: 'Tanda bahaya apa saja yang membuat saya harus segera ke dokter atau IGD untuk kondisi ini?',
    },
    {
      label: 'Kapan perlu USG?',
      text: 'Kapan waktu yang disarankan untuk periksa USG langsung di klinik sesuai kondisi saya?',
    },
    {
      label: 'Nutrisi & vitamin aman',
      text: 'Apa panduan nutrisi harian dan suplemen dasar yang aman untuk kondisi saya saat ini?',
    },
  ];

  // ═══ Error Route Interceptor ═══
  if (errorCode !== null) {
    return (
      <Suspense
        fallback={
          <div
            className="min-h-[100dvh] flex items-center justify-center text-[14px]"
            style={{ backgroundColor: 'var(--paper)', color: 'var(--muted)' }}
          >
            Memuat halaman bantuan...
          </div>
        }
      >
        <ErrorPage
          statusCode={errorCode}
          patientContext={patientContext}
          onReset={handleClearError}
          onRetry={handleRetryError}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  const activeGestational = patientContext?.isPregnant
    ? calculateGestationalInfo(patientContext.lmp)
    : null;
  const editGestational = editPregnant ? calculateGestationalInfo(editLmp) : null;

  return (
    <div
      className={`min-h-[100dvh] flex flex-col ${patientContext ? 'h-[100dvh] overflow-hidden' : ''}`}
      style={{ backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
    >
      {/* ═══ Shared Compact Editorial Masthead (Stays Unchanged Across Intake & Chat) ═══ */}
      <header
        className="shrink-0 sticky top-0 z-30 border-b px-4 sm:px-6"
        style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)' }}
      >
        <div className="max-w-[640px] mx-auto py-2.5 flex items-center justify-between gap-2.5">
          {/* Brand Identity */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] border p-1 shrink-0 overflow-hidden"
              style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--rule)' }}
            >
              <img
                src={logo}
                alt="Logo ArisMom Klinik Arissa"
                width={40}
                height={40}
                loading="eager"
                fetchPriority="high"
                className="w-full h-full object-contain block"
              />
            </div>
            <div className="min-w-0 pr-1">
              <span
                className="font-editorial text-[17.5px] sm:text-[19px] font-semibold leading-[1.1] tracking-[-0.01em] block"
                style={{ color: 'var(--ink)' }}
              >
                ArisMom
              </span>
              <span
                className="block text-[12px] sm:text-[12.5px] truncate"
                style={{ color: 'var(--muted)' }}
              >
                {CLINIC_CONFIG.clinicName}
                <span className="hidden sm:inline"> · {doctorShort}</span>
              </span>
            </div>
          </div>

          {/* Masthead Controls (All >= 44x44px tap targets, R-03) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowClinicDrawer(true)}
              aria-label="Jadwal praktik dan reservasi WhatsApp Klinik Arissa"
              className="tap-target pressable px-2.5 sm:px-3 rounded-[10px] border text-[13px] font-bold inline-flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--rule)',
                color: 'var(--mauve-deep)',
              }}
            >
              <Calendar aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span className="hidden xs:inline sm:inline">Klinik</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Beralih ke tampilan terang' : 'Beralih ke tampilan malam'}
              title={theme === 'dark' ? 'Mode terang' : 'Mode malam (nyaman di ruang gelap)'}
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

            {patientContext && (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                disabled={isLoading}
                aria-label="Ulangi sesi konsultasi dari awal"
                title="Ulangi konsultasi"
                className="tap-target pressable px-2 sm:px-2.5 rounded-[10px] border text-[13px] font-semibold inline-flex items-center gap-1 disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--rule)',
                  color: 'var(--ink)',
                }}
              >
                <RotateCcw aria-hidden="true" className="w-4 h-4" />
                <span className="hidden md:inline">Ulangi</span>
              </button>
            )}

            <a
              href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
              aria-label="Telepon darurat 119"
              className="tap-target pressable px-2.5 sm:px-3 rounded-[10px] border text-[13.5px] font-bold inline-flex items-center gap-1.5 no-underline"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--red-rule)',
                color: 'var(--red)',
              }}
            >
              <Phone aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>119</span>
            </a>
          </div>
        </div>

        {/* B1: Compact Collapsible Patient SBAR Context Strip (Replaces Tall Banner Stack) */}
        {patientContext && (
          <div
            className="max-w-[640px] mx-auto py-1.5 border-t flex items-center justify-between gap-2 text-[12.5px]"
            style={{ borderColor: 'var(--rule)' }}
          >
            <div className="min-w-0 truncate flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <strong className="font-semibold" style={{ color: 'var(--ink)' }}>
                {patientContext.name || 'Mommy'}
              </strong>
              <span>· {patientContext.age} th</span>
              <span>
                ·{' '}
                {patientContext.isPregnant
                  ? activeGestational
                    ? `Hamil (${activeGestational.shortBadge})`
                    : 'Sedang hamil'
                  : 'Tidak hamil'}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0 -my-1.5">
              <button
                type="button"
                onClick={openContextEditor}
                className="tap-target pressable px-2 text-[12.5px] font-semibold underline underline-offset-4 inline-flex items-center gap-1"
                style={{ color: 'var(--mauve-deep)' }}
              >
                <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Data</span>
              </button>
              <button
                type="button"
                onClick={() => setTermsModalTab('privacy')}
                aria-label="Privasi dan ketentuan edukasi"
                className="tap-target pressable px-2 text-[12.5px] font-semibold underline underline-offset-4 inline-flex items-center gap-1"
                style={{ color: 'var(--muted)' }}
              >
                <ShieldCheck aria-hidden="true" className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Privasi</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ═══ Stage 1: Conversational Intake on '/' ═══ */}
      {!patientContext ? (
        <main className="flex-1 w-full px-5 sm:px-8">
          <div className="max-w-[600px] mx-auto w-full">
            <ConversationStart
              onComplete={handleIntakeComplete}
              onOpenTerms={(tab) => setTermsModalTab(tab)}
              onOpenClinicDrawer={() => setShowClinicDrawer(true)}
              clinicStatus={clinicStatus}
            />
          </div>
        </main>
      ) : (
        /* ═══ Stage 2: Live Consultation on the Same Editorial Sheet ═══ */
        <>
          <main
            ref={scrollRef}
            className="flex-1 overflow-y-auto w-full px-4 sm:px-6"
          >
            <div className="max-w-[640px] mx-auto w-full py-3 pb-6">
              {/* Quiet 1-line educational context inside scroll flow (frees sticky screen height!) */}
              <p
                className="text-[12.5px] pb-3 border-b leading-relaxed"
                style={{ color: 'var(--muted)', borderColor: 'var(--rule)' }}
              >
                Panduan edukasi awal bersama {CLINIC_CONFIG.clinicName} (bukan pengganti diagnosis fisik dokter). Ketuk istilah medis bergaris titik-titik untuk melihat artinya.
              </p>

              {messages.map((msg, idx) => (
                <ChatBubble
                  key={msg.id}
                  message={msg}
                  patientContext={patientContext}
                  onRetry={
                    idx === messages.length - 1 && !isLoading
                      ? () => handleRetry(msg.id)
                      : undefined
                  }
                  onOpenClinicDrawer={() => setShowClinicDrawer(true)}
                />
              ))}

              {/* Active-only streaming indicator (R-19, R-27) */}
              {isLoading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="my-5 py-3 flex items-center gap-3 animate-rise"
                >
                  <div
                    className="w-7 h-7 rounded-[8px] border overflow-hidden p-0.5 shrink-0"
                    style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--rule)' }}
                  >
                    <img
                      src={logo}
                      alt=""
                      width={28}
                      height={28}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1" aria-hidden="true">
                      <span className="stream-dot" />
                      <span className="stream-dot" />
                      <span className="stream-dot" />
                    </div>
                    <span className="text-[14px] font-medium" style={{ color: 'var(--muted)' }}>
                      Menyiapkan penjelasan untuk Mommy...
                    </span>
                  </div>
                </div>
              )}

              {/* Contextual In-Flow Follow-Up Suggestions (Zero Fixed Viewport Overhead) */}
              {!isLoading &&
                messages.length > 0 &&
                messages[messages.length - 1].role === 'ai' && (
                  <div className="mt-2 pt-1 animate-rise">
                    <p className="text-[12.5px] mb-2" style={{ color: 'var(--muted)' }}>
                      Pertanyaan lanjutan atau jadwal klinik:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {followUpPrompts.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setInputText(item.text)}
                          className="tap-target pressable px-3.5 rounded-full border text-[13.5px] font-semibold text-left"
                          style={{
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--rule)',
                            color: 'var(--ink)',
                          }}
                        >
                          {item.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowClinicDrawer(true)}
                        className="tap-target pressable px-3.5 rounded-full border text-[13.5px] font-bold text-left"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--mauve)',
                          color: 'var(--mauve-deep)',
                        }}
                      >
                        Jadwal & reservasi WA
                      </button>
                    </div>
                  </div>
                )}
            </div>
          </main>

          {/* Multimodal Tactile Composer (Photo Upload Kept Intact + Voice + Auto-Grow) */}
          <ChatInput
            onSendMessage={handleSendMessage}
            isLoading={isLoading}
            allowImageUpload={true}
            externalText={inputText}
            onTextChange={setInputText}
          />
        </>
      )}

      {/* ═══ Inline Patient Context Editor Modal (B1) ═══ */}
      {showContextEditor && patientContext && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowContextEditor(false);
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ backgroundColor: 'var(--backdrop)' }}
        >
          <div
            ref={editDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-context-title"
            className="w-full max-w-md rounded-t-[22px] sm:rounded-[20px] border p-5 sm:p-6 space-y-4 animate-sheet"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--rule)',
              boxShadow: 'var(--sheet-shadow)',
            }}
          >
            <div className="flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--rule)' }}>
              <h2 id="edit-context-title" className="font-editorial text-[20px] font-medium" style={{ color: 'var(--ink)' }}>
                Perbarui data singkat Mommy
              </h2>
              <button
                ref={editCloseRef}
                type="button"
                onClick={() => setShowContextEditor(false)}
                aria-label="Tutup pengaturan data"
                className="tap-target pressable rounded-[10px] border -mr-1"
                style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)', color: 'var(--ink)' }}
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={saveContextEdit} className="space-y-4 text-[14.5px]" noValidate>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-name" className="block text-[13px] font-semibold mb-1" style={{ color: 'var(--ink)' }}>
                    Panggilan
                  </label>
                  <div className="field-shell rounded-[10px] px-3">
                    <input
                      id="edit-name"
                      type="text"
                      maxLength={50}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Mommy"
                      className="tap-target w-full bg-transparent border-0 text-[15.5px]"
                      style={{ color: 'var(--ink)' }}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="edit-age" className="block text-[13px] font-semibold mb-1" style={{ color: 'var(--ink)' }}>
                    Usia (tahun)
                  </label>
                  <div className="field-shell rounded-[10px] px-3">
                    <input
                      id="edit-age"
                      type="text"
                      inputMode="numeric"
                      maxLength={3}
                      value={editAge}
                      onChange={(e) => {
                        setEditAge(e.target.value.replace(/\D/g, ''));
                        if (editAgeError) setEditAgeError('');
                      }}
                      className="tap-target w-full bg-transparent border-0 text-[15.5px]"
                      style={{ color: 'var(--ink)' }}
                    />
                  </div>
                </div>
              </div>

              {editAgeError && (
                <p role="alert" className="text-[13px] font-semibold" style={{ color: 'var(--red)' }}>
                  {editAgeError}
                </p>
              )}

              <div>
                <span className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--ink)' }}>
                  Status kehamilan
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={editPregnant}
                    onClick={() => setEditPregnant(true)}
                    className="tap-target pressable rounded-[10px] border font-bold text-[14px]"
                    style={{
                      backgroundColor: editPregnant ? 'var(--blush)' : 'var(--paper)',
                      borderColor: editPregnant ? 'var(--mauve)' : 'var(--rule)',
                      color: editPregnant ? 'var(--mauve-deep)' : 'var(--ink)',
                    }}
                  >
                    Sedang hamil
                  </button>
                  <button
                    type="button"
                    aria-pressed={!editPregnant}
                    onClick={() => setEditPregnant(false)}
                    className="tap-target pressable rounded-[10px] border font-bold text-[14px]"
                    style={{
                      backgroundColor: !editPregnant ? 'var(--blush)' : 'var(--paper)',
                      borderColor: !editPregnant ? 'var(--mauve)' : 'var(--rule)',
                      color: !editPregnant ? 'var(--mauve-deep)' : 'var(--ink)',
                    }}
                  >
                    Tidak hamil
                  </button>
                </div>
              </div>

              {editPregnant && (
                <div className="space-y-2">
                  <label htmlFor="edit-lmp" className="block text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>
                    Tanggal HPHT (opsional)
                  </label>
                  <div className="field-shell rounded-[10px] px-3">
                    <input
                      id="edit-lmp"
                      type="date"
                      value={editLmp}
                      onChange={(e) => setEditLmp(e.target.value)}
                      className="tap-target w-full bg-transparent border-0 text-[15.5px]"
                      style={{ color: 'var(--ink)' }}
                    />
                  </div>
                  {editGestational && (
                    <p className="text-[13px]" style={{ color: 'var(--mauve-deep)' }}>
                      Perkiraan: ~{editGestational.weeks} minggu {editGestational.days} hari (Trimester {editGestational.trimester}) · HPL {editGestational.eddFormatted}
                    </p>
                  )}
                </div>
              )}

              {editPregnant && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="edit-child-count" className="block text-[13px] font-semibold mb-1" style={{ color: 'var(--ink)' }}>
                      Kehamilan anak ke- (opsional)
                    </label>
                    <div className="field-shell rounded-[10px] px-3 w-[120px]">
                      <input
                        id="edit-child-count"
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={editChildCount}
                        onChange={(e) => {
                          setEditChildCount(e.target.value.replace(/\D/g, ''));
                          if (editChildCountError) setEditChildCountError('');
                        }}
                        aria-invalid={!!editChildCountError}
                        className="tap-target w-full bg-transparent border-0 text-[15.5px]"
                        style={{ color: 'var(--ink)' }}
                      />
                    </div>
                    {editChildCountError && (
                      <p role="alert" className="text-[13px] font-semibold mt-1" style={{ color: 'var(--red)' }}>
                        {editChildCountError}
                      </p>
                    )}
                  </div>
                  {editChildCount !== '1' && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>
                      Pernah melahirkan lewat SC?
                    </span>
                    <div className="grid grid-cols-2 gap-2 shrink-0">
                      <button
                        type="button"
                        aria-pressed={editCSection}
                        onClick={() => setEditCSection(true)}
                        className="tap-target pressable px-3.5 rounded-[10px] border font-bold text-[14px]"
                        style={{
                          backgroundColor: editCSection ? 'var(--blush)' : 'var(--paper)',
                          borderColor: editCSection ? 'var(--mauve)' : 'var(--rule)',
                          color: editCSection ? 'var(--mauve-deep)' : 'var(--ink)',
                        }}
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        aria-pressed={!editCSection}
                        onClick={() => setEditCSection(false)}
                        className="tap-target pressable px-3.5 rounded-[10px] border font-bold text-[14px]"
                        style={{
                          backgroundColor: !editCSection ? 'var(--blush)' : 'var(--paper)',
                          borderColor: !editCSection ? 'var(--mauve)' : 'var(--rule)',
                          color: !editCSection ? 'var(--mauve-deep)' : 'var(--ink)',
                        }}
                      >
                        Tidak
                      </button>
                    </div>
                  </div>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>
                      Pernah keguguran sebelumnya?
                    </span>
                    <div className="grid grid-cols-2 gap-2 shrink-0">
                      <button
                        type="button"
                        aria-pressed={editMiscarriage}
                        onClick={() => setEditMiscarriage(true)}
                        className="tap-target pressable px-3.5 rounded-[10px] border font-bold text-[14px]"
                        style={{
                          backgroundColor: editMiscarriage ? 'var(--blush)' : 'var(--paper)',
                          borderColor: editMiscarriage ? 'var(--mauve)' : 'var(--rule)',
                          color: editMiscarriage ? 'var(--mauve-deep)' : 'var(--ink)',
                        }}
                      >
                        Ya
                      </button>
                      <button
                        type="button"
                        aria-pressed={!editMiscarriage}
                        onClick={() => setEditMiscarriage(false)}
                        className="tap-target pressable px-3.5 rounded-[10px] border font-bold text-[14px]"
                        style={{
                          backgroundColor: !editMiscarriage ? 'var(--blush)' : 'var(--paper)',
                          borderColor: !editMiscarriage ? 'var(--mauve)' : 'var(--rule)',
                          color: !editMiscarriage ? 'var(--mauve-deep)' : 'var(--ink)',
                        }}
                      >
                        Tidak
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowContextEditor(false)}
                  className="tap-target pressable flex-1 rounded-[12px] border font-semibold text-[14.5px]"
                  style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)', color: 'var(--ink)' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="tap-target pressable flex-1 rounded-[12px] font-bold text-[14.5px]"
                  style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
                >
                  Simpan perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ Reset Session Confirmation Dialog ═══ */}
      {showResetConfirm && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowResetConfirm(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--backdrop)' }}
        >
          <div
            ref={resetDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            aria-describedby="reset-dialog-desc"
            className="w-full max-w-sm rounded-[20px] border p-6 space-y-4 animate-sheet"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--rule)',
              boxShadow: 'var(--sheet-shadow)',
            }}
          >
            <h3 id="reset-dialog-title" className="font-editorial text-[22px] font-medium" style={{ color: 'var(--ink)' }}>
              Mulai ulang sesi konsultasi?
            </h3>
            <p id="reset-dialog-desc" className="text-[14.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
              Seluruh percakapan dan data sementara di layar ini akan dibersihkan dari memori browser.
            </p>
            <div className="flex gap-2.5 pt-1">
              <button
                ref={resetCancelRef}
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="tap-target pressable flex-1 rounded-[12px] border font-semibold text-[14.5px]"
                style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)', color: 'var(--ink)' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                className="tap-target pressable flex-1 rounded-[12px] font-bold text-[14.5px]"
                style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
              >
                Ya, bersihkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Lazy Clinic Schedule & SBAR WhatsApp Drawer (B4) ═══ */}
      {showClinicDrawer && (
        <Suspense fallback={null}>
          <ClinicDrawer
            isOpen={showClinicDrawer}
            onClose={() => setShowClinicDrawer(false)}
            patientContext={patientContext}
            clinicStatus={clinicStatus}
          />
        </Suspense>
      )}

      {/* ═══ Lazy Terms, Privacy & AI Safety Modal ═══ */}
      {termsModalTab && (
        <Suspense fallback={null}>
          <TermsPrivacyModal
            isOpen={true}
            onClose={() => setTermsModalTab(null)}
            defaultTab={termsModalTab}
          />
        </Suspense>
      )}
    </div>
  );
}
