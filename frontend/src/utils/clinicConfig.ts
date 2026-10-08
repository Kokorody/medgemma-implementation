/**
 * Clinic Arissa & dr. Kemas Anhar, SpOG Configuration & WhatsApp Integration
 * Optimized for patients navigating from Instagram bio / Linktree.
 */

import { PatientContext } from '../types';

export const CLINIC_CONFIG = {
  doctorName: "dr. Kemas Anhar, SpOG, MARS",
  clinicName: "Klinik Arissa",
  specialization: "Spesialis Obstetri dan Ginekologi (Kebidanan & Kandungan)",
  whatsappNumber: import.meta.env.VITE_CLINIC_WA_NUMBER || "6281274624399",
  schedule: "Senin – Sabtu, 20:00 – 22:00 WIB (Minggu & Tanggal Merah Libur)",
  emergencyNumber: "119",
  instagramHandle: "@klinikarissa",
  services: [
    "USG 4D HD-Live & 2D Fetomaternal Dasar",
    "Konsultasi Kehamilan & Antenatal Care (ANC)",
    "Program Hamil (Promil) & Konseling Kesuburan",
    "Pemasangan / Pelepasan Kontrasepsi (IUD / Implan)",
    "Pemeriksaan Ginekologi & Keluhan Kewanitaan",
    "Asuhan Pasca Keguguran & Kuretase Medis"
  ]
};

/**
 * Builds a direct WhatsApp click-to-chat URL with a pre-filled, professional consultation message.
 */
export function buildWhatsAppAppointmentUrl(
  patientContext?: PatientContext | null,
  customNote?: string
): string {
  const phone = CLINIC_CONFIG.whatsappNumber.replace(/[^0-9]/g, '');
  
  let message = `Halo Admin ${CLINIC_CONFIG.clinicName}, saya ingin konsultasi dan reservasi jadwal periksa dengan ${CLINIC_CONFIG.doctorName}.\n\n`;
  
  if (patientContext) {
    message += `📋 *Data Awal Pasien (dari ArisMom AI Instagram Bio):*\n`;
    message += `• Nama: ${patientContext.name || 'Pasien'}\n`;
    message += `• Usia: ${patientContext.age} tahun\n`;
    message += `• Kondisi: ${patientContext.isPregnant ? 'Sedang Hamil' : 'Tidak Hamil'}\n`;
    if (patientContext.isPregnant) {
      if (patientContext.childCount) message += `• Anak ke: ${patientContext.childCount}\n`;
      if (patientContext.lmp) message += `• HPHT: ${patientContext.lmp}\n`;
    }
    if (patientContext.chiefComplaint) {
      message += `• Keluhan Awal: ${patientContext.chiefComplaint}\n`;
    }
    message += `\n`;
  }

  if (customNote) {
    message += `Catatan Tambahan: ${customNote}\n\n`;
  }

  message += `Mohon info ketersediaan slot antrean dan jadwal praktik terdekat ya. Terima kasih! 🙏`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
