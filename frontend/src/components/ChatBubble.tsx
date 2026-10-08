import { ReactNode } from 'react';
import { Activity, AlertTriangle, Info, MessageCircle, Phone, ArrowUpRight } from 'lucide-react';
import { ChatMessage, PatientContext } from '../types';
import { buildWhatsAppAppointmentUrl, CLINIC_CONFIG } from '../utils/clinicConfig';

interface ChatBubbleProps {
  message: ChatMessage;
  patientContext?: PatientContext | null;
}

const MEDICAL_TERMS = [
  // Indonesian medical terms
  'USG', 'HPHT', 'trimester', 'TM1', 'TM2', 'TM3', 'janin', 'plasenta',
  'serviks', 'kontraksi', 'dilatasi', 'persalinan', 'caesar', 'SC',
  'preeklampsia', 'eklampsia', 'anemia', 'hemoglobin', 'HB', 'Hb',
  'ketuban', 'amnion', 'letak sungsang', 'letak lintang',
  'rahim', 'uterus', 'ovarium', 'endometrium', 'mioma',
  'flek', 'pendarahan', 'perdarahan', 'keguguran', 'abortus', 'ektopik',
  'IGD', 'darurat', 'REKOMENDASI IGD', 'GERD', 'gastritis', 'morning sickness',
  // English medical terms
  'placenta', 'cervix', 'previa', 'abruption', 'gestational',
  'diabetes', 'hypertension', 'fetal', 'amniotic',
];

const MEDICAL_TERMS_SET = new Set(MEDICAL_TERMS.map(t => t.toLowerCase()));
const ESCAPED_TERMS = MEDICAL_TERMS.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const TERMS_REGEX = `\\b(?:${ESCAPED_TERMS.join('|')})\\b`;
// Combined regex matching **bold**, *italic/emphasis*, and medical keywords
const INLINE_TOKEN_REGEX = new RegExp(`(\\*\\*[^*]+\\*\\*|\\*[^*]+\\*|${TERMS_REGEX})`, 'gi');

/**
 * Parses inline formatting: **bold**, *italic/emphasis*, and medical terms.
 */
function formatInlineText(text: string, isTriage: boolean = false): ReactNode[] {
  if (!text) return [];

  const parts = text.split(INLINE_TOKEN_REGEX);
  return parts.map((part, index) => {
    if (!part) return null;

    // Bold: **text**
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-bold text-text-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }

    // Italic / Emphasis: *text* (e.g. *morning sickness*)
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em
          key={index}
          className={
            isTriage
              ? "italic font-semibold text-amber-950 underline decoration-amber-300 decoration-1 underline-offset-2 not-italic sm:italic"
              : "italic font-semibold text-text-primary"
          }
        >
          {part.slice(1, -1)}
        </em>
      );
    }

    // Medical keywords highlight
    if (MEDICAL_TERMS_SET.has(part.toLowerCase())) {
      return (
        <span
          key={index}
          className={
            isTriage
              ? "font-bold text-brand-indigo-700 bg-amber-100/60 px-1 py-0.5 rounded"
              : "font-bold text-brand-indigo-600"
          }
        >
          {part}
        </span>
      );
    }

    return part;
  }).filter(Boolean);
}

interface ContentBlock {
  type: 'paragraph' | 'list';
  content?: string;
  items?: string[];
}

/**
 * Deconstructs raw AI message text into structured paragraphs, bulleted lists,
 * doctor's signature notes, and USG transparency callouts.
 */
