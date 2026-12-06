import { ReactNode, useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, Calendar, MessageCircle, Phone, RotateCw, WifiOff, X } from 'lucide-react';
import { ChatMessage, PatientContext } from '../types';
import { buildWhatsAppAppointmentUrl, CLINIC_CONFIG } from '../utils/clinicConfig';
import { GLOSSARY_MAP, GLOSSARY_TERMS, GlossaryEntry } from '../utils/medicalGlossary';
import logo from '../image/arismomlogo-512.webp';

interface ChatBubbleProps {
  message: ChatMessage;
  patientContext?: PatientContext | null;
  onRetry?: () => void;
  onOpenClinicDrawer?: () => void;
}

const ESCAPED_GLOSSARY = GLOSSARY_TERMS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const GLOSSARY_PATTERN = `\\b(?:${ESCAPED_GLOSSARY.join('|')})\\b`;
const INLINE_TOKEN_REGEX = new RegExp(`(\\*\\*[^*]+\\*\\*|\\*[^*]+\\*|${GLOSSARY_PATTERN})`, 'gi');

function formatTimeWIB(ts: Date | string | undefined): string {
  const d = ts instanceof Date ? ts : new Date(ts || Date.now());
  if (isNaN(d.getTime())) return '';
  return d
    .toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    .replace(':', '.');
}

interface ContentBlock {
  type: 'paragraph' | 'list';
  content?: string;
  items?: string[];
}

/**
 * Deconstructs raw AI message text into clean editorial paragraphs, bullet lists,
 * doctor's educational note, and USG referral notice.
 */
function parseMessageStructure(rawText: string): {
  blocks: ContentBlock[];
  doctorNote: string | null;
  usgNotice: string | null;
} {
  let text = (rawText || '').trim();

  let doctorNote: string | null = null;
  const noteMarkers = ['Catatan dari saya:', 'Catatan Dokter:'];
  for (const marker of noteMarkers) {
    const idx = text.indexOf(marker);
    if (idx !== -1) {
      doctorNote = text.slice(idx + marker.length).trim();
      text = text.slice(0, idx).trim();
      break;
    }
  }

  let usgNotice: string | null = null;
  const usgMarker = '[Catatan Foto USG:';
  const usgIdx = text.indexOf(usgMarker);
  if (usgIdx !== -1) {
    const endIdx = text.indexOf(']', usgIdx);
    if (endIdx !== -1) {
      usgNotice = text.slice(usgIdx + usgMarker.length, endIdx).trim();
      text = (text.slice(0, usgIdx) + text.slice(endIdx + 1)).trim();
    }
  }

  text = text.replace(/([^\n])\s+([*•-]\s+)/g, '$1\n$2');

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
 * Renders inline formatting (**bold**, *italic*, and tappable B3 OB/GYN glossary terms).
 */
function renderInlineTokens(
  text: string,
  activeTermKey: string | null,
  onToggleTerm: (key: string, entry: GlossaryEntry) => void
): ReactNode[] {
  if (!text) return [];

  const parts = text.split(INLINE_TOKEN_REGEX);
  return parts
    .map((part, index) => {
      if (!part) return null;

      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const inner = part.slice(2, -2);
        const glossaryHit = GLOSSARY_MAP.get(inner.toLowerCase());
        if (glossaryHit) {
          const termId = `${inner.toLowerCase()}-${index}`;
          const isOpen = activeTermKey === termId;
          return (
            <button
              key={index}
              type="button"
              onClick={() => onToggleTerm(termId, glossaryHit)}
              aria-expanded={isOpen}
              title={`Lihat arti istilah: ${glossaryHit.term}`}
              className="inline font-bold underline decoration-dotted decoration-2 underline-offset-4 rounded px-0.5 transition-colors"
              style={{
                color: 'var(--mauve-deep)',
                backgroundColor: isOpen ? 'var(--blush)' : 'transparent',
              }}
            >
              {inner}
            </button>
          );
        }
        return (
          <strong key={index} className="font-bold" style={{ color: 'var(--ink)' }}>
            {inner}
          </strong>
        );
      }

      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        const inner = part.slice(1, -1);
        const glossaryHit = GLOSSARY_MAP.get(inner.toLowerCase());
        if (glossaryHit) {
          const termId = `${inner.toLowerCase()}-${index}`;
          const isOpen = activeTermKey === termId;
          return (
            <button
              key={index}
              type="button"
              onClick={() => onToggleTerm(termId, glossaryHit)}
              aria-expanded={isOpen}
              title={`Lihat arti istilah: ${glossaryHit.term}`}
              className="inline italic font-semibold underline decoration-dotted decoration-2 underline-offset-4 rounded px-0.5 transition-colors"
              style={{
                color: 'var(--mauve-deep)',
                backgroundColor: isOpen ? 'var(--blush)' : 'transparent',
              }}
            >
              {inner}
            </button>
          );
        }
        return (
          <em key={index} className="italic font-medium" style={{ color: 'var(--ink)' }}>
            {inner}
          </em>
        );
      }

      const lower = part.toLowerCase();
      const glossaryEntry = GLOSSARY_MAP.get(lower);
      if (glossaryEntry) {
        const termId = `${lower}-${index}`;
        const isOpen = activeTermKey === termId;
        return (
          <button
            key={index}
            type="button"
            onClick={() => onToggleTerm(termId, glossaryEntry)}
            aria-expanded={isOpen}
            title={`Lihat arti istilah: ${glossaryEntry.term}`}
            className="inline font-semibold underline decoration-dotted decoration-2 underline-offset-4 rounded px-0.5 transition-colors"
            style={{
              color: 'var(--mauve-deep)',
              backgroundColor: isOpen ? 'var(--blush)' : 'transparent',
            }}
          >
            {part}
          </button>
        );
      }

      return part;
    })
    .filter(Boolean);
}

