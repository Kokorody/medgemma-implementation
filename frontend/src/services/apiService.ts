import { ChatMessage, MessageRole, PatientContext } from '../types';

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
 * Plain-language text for a failed request. No status codes: patients cannot act on them.
 */
export function connectionErrorText(error: any): string {
  if (error?.name === 'AbortError') {
    return "Balasan belum datang karena koneksi terlalu lama. Pesan Mommy masih tersimpan di sini, silakan kirim ulang.";
  }
  if (error?.status === 429) {
    return "Pesan terkirim terlalu cepat berturut-turut. Tunggu sekitar satu menit, lalu kirim ulang.";
  }
  if (error?.status && error.status >= 500) {
    return "Server ArisMom sedang bermasalah, jadi pesan Mommy belum terjawab. Silakan kirim ulang sebentar lagi.";
  }
  return "Koneksi terputus, jadi pesan Mommy belum terjawab. Periksa sinyal internet, lalu kirim ulang.";
}

let activeSessionToken: string | null = null;

export function resetSessionToken(): void {
  activeSessionToken = null;
}

/**
 * Communicates with the FastAPI production gateway to process chat messages
 * through the server-side 4-layer AI Consultation Pipeline with real-time SSE streaming.
 */
export async function fetchAIResponse(
  chatHistory: ChatMessage[],
  hasImage: boolean = false,
  patientContext?: PatientContext,
  onChunk?: (text: string, role?: MessageRole) => void
): Promise<ChatMessage> {
  // Connection-error bubbles are UI-only; the backend rejects unknown roles.
  const sendable = chatHistory.filter(msg => msg.role !== 'system_error');
  const lastIndex = sendable.length - 1;
  const formattedHistory = sendable.map((msg, idx) => ({
    id: msg.id,
    role: msg.role,
    content: msg.content,
    timestamp: msg.timestamp instanceof Date ? msg.timestamp.toISOString() : (msg.timestamp || new Date().toISOString()),
    hasImage: msg.hasImage,
    imageData: idx === lastIndex ? msg.imageData : undefined,
    imageMimeType: idx === lastIndex ? msg.imageMimeType : undefined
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
    } : null,
    sessionToken: activeSessionToken,
    stream: true
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 85000); // 85s timeout for cold-start fallback

  try {
    const response = await fetch(API_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream, application/json'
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

    const contentType = response.headers.get('content-type') || '';

    // 1. Server-Sent Events (SSE) Streaming Reader
    if (contentType.includes('text/event-stream') && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let accumulatedText = '';
      let streamRole: MessageRole = 'ai';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data:')) {
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr || jsonStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(jsonStr);
              if (parsed.token) {
                accumulatedText += parsed.token;
                if (parsed.role) streamRole = parsed.role;
                if (onChunk) {
                  onChunk(accumulatedText, streamRole);
                }
              }
              if (parsed.done) {
                if (parsed.sessionToken) {
                  activeSessionToken = parsed.sessionToken;
                }
                if (parsed.role) streamRole = parsed.role;
              }
            } catch {
              // Ignore non-json or malformed SSE line
            }
          }
        }
      }

      return {
        id: Date.now().toString(),
        role: streamRole,
        content: accumulatedText,
        timestamp: new Date()
      };
    }

    // 2. Standard JSON Fallback
    const data = await response.json();
    if (data.sessionToken) {
      activeSessionToken = data.sessionToken;
    }

    return {
      id: data.id || Date.now().toString(),
      role: data.role || 'ai',
      content: data.content,
      timestamp: data.timestamp ? new Date(data.timestamp) : new Date()
    };
  } catch (error: any) {
    clearTimeout(timeoutId);
    console.error("API error during fetchAIResponse:", error);

    // Failures are connection problems, not clinical findings: never use 'system_triage' here,
    // or a server outage renders as a medical emergency card with a 119 call button.
    return {
      id: Date.now().toString(),
      role: 'system_error',
      content: connectionErrorText(error),
      timestamp: new Date()
    };
  }
}