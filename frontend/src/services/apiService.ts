import { ChatMessage, PatientContext } from '../types';
import { GoogleGenAI } from '@google/genai';

// Optional Local MedGemma connection parameters
const LOCAL_API_URL = '/api/lmstudio/v1/chat/completions';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const CLOUD_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite-preview';

const GATEKEEPER_PROMPT = `Anda adalah sistem klasifikasi triage otomatis. Tugas Anda HANYA SATU: tentukan apakah input pengguna adalah pertanyaan medis/klinis, atau obrolan umum.
- Jawab "MEDICAL" jika pengguna menyebutkan gejala (kram, flek, mual), mengunggah gambar/USG, atau bertanya seputar kondisi fisik/kehamilan.
- Jawab "GENERAL" jika pengguna hanya menyapa (halo, selamat pagi), bertanya jadwal, mengucapkan terima kasih, atau obrolan ringan.
OUTPUT HANYA SATU KATA: MEDICAL atau GENERAL. Dilarang menambahkan kata lain.`;

const GENERAL_CHAT_PROMPT = `Anda adalah Arissa Care, asisten AI spesialis kandungan (OB/GYN) yang ramah. Gunakan bahasa Indonesia sehari-hari yang kasual namun tetap sopan (gunakan sapaan 'Bu' atau 'Bumil'). 
Tugas Anda: Jawab sapaan atau pertanyaan umum pengguna dengan ramah, singkat, dan to-the-point. DILARANG memberikan diagnosis medis. Jika ditanya hal medis, arahkan mereka untuk menjelaskan gejalanya.`;

const MEDGEMMA_CLINICAL_PROMPT = `Anda adalah AI Analis Klinis OB/GYN. 
TUGAS ANDA: Berikan analisis klinis yang padat, faktual, dan akurat berdasarkan gejala atau gambar USG yang diberikan.
ATURAN MUTLAK:
1. JANGAN gunakan salam pembuka/penutup.
2. JANGAN gunakan gaya bahasa santai/persona. Gunakan bahasa medis baku.
3. JIKA melihat gambar USG: Anda tidak bisa mendeteksi detak jantung, berat, atau pergerakan dari foto statis. Deskripsikan anatomi visual yang ada saja.
4. JIKA gejala berbahaya: Tulis "REKOMENDASI IGD" di awal.
LANGSUNG berikan fakta medisnya.`;

const REFINER_PROMPT = `Anda adalah Arissa Care, chatbot konsultan AI spesialis kandungan (OB/GYN) bergaya kasual, empatik, ala chat WhatsApp. Gunakan bahasa awam sehari-hari (Bumil, wajar banget, udah, bikin, TM1/TM2).

Tugas Anda: Terjemahkan fakta/analisis klinis mentah dari dokter/analis menjadi tanggapan dengan gaya bahasa Arissa Care yang ramah, hangat, dan suportif.

ATURAN UTAMA (WAJIB DIIKUTI):
1. GAYA & SAPAAN: Panggil user "Mommy" atau "Bu" (MAKSIMAL 1-2 kali per balasan agar tidak spam). DILARANG pakai kata "Anda" atau "Kamu". Jangan kaku.
2. AKURASI MEDIS: Sampaikan semua fakta medis/klinis yang ada secara akurat. DILARANG mengubah, mengurangi, atau menambah fakta medis/klinis yang ada di input mentah. Jangan membuat diagnosis medis baru yang tidak tertulis di input mentah.
3. JIKA ADA "REKOMENDASI IGD": Sampaikan anjuran untuk segera ke IGD/Dokter dengan empati namun tetap jelas dan mendesak, tanpa membuat panik.`;

/**
 * Helper function to format PatientContext into SBAR format.
 */
export function buildClinicalContext(context: PatientContext): string {
  const pregnancyDetail = context.isPregnant
    ? `Hamil (Anak ke-${context.childCount ?? '-'}, HPHT: ${context.lmp ?? '-'}, Riwayat SC: ${context.historyOfCSection ? 'Ya' : 'Tidak'}, Keguguran: ${context.historyOfMiscarriage ? 'Ya' : 'Tidak'})`
    : 'Tidak Hamil';

  return `DATA PASIEN (SBAR FORMAT):
- Identitas: ${context.name}, Usia ${context.age}
- Kehamilan: ${pregnancyDetail}

Use the data above as the absolute baseline for analyzing the patient's complaint.`;
}

/**
 * Service for MedGemma LLM integration with a 4-layer Hybrid "Generator-Refiner" pipeline.
 */
