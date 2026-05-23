import { User, Activity, AlertTriangle, CalendarCheck, Info } from 'lucide-react';
import { ChatMessage } from '../types';

interface ChatBubbleProps {
  message: ChatMessage;
}

export default function ChatBubble({ message }: ChatBubbleProps) {
  const isUser = message.role === 'user';
  const isTriage = message.role === 'system_triage';
  const isInfo = message.role === 'system_info';
  const isLimit = message.role === 'system_limit';

  if (isLimit) {
    return (
      <div className="flex w-full mb-8 justify-center">
        <div className="bg-[#EBF8FF] border-2 border-[#90CDF4] p-8 rounded-lg max-w-lg w-full text-center shadow-lg">
          <div className="flex flex-col items-center gap-3 w-full">
            <h3 className="text-[#2B6CB0] font-bold uppercase tracking-widest text-xs mb-2 flex items-center gap-2 justify-center w-full">
                <Info className="w-4 h-4" />
                Batas Obrolan Habis
            </h3>
            <p className="font-serif text-[1.1rem] sm:text-[1.15rem] mb-6 text-[#4A4A4A] leading-relaxed">
                {message.content}
            </p>
            <button className="bg-[#2B6CB0] text-white px-6 py-3 rounded-sm font-bold uppercase text-[11px] tracking-widest w-full hover:bg-[#2C5282] flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer">
                <CalendarCheck className="w-4 h-4" />
                Hubungi Dokter Asli
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isInfo) {
    return (
        <div className="flex justify-center w-full my-6">
            <span className="text-xs text-[#8C9A93] italic bg-transparent">
                {message.content}
            </span>
        </div>
    );
  }

  if (isTriage) {
    return (
      <div className="flex w-full mb-8 justify-center">
        <div className="bg-[#FFF4F2] border-2 border-[#E67E7E] p-8 rounded-lg max-w-lg w-full text-center shadow-lg">
          <div className="flex flex-col items-center gap-3 w-full">
            <h3 className="text-[#C53030] font-bold uppercase tracking-widest text-xs mb-2 flex items-center gap-2 justify-center w-full">
                <AlertTriangle className="w-4 h-4" />
                Butuh Penanganan Dokter
            </h3>
            <p className="font-serif text-[1.1rem] sm:text-[1.15rem] mb-6 text-[#4A4A4A] leading-relaxed">
                {message.content}
            </p>
            <button className="bg-[#C53030] text-white px-6 py-3 rounded-sm font-bold uppercase text-[11px] tracking-widest w-full hover:bg-[#9B2C2C] flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer">
                <CalendarCheck className="w-4 h-4" />
                Bikin Janji Temu Darurat
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full mb-8 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex gap-4 max-w-2xl w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
        
        {/* Avatar */}
        <div className={`items-center justify-center w-8 h-8 rounded-full shrink-0 ${isUser ? 'hidden' : 'flex bg-[#5A7D7C] text-white mt-1'}`}>
          {!isUser && <Activity className="w-4 h-4" />}
        </div>

        {/* Bubble */}
        <div className={`flex flex-col gap-2 w-full ${isUser ? 'items-end' : 'items-start'}`}>
            {!isUser && (
                <div className="flex items-center gap-2 mb-1 text-[11px] font-bold text-[#5A7D7C] uppercase tracking-widest pl-1">
                    Dokter Kandungan
                </div>
            )}
            
            {message.hasImage && isUser && (
                <div className="mb-2 p-2 bg-white rounded-sm overflow-hidden border border-[#E8E4E1] shadow-sm w-48">
                    <div className="h-24 w-full bg-[#F2F1EF] rounded-sm flex items-center justify-center mb-1 border border-[#E8E4E1] overflow-hidden">
                        {message.imageData ? (
                           <img src={message.imageData} alt="USG yang diupload" className="w-full h-full object-cover" />
                        ) : (
                           <span className="text-[10px] text-[#A0A0A0] font-medium uppercase tracking-wider text-center px-2">Ada Lampiran USG</span>
                        )}
                    </div>
                </div>
            )}
            <div 
              className={`
                ${isUser 
                  ? 'bg-[#E9EFEE] p-5 rounded-2xl max-w-md shadow-none w-fit' 
                  : 'bg-white border border-[#E8E4E1] p-6 rounded-sm shadow-sm w-full'
              }`}
            >
              <p className={`whitespace-pre-wrap ${isUser ? 'text-[15px] leading-relaxed font-sans text-[#334139]' : 'font-serif text-[1.05rem] sm:text-[1.15rem] leading-relaxed text-[#4A4A4A]'}`}>
                {message.content}
              </p>
            </div>
            <span className="text-[10px] text-[#A0A0A0] font-sans mt-0.5">
                {isUser ? 'Dikirim ' : ''}{message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
        </div>
      </div>
    </div>
  );
}
