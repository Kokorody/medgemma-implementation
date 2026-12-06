/**
 * Clinic Arissa & dr. Kemas Anhar, SpOG Configuration & WhatsApp SBAR Integration
 */

import { PatientContext } from '../types';
import { calculateGestationalInfo } from './pregnancyUtils';

export const CLINIC_CONFIG = {
  // Never render these with CSS `uppercase`: Indonesian convention is lowercase "dr." and "SpOG".
  doctorName: "dr. Kemas Anhar, SpOG, MARS",
  doctorShortName: "dr. Kemas Anhar, SpOG",
  clinicName: "Klinik Arissa",
  address: "Jl. Silaberanti No. 410, Palembang",
  specialization: "Spesialis Obstetri dan Ginekologi (Kebidanan & Kandungan)",
  whatsappNumber: import.meta.env.VITE_CLINIC_WA_NUMBER || "6281274624399",
  schedule: "Senin - Sabtu, 20.00 - 22.00 WIB (Minggu & tanggal merah libur)",
  emergencyNumber: "119",
  instagramHandle: "@klinikarissa",
  services: [
    "USG 4D HD-Live & 2D fetomaternal dasar",
    "Pemeriksaan kehamilan & antenatal care (ANC)",
    "Program hamil (promil) & konseling kesuburan",
    "Pemasangan dan pelepasan kontrasepsi (IUD / implan)",
    "Pemeriksaan ginekologi & keluhan kewanitaan",
    "Asuhan pasca keguguran"
  ]
};

export interface ClinicLiveStatus {
  isOpenNow: boolean;
  label: string;
  detail: string;
}

/**
 * Computes real-time clinic open/closed status in WIB (Asia/Jakarta, UTC+7)
 * based on Monday-Saturday 20:00-22:00 WIB hours.
 */
export function getClinicLiveStatusWIB(now: Date = new Date()): ClinicLiveStatus {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    const parts = formatter.formatToParts(now);
    const weekday = parts.find(p => p.type === 'weekday')?.value || '';
    const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
    const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
    const totalMinutes = (hour === 24 ? 0 : hour) * 60 + minute;

    if (weekday === 'Sun') {
      return {
        isOpenNow: false,
        label: 'Libur hari Minggu',
        detail: 'Praktik buka kembali Senin pukul 20.00 WIB (admin WhatsApp tetap menerima pesan reservasi).'
      };
    }

    // Open window: 20:00 (1200) to 22:00 (1320)
    if (totalMinutes >= 20 * 60 && totalMinutes < 22 * 60) {
      return {
        isOpenNow: true,
        label: 'Praktik buka malam ini (20.00 - 22.00 WIB)',
        detail: 'Jam praktik sedang berlangsung di Klinik Arissa (kecuali tanggal merah).'
      };
    }

    if (totalMinutes < 20 * 60) {
      return {
        isOpenNow: false,
        label: 'Jadwal malam ini pukul 20.00 - 22.00 WIB',
        detail: 'Mommy dapat mengirim pesan WhatsApp sekarang untuk mengamankan antrean malam ini.'
      };
    }

    return {
      isOpenNow: false,
      label: 'Praktik malam ini telah selesai',
      detail: weekday === 'Sat'
        ? 'Jadwal berikutnya Senin pukul 20.00 WIB. Pesan reservasi tetap dapat dikirim via WhatsApp.'
        : 'Jadwal berikutnya besok pukul 20.00 - 22.00 WIB. Pesan reservasi tetap dapat dikirim sekarang.'
    };
  } catch {
    return {
      isOpenNow: false,
      label: 'Senin - Sabtu, 20.00 - 22.00 WIB',
      detail: 'Minggu dan tanggal merah libur.'
    };
  }
}

/**
 * Formats SBAR patient summary lines for preview and WhatsApp handoff.
 */
export function buildSbarSummaryLines(patientContext?: PatientContext | null): string[] {
  if (!patientContext) return [];
  const lines: string[] = [];
  lines.push(`Nama: ${patientContext.name || 'Mommy'}`);
  lines.push(`Usia: ${patientContext.age} tahun`);

  if (patientContext.isPregnant) {
    const ga = patientContext.lmp ? calculateGestationalInfo(patientContext.lmp) : null;
    if (ga) {
      lines.push(`Kondisi: Hamil (~${ga.weeks} minggu ${ga.days} hari, Trimester ${ga.trimester})`);
      lines.push(`HPHT: ${ga.lmpFormatted} (HPL: ${ga.eddFormatted})`);
    } else {
      lines.push('Kondisi: Sedang hamil');
      if (patientContext.lmp) lines.push(`HPHT: ${patientContext.lmp}`);
    }
    if (patientContext.childCount) {
      lines.push(`Anak ke: ${patientContext.childCount}`);
    }
  } else {
    lines.push('Kondisi: Tidak sedang hamil');
  }

  if (patientContext.chiefComplaint) {
    lines.push(`Keluhan awal: ${patientContext.chiefComplaint}`);
  }
  return lines;
}

/**
 * Builds a direct WhatsApp click-to-chat URL with a pre-filled SBAR consultation summary.
 */
export function buildWhatsAppAppointmentUrl(
  patientContext?: PatientContext | null,
  customNote?: string
): string {
  const phone = CLINIC_CONFIG.whatsappNumber.replace(/[^0-9]/g, '');

  let message = `Halo Admin ${CLINIC_CONFIG.clinicName}, saya ingin reservasi jadwal periksa dengan ${CLINIC_CONFIG.doctorName}.\n\n`;

  const sbarLines = buildSbarSummaryLines(patientContext);
  if (sbarLines.length > 0) {
    message += `*Ringkasan Awal Pasien (ArisMom):*\n`;
    for (const line of sbarLines) {
      message += `- ${line}\n`;
    }
    message += `\n`;
  }

  if (customNote) {
    message += `Catatan tambahan: ${customNote}\n\n`;
  }

  message += `Mohon info ketersediaan antrean dan jadwal praktik terdekat. Terima kasih.`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