function StructuredEditorialContent({ rawText }: { rawText: string }) {
  const { blocks, doctorNote, usgNotice } = parseMessageStructure(rawText);
  const [activeGlossary, setActiveGlossary] = useState<{
    key: string;
    entry: GlossaryEntry;
  } | null>(null);

  useEffect(() => {
    if (!activeGlossary) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveGlossary(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeGlossary]);

  const handleToggleTerm = (key: string, entry: GlossaryEntry) => {
    setActiveGlossary((prev) => (prev?.key === key ? null : { key, entry }));
  };

  return (
    <div className="w-full space-y-3.5 text-left">
      {/* B3: Interactive Tap-to-Define OB/GYN Glossary Drawer Card */}
      {activeGlossary && (
        <div
          role="region"
          aria-label={`Penjelasan istilah ${activeGlossary.entry.term}`}
          className="rounded-[12px] p-3.5 border flex items-start justify-between gap-3 animate-rise"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--mauve)',
          }}
        >
          <div className="space-y-1 text-[13.5px] leading-relaxed">
            <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--mauve-deep)' }}>
              <BookOpen aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>Kamus kebidanan: {activeGlossary.entry.term}</span>
            </div>
            <p style={{ color: 'var(--ink)' }}>{activeGlossary.entry.definition}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveGlossary(null)}
            aria-label="Tutup penjelasan istilah"
            className="tap-target pressable shrink-0 -m-1.5 rounded-lg"
            style={{ color: 'var(--muted)' }}
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      )}

      {blocks.map((block, bIdx) => {
        if (block.type === 'paragraph' && block.content) {
          return (
            <p
              key={bIdx}
              className="text-[15.5px] sm:text-[16px] leading-[1.72] text-left"
              style={{ color: 'var(--ink)' }}
            >
              {renderInlineTokens(block.content, activeGlossary?.key ?? null, handleToggleTerm)}
            </p>
          );
        }

        if (block.type === 'list' && block.items && block.items.length > 0) {
          return (
            <ul key={bIdx} className="my-2.5 space-y-2.5 pl-0 list-none">
              {block.items.map((item, itemIdx) => {
                const colonIndex = item.indexOf(':');
                const hasTitle = colonIndex > 0 && colonIndex < 48;
                const title = hasTitle ? item.slice(0, colonIndex + 1) : null;
                const desc = hasTitle ? item.slice(colonIndex + 1).trim() : item;

                return (
                  <li
                    key={itemIdx}
                    className="flex items-start gap-2.5 text-[15px] sm:text-[15.5px] leading-[1.68]"
                    style={{ color: 'var(--ink)' }}
                  >
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full shrink-0 mt-[10px]"
                      style={{ backgroundColor: 'var(--mauve-deep)' }}
                    />
                    <div className="flex-1 min-w-0">
                      {title && (
                        <strong className="font-bold mr-1.5" style={{ color: 'var(--ink)' }}>
                          {renderInlineTokens(title, activeGlossary?.key ?? null, handleToggleTerm)}
                        </strong>
                      )}
                      <span>
                        {renderInlineTokens(desc, activeGlossary?.key ?? null, handleToggleTerm)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          );
        }

        return null;
      })}

      {/* Editorial Left-Rule Doctor's Annotation (Identity Motif) */}
      {doctorNote && (
        <div
          className="mt-4 pl-3.5 py-2 border-l-[2.5px] text-left space-y-1"
          style={{ borderColor: 'var(--mauve)' }}
        >
          <p className="text-[12.5px] font-bold" style={{ color: 'var(--mauve-deep)' }}>
            Catatan edukasi dokter
          </p>
          <p className="text-[14px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            {renderInlineTokens(doctorNote, activeGlossary?.key ?? null, handleToggleTerm)}
          </p>
        </div>
      )}

      {/* USG Transparency Callout */}
      {usgNotice && (
        <div
          className="mt-3 rounded-[12px] p-3.5 border text-left space-y-1"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--rule)',
          }}
        >
          <p className="text-[12.5px] font-bold" style={{ color: 'var(--mauve-deep)' }}>
            Arahan pemeriksaan foto USG
          </p>
          <p className="text-[14px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            {renderInlineTokens(usgNotice, activeGlossary?.key ?? null, handleToggleTerm)}
          </p>
        </div>
      )}
    </div>
  );
}

