import React, { useState } from 'react';
import { PatientContext } from '../types';
import { User, Baby, ClipboardList, ChevronRight, ChevronLeft, Calendar, FileText, ShieldAlert, Image, Trash2, Pill, Zap, Droplets, HeartPulse, Lock, ShieldCheck, Loader2 } from 'lucide-react';
import logo from '../image/arismomlogo-512.webp';
import { optimizeImageFile, formatBytes } from '../utils/imageOptimizer';
import TermsPrivacyModal from './TermsPrivacyModal';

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

  // Image Upload & Compression states
  const [hasImage, setHasImage] = useState(false);
  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);
  const [isCompressing, setIsCompressing] = useState(false);
  const [imageCompressionInfo, setImageCompressionInfo] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Privacy & Terms Consent states
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  // Quick symptom help topics
  const symptomHelpers = [
    { icon: HeartPulse, label: "Mual & Muntah", text: "Saya merasa mual dan muntah berlebih (morning sickness), terutama di pagi hari. Apakah ada tips untuk meredakannya?" },
    { icon: Droplets, label: "Flek Cokelat", text: "Ada bercak flek kecokelatan sedikit hari ini. Saya agak khawatir, apakah kondisi ini berbahaya bagi janin?" },
    { icon: Pill, label: "Vitamin Hamil", text: "Kira-kira vitamin dan suplemen kehamilan apa saja yang wajib saya konsumsi di trimester ini?" },
    { icon: Zap, label: "Kram Perut", text: "Perut bagian bawah terasa sedikit kram/nyeri ringan. Apakah ini wajar atau perlu pemeriksaan segera?" },
  ];

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setIsCompressing(true);
      try {
        // Warm up Modal GPU only when the patient actually attaches a photo (0 idle GPU cost for text-only visits)
        fetch('/api/warmup', { method: 'POST' }).catch(() => {});
        const optimized = await optimizeImageFile(file, 1280, 0.82);
        setHasImage(true);
        setImageMimeType(optimized.mimeType);
        setImageData(optimized.base64);
        setImageCompressionInfo(`${formatBytes(optimized.compressedSize)} (Hemat ${optimized.compressionRatio})`);
      } catch (err: any) {
        console.error("Image optimization error:", err);
        setErrors(prev => ({ ...prev, image: "Gagal memproses gambar. Gunakan format JPG, PNG, atau WebP." }));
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
    setImageMimeType(undefined);
    setImageCompressionInfo(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Error states
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = 'Nama lengkap atau inisial wajib diisi';
    if (!age) {
      newErrors.age = 'Usia wajib diisi';
    } else if (Number(age) <= 0 || Number(age) > 120) {
      newErrors.age = 'Usia harus di antara 1 dan 120 tahun';
    }
    if (!termsAccepted) {
      newErrors.terms = 'Mommy wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi.';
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
      newErrors.chiefComplaint = 'Keluhan atau pertanyaan utama wajib diisi';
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

  const progressPercent = ((step - 1) / 2) * 100;

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-3 sm:p-6 font-sans text-text-primary relative overflow-hidden">
      {/* Decorative ambient spheres */}
      <div className="absolute top-[-20%] left-[-15%] w-[450px] h-[450px] rounded-full bg-brand-pink-200/8 blur-3xl pointer-events-none animate-breathe" />
      <div className="absolute bottom-[-20%] right-[-15%] w-[450px] h-[450px] rounded-full bg-brand-indigo-100/8 blur-3xl pointer-events-none animate-breathe [animation-delay:1.5s]" />

      {/* ── Progress Bar (High-Contrast Top Edge) ── */}
      <div className="fixed top-0 left-0 right-0 h-1.5 bg-brand-pink-100/40 z-50">
        <div
          className="h-full bg-brand-pink-600 transition-all duration-500 ease-out rounded-r-full"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="w-full max-w-lg glass-card shadow-soft-xl rounded-[24px] p-5 sm:p-8 z-10 transition-all duration-300">

        {/* ── Brand Header ── */}
        <div className="text-center mb-6 flex flex-col items-center">
          <div className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-[20px] bg-white shadow-soft-lg border border-brand-pink-200/20 mb-5 overflow-hidden transition-transform duration-300 hover:scale-105">
            <img src={logo} alt="ArisMom Logo" className="w-full h-full object-contain p-2 sm:p-2.5" />
          </div>
          <h2 className="font-heading tracking-tight text-2xl sm:text-3xl font-extrabold text-brand-indigo-700 leading-tight">Form Konsultasi</h2>
          <p className="text-sm text-text-secondary mt-2 font-medium">Isi data medis singkat Mommy untuk saran kesehatan yang lebih tepat dan aman</p>
        </div>

        {/* ── Step Indicators ── */}
        <div className="flex items-center justify-between mb-8 px-2 sm:px-4 relative">
          <div className="absolute top-[18px] left-[32px] right-[32px] h-[2px] bg-brand-pink-100/40 -z-10" />
          <div className="absolute top-[18px] left-[32px] right-[32px] h-[2px] bg-brand-pink-500 -z-10 transition-all duration-500" style={{ width: `${progressPercent}%` }} />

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
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                    isCurrent
                      ? 'bg-brand-pink-600 border-brand-pink-600 text-white shadow-btn-rose scale-110'
                      : isActive
                        ? 'bg-brand-pink-100 border-brand-pink-500 text-brand-pink-700'
                        : 'bg-white border-brand-pink-200/40 text-text-secondary'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wide ${isActive ? 'text-brand-pink-600' : 'text-text-secondary/60'}`}>
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* ── Form Container ── */}
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* ═══ STEP 1: IDENTITY ═══ */}
          {step === 1 && (
            <div className="space-y-4 animate-fadeIn">
              <div>
                <label htmlFor="name" className="block text-xs font-bold uppercase tracking-wider text-text-secondary mb-2 font-heading">
                  Nama / Nama Panggilan Mommy
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-brand-pink-400 pointer-events-none">
                    <User className="w-4.5 h-4.5" />
                  </span>
                  <input
                    type="text"
                    id="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors(prev => ({ ...prev, name: '' }));
                    }}
                    placeholder="Contoh: Mommy Arissa"
                    className={`tap-target w-full pl-11 pr-4 py-3.5 bg-white border ${
                      errors.name
                        ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                        : 'border-brand-pink-200/25 focus:border-brand-pink-500 focus:ring-brand-pink-500/8'
                    } focus:outline-none focus:ring-4 rounded-[20px] transition-all text-[15px] font-medium`}
                  />
                </div>
                {errors.name && <p className="text-red-500 text-xs mt-2 flex items-center gap-1.5 font-semibold"><ShieldAlert className="w-3.5 h-3.5" /> {errors.name}</p>}
                <p className="text-[11px] text-text-secondary/80 mt-1.5 flex items-center gap-1 font-medium">
                  <Lock className="w-3 h-3 text-brand-pink-500 shrink-0" />
                  Boleh gunakan inisial/panggilan. Data dilindungi UU PDP No. 27/2022.
                </p>
              </div>

              <div>
                <label htmlFor="age" className="block text-xs font-bold uppercase tracking-wider text-text-secondary mb-2 font-heading">Usia (Tahun)</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-brand-pink-400 pointer-events-none">
                    <Calendar className="w-4.5 h-4.5" />
                  </span>
                  <input
                    type="number"
                    id="age"
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value === '' ? '' : Number(e.target.value));
                      if (errors.age) setErrors(prev => ({ ...prev, age: '' }));
                    }}
                    placeholder="Contoh: 30"
                    min="1"
                    max="120"
                    className={`tap-target w-full pl-11 pr-4 py-3.5 bg-white border ${
                      errors.age
                        ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                        : 'border-brand-pink-200/25 focus:border-brand-pink-500 focus:ring-brand-pink-500/8'
                    } focus:outline-none focus:ring-4 rounded-[20px] transition-all text-[15px] font-medium`}
                  />
                </div>
                {errors.age && <p className="text-red-500 text-xs mt-2 flex items-center gap-1.5 font-semibold"><ShieldAlert className="w-3.5 h-3.5" /> {errors.age}</p>}
                {typeof age === 'number' && age > 0 && age < 18 && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200/50 mt-2 flex items-start gap-1.5 font-medium leading-relaxed">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    Pasien di bawah 18 tahun disarankan didampingi atau diketahui oleh orang tua/wali/suami tercinta (UU PDP Pasal 25).
                  </p>
                )}
              </div>

              {/* Informed Consent Checkbox (UU PDP No. 27/2022) */}
              <div className="pt-2">
                <div className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all ${
                  errors.terms ? 'border-red-300 bg-red-50/50' : 'border-brand-pink-200/30 bg-brand-pink-50/40'
                }`}>
                  <input
                    type="checkbox"
                    id="consent-terms"
                    checked={termsAccepted}
                    onChange={(e) => {
                      setTermsAccepted(e.target.checked);
                      if (errors.terms) setErrors(prev => ({ ...prev, terms: '' }));
                    }}
                    className="mt-0.5 h-4.5 w-4.5 rounded border-brand-pink-300 text-brand-pink-600 focus:ring-brand-pink-500 cursor-pointer"
                  />
                  <label htmlFor="consent-terms" className="text-xs text-text-secondary leading-snug cursor-pointer select-none">
                    Saya menyetujui{' '}
                    <button
                      type="button"
                      onClick={() => setShowTermsModal(true)}
                      className="text-brand-pink-600 font-bold underline hover:text-brand-pink-700 inline cursor-pointer"
                    >
                      Syarat & Ketentuan serta Kebijakan Privasi
                    </button>
                    {' '}ArisMom AI (Data medis diproses secara transien & terlindungi sesuai standar UU PDP).
                  </label>
                </div>
                {errors.terms && (
                  <p className="text-red-500 text-xs mt-1.5 flex items-center gap-1.5 font-semibold">
                    <ShieldAlert className="w-3.5 h-3.5" /> {errors.terms}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ═══ STEP 2: PREGNANCY STATUS ═══ */}
          {step === 2 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-text-secondary mb-4 text-center font-heading">Apakah Mommy Sedang Hamil Saat Ini?</label>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  {/* Pregnant Tile */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsPregnant(true);
                      setErrors({});
                    }}
                    className={`tap-target flex flex-col items-center justify-center p-4 sm:p-5 rounded-[24px] border-2 transition-all duration-300 text-center cursor-pointer press-feedback focus-ring ${
                      isPregnant === true
                        ? 'border-brand-pink-500 bg-brand-pink-50/80 text-brand-pink-700 shadow-soft-md scale-[1.01]'
                        : 'border-brand-pink-200/25 hover:border-brand-pink-300/40 bg-white text-text-secondary'
                    }`}
                  >
                    <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center mb-2.5 transition-all ${
                      isPregnant === true ? 'bg-brand-pink-600 text-white shadow-btn-rose' : 'bg-brand-pink-50 text-brand-pink-400'
                    }`}>
                      <Baby className="w-5 h-5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold">Ya, Sedang Hamil</span>
                  </button>

                  {/* Not Pregnant Tile */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsPregnant(false);
                      setErrors({});
                    }}
                    className={`tap-target flex flex-col items-center justify-center p-4 sm:p-5 rounded-[24px] border-2 transition-all duration-300 text-center cursor-pointer press-feedback focus-ring ${
                      isPregnant === false
                        ? 'border-brand-pink-500 bg-brand-pink-50/80 text-brand-pink-700 shadow-soft-md scale-[1.01]'
                        : 'border-brand-pink-200/25 hover:border-brand-pink-300/40 bg-white text-text-secondary'
                    }`}
                  >
                    <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center mb-2.5 transition-all ${
                      isPregnant === false ? 'bg-brand-pink-600 text-white shadow-btn-rose' : 'bg-brand-pink-50 text-brand-pink-400'
                    }`}>
                      <User className="w-5 h-5" />
                    </div>
                    <span className="text-xs sm:text-sm font-bold">Tidak Hamil</span>
                  </button>
                </div>
                {errors.isPregnant && <p className="text-red-500 text-xs mt-3 text-center flex items-center justify-center gap-1.5 font-semibold"><ShieldAlert className="w-3.5 h-3.5" /> {errors.isPregnant}</p>}
              </div>

              {/* Sub-form for pregnancy details */}
              {isPregnant === true && (
                <div className="space-y-4 pt-4 border-t border-brand-pink-200/20 animate-slideDown">

                  {/* LMP Date */}
                  <div>
                    <label htmlFor="lmp" className="block text-xs font-bold uppercase tracking-wider text-text-secondary mb-2 font-heading">Hari Pertama Haid Terakhir (HPHT) - Opsional</label>
                    <input
                      type="date"
                      id="lmp"
                      value={lmp}
                      onChange={(e) => setLmp(e.target.value)}
                      className="tap-target w-full px-4 py-3.5 bg-white border border-brand-pink-200/25 focus:border-brand-pink-500 focus:ring-brand-pink-500/8 focus:outline-none focus:ring-4 rounded-[20px] transition-all text-[15px] font-medium"
                    />
                  </div>

                  {/* Child Count */}
                  <div>
                    <label htmlFor="childCount" className="block text-xs font-bold uppercase tracking-wider text-text-secondary mb-2 font-heading">Kehamilan Anak Keberapa? (Paritas) - Opsional</label>
                    <input
                      type="number"
                      id="childCount"
                      value={childCount}
                      onChange={(e) => setChildCount(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Contoh: 1 (jika anak pertama)"
                      min="1"
                      className="tap-target w-full px-4 py-3.5 bg-white border border-brand-pink-200/25 focus:border-brand-pink-500 focus:ring-brand-pink-500/8 focus:outline-none focus:ring-4 rounded-[20px] transition-all text-[15px] font-medium"
                    />
                  </div>

                  {/* History of C-Section */}
                  <div className="flex items-center justify-between py-3">
                    <div className="pr-4">
                      <span className="block text-xs font-bold uppercase tracking-wider text-brand-indigo-700 font-heading">Ada Riwayat Melahirkan Caesar (SC)?</span>
                      <span className="text-[11px] text-text-secondary leading-tight block mt-0.5">Aktifkan jika Mommy pernah melahirkan secara caesar sebelumnya</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={historyOfCSection}
                        onChange={(e) => setHistoryOfCSection(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-7 bg-brand-pink-100 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-pink-200/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:border-brand-pink-200/30 after:border after:rounded-full after:h-[22px] after:w-[22px] after:transition-all after:shadow-sm peer-checked:bg-brand-pink-600" />
                    </label>
                  </div>

                  {/* History of Miscarriage */}
                  <div className="flex items-center justify-between py-3 border-t border-brand-pink-200/15">
                    <div className="pr-4">
                      <span className="block text-xs font-bold uppercase tracking-wider text-brand-indigo-700 font-heading">Ada Riwayat Keguguran Sebelumnya?</span>
                      <span className="text-[11px] text-text-secondary leading-tight block mt-0.5">Aktifkan jika Mommy memiliki riwayat keguguran</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={historyOfMiscarriage}
                        onChange={(e) => setHistoryOfMiscarriage(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-12 h-7 bg-brand-pink-100 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-pink-200/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:border-brand-pink-200/30 after:border after:rounded-full after:h-[22px] after:w-[22px] after:transition-all after:shadow-sm peer-checked:bg-brand-pink-600" />
                    </label>
                  </div>

                </div>
              )}
            </div>
          )}

          {/* ═══ STEP 3: CHIEF COMPLAINT ═══ */}
          {step === 3 && (
            <div className="space-y-4 animate-fadeIn">
              <div>
                <label htmlFor="chiefComplaint" className="block text-xs font-bold uppercase tracking-wider text-brand-indigo-700 mb-2 flex items-center gap-1.5 font-heading">
                  <FileText className="w-4 h-4 text-text-secondary" /> Tuliskan Keluhan atau Pertanyaan Mommy
                </label>

                {/* Quick symptom taps — icon-based, no emojis */}
                <div className="mb-4">
                  <span className="block text-[11px] text-text-secondary font-bold uppercase tracking-wider mb-2.5">Pilih Topik Keluhan Cepat:</span>
                  <div className="flex flex-wrap gap-2">
                    {symptomHelpers.map((helper, idx) => {
                      const HelperIcon = helper.icon;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setChiefComplaint(helper.text);
                            if (errors.chiefComplaint) setErrors(prev => ({ ...prev, chiefComplaint: '' }));
                          }}
                          className="tap-target text-[11px] sm:text-xs bg-white hover:bg-brand-pink-50/50 text-text-primary px-3 py-2.5 sm:px-4 sm:py-3 rounded-[20px] border border-brand-pink-200/25 hover:border-brand-pink-300/40 transition-all font-semibold press-feedback cursor-pointer focus-ring inline-flex items-center gap-1.5"
                        >
                          <HelperIcon className="w-3.5 h-3.5 text-brand-pink-500" />
                          {helper.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <textarea
                  id="chiefComplaint"
                  rows={5}
                  value={chiefComplaint}
                  onChange={(e) => {
                    setChiefComplaint(e.target.value);
                    if (errors.chiefComplaint) setErrors(prev => ({ ...prev, chiefComplaint: '' }));
                  }}
                  placeholder="Ceritakan keluhan Mommy secara mendetail di sini. Contoh: Saya sedang hamil 12 minggu, ada flek cokelat sedikit tadi pagi..."
                  className={`w-full px-4 py-4 bg-white border ${
                    errors.chiefComplaint
                      ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                      : 'border-brand-pink-200/25 focus:border-brand-pink-500 focus:ring-brand-pink-500/8'
                  } focus:outline-none focus:ring-4 rounded-[20px] transition-all text-[15px] font-medium resize-none leading-relaxed`}
                />
                {errors.chiefComplaint && <p className="text-red-500 text-xs mt-2 flex items-center gap-1.5 font-semibold"><ShieldAlert className="w-3.5 h-3.5" /> {errors.chiefComplaint}</p>}
              </div>

              {/* Optional Image Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-brand-indigo-700 flex items-center gap-1.5 font-heading">
                  <Image className="w-4 h-4 text-text-secondary" /> Lampirkan Foto USG / Medis untuk Dokter (Opsional)
                </label>
                <p className="text-[11px] text-amber-800 bg-amber-50/90 border border-amber-200/60 rounded-xl px-3 py-1.5 leading-snug flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span><strong>Privasi Pasien:</strong> Mohon tutupi/potong nama, tanggal lahir, dan nomor rekam medis pada foto sebelum dikirim demi privasi Mommy.</span>
                </p>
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
                    disabled={isCompressing}
                    className="tap-target w-full py-5 border border-dashed border-brand-pink-200/40 hover:border-brand-pink-500/40 rounded-[20px] flex flex-col items-center justify-center gap-1.5 bg-brand-pink-50/30 hover:bg-brand-pink-50/60 transition-all text-xs text-text-secondary hover:text-brand-pink-700 cursor-pointer focus-ring disabled:opacity-50"
                  >
                    {isCompressing ? (
                      <>
                        <Loader2 className="w-6 h-6 text-brand-pink-600 animate-spin" />
                        <span className="font-bold text-brand-pink-700">Mengompres & Mengoptimalkan Gambar...</span>
                        <span className="text-[10px] text-text-secondary/70">Mempercepat pengiriman foto via jaringan seluler</span>
                      </>
                    ) : (
                      <>
                        <Image className="w-6 h-6 text-brand-pink-400" />
                        <span className="font-bold">Pilih Foto dari Handphone</span>
                        <span className="text-[10px] text-text-secondary/60">Otomatis dioptimalkan • Mendukung JPG, PNG, WEBP</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="flex items-center justify-between p-4 bg-brand-pink-50/40 border border-brand-pink-200/20 rounded-[20px] transition-all animate-fadeIn">
                    <div className="flex items-center gap-3">
                      {imageData && (
                        <img
                          src={imageData}
                          alt="USG Preview"
                          className="w-14 h-14 rounded-2xl object-cover border border-brand-pink-200/30 shadow-soft-md shrink-0"
                        />
                      )}
                      <div className="text-left">
                        <span className="block text-xs font-bold text-text-primary truncate max-w-[180px]">
                          Gambar Berhasil Dipilih
                        </span>
                        <span className="block text-[10px] text-brand-pink-600 font-semibold uppercase tracking-wider mt-0.5">
                          {imageCompressionInfo || 'Siap dianalisis AI'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={removeImage}
                      className="p-2.5 text-text-secondary hover:text-red-500 hover:bg-red-50 rounded-2xl transition-colors cursor-pointer"
                      title="Hapus gambar"
                      aria-label="Hapus gambar"
                    >
                      <Trash2 className="w-4.5 h-4.5" />
                    </button>
                  </div>
                )}
                {errors.image && (
                  <p className="text-red-500 text-xs mt-1.5 flex items-center gap-1 font-semibold">
                    <ShieldAlert className="w-3.5 h-3.5" /> {errors.image}
                  </p>
                )}
              </div>

              {/* Privacy Notice Banner */}
              <div className="flex items-center gap-2.5 p-3 bg-emerald-50/70 border border-emerald-200/30 rounded-2xl text-[11px] text-emerald-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="leading-tight">
                  Data keluhan & foto medis diproses secara aman dalam memori sesi (tanpa penyimpanan permanen publik).
                </span>
              </div>

              {/* Patient data summary */}
              <div className="bg-brand-indigo-50/50 border border-brand-indigo-200/20 rounded-[20px] p-4 text-xs text-text-primary shadow-soft-md leading-relaxed">
                <span className="font-bold uppercase tracking-wider block mb-1.5 text-brand-indigo-600 text-[10px]">Rangkuman Data Medis:</span>
                <p><strong>Nama Lengkap:</strong> {name} ({age} tahun)</p>
                <p><strong>Kondisi Mommy:</strong> {isPregnant ? `Hamil (Anak ke-${childCount || 'belum diisi'}, HPHT: ${lmp || 'belum diisi'}, Caesar: ${historyOfCSection ? 'Ada' : 'Tidak'}, Keguguran: ${historyOfMiscarriage ? 'Ada' : 'Tidak'})` : 'Tidak Sedang Hamil'}</p>
              </div>
            </div>
          )}

          {/* ── Navigation Buttons ── */}
          <div className="flex gap-3 pt-5 border-t border-brand-pink-200/15">
            {step > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="tap-target flex-1 flex items-center justify-center gap-1.5 py-3.5 border-2 border-brand-pink-200/30 hover:bg-brand-pink-50/40 text-text-secondary font-bold rounded-[24px] text-xs sm:text-sm transition-all press-feedback cursor-pointer focus-ring"
              >
                <ChevronLeft className="w-4 h-4" /> Kembali
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="tap-target flex-1 flex items-center justify-center gap-1.5 py-3.5 bg-brand-pink-600 hover:bg-brand-pink-700 text-white font-bold rounded-[24px] text-xs sm:text-sm transition-all shadow-btn-rose press-feedback cursor-pointer focus-ring"
              >
                Lanjut <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                className="tap-target flex-1 flex items-center justify-center gap-1.5 py-3.5 bg-brand-pink-600 hover:bg-brand-pink-700 text-white font-bold rounded-[24px] text-xs sm:text-sm transition-all shadow-btn-rose press-feedback cursor-pointer focus-ring"
              >
                Mulai Konsultasi
              </button>
            )}
          </div>

        </form>
      </div>

      {/* ── Terms & Privacy Modal ── */}
      <TermsPrivacyModal
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />
    </div>
  );
}
