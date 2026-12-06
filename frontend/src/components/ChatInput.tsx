import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowUp, Camera, Loader2, Mic, MicOff, ShieldAlert, Trash2 } from 'lucide-react';
import { optimizeImageFile, formatBytes } from '../utils/imageOptimizer';

interface ChatInputProps {
  onSendMessage: (message: string, hasImage: boolean, imageData?: string, mimeType?: string) => void;
  isLoading: boolean;
  allowImageUpload: boolean;
  externalText?: string;
  onTextChange?: (text: string) => void;
}

function isSpeechRecognitionAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export default function ChatInput({
  onSendMessage,
  isLoading,
  allowImageUpload,
  externalText,
  onTextChange,
}: ChatInputProps) {
  const [text, setText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [hasImage, setHasImage] = useState(false);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [mimeType, setMimeType] = useState<string | undefined>(undefined);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported] = useState(() => isSpeechRecognitionAvailable());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const autosize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, []);

  // Sync external follow-up prompt clicks into the composer cleanly
  useEffect(() => {
    if (externalText !== undefined && externalText !== '') {
      setText(externalText);
      requestAnimationFrame(() => {
        autosize();
        textareaRef.current?.focus();
      });
    }
  }, [externalText, autosize]);

  // Web Speech API (id-ID) with live interim transcript
  useEffect(() => {
    if (!speechSupported) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'id-ID';
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript;
        } else {
          interimChunk += transcript;
        }
      }
      setInterimText(interimChunk);
      if (finalChunk) {
        setText((prev) => {
          const spacer = prev && !prev.endsWith(' ') ? ' ' : '';
          const updated = `${prev}${spacer}${finalChunk.trim()}`;
          onTextChange?.(updated);
          requestAnimationFrame(autosize);
          return updated;
        });
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      setInterimText('');
      if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
        setVoiceError('Izin mikrofon belum aktif di browser ini. Mommy tetap dapat mengetik pesan.');
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [speechSupported, onTextChange, autosize]);

  const toggleVoice = useCallback(() => {
    if (!recognitionRef.current) return;
    setVoiceError(null);
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      setInterimText('');
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  }, [isListening]);

  const removeImage = () => {
    setHasImage(false);
    setImageData(undefined);
    setMimeType(undefined);
    setCompressionInfo(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!text.trim() && !hasImage) || isLoading || isCompressing) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop race
      }
      setIsListening(false);
      setInterimText('');
    }

    onSendMessage(text.trim(), hasImage, imageData, mimeType);
    setText('');
    onTextChange?.('');
    removeImage();
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setIsCompressing(true);
      setUploadError(null);
      try {
        // Warm up Modal GPU only when patient attaches a clinical photo
        fetch('/api/warmup', { method: 'POST' }).catch(() => {});
        const optimized = await optimizeImageFile(file, 1280, 0.82);
        setHasImage(true);
        setMimeType(optimized.mimeType);
        setImageData(optimized.base64);
        setCompressionInfo(
          `${formatBytes(optimized.compressedSize)} · hemat ${optimized.compressionRatio}`
        );
      } catch (err) {
        console.error('Chat image optimization error:', err);
        setUploadError(
          'Gambar belum dapat diproses. Gunakan foto berformat JPG, PNG, atau WebP.'
        );
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } finally {
        setIsCompressing(false);
      }
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const canSend = (Boolean(text.trim()) || hasImage) && !isLoading && !isCompressing;

  return (
    <div
      className="shrink-0 border-t px-3 sm:px-6 pt-2.5 pb-[max(env(safe-area-inset-bottom,12px),12px)] z-20"
      style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)' }}
    >
      <div className="max-w-[640px] mx-auto space-y-2">
        {/* Explicit Error Feedback (R-27) */}
        {(uploadError || voiceError) && (
          <div
            role="alert"
            className="rounded-[12px] px-3.5 py-2.5 border text-[13px] font-medium flex items-center justify-between gap-2 animate-rise"
            style={{
              backgroundColor: 'var(--red-bg)',
              borderColor: 'var(--red-rule)',
              color: 'var(--red)',
            }}
          >
            <span>{uploadError || voiceError}</span>
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                setVoiceError(null);
              }}
              aria-label="Tutup pesan kendala"
              className="tap-target pressable -my-2 -mr-2 text-[12.5px] font-bold underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* B5: Live Voice Dictation Strip with Streaming Interim Transcript */}
        {isListening && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[12px] px-3.5 py-2 border flex items-center justify-between gap-3 animate-rise"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--mauve)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                aria-hidden="true"
                className="flex items-center gap-1 h-4 shrink-0"
                style={{ color: 'var(--mauve-deep)' }}
              >
                <span className="voice-bar" />
                <span className="voice-bar" />
                <span className="voice-bar" />
              </div>
              <span className="text-[13.5px] truncate">
                {interimText ? (
                  <em style={{ color: 'var(--ink)' }}>{interimText}...</em>
                ) : (
                  <span style={{ color: 'var(--muted)' }}>Mendengarkan suara Mommy...</span>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleVoice}
              className="tap-target pressable -my-1.5 px-2.5 text-[12.5px] font-bold rounded-lg"
              style={{ color: 'var(--mauve-deep)' }}
            >
              Selesai
            </button>
          </div>
        )}

        {/* Compressing State (R-27) */}
        {isCompressing && (
          <div
            role="status"
            className="flex items-center gap-2 text-[13px] font-medium px-1 animate-rise"
            style={{ color: 'var(--mauve-deep)' }}
          >
            <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin shrink-0" />
            <span>Mengoptimalkan ukuran foto agar cepat terkirim...</span>
          </div>
        )}

        {/* B5: Thumbnail Photo Preview + 44x44px Remove Target + Redaction Privacy Check */}
        {hasImage && (
          <div
            className="rounded-[14px] p-3 border space-y-2 animate-rise"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--rule)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {imageData && (
                  <img
                    src={imageData}
                    alt="Pratinjau foto keluhan"
                    width={48}
                    height={48}
                    className="w-12 h-12 rounded-[10px] object-cover border shrink-0"
                    style={{ borderColor: 'var(--rule)' }}
                  />
                )}
                <div className="min-w-0">
                  <span className="block text-[13.5px] font-bold truncate" style={{ color: 'var(--ink)' }}>
                    Foto siap dilampirkan
                  </span>
                  {compressionInfo && (
                    <span className="block text-[12px]" style={{ color: 'var(--muted)' }}>
                      {compressionInfo}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={removeImage}
                aria-label="Hapus foto terpilih"
                title="Hapus foto"
                className="tap-target pressable rounded-[10px] border shrink-0"
                style={{
                  backgroundColor: 'var(--paper)',
                  borderColor: 'var(--rule)',
                  color: 'var(--red)',
                }}
              >
                <Trash2 aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            <div
              className="rounded-[10px] px-3 py-2 border text-[12.5px] leading-snug flex items-start gap-2"
              style={{
                backgroundColor: 'var(--amber-bg)',
                borderColor: 'var(--amber-rule)',
                color: 'var(--amber-ink)',
              }}
            >
              <ShieldAlert aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Privasi Mommy:</strong> Pastikan nama lengkap, tanggal lahir, atau nomor rekam medis pada foto sudah tertutup sebelum dikirim. (Foto USG dibaca langsung oleh dokter di klinik.)
              </span>
            </div>
          </div>
        )}

        {/* Editorial Composer Shell (Matches ConversationStart Elevation & Proportions) */}
        <form
          onSubmit={handleSubmit}
          className="field-shell rounded-[16px] p-1.5 flex items-end gap-1"
          style={{ boxShadow: 'var(--composer-shadow)' }}
        >
          <input
            id="chat-photo-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only-clean"
            ref={fileInputRef}
            onChange={handleImageUpload}
          />

          {allowImageUpload && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading || isCompressing}
              aria-label="Lampirkan foto keluhan"
              title="Lampirkan foto keluhan"
              className="tap-target pressable rounded-[11px] shrink-0 disabled:opacity-45"
              style={{ color: 'var(--muted)' }}
            >
              <Camera aria-hidden="true" className="w-5 h-5" />
            </button>
          )}

          {speechSupported && (
            <button
              type="button"
              onClick={toggleVoice}
              disabled={isLoading}
              aria-pressed={isListening}
              aria-label={isListening ? 'Hentikan input suara' : ' Bicara untuk mengetik pesan'}
              title={isListening ? 'Hentikan suara' : 'Input suara'}
              className="tap-target pressable rounded-[11px] shrink-0 disabled:opacity-45"
              style={{
                backgroundColor: isListening ? 'var(--blush)' : 'transparent',
                color: isListening ? 'var(--mauve-deep)' : 'var(--muted)',
              }}
            >
              {isListening ? (
                <MicOff aria-hidden="true" className="w-5 h-5" />
              ) : (
                <Mic aria-hidden="true" className="w-5 h-5" />
              )}
            </button>
          )}

          <label htmlFor="chat-message-input" className="sr-only-clean">
            Tulis pesan untuk ArisMom
          </label>
          <textarea
            id="chat-message-input"
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onTextChange?.(e.target.value);
              autosize();
            }}
            onKeyDown={onKeyDown}
            placeholder="Tulis pesan..."
            disabled={isLoading}
            rows={1}
            maxLength={2500}
            className={`flex-1 min-w-0 bg-transparent border-0 py-2.5 px-1.5 text-[16px] leading-[1.45] resize-none max-h-[140px] ${
              text.length > 80 ? 'overflow-y-auto' : 'overflow-y-hidden'
            }`}
            style={{ color: 'var(--ink)' }}
          />

          <button
            type="submit"
            disabled={!canSend}
            aria-label="Kirim pesan"
            title="Kirim pesan"
            className="tap-target pressable w-11 h-11 rounded-[12px] shrink-0"
            style={{
              backgroundColor: canSend ? 'var(--btn-bg)' : 'var(--btn-disabled-bg)',
              color: canSend ? 'var(--btn-fg)' : 'var(--btn-disabled-fg)',
            }}
          >
            <ArrowUp aria-hidden="true" className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
