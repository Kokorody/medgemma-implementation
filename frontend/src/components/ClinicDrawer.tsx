import { useRef, useState } from 'react';
import { Calendar, Clock, MapPin, MessageCircle, Phone, X } from 'lucide-react';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { PatientContext } from '../types';
import {
  CLINIC_CONFIG,
  ClinicLiveStatus,
  buildSbarSummaryLines,
  buildWhatsAppAppointmentUrl,
} from '../utils/clinicConfig';

interface ClinicDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  patientContext?: PatientContext | null;
  clinicStatus: ClinicLiveStatus;
}

export default function ClinicDrawer({
  isOpen,
  onClose,
  patientContext,
  clinicStatus,
}: ClinicDrawerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [customNote, setCustomNote] = useState('');

  useDialogFocus(isOpen, dialogRef, onClose, closeBtnRef);

  if (!isOpen) return null;

  const sbarLines = buildSbarSummaryLines(patientContext);
  const waHref = buildWhatsAppAppointmentUrl(
    patientContext,
    customNote.trim() ? customNote.trim() : undefined
  );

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
        aria-labelledby="clinic-drawer-title"
        className="w-full max-w-lg max-h-[90dvh] rounded-t-[22px] sm:rounded-[20px] border flex flex-col overflow-hidden animate-sheet"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--rule)',
          boxShadow: 'var(--sheet-shadow)',
        }}
      >
        {/* ── Sheet Header ── */}
        <div
          className="px-5 py-4 border-b flex items-start justify-between gap-3"
          style={{ borderColor: 'var(--rule)' }}
        >
          <div>
            <p className="text-[12.5px] font-semibold" style={{ color: 'var(--mauve-deep)' }}>
              Informasi praktik & reservasi
            </p>
            <h2
              id="clinic-drawer-title"
              className="font-editorial text-[22px] font-medium leading-tight mt-0.5"
              style={{ color: 'var(--ink)' }}
            >
              {CLINIC_CONFIG.clinicName}
            </h2>
            <p className="text-[13.5px] mt-0.5" style={{ color: 'var(--muted)' }}>
              {CLINIC_CONFIG.doctorName}
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela jadwal klinik"
            className="tap-target pressable rounded-[10px] border -mr-1"
            style={{
              backgroundColor: 'var(--paper)',
              borderColor: 'var(--rule)',
              color: 'var(--ink)',
            }}
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        {/* ── Scrollable Body ── */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-[14.5px]">
          {/* Live WIB Schedule Card */}
          <div
            className="rounded-[14px] p-4 border space-y-2"
            style={{
              backgroundColor: 'var(--paper)',
              borderColor: clinicStatus.isOpenNow ? 'var(--mauve)' : 'var(--rule)',
            }}
          >
            <div className="flex items-center gap-2 font-bold text-[14.5px]" style={{ color: 'var(--ink)' }}>
              <Clock aria-hidden="true" className="w-4 h-4 shrink-0" style={{ color: 'var(--mauve-deep)' }} />
              <span>{clinicStatus.label}</span>
            </div>
            <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--muted)' }}>
              {clinicStatus.detail}
            </p>
            <div
              className="pt-2.5 mt-2 border-t flex items-start gap-2 text-[13.5px]"
              style={{ borderColor: 'var(--rule)', color: 'var(--ink)' }}
            >
              <MapPin aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--mauve-deep)' }} />
              <div>
                <span className="font-semibold">{CLINIC_CONFIG.address}</span>
                <span className="block text-[12.5px]" style={{ color: 'var(--muted)' }}>
                  Jadwal rutin: {CLINIC_CONFIG.schedule}
                </span>
              </div>
            </div>
          </div>

          {/* Live SBAR WhatsApp Summary Preview */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
                Ringkasan untuk admin WhatsApp klinik
              </h3>
              <span className="text-[12px]" style={{ color: 'var(--muted)' }}>
                Otomatis terisi
              </span>
            </div>

            {sbarLines.length > 0 ? (
              <div
                className="rounded-[12px] p-3.5 border text-[13.5px] space-y-1"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--rule)',
                  color: 'var(--ink)',
                }}
              >
                {sbarLines.map((line, i) => (
                  <p key={i} className="leading-snug">
                    <span style={{ color: 'var(--mauve-deep)' }}>•</span> {line}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-[13.5px]" style={{ color: 'var(--muted)' }}>
                Mommy belum mengisi keluhan di ruang chat, tetapi tetap bisa langsung menghubungi admin untuk tanya jadwal atau buat janji USG.
              </p>
            )}

            <div>
              <label
                htmlFor="clinic-custom-note"
                className="block text-[13px] font-semibold mb-1.5"
                style={{ color: 'var(--ink)' }}
              >
                Catatan tambahan ke admin (opsional)
              </label>
              <div className="field-shell rounded-[12px] px-3 py-1">
                <input
                  id="clinic-custom-note"
                  type="text"
                  maxLength={200}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Contoh: ingin daftar USG 4D hari Sabtu malam"
                  className="tap-target w-full bg-transparent border-0 text-[15px]"
                  style={{ color: 'var(--ink)' }}
                />
              </div>
            </div>
          </div>

          {/* Clinic Services */}
          <div className="space-y-2">
            <h3 className="text-[14px] font-bold flex items-center gap-1.5" style={{ color: 'var(--ink)' }}>
              <Calendar aria-hidden="true" className="w-4 h-4" style={{ color: 'var(--mauve-deep)' }} />
              <span>Layanan pemeriksaan di klinik</span>
            </h3>
            <ul className="grid grid-cols-1 gap-1.5 text-[13.5px]" style={{ color: 'var(--muted)' }}>
              {CLINIC_CONFIG.services.map((srv, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span aria-hidden="true" style={{ color: 'var(--mauve-deep)' }}>
                    •
                  </span>
                  <span>{srv}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── Footer Actions ── */}
        <div
          className="px-5 py-3.5 border-t flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pb-[max(env(safe-area-inset-bottom,14px),14px)]"
          style={{ borderColor: 'var(--rule)', backgroundColor: 'var(--paper)' }}
        >
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-target pressable flex-1 min-h-[48px] px-5 rounded-[12px] font-bold text-[15px] inline-flex items-center justify-center gap-2 no-underline"
            style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
          >
            <MessageCircle aria-hidden="true" className="w-4 h-4" />
            <span>Kirim ke WhatsApp Klinik</span>
          </a>
          <a
            href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
            className="tap-target pressable min-h-[48px] px-4 rounded-[12px] border font-bold text-[14px] inline-flex items-center justify-center gap-1.5 no-underline"
            style={{
              backgroundColor: 'var(--red-bg)',
              borderColor: 'var(--red-rule)',
              color: 'var(--red)',
            }}
          >
            <Phone aria-hidden="true" className="w-4 h-4" />
            <span>Darurat 119</span>
          </a>
        </div>
      </div>
    </div>
  );
}
