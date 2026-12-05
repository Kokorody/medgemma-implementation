import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Camera, Mic, MicOff, Paperclip, X, Loader2 } from 'lucide-react';
import { optimizeImageFile, formatBytes } from '../utils/imageOptimizer';

interface ChatInputProps {
  onSendMessage: (message: string, hasImage: boolean, imageData?: string, mimeType?: string) => void;
  isLoading: boolean;
  allowImageUpload: boolean;
  externalText?: string;
  onTextChange?: (text: string) => void;
}

/**
 * Checks whether the Web Speech API is available in the current browser.
 */
function isSpeechRecognitionAvailable(): boolean {
  return !!(
    (window as any).SpeechRecognition ||
    (window as any).webkitSpeechRecognition
  );
}

export default function ChatInput({
  onSendMessage,
  isLoading,
  allowImageUpload,
  externalText,
  onTextChange
}: ChatInputProps) {
  const [text, setText] = useState('');
  const [hasImage, setHasImage] = useState(false);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [mimeType, setMimeType] = useState<string | undefined>(undefined);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported] = useState(() => isSpeechRecognitionAvailable());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync externalText (from smart action chips) into local text
  useEffect(() => {
    if (externalText !== undefined && externalText !== '') {
      setText(externalText);
      textareaRef.current?.focus();
    }
  }, [externalText]);

  // ── Web Speech API Setup ──
  useEffect(() => {
    if (!speechSupported) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'id-ID';
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }
      if (finalTranscript) {
        setText(prev => {
          const updated = prev + finalTranscript;
          onTextChange?.(updated);
          return updated;
        });
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
    };
  }, [speechSupported, onTextChange]);

  const toggleVoice = useCallback(() => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  }, [isListening]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && !hasImage) || isLoading || isCompressing) return;

    onSendMessage(text, hasImage, imageData, mimeType);
    setText('');
    onTextChange?.('');
    setHasImage(false);
    setImageData(undefined);
    setMimeType(undefined);
    setCompressionInfo(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setIsCompressing(true);
      try {
        // Warm up Modal GPU in background as soon as the patient selects a clinical photo
        fetch('/api/warmup', { method: 'POST' }).catch(() => {});
        const optimized = await optimizeImageFile(file, 1280, 0.82);
        setHasImage(true);
        setMimeType(optimized.mimeType);
        setImageData(optimized.base64);
        setCompressionInfo(`${formatBytes(optimized.compressedSize)}`);
      } catch (err) {
        console.error("Chat image optimization error:", err);
      } finally {
        setIsCompressing(false);
      }
    }
  };

  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  const removeImage = () => {
    setHasImage(false);
    setImageData(undefined);
    setMimeType(undefined);
    setCompressionInfo(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="bg-white/70 backdrop-blur-xl border-t border-brand-pink-200/15 p-3 sm:p-4 pb-[max(env(safe-area-inset-bottom,12px),12px)] shrink-0 relative z-20">

      {/* Uploaded Image Preview Pill */}
      {hasImage && (
        <div className="max-w-3xl mx-auto mb-3 flex flex-col gap-1.5 animate-fadeIn">
          <div className="flex items-center gap-2">
            <div className="bg-brand-pink-50 text-brand-pink-700 text-xs font-bold px-3.5 py-2.5 rounded-2xl flex items-center gap-2 border border-brand-pink-200/30 shadow-soft-md">
              <Paperclip className="w-3.5 h-3.5 text-brand-pink-500" />
              <span>Foto Terpilih {compressionInfo ? `(${compressionInfo})` : ''}</span>
              <button
                type="button"
                onClick={removeImage}
                className="ml-1 text-brand-pink-400 hover:text-red-500 hover:bg-red-50 rounded-full w-5 h-5 flex items-center justify-center transition-colors cursor-pointer"
                title="Hapus gambar"
                aria-label="Hapus foto terpilih"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
          <p className="text-[11px] text-amber-800 bg-amber-50/90 border border-amber-200/60 rounded-xl px-3 py-1.5 leading-snug">
            🛡️ <strong>Privasi Pasien:</strong> Mohon tutupi/potong nama, tanggal lahir, dan nomor rekam medis pada foto sebelum dikirim demi privasi Mommy.
          </p>
        </div>
      )}

      {/* Compressing Indicator */}
      {isCompressing && (
        <div className="max-w-3xl mx-auto mb-2 flex items-center gap-2 text-xs text-brand-pink-600 font-semibold animate-fadeIn">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Mengompres gambar untuk mempercepat pengiriman...</span>
        </div>
      )}

      {/* Pill-Shaped Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl mx-auto flex items-center gap-1.5 bg-white border border-brand-pink-200/20 rounded-full p-1.5 sm:p-2 pl-2 sm:pl-3 focus-within:border-brand-pink-500/40 focus-within:ring-4 focus-within:ring-brand-pink-500/8 transition-all shadow-soft-lg"
      >
        <input
          type="file"
          accept="image/*"
          className="hidden"
          ref={fileInputRef}
          onChange={handleImageUpload}
        />

        {/* Camera / Gallery Icon (Left) */}
        {allowImageUpload && (
          <button
            type="button"
            onClick={triggerFileUpload}
            disabled={isLoading}
            className="tap-target p-2.5 sm:p-3 text-brand-pink-400 hover:text-brand-pink-600 hover:bg-brand-pink-50 transition-all disabled:opacity-40 flex items-center justify-center shrink-0 rounded-full cursor-pointer focus-ring"
            title="Lampirkan foto USG / medis untuk diteruskan ke dokter"
            aria-label="Lampirkan foto USG atau medis"
          >
            <Camera className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
          </button>
        )}

        {/* Voice Input Icon (Left) */}
        {speechSupported && (
          <button
            type="button"
            onClick={toggleVoice}
            disabled={isLoading}
            className={`tap-target p-2.5 sm:p-3 transition-all disabled:opacity-40 flex items-center justify-center shrink-0 rounded-full cursor-pointer focus-ring ${
              isListening
                ? 'text-white bg-brand-pink-600 shadow-btn-rose animate-breathe'
                : 'text-brand-pink-400 hover:text-brand-pink-600 hover:bg-brand-pink-50'
            }`}
            title={isListening ? 'Berhenti mendengarkan' : 'Bicara untuk mengetik'}
            aria-label={isListening ? 'Berhenti mendengarkan' : 'Mulai input suara'}
          >
            {isListening ? (
              <MicOff className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
            ) : (
              <Mic className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
            )}
          </button>
        )}

        {/* Text Input */}
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={isListening ? 'Mendengarkan...' : 'Tanyakan keluhan Mommy...'}
          disabled={isLoading}
          rows={1}
          className="flex-1 bg-transparent py-3 sm:py-3.5 px-2 text-[15px] sm:text-base font-sans text-text-primary placeholder-text-secondary/60 focus:outline-none transition-all resize-none overflow-y-auto max-h-[100px] leading-relaxed"
        />

        {/* Circular Send Button (Right) */}
        <button
          type="submit"
          disabled={(!text.trim() && !hasImage) || isLoading}
          className="w-11 h-11 sm:w-12 sm:h-12 bg-brand-pink-600 text-white rounded-full flex items-center justify-center shrink-0 shadow-btn-rose hover:bg-brand-pink-700 disabled:opacity-35 disabled:shadow-none disabled:hover:bg-brand-pink-600 transition-all press-feedback cursor-pointer focus-ring hover:scale-105"
          title="Kirim pesan"
          aria-label="Kirim pesan"
        >
          <Send className="w-4.5 h-4.5" />
        </button>
      </form>
    </div>
  );
}
