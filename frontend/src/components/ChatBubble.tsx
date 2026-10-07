import { User, Activity, AlertTriangle, CalendarCheck, Info, MessageCircle, Phone, ArrowUpRight } from 'lucide-react';
import { ChatMessage, PatientContext } from '../types';
import { buildWhatsAppAppointmentUrl, CLINIC_CONFIG } from '../utils/clinicConfig';

interface ChatBubbleProps {
  message: ChatMessage;
  patientContext?: PatientContext | null;
}

/**
 * Highlights medical terms in AI text by wrapping them in bold Steel Blue spans.
 * Detects common OB/GYN Indonesian + English medical keywords.
 */
function highlightMedicalTerms(text: string): React.ReactNode[] {
  const medicalTerms = [
    // Indonesian medical terms
    'USG', 'HPHT', 'trimester', 'TM1', 'TM2', 'TM3', 'janin', 'plasenta',
    'serviks', 'kontraksi', 'dilatasi', 'persalinan', 'caesar', 'SC',
    'preeklampsia', 'eklampsia', 'anemia', 'hemoglobin', 'HB', 'Hb',
    'ketuban', 'amnion', 'letak sungsang', 'letak lintang',
    'rahim', 'uterus', 'ovarium', 'endometrium', 'mioma',
    'flek', 'pendarahan', 'keguguran', 'abortus', 'ektopik',
    'IGD', 'darurat', 'REKOMENDASI IGD',
    // English medical terms
    'placenta', 'cervix', 'previa', 'abruption', 'gestational',
    'diabetes', 'hypertension', 'fetal', 'amniotic',
  ];

  // Build a regex pattern — match whole words, case-insensitive
  const escapedTerms = medicalTerms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`(${escapedTerms.join('|')})`, 'gi');

  const parts = text.split(pattern);
  return parts.map((part, index) => {
    if (pattern.test(part)) {
      return (
        <span key={index} className="font-bold text-brand-indigo-500">
          {part}
        </span>
      );
    }
    // Reset lastIndex because of global flag
    pattern.lastIndex = 0;
    return part;
  });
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

  // ── Triage/Emergency Card ──
  if (isTriage) {
    const waUrl = buildWhatsAppAppointmentUrl(
      patientContext,
      `Peringatan triase darurat: ${message.content.slice(0, 120)}`
    );

    return (
      <div className="flex w-full mb-8 justify-center animate-fadeIn">
        <div className="bg-amber-50/90 backdrop-blur-sm border-2 border-amber-300/50 p-6 sm:p-8 rounded-[28px] max-w-lg w-full text-center shadow-soft-xl">
          <div className="flex flex-col items-center gap-4 w-full">
            <div className="w-14 h-14 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-600 animate-breathe" />
            </div>
            <h3 className="text-amber-800 font-heading font-extrabold uppercase tracking-wider text-xs">
              Peringatan Gejala Medis
            </h3>
            <p className="text-sm sm:text-base text-text-primary leading-relaxed font-medium">
              {message.content}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-2">
              <a
                href="tel:119"
                className="tap-target flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-3 rounded-[20px] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-soft-md transition-all press-feedback cursor-pointer focus-ring"
              >
                <Phone className="w-4 h-4" />
                Panggil IGD (119)
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tap-target flex-1 bg-brand-pink-600 hover:bg-brand-pink-700 text-white px-4 py-3 rounded-[20px] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-btn-rose transition-all press-feedback cursor-pointer focus-ring"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Klinik
              </a>
            </div>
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
                ? 'bg-brand-pink-100/70 p-4 sm:p-5 rounded-[24px] rounded-tr-lg max-w-[85%] sm:max-w-md shadow-soft-md w-fit border border-brand-pink-200/30 transition-all'
                : 'glass-card p-4 sm:p-5 rounded-[24px] rounded-tl-lg shadow-soft-md w-full transition-all'
            }
          >
            <p className="whitespace-pre-wrap text-[15px] sm:text-base leading-[1.75] text-text-primary font-medium">
              {isUser ? message.content : highlightMedicalTerms(message.content)}
            </p>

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
            {isUser ? 'Mommy \u2022 ' : ''}{message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>
    </div>
  );
}
