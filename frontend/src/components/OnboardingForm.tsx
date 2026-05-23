import React, { useState } from 'react';
import { PatientContext } from '../types';
import { User, Baby, ClipboardList, ChevronRight, ChevronLeft, Calendar, FileText, ShieldAlert, Image, Trash2 } from 'lucide-react';

interface OnboardingFormProps {
  onComplete: (context: PatientContext) => void;
}

export default function OnboardingForm({ onComplete }: OnboardingFormProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [age, setAge] = useState<number | ''>('');
  const [isPregnant, setIsPregnant] = useState<boolean | null>(null);
  const [lmp, setLmp] = useState('');
  const [childCount, setChildCount] = useState<number | ''>('');
  const [historyOfCSection, setHistoryOfCSection] = useState<boolean>(false);
  const [historyOfMiscarriage, setHistoryOfMiscarriage] = useState<boolean>(false);
  const [chiefComplaint, setChiefComplaint] = useState('');
  
  // Image Upload states
  const [hasImage, setHasImage] = useState(false);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setHasImage(true);
      setImageMimeType(file.type);
      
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
    setImageMimeType(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Error states
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = 'Nama lengkap wajib diisi';
    if (!age) {
      newErrors.age = 'Usia wajib diisi';
    } else if (Number(age) <= 0 || Number(age) > 120) {
      newErrors.age = 'Usia harus di antara 1 dan 120 tahun';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};
    if (isPregnant === null) {
      newErrors.isPregnant = 'Silakan pilih status kehamilan Anda';
    }
    if (isPregnant && childCount !== '' && Number(childCount) < 0) {
      newErrors.childCount = 'Jumlah anak tidak boleh negatif';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep3 = () => {
    const newErrors: Record<string, string> = {};
    if (!chiefComplaint.trim()) {
      newErrors.chiefComplaint = 'Keluhan utama wajib diisi';
    } else if (chiefComplaint.trim().length < 5) {
      newErrors.chiefComplaint = 'Harap jelaskan keluhan secara lebih detail (minimal 5 karakter)';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (step === 1) {
      if (validateStep1()) setStep(2);
    } else if (step === 2) {
      if (validateStep2()) setStep(3);
    }
  };

  const handleBack = () => {
    setStep((prev) => Math.max(prev - 1, 1));
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateStep3()) {
      onComplete({
        name: name.trim(),
        age: Number(age),
        isPregnant: !!isPregnant,
        lmp: isPregnant && lmp ? lmp : undefined,
        childCount: isPregnant && childCount !== '' ? Number(childCount) : undefined,
        historyOfCSection: isPregnant ? historyOfCSection : undefined,
        historyOfMiscarriage: isPregnant ? historyOfMiscarriage : undefined,
        chiefComplaint: chiefComplaint.trim(),
        hasImage,
        imageData,
        imageMimeType,
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-[#334139] relative overflow-hidden">
      {/* Background visual accents */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-[#5A7D7C]/5 blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-[#5A7D7C]/5 blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-lg bg-white/80 backdrop-blur-md border border-[#E8E4E1] shadow-xl rounded-2xl p-6 sm:p-8 z-10 transition-all duration-300">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#5A7D7C]/10 text-[#5A7D7C] mb-3">
            <Baby className="w-6 h-6" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-[#334139]">Form Konsultasi</h2>
          <p className="text-sm text-[#8C9A93] mt-1">Lengkapi data medis singkat Anda untuk analisis OB/GYN yang lebih akurat</p>
        </div>

        {/* Progress Bar */}
        <div className="flex items-center justify-between mb-8 px-4 relative">
          <div className="absolute top-[18px] left-0 right-0 h-[2px] bg-[#E8E4E1] -z-10 mx-10"></div>
          <div className="absolute top-[18px] left-0 right-0 h-[2px] bg-[#5A7D7C] -z-10 mx-10 transition-all duration-300" style={{ width: `${((step - 1) / 2) * 80}%` }}></div>

          {[
            { num: 1, label: 'Identitas', icon: User },
            { num: 2, label: 'Kondisi', icon: Baby },
            { num: 3, label: 'Keluhan', icon: ClipboardList }
          ].map((s) => {
            const Icon = s.icon;
            const isActive = step >= s.num;
            const isCurrent = step === s.num;
            return (
              <div key={s.num} className="flex flex-col items-center gap-1.5">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-300 ${isCurrent
                    ? 'bg-[#5A7D7C] border-[#5A7D7C] text-white shadow-md shadow-[#5A7D7C]/20 scale-110'
                    : isActive
                      ? 'bg-[#5A7D7C]/10 border-[#5A7D7C] text-[#5A7D7C]'
                      : 'bg-white border-[#E8E4E1] text-[#8C9A93]'
                    }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${isActive ? 'text-[#5A7D7C]' : 'text-[#8C9A93]'}`}>
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* STEP 1: IDENTITY */}
          {step === 1 && (
            <div className="space-y-4 animate-fadeIn">
              <div>
                <label htmlFor="name" className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C] mb-2">Nama Lengkap</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#8C9A93] pointer-events-none">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    id="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
                    }}
                    placeholder="Nama Lengkap Mommy"
                    className={`w-full pl-10 pr-4 py-3 bg-white/60 border ${errors.name ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-[#E8E4E1] focus:border-[#5A7D7C] focus:ring-[#5A7D7C]/10'} focus:outline-none focus:ring-2 rounded-xl transition-all text-sm`}
                  />
                </div>
                {errors.name && <p className="text-red-500 text-xs mt-1.5 flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> {errors.name}</p>}
              </div>

              <div>
                <label htmlFor="age" className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C] mb-2">Usia (Tahun)</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-[#8C9A93] pointer-events-none">
                    <Calendar className="w-4 h-4" />
                  </span>
                  <input
                    type="number"
                    id="age"
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value === '' ? '' : Number(e.target.value));
                      if (errors.age) setErrors(prev => ({ ...prev, age: '' }));
                    }}
                    placeholder="Contoh: 28"
                    min="1"
                    max="120"
                    className={`w-full pl-10 pr-4 py-3 bg-white/60 border ${errors.age ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-[#E8E4E1] focus:border-[#5A7D7C] focus:ring-[#5A7D7C]/10'} focus:outline-none focus:ring-2 rounded-xl transition-all text-sm`}
                  />
                </div>
                {errors.age && <p className="text-red-500 text-xs mt-1.5 flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> {errors.age}</p>}
              </div>
            </div>
          )}

          {/* STEP 2: PREGNANCY STATUS */}
          {step === 2 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C] mb-3 text-center">Apakah Mommy Sedang Hamil?</label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPregnant(true);
                      setErrors({});
                    }}
                    className={`flex flex-col items-center justify-center p-5 rounded-xl border-2 transition-all duration-300 text-center ${isPregnant === true
                      ? 'border-[#5A7D7C] bg-[#5A7D7C]/5 text-[#334139] shadow-sm shadow-[#5A7D7C]/10'
                      : 'border-[#E8E4E1] hover:border-[#5A7D7C]/40 bg-white text-[#8C9A93]'
                      }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${isPregnant === true ? 'bg-[#5A7D7C] text-white' : 'bg-slate-100 text-slate-400'}`}>
                      <Baby className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-semibold">Ya, Sedang Hamil</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPregnant(false);
                      setErrors({});
                    }}
                    className={`flex flex-col items-center justify-center p-5 rounded-xl border-2 transition-all duration-300 text-center ${isPregnant === false
                      ? 'border-[#5A7D7C] bg-[#5A7D7C]/5 text-[#334139] shadow-sm shadow-[#5A7D7C]/10'
                      : 'border-[#E8E4E1] hover:border-[#5A7D7C]/40 bg-white text-[#8C9A93]'
                      }`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-2 ${isPregnant === false ? 'bg-[#5A7D7C] text-white' : 'bg-slate-100 text-slate-400'}`}>
                      <User className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-semibold">Tidak Hamil</span>
                  </button>
                </div>
                {errors.isPregnant && <p className="text-red-500 text-xs mt-2 text-center flex items-center justify-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> {errors.isPregnant}</p>}
              </div>

              {/* Sub-form for pregnancy details */}
              {isPregnant === true && (
                <div className="space-y-4 pt-3 border-t border-[#E8E4E1] animate-slideDown">

                  {/* LMP Date */}
                  <div>
                    <label htmlFor="lmp" className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C] mb-2">Hari Pertama Haid Terakhir (HPHT) - Opsional</label>
                    <input
                      type="date"
                      id="lmp"
                      value={lmp}
                      onChange={(e) => setLmp(e.target.value)}
                      className="w-full px-4 py-2.5 bg-white/60 border border-[#E8E4E1] focus:border-[#5A7D7C] focus:ring-[#5A7D7C]/10 focus:outline-none focus:ring-2 rounded-xl transition-all text-sm"
                    />
                  </div>

                  {/* Child Count */}
                  <div>
                    <label htmlFor="childCount" className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C] mb-2">Kehamilan Anak Keberapa? (Paritas) - Opsional</label>
                    <input
                      type="number"
                      id="childCount"
                      value={childCount}
                      onChange={(e) => setChildCount(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Contoh: 1 (jika anak pertama)"
                      min="1"
                      className="w-full px-4 py-2.5 bg-white/60 border border-[#E8E4E1] focus:border-[#5A7D7C] focus:ring-[#5A7D7C]/10 focus:outline-none focus:ring-2 rounded-xl transition-all text-sm"
                    />
                  </div>

                  {/* History of C-Section */}
                  <div className="flex items-center justify-between py-2">
                    <div>
                      <span className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C]">Ada Riwayat Melahirkan Caesar (SC)?</span>
                      <span className="text-[11px] text-[#8C9A93]">Aktifkan jika Mommy ada riwayat melahirkan C-Section sebelumnya</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={historyOfCSection}
                        onChange={(e) => setHistoryOfCSection(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#5A7D7C]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#5A7D7C]"></div>
                    </label>
                  </div>

                  {/* History of Miscarriage */}
                  <div className="flex items-center justify-between py-2 border-t border-[#E8E4E1]/50">
                    <div>
                      <span className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C]">Ada Riwayat Keguguran?</span>
                      <span className="text-[11px] text-[#8C9A93]">Aktifkan jika Mommy memiliki riwayat keguguran sebelumnya</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={historyOfMiscarriage}
                        onChange={(e) => setHistoryOfMiscarriage(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#5A7D7C]/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#5A7D7C]"></div>
                    </label>
                  </div>

                </div>
              )}
            </div>
          )}

          {/* STEP 3: CHIEF COMPLAINT */}
          {step === 3 && (
            <div className="space-y-4 animate-fadeIn">
              <div>
                <label htmlFor="chiefComplaint" className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C] mb-2 flex items-center gap-1.5">
                  <FileText className="w-4 h-4" /> Apa pertanyaan atau keluhan utama saat ini?
                </label>
                <textarea
                  id="chiefComplaint"
                  rows={5}
                  value={chiefComplaint}
                  onChange={(e) => {
                    setChiefComplaint(e.target.value);
                    if (errors.chiefComplaint) setErrors(prev => ({ ...prev, chiefComplaint: '' }));
                  }}
                  placeholder="Contoh: Saya sedang hamil 12 minggu, ada keluhan flek cokelat sedikit sejak tadi pagi disertai kram perut bagian bawah ringan. Apakah ini wajar?"
                  className={`w-full px-4 py-3 bg-white/60 border ${errors.chiefComplaint ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-[#E8E4E1] focus:border-[#5A7D7C] focus:ring-[#5A7D7C]/10'} focus:outline-none focus:ring-2 rounded-xl transition-all text-sm resize-none`}
                />
                {errors.chiefComplaint && <p className="text-red-500 text-xs mt-1.5 flex items-center gap-1"><ShieldAlert className="w-3.5 h-3.5" /> {errors.chiefComplaint}</p>}
              </div>

              {/* Optional Image Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A7D7C] flex items-center gap-1.5">
                  <Image className="w-4 h-4" /> Lampiran Gambar Medis / USG (Opsional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                />
                
                {!hasImage ? (
                  <button
                    type="button"
                    onClick={triggerFileUpload}
                    className="w-full py-4 border-2 border-dashed border-[#E8E4E1] hover:border-[#5A7D7C] rounded-xl flex flex-col items-center justify-center gap-1.5 bg-white/40 hover:bg-[#5A7D7C]/5 transition-all text-xs text-[#8C9A93] hover:text-[#5A7D7C] cursor-pointer"
                  >
                    <Image className="w-5 h-5 text-[#8C9A93]" />
                    <span className="font-semibold">Pilih USG / Gambar Medis</span>
                    <span className="text-[10px] text-slate-400">Format: JPG, PNG, WEBP (Maks 5MB)</span>
                  </button>
                ) : (
                  <div className="flex items-center justify-between p-3 bg-[#E9EFEE] border border-[#5A7D7C]/20 rounded-xl transition-all animate-fadeIn">
                    <div className="flex items-center gap-3">
                      {imageData && (
                        <img 
                          src={imageData} 
                          alt="USG Preview" 
                          className="w-12 h-12 rounded-lg object-cover border border-white shadow-sm"
                        />
                      )}
                      <div className="text-left">
                        <span className="block text-xs font-semibold text-[#334139] truncate max-w-[200px]">
                          Gambar Medis Terpilih
                        </span>
                        <span className="block text-[10px] text-[#8C9A93]">
                          Siap dikonsultasikan
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeImage}
                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Hapus gambar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Patient data overview in Step 3 for review */}
              <div className="bg-[#FAF9F7] border border-[#E8E4E1] rounded-xl p-3.5 text-xs text-[#5A7D7C]">
                <span className="font-bold uppercase tracking-wider block mb-1">Rangkuman Data Medis:</span>
                <p><strong>Nama:</strong> {name} ({age} tahun)</p>
                <p><strong>Kondisi:</strong> {isPregnant ? `Hamil (Anak ke-${childCount || '-'}, HPHT: ${lmp || '-'}, SC: ${historyOfCSection ? 'Ada' : 'Tidak'}, Keguguran: ${historyOfMiscarriage ? 'Ada' : 'Tidak'})` : 'Tidak Hamil'}</p>
              </div>
            </div>
          )}

          {/* Buttons Navigation */}
          <div className="flex gap-3 pt-4 border-t border-[#E8E4E1]">
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="flex-1 flex items-center justify-center gap-1.5 py-3 border border-[#E8E4E1] hover:bg-[#F2F1EF] text-[#5A7D7C] font-semibold rounded-xl text-sm transition-all active:scale-[0.98]"
              >
                <ChevronLeft className="w-4 h-4" /> Kembali
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="flex-1 flex items-center justify-center gap-1.5 py-3 bg-[#5A7D7C] hover:bg-[#4E6C6B] text-white font-semibold rounded-xl text-sm transition-all shadow-md shadow-[#5A7D7C]/15 active:scale-[0.98]"
              >
                Lanjut <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                className="flex-1 flex items-center justify-center gap-1.5 py-3 bg-[#5A7D7C] hover:bg-[#4E6C6B] text-white font-semibold rounded-xl text-sm transition-all shadow-md shadow-[#5A7D7C]/15 active:scale-[0.98]"
              >
                Mulai Konsultasi
              </button>
            )}
          </div>

        </form>
      </div>

      {/* Embedded Animations & CSS styles */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideDown {
          from { opacity: 0; max-height: 0; overflow: hidden; }
          to { opacity: 1; max-height: 500px; }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
        .animate-slideDown {
          animation: slideDown 0.4s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
