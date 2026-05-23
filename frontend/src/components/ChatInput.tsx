import React, { useState, useRef } from 'react';
import { Send, Plus, Paperclip } from 'lucide-react';

interface ChatInputProps {
  onSendMessage: (message: string, hasImage: boolean, imageData?: string, mimeType?: string) => void;
  isLoading: boolean;
  allowImageUpload: boolean;
}

export default function ChatInput({ onSendMessage, isLoading, allowImageUpload }: ChatInputProps) {
  const [text, setText] = useState('');
  const [hasImage, setHasImage] = useState(false);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [mimeType, setMimeType] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && !hasImage) || isLoading) return;
    
    onSendMessage(text, hasImage, imageData, mimeType);
    setText('');
    setHasImage(false); // Reset image after send
    setImageData(undefined);
    setMimeType(undefined);
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setHasImage(true);
      setMimeType(file.type);
      
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setImageData(base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const triggerFileUpload = () => {
    fileInputRef.current?.click();
  };

  const removeImage = () => {
    setHasImage(false);
    setImageData(undefined);
    setMimeType(undefined);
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
    <div className="bg-[#FDFCFB] border-t border-[#E8E4E1] p-6 lg:p-8 shrink-0 relative z-20">
      {hasImage && (
        <div className="max-w-4xl mx-auto mb-4 flex items-center gap-2">
            <div className="bg-[#E9EFEE] text-[#5A7D7C] text-[12px] font-medium px-4 py-2.5 rounded-sm flex items-center gap-2 border border-[#E8E4E1] shadow-sm transition-all animate-in slide-in-from-bottom-2 duration-300">
               <Paperclip className="w-3.5 h-3.5" />
               Gambar siap di-upload
               <button type="button" onClick={removeImage} className="ml-2 text-[#8C9A93] hover:text-[#334139] hover:bg-[#D1CEC9] rounded-full w-4 h-4 flex items-center justify-center font-bold transition-colors">&times;</button>
            </div>
        </div>
      )}
      <form onSubmit={handleSubmit} className="w-full max-w-4xl mx-auto flex items-end sm:items-center gap-2 sm:gap-4 relative">
        <input 
            type="file" 
            accept="image/*" 
            className="hidden" 
            ref={fileInputRef}
            onChange={handleImageUpload}
        />
        
        {allowImageUpload && (
            <button
                type="button"
                onClick={triggerFileUpload}
                disabled={isLoading}
                className="p-3 text-[#5A7D7C] hover:bg-[#F2F1EF] transition-colors disabled:opacity-50 flex items-center justify-center shrink-0 rounded-full mb-1 sm:mb-0"
                title="Upload USG / Gambar Medis"
            >
                <Paperclip className="w-6 h-6" />
                <span className="sr-only">Upload USG / Gambar Medis</span>
            </button>
        )}

        <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Tanya seputar keluhan, jadwal, atau kesehatanmu..."
            disabled={isLoading}
            rows={1}
            className="flex-1 bg-transparent border-b border-[#D1CEC9] py-3 text-[16px] font-sans text-[#334139] placeholder-[#8C9A93] focus:outline-none focus:border-[#5A7D7C] transition-all resize-none overflow-hidden"
            style={{ minHeight: '52px', maxHeight: '120px' }}
        />

        <button
          type="submit"
          disabled={(!text.trim() && !hasImage) || isLoading}
          className="bg-[#334139] text-white px-6 sm:px-8 py-3 rounded-sm uppercase text-xs tracking-widest font-bold hover:bg-[#45544C] disabled:opacity-70 disabled:hover:bg-[#334139] active:scale-95 transition-all flex items-center justify-center shrink-0 h-[52px] mb-1 sm:mb-0"
          title="Kirim pesan"
        >
          <span className="hidden sm:inline">Kirim</span>
          <Send className="w-4 h-4 sm:hidden" />
        </button>
      </form>
    </div>
  );
}