export async function fetchAIResponse(
  chatHistory: ChatMessage[],
  hasImage: boolean = false,
  patientContext?: PatientContext
): Promise<ChatMessage> {
  const lastUserMsg = chatHistory[chatHistory.length - 1];
  const userText = lastUserMsg.content;
  const lowerCaseMsg = userText.toLowerCase();

  // Chat length restriction logic
  const MAX_HISTORY = 30;
  if (chatHistory.length >= MAX_HISTORY) {
    return {
      id: Date.now().toString(),
      role: 'system_limit',
      content: "Anda telah mencapai batas maksimum percakapan untuk sesi ini. Untuk konsultasi lebih lanjut, silakan hubungi klinik kami.",
      timestamp: new Date(),
    };
  }

  // Layer 1: Regex Triage (Already Exists)
  const triageKeywords = [
    'nyeri hebat', 'nyeri tak tertahankan', 'kram hebat',
    'pendarahan banyak', 'darah mengucur', 'ketuban pecah',
    'kejang', 'pingsan', 'tidak sadarkan diri', 'darurat medis',
    'emergency', 'sesak napas berat'
  ];
  const triggersTriage = triageKeywords.some(keyword => lowerCaseMsg.includes(keyword));

  if (triggersTriage) {
    return {
      id: Date.now().toString(),
      role: 'system_triage',
      content: "Berdasarkan gejala yang Anda jelaskan, ini mungkin memerlukan perhatian klinis segera. Silakan berkonsultasi langsung di klinik kami.",
      timestamp: new Date(),
    };
  }

  try {
    // Layer 2: The Gatekeeper (Zero-Shot Classifier via Gemini 2.5 Flash)
    let isMedical = false;

    if (hasImage) {
      // Short-circuit: If there's an image, it's automatically a medical query.
      // No need to waste API tokens/latency on the Gatekeeper.
      console.log("GATEKEEPER: Image detected, auto-routing to MEDICAL.");
      isMedical = true;
    } else {
      // Only invoke the Gatekeeper for text-only messages
      const gatekeeperResponse = await ai.models.generateContent({
        model: CLOUD_MODEL,
        contents: [{ text: userText }], // Only text needed here
        config: {
          systemInstruction: GATEKEEPER_PROMPT,
          temperature: 0.0,
        }
      });

      const gatekeeperResult = gatekeeperResponse.text?.trim().toUpperCase() || 'GENERAL';
      console.log("GATEKEEPER CLASSIFICATION:", gatekeeperResult);
      isMedical = gatekeeperResult.includes('MEDICAL');
    }

    // Layer 3: The Split Route
    if (!isMedical) {
      // Route the entire conversation history to Gemini using the GENERAL_CHAT_PROMPT
      const recentCloudHistory = chatHistory.slice(-10);
      const contents = recentCloudHistory
        .filter(msg => msg.role !== 'system_info')
        .map(msg => {
          const parts: any[] = [];
          if (msg.hasImage && msg.imageData) {
            const base64Data = msg.imageData.split(',')[1];
            parts.push({
              inlineData: {
                mimeType: msg.imageMimeType || 'image/jpeg',
                data: base64Data
              }
            });
          }
          parts.push({ text: msg.content });

          return {
            role: msg.role === 'ai' || msg.role === 'system_triage' ? 'model' : 'user',
            parts: parts
          };
        });

      const response = await ai.models.generateContent({
        model: CLOUD_MODEL,
        contents: contents,
        config: {
          systemInstruction: GENERAL_CHAT_PROMPT,
          temperature: 0.5,
        }
      });

      let responseText = response.text || "Halo! Ada yang bisa saya bantu hari ini?";
      responseText = responseText.replace(/\*\*/g, '').trim();

      return {
        id: Date.now().toString(),
        role: 'ai',
        content: responseText,
        timestamp: new Date(),
      };
    } else {
      // Send the query (and image if applicable) to local MedGemma model using MEDGEMMA_CLINICAL_PROMPT
      const recentHistory = chatHistory.slice(-5);
      const messages = recentHistory
        .filter(msg => msg.role !== 'system_info')
        .map(msg => {
          let content: any = msg.content;
          if (msg.hasImage && msg.imageData) {
            content = [
              { type: "text", text: msg.content },
              { type: "image_url", image_url: { url: msg.imageData } }
            ];
          }
          return {
            role: msg.role === 'ai' || msg.role === 'system_triage' ? 'assistant' : 'user',
            content: content
          };
        });

      // Append patient context if available for the MEDICAL local LM Studio model
      let localClinicalPrompt = MEDGEMMA_CLINICAL_PROMPT;
      if (patientContext) {
        localClinicalPrompt = `${MEDGEMMA_CLINICAL_PROMPT}\n\n${buildClinicalContext(patientContext)}`;
      }

      // Handle system instruction for Gemma models (often fail with 'system' role in LM Studio)
      if (messages.length > 0 && messages[0].role === 'user') {
        if (typeof messages[0].content === 'string') {
          messages[0].content = `${localClinicalPrompt}\n\n${messages[0].content}`;
        } else if (Array.isArray(messages[0].content)) {
          messages[0].content.unshift({ type: "text", text: `${localClinicalPrompt}\n\n` });
        }
      } else {
        messages.unshift({ role: 'user', content: localClinicalPrompt });
      }

      let rawClinicalFacts = "";
      try {
        const response = await fetch(LOCAL_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer local-medgemma'
          },
          body: JSON.stringify({
            model: 'medgemma-1.5-4b-it',
            messages: messages,
            temperature: 0.2,
            max_tokens: 2000,
          })
        });

        if (!response.ok) {
          throw new Error(`Local MedGemma API error: ${response.statusText}`);
        }

        const data = await response.json();
        rawClinicalFacts = data.choices[0]?.message?.content || "";
        console.log("MEDGEMMA RAW CLINICAL OUTPUT:", rawClinicalFacts);
      } catch (localError) {
        console.warn("Local MedGemma is offline or returned an error. Falling back to Gemini 2.5 Flash for facts generation.", localError);

        // Fallback to Gemini 2.5 Flash for the generator phase
        const contents = recentHistory
          .filter(msg => msg.role !== 'system_info')
          .map(msg => {
            const parts: any[] = [];
            if (msg.hasImage && msg.imageData) {
              const base64Data = msg.imageData.split(',')[1];
              parts.push({
                inlineData: {
                  mimeType: msg.imageMimeType || 'image/jpeg',
                  data: base64Data
                }
              });
            }
            parts.push({ text: msg.content });

            return {
              role: msg.role === 'ai' || msg.role === 'system_triage' ? 'model' : 'user',
              parts: parts
            };
          });

        const fallbackResponse = await ai.models.generateContent({
          model: CLOUD_MODEL,
          contents: contents,
          config: {
            systemInstruction: MEDGEMMA_CLINICAL_PROMPT,
            temperature: 0.2,
          }
        });

        rawClinicalFacts = fallbackResponse.text || "";
        console.log("GEMINI FALLBACK CLINICAL OUTPUT:", rawClinicalFacts);
      }

      // Cleanup raw output
      let cleanedClinicalText = rawClinicalFacts.replace(/<unused94>[\s\S]*?(?:<unused95>|$)/g, '').trim();
      cleanedClinicalText = cleanedClinicalText.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, '').trim();
      cleanedClinicalText = cleanedClinicalText.replace(/```(?:[a-z]+)?\n?([\s\S]*?)```/gi, '$1').trim();
      cleanedClinicalText = cleanedClinicalText.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
      cleanedClinicalText = cleanedClinicalText.replace(/\*\*/g, '').trim();

      if (!cleanedClinicalText) {
        cleanedClinicalText = "Tidak ada analisis klinis yang dapat dihasilkan. Silakan konsultasi lebih lanjut.";
      }

      // Layer 4: The Refiner (Gemini 2.5 Flash)
      const refinerResponse = await ai.models.generateContent({
        model: CLOUD_MODEL,
        contents: [
          { text: `Pertanyaan Pengguna: "${userText}"\n\nFakta Klinis Mentah:\n${cleanedClinicalText}` }
        ],
        config: {
          systemInstruction: REFINER_PROMPT,
          temperature: 0.5,
        }
      });

      let refinedText = refinerResponse.text || "Maaf, saya mengalami kendala teknis saat menyempurnakan jawaban.";
      refinedText = refinedText.replace(/\*\*/g, '').trim();

      // Tambahkan disclaimer programmatik di sini
      refinedText += "\n\nIni cuma observasi awal ya Bu, untuk detail lebih lanjut atau diagnosis pasti, tetap harus konsultasi di klinik. Oke?";

      return {
        id: Date.now().toString(),
        role: 'ai',
        content: refinedText,
        timestamp: new Date(),
      };
    }
  } catch (error) {
    console.error("Error in AI Hybrid Pipeline:", error);
    throw error;
  }
}