function parseMessageStructure(rawText: string): {
  blocks: ContentBlock[];
  doctorNote: string | null;
  usgNotice: string | null;
} {
  let text = (rawText || '').trim();

  // 1. Extract Doctor's Note / Disclaimer
  let doctorNote: string | null = null;
  const noteMarkers = ["Catatan dari saya:", "Catatan Dokter:"];
  for (const marker of noteMarkers) {
    const idx = text.indexOf(marker);
    if (idx !== -1) {
      doctorNote = text.slice(idx + marker.length).trim();
      text = text.slice(0, idx).trim();
      break;
    }
  }

  // 2. Extract USG notice if present
  let usgNotice: string | null = null;
  const usgMarker = "[Catatan Foto USG:";
  const usgIdx = text.indexOf(usgMarker);
  if (usgIdx !== -1) {
    const endIdx = text.indexOf("]", usgIdx);
    if (endIdx !== -1) {
      usgNotice = text.slice(usgIdx + usgMarker.length, endIdx).trim();
      text = (text.slice(0, usgIdx) + text.slice(endIdx + 1)).trim();
    }
  }

  // 3. Normalize inline bullet markers (e.g. "...perhatikan: * Gangguan ... * Masalah ...")
  // Replace space + (* or • or -) + space with newline + bullet
  text = text.replace(/([^\n])\s+([*•-]\s+)/g, "$1\n$2");

  // 4. Group lines into paragraphs and lists
  const lines = text.split('\n');
  const blocks: ContentBlock[] = [];
  let currentList: { type: 'list'; items: string[] } | null = null;
  let currentParagraphLines: string[] = [];

  const flushParagraph = () => {
    if (currentParagraphLines.length > 0) {
      const pText = currentParagraphLines.join(' ').trim();
      if (pText) {
        blocks.push({ type: 'paragraph', content: pText });
      }
      currentParagraphLines = [];
    }
  };

  const flushList = () => {
    if (currentList && currentList.items.length > 0) {
      blocks.push(currentList);
      currentList = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    const bulletMatch = trimmed.match(/^([*•-]|\d+\.)\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      if (!currentList) {
        currentList = { type: 'list', items: [] };
      }
      currentList.items.push(bulletMatch[2]);
    } else {
      flushList();
      currentParagraphLines.push(trimmed);
    }
  }

  flushParagraph();
  flushList();

  return { blocks, doctorNote, usgNotice };
}

/**
 * Renders structured content blocks with crisp typography, bullet cards, and callouts.
 */
function StructuredMessageContent({ rawText, isTriage }: { rawText: string; isTriage: boolean }) {
  const { blocks, doctorNote, usgNotice } = parseMessageStructure(rawText);

  return (
    <div className="w-full space-y-3.5 text-left">
      {blocks.map((block, bIdx) => {
        if (block.type === 'paragraph' && block.content) {
          return (
            <p
              key={bIdx}
              className="text-[15px] sm:text-base leading-[1.8] text-text-primary font-medium text-left"
            >
              {formatInlineText(block.content, isTriage)}
            </p>
          );
        }

        if (block.type === 'list' && block.items && block.items.length > 0) {
          return (
            <div key={bIdx} className="my-3 space-y-2.5">
              {block.items.map((item, itemIdx) => {
                const colonIndex = item.indexOf(':');
                const hasTitle = colonIndex > 0 && colonIndex < 45;
                const title = hasTitle ? item.slice(0, colonIndex + 1) : null;
                const desc = hasTitle ? item.slice(colonIndex + 1).trim() : item;

                return (
                  <div
                    key={itemIdx}
                    className={
                      isTriage
                        ? "flex items-start gap-3 p-3 sm:p-3.5 rounded-2xl bg-white/90 border border-amber-200/70 shadow-xs hover:border-amber-300 transition-all text-left"
                        : "flex items-start gap-2.5 p-2.5 sm:p-3 rounded-2xl bg-brand-pink-50/40 border border-brand-pink-100/50 text-left"
                    }
                  >
                    <div
                      className={
                        isTriage
                          ? "w-5 h-5 rounded-full bg-amber-100 border border-amber-300/80 flex items-center justify-center shrink-0 mt-0.5 text-amber-700"
                          : "w-5 h-5 rounded-full bg-brand-pink-100 border border-brand-pink-200/60 flex items-center justify-center shrink-0 mt-0.5 text-brand-pink-600"
                      }
                    >
                      <span
                        className={
                          isTriage
                            ? "w-1.5 h-1.5 rounded-full bg-amber-600"
                            : "w-1.5 h-1.5 rounded-full bg-brand-pink-600"
                        }
                      />
                    </div>
                    <div className="flex-1 text-[14px] sm:text-[15px] leading-relaxed text-text-primary">
                      {title && (
                        <span
                          className={
                            isTriage
                              ? "font-bold text-amber-950 font-heading block sm:inline sm:mr-1.5"
                              : "font-bold text-brand-indigo-700 font-heading block sm:inline sm:mr-1.5"
                          }
                        >
                          {title}
                        </span>
                      )}
                      <span>{formatInlineText(desc, isTriage)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        return null;
      })}

      {/* Doctor's Education / Disclaimer Callout */}
      {doctorNote && (
        <div className="mt-4 p-3.5 sm:p-4 rounded-2xl bg-brand-indigo-50/70 border border-brand-indigo-100 text-left">
          <div className="flex items-center gap-1.5 text-brand-indigo-700 font-heading font-bold text-xs uppercase tracking-wider mb-1">
            <Info className="w-3.5 h-3.5 text-brand-indigo-600" />
            <span>Catatan Edukasi Dokter</span>
          </div>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed font-medium">
            {formatInlineText(doctorNote, isTriage)}
          </p>
        </div>
      )}

      {/* USG Transparency Notice Callout */}
      {usgNotice && (
        <div className="mt-3 p-3.5 sm:p-4 rounded-2xl bg-brand-pink-50/70 border border-brand-pink-200/60 text-left">
          <div className="flex items-center gap-1.5 text-brand-pink-700 font-heading font-bold text-xs uppercase tracking-wider mb-1">
            <Activity className="w-3.5 h-3.5 text-brand-pink-600" />
            <span>Catatan Foto USG / Medis</span>
          </div>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed font-medium">
            {formatInlineText(usgNotice, isTriage)}
          </p>
        </div>
      )}
    </div>
  );
}

export default function ChatBubble({ message, patientContext }: ChatBubbleProps) {
  const isUser = message.role === 'user';
  const isTriage = message.role === 'system_triage';
  const isInfo = message.role === 'system_info';
  const isLimit = message.role === 'system_limit';

  // ── Session Limit Card ──
  if (isLimit) {
    const waUrl = buildWhatsAppAppointmentUrl(patientContext, "Sesi konsultasi AI ArisMom selesai, ingin reservasi tatap muka.");
    return (
      <div className="flex w-full mb-8 justify-center animate-fadeIn">
        <div className="glass-card p-6 sm:p-8 rounded-[28px] max-w-lg w-full text-center border border-brand-indigo-200/30">
          <div className="flex flex-col items-center gap-4 w-full">
            <div className="w-14 h-14 rounded-full bg-brand-indigo-50 border border-brand-indigo-200/50 flex items-center justify-center">
              <Info className="w-6 h-6 text-brand-indigo-500" />
            </div>
            <h3 className="text-brand-indigo-700 font-heading font-bold uppercase tracking-wider text-xs">
              Sesi Konsultasi AI Selesai
            </h3>
            <p className="text-sm sm:text-base text-text-primary leading-relaxed font-medium">
              {message.content}
            </p>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target w-full bg-brand-pink-600 hover:bg-brand-pink-700 text-white px-6 py-3.5 rounded-[24px] font-bold text-xs sm:text-sm tracking-wide flex items-center justify-center gap-2 shadow-btn-rose transition-all press-feedback cursor-pointer focus-ring"
            >
              <MessageCircle className="w-4 h-4" />
              Lanjut Reservasi via WhatsApp Klinik
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ── System Info Message ──
  if (isInfo) {
    return (
      <div className="flex justify-center w-full my-6 animate-fadeIn">
        <span className="text-xs text-text-secondary font-semibold bg-brand-pink-50/60 border border-brand-pink-100/30 px-4 py-2 rounded-full">
          {message.content}
        </span>
      </div>
    );
  }

  // ── Triage / Medical Symptom Warning (Peringatan Gejala Medis) ──
  if (isTriage) {
    const waUrl = buildWhatsAppAppointmentUrl(
      patientContext,
      `Peringatan triase darurat: ${message.content.slice(0, 120)}`
    );

    const formattedTime = (
      message.timestamp instanceof Date ? message.timestamp : new Date(message.timestamp || Date.now())
    ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return (
      <div className="flex w-full mb-6 sm:mb-7 justify-start animate-fadeIn">
        <div className="flex gap-2.5 sm:gap-3.5 max-w-2xl w-full justify-start">

          {/* Emergency / Triage Avatar */}
          <div className="flex w-9 h-9 sm:w-10 sm:h-10 rounded-2xl mt-1 items-center justify-center shrink-0 bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-soft-md border border-amber-400/40">
            <AlertTriangle className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-white animate-breathe" />
          </div>

          {/* Bubble Content & Clinical Metadata */}
          <div className="flex flex-col gap-1 w-full items-start">
            <div className="flex items-center gap-2 mb-1 pl-1">
              <span className="text-[11px] font-heading font-bold text-brand-indigo-700 uppercase tracking-wider">
                ArisMom AI • {CLINIC_CONFIG.doctorName}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-heading font-extrabold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300/80 shadow-xs">
                <AlertTriangle className="w-2.5 h-2.5 text-amber-700" />
                Triase Medis
              </span>
            </div>

            {/* Warning Card Bubble Container */}
            <div className="w-full rounded-[26px] rounded-tl-md border-2 border-amber-300/80 bg-gradient-to-b from-amber-50/90 via-amber-50/40 to-white/95 p-4.5 sm:p-6 shadow-soft-lg transition-all text-left">
              
              {/* Internal Clinical Alert Header Banner */}
              <div className="flex items-start sm:items-center gap-3 p-3 sm:p-3.5 rounded-2xl bg-amber-100/70 border border-amber-200/80 mb-4">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5 sm:mt-0">
                  <AlertTriangle className="w-4.5 h-4.5 text-white" />
                </div>
                <div className="flex flex-col">
                  <h3 className="font-heading font-extrabold text-amber-950 text-xs sm:text-sm tracking-wider uppercase">
                    Peringatan Gejala Medis
                  </h3>
                  <p className="text-[11px] sm:text-xs text-amber-900/80 font-medium leading-snug">
                    Evaluasi klinis mendeteksi gejala yang memerlukan perhatian dan penanganan medis segera.
                  </p>
                </div>
              </div>

              {/* Structured Message Body (Left-aligned, spaced, lists, medical terms) */}
              <StructuredMessageContent rawText={message.content} isTriage={true} />

              {/* Emergency Action Bar */}
              <div className="mt-5 pt-4 border-t border-amber-200/70">
                <div className="text-[11px] font-heading font-bold text-amber-950 uppercase tracking-wider mb-2.5">
                  Rekomendasi Tindakan Segera:
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 w-full">
                  <a
                    href="tel:119"
                    className="tap-target flex-1 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white px-5 py-3.5 rounded-2xl font-heading font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-soft-md transition-all press-feedback cursor-pointer focus-ring"
                    aria-label="Panggil IGD 119"
                  >
                    <Phone className="w-4 h-4 text-white" />
                    <span>Panggil IGD (119)</span>
                  </a>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tap-target flex-1 bg-brand-pink-600 hover:bg-brand-pink-700 active:bg-brand-pink-800 text-white px-5 py-3.5 rounded-2xl font-heading font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-btn-rose transition-all press-feedback cursor-pointer focus-ring"
                    aria-label="Chat WhatsApp Klinik Arissa"
                  >
                    <MessageCircle className="w-4 h-4 text-white" />
                    <span>WhatsApp Klinik</span>
                  </a>
                </div>
              </div>

            </div>

            <span className="text-[10px] text-text-secondary font-semibold mt-1 px-1">
              ArisMom AI • Triase • {formattedTime}
            </span>
          </div>

        </div>
      </div>
    );
  }

  // Check if AI message suggests clinic visit
  const mentionsClinic = !isUser && (
    message.content.includes("Klinik Arissa") ||
    message.content.includes("dr. Kemas Anhar") ||
    message.content.includes("pemeriksaan fisik") ||
    message.content.includes("USG langsung")
  );

  const formattedTime = (
    message.timestamp instanceof Date ? message.timestamp : new Date(message.timestamp || Date.now())
  ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // ── Standard Chat Bubbles ──
  return (
    <div className={`flex w-full mb-5 sm:mb-6 ${isUser ? 'justify-end' : 'justify-start'} animate-fadeIn`}>
      <div className={`flex gap-2.5 sm:gap-3.5 max-w-2xl w-full ${isUser ? 'justify-end' : 'justify-start'}`}>

        {/* AI Avatar */}
        {!isUser && (
          <div className="flex w-9 h-9 sm:w-10 sm:h-10 rounded-2xl mt-1 items-center justify-center shrink-0 bg-brand-pink-600 text-white shadow-soft-md border border-brand-pink-500/20">
            <Activity className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </div>
        )}

        {/* Bubble Content & Metadata */}
        <div className={`flex flex-col gap-1 w-full ${isUser ? 'items-end' : 'items-start'}`}>
          {!isUser && (
            <div className="flex items-center gap-2 mb-1 text-[11px] font-heading font-bold text-brand-pink-600 uppercase tracking-wider pl-1">
              ArisMom AI • {CLINIC_CONFIG.doctorName}
            </div>
          )}

          {/* User image attachment */}
          {message.hasImage && isUser && (
            <div className="mb-2 p-1.5 bg-white rounded-[20px] overflow-hidden border border-brand-pink-200/30 shadow-soft-md w-44 sm:w-48">
              <div className="h-24 sm:h-28 w-full bg-brand-pink-50 rounded-2xl flex items-center justify-center border border-brand-pink-100/30 overflow-hidden">
                {message.imageData ? (
                  <img src={message.imageData} alt="USG Mommy" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-[10px] text-text-secondary font-bold uppercase tracking-wider text-center px-2">Gambar USG</span>
                )}
              </div>
            </div>
          )}

          {/* Bubble */}
          <div
            className={
              isUser
                ? 'bg-brand-pink-100/70 p-4 sm:p-5 rounded-[24px] rounded-tr-lg max-w-[85%] sm:max-w-md shadow-soft-md w-fit border border-brand-pink-200/30 transition-all text-left'
                : 'glass-card p-4.5 sm:p-5.5 rounded-[24px] rounded-tl-lg shadow-soft-md w-full transition-all text-left'
            }
          >
            {isUser ? (
              <p className="whitespace-pre-wrap text-[15px] sm:text-base leading-[1.75] text-text-primary font-medium text-left">
                {message.content}
              </p>
            ) : (
              <StructuredMessageContent rawText={message.content} isTriage={false} />
            )}

            {/* Quick Action Button for AI response recommending Clinic */}
            {mentionsClinic && (
              <div className="mt-3.5 pt-3 border-t border-brand-pink-200/25 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-text-secondary font-semibold">
                  Jadwal: {CLINIC_CONFIG.schedule}
                </span>
                <a
                  href={buildWhatsAppAppointmentUrl(patientContext, "Tanya jadwal & janji temu")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tap-target inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-pink-50 hover:bg-brand-pink-100 text-brand-pink-700 border border-brand-pink-200/40 rounded-xl text-xs font-bold transition-all press-feedback"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-brand-pink-600" />
                  Chat WhatsApp Klinik <ArrowUpRight className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          <span className="text-[10px] text-text-secondary font-semibold mt-1 px-1">
            {isUser ? 'Mommy \u2022 ' : ''}{formattedTime}
          </span>
        </div>
      </div>
    </div>
  );
}
