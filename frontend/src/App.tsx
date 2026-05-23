/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import Disclaimer from './components/Disclaimer';
import ChatBubble from './components/ChatBubble';
import ChatInput from './components/ChatInput';
import OnboardingForm from './components/OnboardingForm';
import { ChatMessage, PatientContext } from './types';
import { fetchAIResponse } from './services/apiService';
import { Activity, RotateCcw, Server } from 'lucide-react';

export default function App() {
  const [patientContext, setPatientContext] = useState<PatientContext | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'ai',
      content: "Halo, selamat datang di Arissa Care. Kamu bisa nanya seputar kesehatan atau upload gambar medis (USG) buat dicek awal ya.",
      timestamp: new Date()
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, isLoading]);

  const handleResetChat = () => {
    setPatientContext(null);
    setMessages([
      {
        id: 'welcome-msg',
        role: 'ai',
        content: "Halo, selamat datang di Arissa Care. Kamu bisa nanya seputar kesehatan atau upload gambar medis (USG) buat dicek awal ya.",
        timestamp: new Date()
      }
    ]);
  };

  const handleSendMessage = async (
    text: string, 
    hasImage: boolean, 
    imageData?: string, 
    mimeType?: string,
    overrideContext?: PatientContext
  ) => {
    // Add user message
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text || "Udah nyiapin gambar medis/USG buat dicek nih.",
      timestamp: new Date(),
      hasImage,
      imageData,
      imageMimeType: mimeType
    };
    
    const currentMessages = [...messages, userMsg];
    setMessages(currentMessages);
    setIsLoading(true);

    try {
      const activeContext = overrideContext !== undefined ? overrideContext : patientContext;
      const response = await fetchAIResponse(currentMessages, hasImage, activeContext || undefined);
      setMessages(prev => [...prev, response]);
    } catch (error) {
      console.error("Failed to fetch response", error);
       // Add a fallback error message
       setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'system_triage',
        content: "Waduh, ada error pas nyambung ke sistem. Kalau butuh bantuan cepet, mending langsung hubungi klinik aja ya.",
        timestamp: new Date()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOnboardingComplete = (context: PatientContext) => {
    setPatientContext(context);
    handleSendMessage(
      context.chiefComplaint, 
      !!context.hasImage, 
      context.imageData, 
      context.imageMimeType, 
      context
    );
  };

  if (!patientContext) {
    return <OnboardingForm onComplete={handleOnboardingComplete} />;
  }

  return (
    <div className="flex flex-col h-screen h-[100dvh] bg-[#FAF9F7] font-sans text-[#334139]">
      
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-6 border-b border-[#E8E4E1] bg-[#FDFCFB] shrink-0 z-10 relative">
        <div className="max-w-4xl mx-auto w-full flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex items-center gap-4 w-full sm:w-auto">
                <div className="w-10 h-10 rounded-full bg-[#5A7D7C] flex items-center justify-center text-white font-serif text-xl shrink-0">
                    C
                </div>
                <div>
                    <h1 className="font-serif text-[1.3rem] sm:text-2xl font-medium text-[#334139] leading-none">Arissa Care</h1>
                    <p className="text-[10px] sm:text-[11px] text-[#8C9A93] uppercase tracking-wider mt-1.5 flex items-center gap-1">
                        Obstetri dan Ginekologi
                    </p>
                </div>
            </div>
            
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button 
                onClick={handleResetChat}
                disabled={isLoading}
                className="text-[11px] uppercase tracking-widest font-bold text-[#8C9A93] hover:text-[#5A7D7C] flex items-center gap-2 transition-colors px-3 py-2 rounded-sm hover:bg-[#F2F1EF] disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-[#8C9A93]"
                title="Ulang Chat"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ulang</span>
              </button>
            </div>
        </div>
      </header>
      
      {/* Disclaimer Banner */}
      <Disclaimer />

      {/* Main Chat Area */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto w-full mx-auto p-6 sm:p-10 scroll-smooth bg-[#FAF9F7]">
        <div className="max-w-3xl mx-auto w-full pb-4">
            {messages.map((msg) => (
            <ChatBubble key={msg.id} message={msg} />
            ))}
            
            {messages.filter(m => m.role === 'user').length === 0 && !isLoading && (
              <div className="flex justify-start w-full mb-8 pt-4">
                <div className="flex gap-4 max-w-2xl w-full justify-start">
                  <div className="w-8 shrink-0"></div>
                  <div className="flex flex-wrap gap-2 w-full">
                    {[
                      "Vitamin kehamilan apa aja sih yang bagus?",
                      "Bisa tolong bacain hasil USG ini nggak?",
                      "Gejala wajar di trimester pertama itu apa aja ya?",
                      "Bumil sebaiknya minum air putih berapa banyak sih?"
                    ].map((prompt, index) => (
                      <button
                        key={index}
                        onClick={() => handleSendMessage(prompt, false)}
                        className="text-left text-sm bg-white border border-[#E8E4E1] text-[#5A7D7C] px-4 py-2.5 rounded-full hover:bg-[#F2F1EF] transition-colors shadow-sm font-medium"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {isLoading && (
              <div className="flex justify-start w-full mb-8">
                <div className="flex gap-4 max-w-2xl w-full justify-start">
                     <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#5A7D7C] text-white shrink-0 mt-1">
                        <Activity className="w-4 h-4 animate-pulse" />
                     </div>
                     <div className="flex flex-col gap-2 w-full items-start">
                        <div className="flex items-center gap-2 mb-1 text-[11px] font-bold text-[#5A7D7C] uppercase tracking-widest pl-1">
                            Dokter Kandungan
                        </div>
                        <div className="bg-white border border-[#E8E4E1] px-6 py-5 rounded-sm shadow-sm flex items-center gap-2 h-[68px]">
                            <div className="w-2 h-2 bg-[#8C9A93] rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                            <div className="w-2 h-2 bg-[#8C9A93] rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                            <div className="w-2 h-2 bg-[#8C9A93] rounded-full animate-bounce"></div>
                        </div>
                     </div>
                </div>
              </div>
            )}
        </div>
      </main>

      {/* Input Area */}
      <ChatInput onSendMessage={handleSendMessage} isLoading={isLoading} allowImageUpload={true} />
      
    </div>
  );
}