export default function ChatBubble({
  message,
  patientContext,
  onRetry,
  onOpenClinicDrawer,
}: ChatBubbleProps) {
  const isUser = message.role === 'user';
  const isTriage = message.role === 'system_triage';
  const isInfo = message.role === 'system_info';
  const isLimit = message.role === 'system_limit';
  const isError = message.role === 'system_error';
  const formattedTime = formatTimeWIB(message.timestamp);

  // ── Connection / Server Error: Calm, Neutral Recovery Card ──
  if (isError) {
    return (
      <div className="w-full my-5 animate-rise">
        <div
          role="status"
          className="rounded-[14px] p-4 sm:p-5 border space-y-3"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--rule)',
          }}
        >
          <div className="flex items-center gap-2 text-[13.5px] font-bold" style={{ color: 'var(--muted)' }}>
            <WifiOff aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>Koneksi belum berhasil</span>
          </div>
          <p className="text-[15px] leading-relaxed" style={{ color: 'var(--ink)' }}>
            {message.content}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="tap-target pressable px-4 rounded-[10px] font-bold text-[14px] inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
              >
                <RotateCw aria-hidden="true" className="w-4 h-4" />
                Kirim ulang pesan
              </button>
            )}
            <a
              href={buildWhatsAppAppointmentUrl(patientContext)}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target pressable px-3.5 rounded-[10px] border font-bold text-[14px] inline-flex items-center gap-1.5 no-underline"
              style={{
                backgroundColor: 'var(--paper)',
                borderColor: 'var(--rule)',
                color: 'var(--mauve-deep)',
              }}
            >
              <MessageCircle aria-hidden="true" className="w-4 h-4" />
              Hubungi WhatsApp klinik
            </a>
          </div>
          <p className="text-[13px] leading-snug" style={{ color: 'var(--muted)' }}>
            Bila Mommy mengalami gejala darurat sekarang, jangan menunggu balasan:{' '}
            <a
              href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
              className="font-bold underline underline-offset-4"
              style={{ color: 'var(--red)' }}
            >
              telepon 119
            </a>
            .
          </p>
        </div>
      </div>
    );
  }

  // ── Session Limit Reached Card ──
  if (isLimit) {
    const waUrl = buildWhatsAppAppointmentUrl(
      patientContext,
      'Sesi konsultasi awal ArisMom selesai, ingin melanjutkan jadwal periksa langsung.'
    );
    return (
      <div className="w-full my-6 animate-rise">
        <div
          className="rounded-[16px] p-5 sm:p-6 border space-y-3.5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--rule)',
          }}
        >
          <h3 className="font-editorial text-[20px] font-medium" style={{ color: 'var(--ink)' }}>
            Sesi edukasi awal telah selesai
          </h3>
          <p className="text-[15px] leading-relaxed" style={{ color: 'var(--muted)' }}>
            {message.content}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target pressable px-5 rounded-[12px] font-bold text-[14.5px] inline-flex items-center gap-2 no-underline"
              style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
            >
              <MessageCircle aria-hidden="true" className="w-4 h-4" />
              Lanjutkan ke WhatsApp Klinik
            </a>
            {onOpenClinicDrawer && (
              <button
                type="button"
                onClick={onOpenClinicDrawer}
                className="tap-target pressable px-4 rounded-[12px] border font-semibold text-[14px]"
                style={{
                  backgroundColor: 'var(--paper)',
                  borderColor: 'var(--rule)',
                  color: 'var(--ink)',
                }}
              >
                Lihat jadwal praktik
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── System Info Line ──
  if (isInfo) {
    return (
      <div className="w-full my-4 text-center animate-rise">
        <span
          className="inline-block text-[13px] font-medium px-3.5 py-1.5 rounded-full border"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--rule)',
            color: 'var(--muted)',
          }}
        >
          {message.content}
        </span>
      </div>
    );
  }

  // ── Clinical Symptom Triage Card (Red-Flag Warning) ──
  if (isTriage) {
    const waUrl = buildWhatsAppAppointmentUrl(
      patientContext,
      `Perhatian gejala medis: ${message.content.slice(0, 120)}`
    );

    return (
      <article className="w-full my-6 animate-rise" aria-label="Peringatan triase medis">
        <div
          className="rounded-[16px] p-4 sm:p-5 border space-y-4"
          style={{
            backgroundColor: 'var(--amber-bg)',
            borderColor: 'var(--amber-rule)',
          }}
        >
          <div className="flex items-start justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--amber-rule)' }}>
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                aria-hidden="true"
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: 'var(--amber-ink)' }}
              />
              <div>
                <h3 className="text-[15.5px] font-bold leading-snug" style={{ color: 'var(--amber-ink)' }}>
                  Perhatian gejala medis yang perlu segera diperiksa
                </h3>
                <p className="text-[13px] mt-0.5" style={{ color: 'var(--amber-ink)' }}>
                  ArisMom · {CLINIC_CONFIG.doctorShortName} {formattedTime ? `· ${formattedTime}` : ''}
                </p>
              </div>
            </div>
          </div>

          <StructuredEditorialContent rawText={message.content} />

          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--amber-rule)' }}>
            <p className="text-[13.5px] font-bold" style={{ color: 'var(--amber-ink)' }}>
              Langkah cepat yang disarankan:
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
                className="tap-target pressable flex-1 min-h-[48px] px-4 rounded-[12px] font-bold text-[14.5px] inline-flex items-center justify-center gap-2 no-underline"
                style={{ backgroundColor: 'var(--red-btn)', color: 'var(--red-btn-fg)' }}
              >
                <Phone aria-hidden="true" className="w-4 h-4" />
                <span>Telepon IGD 119</span>
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tap-target pressable flex-1 min-h-[48px] px-4 rounded-[12px] font-bold text-[14.5px] inline-flex items-center justify-center gap-2 no-underline"
                style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
              >
                <MessageCircle aria-hidden="true" className="w-4 h-4" />
                <span>Hubungi WhatsApp Klinik</span>
              </a>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // ── Patient Message Bubble (Matches ConversationStart Blush Bubble 1:1) ──
  if (isUser) {
    return (
      <div className="w-full my-4 flex flex-col items-end animate-rise">
        {message.hasImage && (
          <div
            className="mb-2 p-1.5 rounded-[14px] border overflow-hidden w-48"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--rule)' }}
          >
            {message.imageData ? (
              <img
                src={message.imageData}
                alt="Foto lampiran keluhan Mommy"
                width={192}
                height={128}
                className="w-full h-32 object-cover rounded-[10px]"
              />
            ) : (
              <div
                className="w-full h-24 rounded-[10px] flex items-center justify-center text-[12.5px] font-semibold px-2 text-center"
                style={{ backgroundColor: 'var(--blush)', color: 'var(--ink)' }}
              >
                Foto lampiran terkirim
              </div>
            )}
          </div>
        )}

        <div
          className="max-w-[88%] sm:max-w-[78%] rounded-[18px] rounded-br-[6px] px-4 py-3 text-left"
          style={{ backgroundColor: 'var(--blush)', color: 'var(--ink)' }}
        >
          <p className="whitespace-pre-wrap text-[15.5px] leading-[1.6] break-words">
            {message.content}
          </p>
        </div>

        <span className="text-[12px] mt-1 px-1" style={{ color: 'var(--muted)' }}>
          {patientContext?.name || 'Mommy'} {formattedTime ? `· ${formattedTime}` : ''}
        </span>
      </div>
    );
  }

  // ── ArisMom Editorial Clinical Note (Unboxed on Warm Paper Canvas) ──
  const mentionsClinic =
    message.content.includes('Klinik Arissa') ||
    message.content.includes('dr. Kemas Anhar') ||
    message.content.includes('pemeriksaan fisik') ||
    message.content.includes('USG langsung');

  return (
    <article
      className="w-full my-6 pb-5 border-b animate-rise"
      style={{ borderColor: 'var(--rule)' }}
    >
      {/* Specialist Note Header with Real ArisMom Portrait Mark */}
      <div className="flex items-center gap-2.5 mb-3">
        <div
          className="w-7 h-7 rounded-[8px] border overflow-hidden p-0.5 shrink-0"
          style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--rule)' }}
        >
          <img
            src={logo}
            alt="ArisMom"
            width={28}
            height={28}
            className="w-full h-full object-contain"
          />
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
          <span className="font-bold" style={{ color: 'var(--ink)' }}>
            ArisMom
          </span>
          <span style={{ color: 'var(--muted)' }}>
            {CLINIC_CONFIG.doctorShortName} {formattedTime ? `· ${formattedTime}` : ''}
          </span>
        </div>
      </div>

      <StructuredEditorialContent rawText={message.content} />

      {mentionsClinic && (
        <div className="mt-4 pt-3 flex flex-wrap items-center gap-2.5">
          {onOpenClinicDrawer && (
            <button
              type="button"
              onClick={onOpenClinicDrawer}
              className="tap-target pressable px-3.5 rounded-[10px] border text-[13.5px] font-bold inline-flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--mauve)',
                color: 'var(--mauve-deep)',
              }}
            >
              <Calendar aria-hidden="true" className="w-4 h-4" />
              <span>Jadwal & ringkasan WA klinik</span>
            </button>
          )}
          <a
            href={buildWhatsAppAppointmentUrl(patientContext, 'Ingin menanyakan jadwal pemeriksaan di klinik.')}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target pressable px-3.5 rounded-[10px] border text-[13.5px] font-semibold inline-flex items-center gap-1.5 no-underline"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--rule)',
              color: 'var(--ink)',
            }}
          >
            <MessageCircle aria-hidden="true" className="w-4 h-4" style={{ color: 'var(--mauve-deep)' }} />
            <span>Buka WhatsApp klinik</span>
          </a>
        </div>
      )}
    </article>
  );
}
