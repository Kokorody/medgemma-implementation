import { ChatMessage, PatientContext } from '../types';

const API_CHAT_ENDPOINT = '/api/chat';

/**
 * Helper function to format PatientContext into clinical summary string.
 */
export function buildClinicalContext(context: PatientContext): string {
  const pregnancyDetail = context.isPregnant
    ? `Hamil (Anak ke-${context.childCount ?? 'tidak diisi'}, HPHT: ${context.lmp ?? 'tidak diisi'}, SC: ${context.historyOfCSection ? 'Ya' : 'Tidak'}, Abortus: ${context.historyOfMiscarriage ? 'Ya' : 'Tidak'})`
    : 'Tidak Hamil';

  return `[Konteks Pasien: Usia ${context.age}, ${pregnancyDetail}]`;
}

/**
 * Builds a natural-language condition summary.
 */
export function buildConditionSummary(context: PatientContext): string {
  const conditions: string[] = [];

  if (context.isPregnant) {
    if (context.childCount && context.childCount > 1) {
      conditions.push(`kehamilan anak ke-${context.childCount}`);
    }
    if (context.lmp) {
      conditions.push(`HPHT: ${context.lmp}`);
    }
    if (context.historyOfCSection) {
      conditions.push('riwayat melahirkan secara caesar (SC)');
    }
    if (context.historyOfMiscarriage) {
      conditions.push('riwayat keguguran sebelumnya');
    }
  }

  if (conditions.length === 0) return '';

  return `\n\n[Kondisi Pasien: ${conditions.join(', ')}]`;
}

/**
 * Communicates with the FastAPI production gateway to process chat messages
 * through the server-side 4-layer AI Consultation Pipeline.
 */
export async function fetchAIResponse(
  chatHistory: ChatMessage[],
  hasImage: boolean = false,
  patientContext?: PatientContext
): Promise<ChatMessage> {
  const formattedHistory = chatHistory.map(msg => ({
    id: msg.id,
    role: msg.role,
    content: msg.content,
    timestamp: msg.timestamp instanceof Date ? msg.timestamp.toISOString() : (msg.timestamp || new Date().toISOString()),
    hasImage: msg.hasImage,
    imageData: msg.imageData,
    imageMimeType: msg.imageMimeType
  }));

  const payload = {
    chatHistory: formattedHistory,
    hasImage,
    patientContext: patientContext ? {
      name: patientContext.name || "Pasien",
      age: patientContext.age || 25,
      isPregnant: !!patientContext.isPregnant,
      lmp: patientContext.lmp || null,
      childCount: patientContext.childCount || null,
      historyOfCSection: !!patientContext.historyOfCSection,
      historyOfMiscarriage: !!patientContext.historyOfMiscarriage,
      chiefComplaint: patientContext.chiefComplaint || "",
      hasImage: !!patientContext.hasImage,
      imageData: patientContext.imageData || null,
      imageMimeType: patientContext.imageMimeType || null
    } : null
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout for multi-stage reasoning

  try {
    const response = await fetch(API_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const errorMessage = errorData?.detail || `Server error (${response.status}): ${response.statusText}`;
      const apiErr: any = new Error(errorMessage);
      apiErr.status = response.status;
      apiErr.data = errorData;
      throw apiErr;
    }

    const data = await response.json();

    return {
      id: data.id || Date.now().toString(),
      role: data.role || 'ai',
      content: data.content,
      timestamp: data.timestamp ? new Date(data.timestamp) : new Date()
    };
  } catch (error: any) {
    clearTimeout(timeoutId);
    console.error("API error during fetchAIResponse:", error);

    if (error.name === 'AbortError') {
      return {
        id: Date.now().toString(),
        role: 'system_triage',
        content: "Mohon maaf Mommy, koneksi ke server membutuhkan waktu terlalu lama (Error 504 Timeout). Silakan coba kirim ulang pesan, atau langsung hubungi kontak WhatsApp klinik kami jika ada kondisi darurat.",
        timestamp: new Date()
      };
    }

    // 429 Rate limit specific triage
    if (error.status === 429) {
      return {
        id: Date.now().toString(),
        role: 'system_limit',
        content: "Batas frekuensi konsultasi tercapai (Error 429). Mohon tunggu sekitar 30–60 detik sebelum mengirim pesan berikutnya untuk memastikan keakuratan analisis.",
        timestamp: new Date()
      };
    }

    // 5xx Server-side error triage
    if (error.status && error.status >= 500) {
      return {
        id: Date.now().toString(),
        role: 'system_triage',
        content: `Mohon maaf Mommy, peladen AI sedang mengalami kendala sementara (Error ${error.status}). Mommy dapat mencoba kirim ulang beberapa saat lagi atau langsung menghubungi kontak WhatsApp Klinik Arissa.`,
        timestamp: new Date()
      };
    }

    // Generic friendly error message
    return {
      id: Date.now().toString(),
      role: 'system_triage',
      content: "Mohon maaf Mommy, sistem konsultasi sedang mengalami gangguan koneksi sementara. Silakan coba kembali beberapa saat lagi atau hubungi kontak klinik kami.",
      timestamp: new Date()
    };
  }
}