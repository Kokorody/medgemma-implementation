/**
 * Conversational Intake (Default '/' entry):
 * Visitor states her complaint first (with an optional photo); pregnancy status, then for
 * pregnant visitors HPHT (with instant gestational age & HPL readout), parity, C-section and
 * miscarriage history; then age, nickname, and informed consent follow on one calm editorial
 * sheet. SBAR PatientContext flows straight into live chat.
 */

import { useEffect, useRef, useState, ChangeEvent, FormEvent, KeyboardEvent } from 'react';
import { ArrowUp, Calendar, Camera, Loader2, Phone, ShieldAlert, Trash2 } from 'lucide-react';
import { CLINIC_CONFIG, ClinicLiveStatus } from '../utils/clinicConfig';
import { calculateGestationalInfo, formatIndonesianDate } from '../utils/pregnancyUtils';
import { PatientContext } from '../types';
import { optimizeImageFile, formatBytes } from '../utils/imageOptimizer';

const doctor = CLINIC_CONFIG.doctorShortName.replace('dr. ', 'dr.\u00A0');

type Step =
  | 'ask'
  | 'pregnant'
  | 'lmp'
  | 'parity'
  | 'csection'
  | 'miscarriage'
  | 'age'
  | 'name'
  | 'consent';
export type TermsTab = 'terms' | 'privacy' | 'safety';

// Matches backend PatientContextModel (age 10-100, name <=50, complaint <=2500).
const AGE_MIN = 10;
const AGE_MAX = 100;
// Backend accepts childCount 0-20; "anak ke-" starts at 1.
const PARITY_MIN = 1;
const PARITY_MAX = 20;

const QUICK_TOPICS = [
  {
    label: 'Mual & muntah',
    text: 'Saya merasa mual dan muntah berlebih terutama di pagi hari. Bagaimana cara aman meredakannya di rumah?',
  },
  {
    label: 'Flek cokelat',
    text: 'Hari ini keluar bercak flek kecokelatan sedikit. Apakah kondisi ini wajar atau perlu segera diperiksa?',
  },
  {
    label: 'Vitamin hamil',
    text: 'Suplemen dan vitamin kehamilan apa saja yang perlu saya perhatikan di trimester ini?',
  },
  {
    label: 'Kram perut bawah',
    text: 'Perut bagian bawah terasa kram ringan sejak tadi. Kapan kram seperti ini perlu diperiksakan ke dokter?',
  },
];

// Red-flag symptoms surface 119 immediately before any intake question.
const RED_FLAGS =
  /p[ea]ndarahan|perdarahan|darah (banyak|segar|menggumpal|mengalir)|kejang|pingsan|ketuban|sesak nap|nyeri (perut )?(hebat|sekali)|janin (tidak|jarang|kurang) (bergerak|gerak)|gerak(an)? janin (berkurang|hilang)|pandangan kabur/i;

function todayIso(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function maxPastLmpIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 308); // 44 weeks obstetric window
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

interface ConversationStartProps {
  onComplete: (context: PatientContext) => void;
  onOpenTerms: (tab: TermsTab) => void;
  onOpenClinicDrawer: () => void;
  clinicStatus: ClinicLiveStatus;
}

export default function ConversationStart({
  onComplete,
  onOpenTerms,
  onOpenClinicDrawer,
  clinicStatus,
}: ConversationStartProps) {
  const [step, setStep] = useState<Step>('ask');
  const [complaint, setComplaint] = useState('');
  const [complaintError, setComplaintError] = useState('');
  const [isPregnant, setIsPregnant] = useState<boolean | null>(null);
  const [lmp, setLmp] = useState<string | null>(null); // '' = skipped
  const [lmpDraft, setLmpDraft] = useState('');
  const [age, setAge] = useState<number | null>(null);
  const [ageDraft, setAgeDraft] = useState('');
  const [ageError, setAgeError] = useState('');
  const [name, setName] = useState<string | null>(null); // '' = skipped
  const [nameDraft, setNameDraft] = useState('');
  const [parity, setParity] = useState<number | '' | null>(null); // '' = skipped
  const [parityDraft, setParityDraft] = useState('');
  const [parityError, setParityError] = useState('');
  const [cSection, setCSection] = useState<boolean | null>(null);
  const [miscarriage, setMiscarriage] = useState<boolean | null>(null);

  const [imageData, setImageData] = useState<string | undefined>(undefined);
  const [imageMimeType, setImageMimeType] = useState<string | undefined>(undefined);
  const [imageInfo, setImageInfo] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const order: Step[] = [
    'ask',
    'pregnant',
    ...(isPregnant ? (['lmp', 'parity'] as Step[]) : []),
    // A first pregnancy has no earlier delivery, so the C-section question is skipped.
    ...(isPregnant && parity !== 1 ? (['csection'] as Step[]) : []),
    ...(isPregnant ? (['miscarriage'] as Step[]) : []),
    'age',
    'name',
    'consent',
  ];
  const reached = (s: Step) => order.indexOf(step) > order.indexOf(s);
  const flagged = RED_FLAGS.test(complaint);
  const draftGestational = calculateGestationalInfo(lmpDraft);
  const savedGestational = calculateGestationalInfo(lmp);

  // Move focus cleanly to each newly revealed intake control for keyboard & screen-reader users.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (step === 'ask') {
      textareaRef.current?.focus();
      return;
    }
    const block = activeRef.current;
    if (!block) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    block.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    block.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  }, [step]);

  const autosize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const submitComplaint = (e?: FormEvent) => {
    e?.preventDefault();
    if (complaint.trim().length < 5) {
      setComplaintError('Ceritakan sedikit lebih lengkap ya, minimal 5 huruf.');
      textareaRef.current?.focus();
      return;
    }
    setComplaintError('');
    setStep('pregnant');
  };

  const onComposerKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends on desktop hardware keyboards; on mobile touchscreens Enter inserts a newline.
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      window.matchMedia('(pointer: fine)').matches
    ) {
      e.preventDefault();
      submitComplaint();
    }
  };

  const pickTopic = (text: string) => {
    setComplaint(text);
    setComplaintError('');
    requestAnimationFrame(() => {
      autosize();
      textareaRef.current?.focus();
    });
  };

  const answerPregnant = (value: boolean) => {
    setIsPregnant(value);
    if (!value) {
      setLmp(null);
      setLmpDraft('');
    }
    setStep(value ? 'lmp' : 'age');
  };

  const answerLmp = (value: string) => {
    setLmp(value);
    setStep('parity');
  };

  const answerParity = (value: number | '') => {
    setParity(value);
    setParityError('');
    if (value === 1) setCSection(null);
    setStep(value === 1 ? 'miscarriage' : 'csection');
  };

  const submitParity = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(parityDraft);
    if (!parityDraft || !Number.isInteger(n) || n < PARITY_MIN || n > PARITY_MAX) {
      setParityError(`Isi dengan angka ${PARITY_MIN} sampai ${PARITY_MAX}.`);
      return;
    }
    answerParity(n);
  };

  const answerCSection = (value: boolean) => {
    setCSection(value);
    setStep('miscarriage');
  };

  const answerMiscarriage = (value: boolean) => {
    setMiscarriage(value);
    setStep('age');
  };

  const handleImagePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCompressing(true);
    setUploadError('');
    try {
      // Warm up the GPU only when a visitor actually attaches a photo.
      fetch('/api/warmup', { method: 'POST' }).catch(() => {});
      const optimized = await optimizeImageFile(file, 1280, 0.82);
      setImageData(optimized.base64);
      setImageMimeType(optimized.mimeType);
      setImageInfo(`${formatBytes(optimized.compressedSize)} · hemat ${optimized.compressionRatio}`);
    } catch (err) {
      console.error('Intake image optimization error:', err);
      setUploadError('Foto belum dapat diproses. Gunakan foto berformat JPG, PNG, atau WebP.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setIsCompressing(false);
    }
  };

  const removeImage = () => {
    setImageData(undefined);
    setImageMimeType(undefined);
    setImageInfo(null);
    setUploadError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const answerAge = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(ageDraft);
    if (!ageDraft || !Number.isInteger(n) || n < AGE_MIN || n > AGE_MAX) {
      setAgeError(`Isi usia dengan angka ${AGE_MIN} sampai ${AGE_MAX}.`);
      return;
    }
    setAgeError('');
    setAge(n);
    setStep('name');
  };

  const answerName = (value: string) => {
    setName(value.trim());
    setStep('consent');
  };

  // Editing an earlier turn reopens that step and clears downstream answers so transcript stays consistent.
  const editFrom = (s: Step) => {
    const i = order.indexOf(s);
    const later = order.slice(i);
    if (later.includes('pregnant')) setIsPregnant(null);
    if (later.includes('lmp') || later.includes('pregnant')) setLmp(null);
    if (later.includes('parity') || later.includes('pregnant')) setParity(null);
    if (later.includes('csection') || later.includes('parity') || later.includes('pregnant')) setCSection(null);
    if (later.includes('miscarriage') || later.includes('pregnant')) setMiscarriage(null);
    if (later.includes('age')) setAge(null);
    if (later.includes('name')) setName(null);
    setStep(s);
  };

  const finish = () => {
    onComplete({
      name: name ?? '',
      age: age ?? 25,
      isPregnant: !!isPregnant,
      lmp: isPregnant && lmp ? lmp : undefined,
      childCount: isPregnant && typeof parity === 'number' ? parity : undefined,
      historyOfCSection: isPregnant ? !!cSection : undefined,
      historyOfMiscarriage: isPregnant ? !!miscarriage : undefined,
      chiefComplaint: complaint.trim(),
      hasImage: !!imageData,
      imageData,
      imageMimeType,
    });
  };

  const isThread = step !== 'ask';

  const renderAnsweredTurn = (label: string, s: Step, subnote?: string, image?: string) => (
    <div className="self-end max-w-[88%] flex flex-col items-end animate-rise">
      <div
        className="text-left rounded-[18px] rounded-br-[6px] px-4 py-2.5 text-[15.5px] leading-relaxed whitespace-pre-wrap break-words"
        style={{ backgroundColor: 'var(--blush)', color: 'var(--ink)' }}
      >
        {image && (
          <img
            src={image}
            alt="Foto keluhan yang Mommy lampirkan"
            width={160}
            height={160}
            className="block w-40 h-40 object-cover rounded-[12px] mb-2 border"
            style={{ borderColor: 'var(--rule)' }}
          />
        )}
        <span>{label}</span>
        {subnote && (
          <span
            className="block text-[13px] font-medium mt-1 pt-1 border-t"
            style={{ color: 'var(--mauve-deep)', borderColor: 'var(--rule)' }}
          >
            {subnote}
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={() => editFrom(s)}
        aria-label={`Ubah jawaban: ${label}`}
        className="tap-target pressable px-3 -mr-2 text-[13px] font-semibold underline underline-offset-4 rounded-lg"
        style={{ color: 'var(--muted)', textDecorationColor: 'var(--rule-strong)' }}
      >
        Ubah jawaban
      </button>
    </div>
  );

  return (
    <div className="w-full pb-8">
      {/* ── Editorial Opening Greeting ── */}
      <section
        aria-labelledby="cs-title"
        className={isThread ? 'pt-5 pb-3' : 'pt-8 sm:pt-12 pb-6'}
      >
        <p className="text-[13px] font-semibold mb-2.5" style={{ color: 'var(--mauve-deep)' }}>
          ArisMom · Ruang edukasi {CLINIC_CONFIG.clinicName}
        </p>
        <h1
          id="cs-title"
          className={`font-editorial font-medium tracking-[-0.015em] leading-[1.08] ${
            isThread
              ? 'text-[clamp(23px,5.5vw,29px)]'
              : 'text-[clamp(30px,7.8vw,44px)]'
          }`}
          style={{ color: 'var(--ink)' }}
        >
          Ceritakan keluhan Mommy,{' '}
          <em className="italic" style={{ color: 'var(--mauve-deep)' }}>
            saya bantu arahkan.
          </em>
        </h1>
        {!isThread && (
          <p
            className="mt-3 text-[15.5px] leading-relaxed max-w-[48ch]"
            style={{ color: 'var(--muted)' }}
          >
            Tanyakan seputar kehamilan, siklus haid, atau keluhan kewanitaan. Penjelasan saya bersifat
            edukasi awal; pemeriksaan fisik dan pembacaan USG dilakukan langsung oleh {doctor} di klinik.
          </p>
        )}
      </section>

      {/* ── Initial Complaint Composer (Sole Elevated Element on First Screen) ── */}
      {!isThread && (
        <div className="animate-rise">
          <form onSubmit={submitComplaint} noValidate>
            <label htmlFor="cs-complaint" className="block text-[13.5px] font-semibold mb-2" style={{ color: 'var(--ink)' }}>
              Apa yang sedang Mommy rasakan atau ingin tanyakan hari ini?
            </label>
            <input
              id="cs-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only-clean"
              tabIndex={-1}
              ref={fileInputRef}
              onChange={handleImagePick}
            />
            <div
              className="field-shell rounded-[18px] p-1.5 pl-4 flex items-end gap-2"
              style={{ boxShadow: 'var(--composer-shadow)' }}
            >
              <textarea
                id="cs-complaint"
                ref={textareaRef}
                rows={3}
                maxLength={2500}
                value={complaint}
                onChange={(e) => {
                  setComplaint(e.target.value);
                  if (complaintError) setComplaintError('');
                  autosize();
                }}
                onKeyDown={onComposerKey}
                placeholder="Contoh: hamil 10 minggu, mual sampai susah makan"
                aria-describedby={complaintError ? 'cs-complaint-error' : 'cs-complaint-hint'}
                aria-invalid={!!complaintError}
                className="flex-1 bg-transparent border-0 py-2.5 text-[16px] leading-[1.48] resize-none min-h-[82px] max-h-[180px] overflow-y-auto"
                style={{ color: 'var(--ink)' }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isCompressing}
                aria-label={imageData ? 'Ganti foto keluhan' : 'Lampirkan foto keluhan (opsional)'}
                title="Lampirkan foto keluhan"
                className="tap-target pressable w-12 h-12 shrink-0 rounded-[14px] disabled:opacity-45"
                style={{ color: imageData ? 'var(--mauve-deep)' : 'var(--muted)' }}
              >
                <Camera aria-hidden="true" className="w-5 h-5" />
              </button>
              <button
                type="submit"
                disabled={isCompressing}
                aria-label="Lanjutkan pertanyaan"
                className="tap-target pressable w-12 h-12 shrink-0 rounded-[14px]"
                style={{ backgroundColor: 'var(--btn-bg)', color: 'var(--btn-fg)' }}
              >
                <ArrowUp aria-hidden="true" className="w-5 h-5" />
              </button>
            </div>

            {isCompressing && (
              <p
                role="status"
                className="flex items-center gap-2 text-[13px] font-medium mt-2 px-1"
                style={{ color: 'var(--mauve-deep)' }}
              >
                <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin shrink-0" />
                Mengoptimalkan ukuran foto agar cepat terkirim...
              </p>
            )}

            {uploadError && (
              <p role="alert" className="text-[13.5px] font-semibold mt-2 px-1" style={{ color: 'var(--red)' }}>
                {uploadError}
              </p>
            )}

            {imageData && (
              <div
                className="mt-2.5 rounded-[14px] p-3 border space-y-2 animate-rise"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--rule)' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={imageData}
                      alt="Pratinjau foto keluhan"
                      width={48}
                      height={48}
                      className="w-12 h-12 rounded-[10px] object-cover border shrink-0"
                      style={{ borderColor: 'var(--rule)' }}
                    />
                    <div className="min-w-0">
                      <span className="block text-[13.5px] font-bold truncate" style={{ color: 'var(--ink)' }}>
                        Foto siap dilampirkan
                      </span>
                      {imageInfo && (
                        <span className="block text-[12px]" style={{ color: 'var(--muted)' }}>
                          {imageInfo}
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
                    style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule)', color: 'var(--red)' }}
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
            {complaintError ? (
              <p
                id="cs-complaint-error"
                role="alert"
                className="text-[13.5px] font-semibold mt-2 px-1"
                style={{ color: 'var(--red)' }}
              >
                {complaintError}
              </p>
            ) : (
              <p id="cs-complaint-hint" className="text-[13px] mt-2 px-1" style={{ color: 'var(--muted)' }}>
                Foto keluhan boleh dilampirkan lewat tombol kamera. Setelah ini saya menanyakan beberapa data
                singkat agar panduan sesuai kondisi Mommy.
              </p>
            )}
          </form>

          {/* Quick Starter Topics */}
          <div className="mt-5">
            <p id="cs-chips-label" className="text-[13px] mb-2" style={{ color: 'var(--muted)' }}>
              Atau mulai dari topik yang sering ditanyakan:
            </p>
            <div role="group" aria-labelledby="cs-chips-label" className="flex flex-wrap gap-2">
              {QUICK_TOPICS.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => pickTopic(t.text)}
                  className="tap-target pressable px-4 rounded-full border text-[14.5px] font-semibold"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--rule)',
                    color: 'var(--ink)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Editorial Two-Column Clinic Facts (Rhythm Break) */}
          <dl
            className="mt-10 border-t"
            style={{ borderColor: 'var(--rule)' }}
          >
            <div
              className="grid grid-cols-1 sm:grid-cols-[128px_1fr] gap-1 sm:gap-4 py-4 border-b text-[15px]"
              style={{ borderColor: 'var(--rule)' }}
            >
              <dt className="text-[13.5px] font-medium" style={{ color: 'var(--muted)' }}>
                Jadwal praktik
              </dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span>{CLINIC_CONFIG.schedule}</span>
                {clinicStatus.isOpenNow && (
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold border"
                    style={{
                      backgroundColor: 'var(--blush)',
                      borderColor: 'var(--mauve)',
                      color: 'var(--mauve-deep)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: 'var(--mauve-deep)' }}
                    />
                    Buka sekarang
                  </span>
                )}
              </dd>
            </div>

            <div
              className="grid grid-cols-1 sm:grid-cols-[128px_1fr] gap-1 sm:gap-4 py-4 border-b text-[15px]"
              style={{ borderColor: 'var(--rule)' }}
            >
              <dt className="text-[13.5px] font-medium" style={{ color: 'var(--muted)' }}>
                Janji periksa
              </dt>
              <dd>
                <button
                  type="button"
                  onClick={onOpenClinicDrawer}
                  className="tap-target pressable -my-2 px-1 font-bold underline underline-offset-4 text-left"
                  style={{ color: 'var(--mauve-deep)' }}
                >
                  Lihat info layanan & reservasi WhatsApp klinik
                </button>
              </dd>
            </div>

            <div
              className="grid grid-cols-1 sm:grid-cols-[128px_1fr] gap-1 sm:gap-4 py-4 border-b text-[15px]"
              style={{ borderColor: 'var(--rule)' }}
            >
              <dt className="text-[13.5px] font-medium" style={{ color: 'var(--muted)' }}>
                Foto hasil USG
              </dt>
              <dd style={{ color: 'var(--ink)' }}>
                Dibaca langsung oleh dokter di klinik (bukan oleh AI). Foto keluhan luar boleh dilampirkan
                lewat tombol kamera di atas, dan di ruang chat Mommy dapat meminta bantuan jadwal USG.
              </dd>
            </div>
          </dl>

          {/* Emergency Safe-Harbor Notice */}
          <div
            className="mt-6 p-4 sm:p-5 rounded-[14px] border text-[14.5px] leading-relaxed"
            style={{
              backgroundColor: 'var(--red-bg)',
              borderColor: 'var(--red-rule)',
              color: 'var(--ink)',
            }}
          >
            <p>
              <strong style={{ color: 'var(--red)' }}>
                Perdarahan banyak, kejang, pingsan, nyeri perut hebat, atau ketuban pecah?
              </strong>{' '}
              Jangan menunggu balasan chat. Segera ke IGD terdekat atau hubungi layanan darurat.
            </p>
            <a
              href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
              className="tap-target pressable mt-3 px-4 rounded-[10px] font-bold text-[14px] inline-flex items-center gap-2 no-underline"
              style={{ backgroundColor: 'var(--red-btn)', color: 'var(--red-btn-fg)' }}
            >
              <Phone aria-hidden="true" className="w-4 h-4" />
              Telepon 119
            </a>
          </div>
        </div>
      )}

      {/* ── Step-by-Step Conversational Intake Thread ── */}
      {isThread && (
        <div
          role="log"
          aria-live="polite"
          aria-label="Data awal konsultasi Mommy"
          className="flex flex-col gap-4 pt-2 pb-6"
        >
          {renderAnsweredTurn(complaint.trim(), 'ask', undefined, imageData)}

          {flagged && (
            <div
              role="alert"
              className="rounded-[14px] p-4 border animate-rise"
              style={{
                backgroundColor: 'var(--red-bg)',
                borderColor: 'var(--red-rule)',
                color: 'var(--ink)',
              }}
            >
              <p className="text-[15px] leading-relaxed">
                <strong style={{ color: 'var(--red)' }}>Keluhan seperti ini dapat bersifat darurat.</strong>{' '}
                Bila sedang berlangsung sekarang, jangan menunggu jawaban di layar ini.
              </p>
              <a
                href={`tel:${CLINIC_CONFIG.emergencyNumber}`}
                className="tap-target pressable mt-2.5 px-4 rounded-[10px] font-bold text-[14px] inline-flex items-center gap-2 no-underline"
                style={{ backgroundColor: 'var(--red-btn)', color: 'var(--red-btn-fg)' }}
              >
                <Phone aria-hidden="true" className="w-4 h-4" />
                Telepon 119 sekarang
              </a>
            </div>
          )}

          {/* Step: Pregnant? */}
          <div className="max-w-[92%] text-[16px] space-y-1.5 animate-rise">
            <p style={{ color: 'var(--ink)' }}>
              {flagged
                ? 'Kalau kondisi Mommy saat ini aman untuk melanjutkan, saya perlu tahu beberapa hal singkat supaya jawabannya tepat.'
                : 'Terima kasih sudah bercerita. Saya perlu tahu beberapa hal singkat supaya jawabannya tepat.'}
            </p>
            <p className="font-bold" style={{ color: 'var(--ink)' }}>
              Apakah Mommy sedang hamil saat ini?
            </p>
          </div>

          {step === 'pregnant' ? (
            <div ref={activeRef} className="flex flex-wrap gap-2.5 items-center animate-rise">
              <button
                type="button"
                onClick={() => answerPregnant(true)}
                className="tap-target pressable min-h-[48px] px-5 rounded-[12px] border-[1.5px] font-bold text-[15px]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--mauve)',
                  color: 'var(--mauve-deep)',
                }}
              >
                Ya, sedang hamil
              </button>
              <button
                type="button"
                onClick={() => answerPregnant(false)}
                className="tap-target pressable min-h-[48px] px-5 rounded-[12px] border-[1.5px] font-bold text-[15px]"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--mauve)',
                  color: 'var(--mauve-deep)',
                }}
              >
                Tidak sedang hamil
              </button>
            </div>
          ) : (
            isPregnant !== null &&
            renderAnsweredTurn(isPregnant ? 'Ya, sedang hamil' : 'Tidak sedang hamil', 'pregnant')
          )}

          {/* Step: HPHT + Instant Gestational Age & HPL Calculator (B2) */}
          {isPregnant && (step === 'lmp' || reached('lmp')) && (
            <>
              <div className="max-w-[92%] space-y-1 animate-rise">
                <p className="font-bold text-[16px]" style={{ color: 'var(--ink)' }}>
                  Kapan hari pertama haid terakhir (HPHT) Mommy?
                </p>
                <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
                  Untuk menghitung perkiraan usia kehamilan dan HPL. Kalau lupa, lewati saja.
                </p>
              </div>

              {step === 'lmp' ? (
                <div ref={activeRef} className="space-y-3 animate-rise">
                  <div className="flex flex-wrap gap-2.5 items-center">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (lmpDraft) answerLmp(lmpDraft);
                      }}
                      className="field-shell flex items-center gap-2 rounded-[12px] p-1 pl-3.5"
                    >
                      <label htmlFor="cs-lmp" className="sr-only-clean">
                        Tanggal HPHT
                      </label>
                      <input
                        id="cs-lmp"
                        type="date"
                        value={lmpDraft}
                        min={maxPastLmpIso()}
                        max={todayIso()}
                        onChange={(e) => setLmpDraft(e.target.value)}
                        className="tap-target bg-transparent border-0 text-[16px] min-w-[150px]"
                        style={{ color: 'var(--ink)' }}
                      />
                      <button
                        type="submit"
                        disabled={!lmpDraft}
                        className="tap-target pressable px-4 rounded-[9px] font-bold text-[14px] disabled:opacity-70"
                        style={{
                          backgroundColor: lmpDraft ? 'var(--btn-bg)' : 'var(--btn-disabled-bg)',
                          color: lmpDraft ? 'var(--btn-fg)' : 'var(--btn-disabled-fg)',
                        }}
                      >
                        Simpan
                      </button>
                    </form>
                    <button
                      type="button"
                      onClick={() => answerLmp('')}
                      className="tap-target pressable min-h-[48px] px-4 rounded-[12px] border font-semibold text-[14.5px]"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--rule)',
                        color: 'var(--ink)',
                      }}
                    >
                      Tidak ingat
                    </button>
                  </div>

                  {/* B2: Live Deterministic Obstetric Gestational Age & HPL Readout */}
                  {draftGestational && (
                    <div
                      role="status"
                      className="rounded-[14px] p-3.5 sm:p-4 border max-w-md animate-rise"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--mauve)',
                      }}
                    >
                      <div className="flex items-center gap-2 text-[13px] font-bold" style={{ color: 'var(--mauve-deep)' }}>
                        <Calendar aria-hidden="true" className="w-4 h-4 shrink-0" />
                        <span>Perkiraan kalender kehamilan (Naegele)</span>
                      </div>
                      <p className="mt-1.5 text-[15.5px] font-bold" style={{ color: 'var(--ink)' }}>
                        Sekitar {draftGestational.weeks} minggu {draftGestational.days} hari · Trimester {draftGestational.trimester}
                      </p>
                      <p className="mt-0.5 text-[13.5px]" style={{ color: 'var(--muted)' }}>
                        Perkiraan lahir (HPL): <strong style={{ color: 'var(--ink)' }}>{draftGestational.eddFormatted}</strong>. Usia janin paling akurat tetap dikonfirmasi lewat USG di klinik.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                lmp !== null &&
                renderAnsweredTurn(
                  lmp ? `HPHT ${formatIndonesianDate(lmp)}` : 'Tidak ingat tanggal HPHT',
                  'lmp',
                  savedGestational
                    ? `~${savedGestational.weeks} minggu ${savedGestational.days} hari (Trimester ${savedGestational.trimester}) · HPL ${savedGestational.eddFormatted}`
                    : undefined
                )
              )}
            </>
          )}

          {/* Step: Parity (kehamilan anak ke-) */}
          {isPregnant && (step === 'parity' || reached('parity')) && (
            <>
              <div className="max-w-[92%] space-y-1 animate-rise">
                <p className="font-bold text-[16px]" style={{ color: 'var(--ink)' }}>
                  Ini kehamilan anak ke berapa?
                </p>
                <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
                  Isi 1 bila ini kehamilan anak pertama.
                </p>
              </div>
              {step === 'parity' ? (
                <div ref={activeRef} className="animate-rise">
                  <div className="flex flex-wrap gap-2.5 items-center">
                    <form
                      onSubmit={submitParity}
                      noValidate
                      className="field-shell inline-flex items-center gap-2 rounded-[12px] p-1 pl-3.5 w-[200px]"
                    >
                      <span aria-hidden="true" className="text-[14px] shrink-0" style={{ color: 'var(--muted)' }}>
                        anak ke-
                      </span>
                      <label htmlFor="cs-parity" className="sr-only-clean">
                        Kehamilan anak ke berapa
                      </label>
                      <input
                        id="cs-parity"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={2}
                        placeholder="1"
                        value={parityDraft}
                        onChange={(e) => {
                          setParityDraft(e.target.value.replace(/\D/g, ''));
                          if (parityError) setParityError('');
                        }}
                        aria-invalid={!!parityError}
                        aria-describedby={parityError ? 'cs-parity-error' : undefined}
                        className="tap-target bg-transparent border-0 text-[16px] w-full min-w-0"
                        style={{ color: 'var(--ink)' }}
                      />
                      <button
                        type="submit"
                        disabled={!parityDraft}
                        className="tap-target pressable px-3.5 rounded-[9px] font-bold text-[14px] shrink-0"
                        style={{
                          backgroundColor: parityDraft ? 'var(--btn-bg)' : 'var(--btn-disabled-bg)',
                          color: parityDraft ? 'var(--btn-fg)' : 'var(--btn-disabled-fg)',
                        }}
                      >
                        Lanjut
                      </button>
                    </form>
                    <button
                      type="button"
                      onClick={() => answerParity('')}
                      className="tap-target pressable min-h-[48px] px-4 rounded-[12px] border font-semibold text-[14.5px]"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--rule)',
                        color: 'var(--ink)',
                      }}
                    >
                      Lewati
                    </button>
                  </div>
                  {parityError && (
                    <p
                      id="cs-parity-error"
                      role="alert"
                      className="text-[13.5px] font-semibold mt-2"
                      style={{ color: 'var(--red)' }}
                    >
                      {parityError}
                    </p>
                  )}
                </div>
              ) : (
                parity !== null &&
                renderAnsweredTurn(
                  parity === '' ? 'Tidak diisi' : parity === 1 ? 'Anak pertama' : `Anak ke-${parity}`,
                  'parity'
                )
              )}
            </>
          )}

          {/* Step: C-section history (skipped for a first pregnancy) */}
          {isPregnant && parity !== 1 && (step === 'csection' || reached('csection')) && (
            <>
              <div className="max-w-[92%] animate-rise">
                <p className="font-bold text-[16px]" style={{ color: 'var(--ink)' }}>
                  Apakah Mommy pernah melahirkan lewat operasi caesar (SC)?
                </p>
              </div>
              {step === 'csection' ? (
                <div ref={activeRef} className="flex flex-wrap gap-2.5 items-center animate-rise">
                  <button
                    type="button"
                    onClick={() => answerCSection(true)}
                    className="tap-target pressable min-h-[48px] px-5 rounded-[12px] border-[1.5px] font-bold text-[15px]"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--mauve)',
                      color: 'var(--mauve-deep)',
                    }}
                  >
                    Ya, pernah SC
                  </button>
                  <button
                    type="button"
                    onClick={() => answerCSection(false)}
                    className="tap-target pressable min-h-[48px] px-5 rounded-[12px] border-[1.5px] font-bold text-[15px]"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--mauve)',
                      color: 'var(--mauve-deep)',
                    }}
                  >
                    Tidak pernah
                  </button>
                </div>
              ) : (
                cSection !== null &&
                renderAnsweredTurn(cSection ? 'Ya, pernah SC' : 'Tidak pernah SC', 'csection')
              )}
            </>
          )}

          {/* Step: Miscarriage history */}
          {isPregnant && (step === 'miscarriage' || reached('miscarriage')) && (
            <>
              <div className="max-w-[92%] animate-rise">
                <p className="font-bold text-[16px]" style={{ color: 'var(--ink)' }}>
                  Apakah Mommy pernah mengalami keguguran sebelumnya?
                </p>
              </div>
              {step === 'miscarriage' ? (
                <div ref={activeRef} className="flex flex-wrap gap-2.5 items-center animate-rise">
                  <button
                    type="button"
                    onClick={() => answerMiscarriage(true)}
                    className="tap-target pressable min-h-[48px] px-5 rounded-[12px] border-[1.5px] font-bold text-[15px]"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--mauve)',
                      color: 'var(--mauve-deep)',
                    }}
                  >
                    Ya, pernah
                  </button>
                  <button
                    type="button"
                    onClick={() => answerMiscarriage(false)}
                    className="tap-target pressable min-h-[48px] px-5 rounded-[12px] border-[1.5px] font-bold text-[15px]"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--mauve)',
                      color: 'var(--mauve-deep)',
                    }}
                  >
                    Tidak pernah
                  </button>
                </div>
              ) : (
                miscarriage !== null &&
                renderAnsweredTurn(miscarriage ? 'Pernah keguguran' : 'Belum pernah keguguran', 'miscarriage')
              )}
            </>
          )}

          {/* Step: Age */}
          {(step === 'age' || reached('age')) && (
            <>
              <div className="max-w-[92%] animate-rise">
                <p className="font-bold text-[16px]" style={{ color: 'var(--ink)' }}>
                  Berapa usia Mommy saat ini?
                </p>
              </div>
              {step === 'age' ? (
                <div ref={activeRef} className="animate-rise">
                  <form
                    onSubmit={answerAge}
                    noValidate
                    className="field-shell inline-flex items-center gap-2 rounded-[12px] p-1 pl-3.5 w-[200px]"
                  >
                    <label htmlFor="cs-age" className="sr-only-clean">
                      Usia Mommy dalam tahun
                    </label>
                    <input
                      id="cs-age"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={3}
                      placeholder="28"
                      value={ageDraft}
                      onChange={(e) => {
                        setAgeDraft(e.target.value.replace(/\D/g, ''));
                        if (ageError) setAgeError('');
                      }}
                      aria-invalid={!!ageError}
                      aria-describedby={ageError ? 'cs-age-error' : undefined}
                      className="tap-target bg-transparent border-0 text-[16px] w-full min-w-0"
                      style={{ color: 'var(--ink)' }}
                    />
                    <span aria-hidden="true" className="text-[14px] shrink-0" style={{ color: 'var(--muted)' }}>
                      tahun
                    </span>
                    <button
                      type="submit"
                      disabled={!ageDraft}
                      className="tap-target pressable px-3.5 rounded-[9px] font-bold text-[14px] shrink-0"
                      style={{
                        backgroundColor: ageDraft ? 'var(--btn-bg)' : 'var(--btn-disabled-bg)',
                        color: ageDraft ? 'var(--btn-fg)' : 'var(--btn-disabled-fg)',
                      }}
                    >
                      Lanjut
                    </button>
                  </form>
                  {ageError && (
                    <p
                      id="cs-age-error"
                      role="alert"
                      className="text-[13.5px] font-semibold mt-2"
                      style={{ color: 'var(--red)' }}
                    >
                      {ageError}
                    </p>
                  )}
                </div>
              ) : (
                age !== null && renderAnsweredTurn(`${age} tahun`, 'age')
              )}

              {age !== null && age < 18 && (
                <div
                  className="max-w-[92%] rounded-[12px] p-3.5 border text-[14px] animate-rise"
                  style={{
                    backgroundColor: 'var(--amber-bg)',
                    borderColor: 'var(--amber-rule)',
                    color: 'var(--amber-ink)',
                  }}
                >
                  Karena usia Mommy di bawah 18 tahun, konsultasi ini disarankan didampingi orang tua, wali, atau suami sesuai UU PDP Pasal 25.
                </div>
              )}
            </>
          )}

          {/* Step: Name / Nickname */}
          {(step === 'name' || reached('name')) && (
            <>
              <div className="max-w-[92%] space-y-1 animate-rise">
                <p className="font-bold text-[16px]" style={{ color: 'var(--ink)' }}>
                  Mommy nyaman dipanggil siapa?
                </p>
                <p className="text-[14.5px]" style={{ color: 'var(--muted)' }}>
                  Boleh nama panggilan atau inisial saja.
                </p>
              </div>
              {step === 'name' ? (
                <div ref={activeRef} className="flex flex-wrap gap-2.5 items-center animate-rise">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (nameDraft.trim()) answerName(nameDraft);
                    }}
                    className="field-shell flex items-center gap-2 rounded-[12px] p-1 pl-3.5 max-w-xs w-full sm:w-auto"
                  >
                    <label htmlFor="cs-name" className="sr-only-clean">
                      Nama panggilan atau inisial
                    </label>
                    <input
                      id="cs-name"
                      type="text"
                      autoComplete="given-name"
                      maxLength={50}
                      placeholder="Contoh: Rani"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="tap-target bg-transparent border-0 text-[16px] w-full min-w-[130px]"
                      style={{ color: 'var(--ink)' }}
                    />
                    <button
                      type="submit"
                      disabled={!nameDraft.trim()}
                      className="tap-target pressable px-4 rounded-[9px] font-bold text-[14px] shrink-0"
                      style={{
                        backgroundColor: nameDraft.trim() ? 'var(--btn-bg)' : 'var(--btn-disabled-bg)',
                        color: nameDraft.trim() ? 'var(--btn-fg)' : 'var(--btn-disabled-fg)',
                      }}
                    >
                      Lanjut
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={() => answerName('')}
                    className="tap-target pressable min-h-[48px] px-4 rounded-[12px] border font-semibold text-[14.5px]"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--rule)',
                      color: 'var(--ink)',
                    }}
                  >
                    Lewati
                  </button>
                </div>
              ) : (
                name !== null && renderAnsweredTurn(name || 'Panggil Mommy saja', 'name')
              )}
            </>
          )}

          {/* Step: Informed Consent */}
          {step === 'consent' && (
            <div className="space-y-3.5 pt-1 animate-rise">
              <div
                className="max-w-[94%] rounded-[14px] p-4 border text-[15px] leading-relaxed space-y-2"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--rule)',
                  color: 'var(--ink)',
                }}
              >
                <p>
                  Satu hal sebelum saya menjawab{name ? `, ${name}` : ''}: ArisMom memberi edukasi kesehatan awal,
                  bukan diagnosis maupun resep obat, dan tidak menggantikan pemeriksaan dokter. Data keluhan hanya
                  diproses selama sesi berlangsung tanpa disimpan permanen.
                </p>
                <p className="text-[14px]" style={{ color: 'var(--muted)' }}>
                  Detail lengkap ada di{' '}
                  <button
                    type="button"
                    onClick={() => onOpenTerms('terms')}
                    className="font-bold underline underline-offset-4 py-1"
                    style={{ color: 'var(--mauve-deep)' }}
                  >
                    Syarat & Ketentuan
                  </button>{' '}
                  serta{' '}
                  <button
                    type="button"
                    onClick={() => onOpenTerms('privacy')}
                    className="font-bold underline underline-offset-4 py-1"
                    style={{ color: 'var(--mauve-deep)' }}
                  >
                    Kebijakan Privasi
                  </button>
                  .
                </p>
              </div>
              <div ref={activeRef}>
                <button
                  type="button"
                  onClick={finish}
                  className="tap-target pressable min-h-[50px] px-6 rounded-[14px] font-bold text-[15.5px]"
                  style={{
                    backgroundColor: 'var(--btn-bg)',
                    color: 'var(--btn-fg)',
                    boxShadow: 'var(--composer-shadow)',
                  }}
                >
                  Saya setuju, kirim pertanyaan saya
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Editorial Footer ── */}
      <footer
        className="mt-8 pt-5 border-t text-[13.5px]"
        style={{ borderColor: 'var(--rule)', color: 'var(--muted)' }}
      >
        <nav aria-label="Informasi layanan dan privasi" className="flex flex-wrap gap-x-5 gap-y-1 mb-2">
          <button
            type="button"
            onClick={() => onOpenTerms('terms')}
            className="tap-target -ml-2 px-2 font-semibold underline underline-offset-4 text-left"
            style={{ color: 'var(--ink)', textDecorationColor: 'var(--rule-strong)' }}
          >
            Syarat & Ketentuan
          </button>
          <button
            type="button"
            onClick={() => onOpenTerms('privacy')}
            className="tap-target -ml-2 px-2 font-semibold underline underline-offset-4 text-left"
            style={{ color: 'var(--ink)', textDecorationColor: 'var(--rule-strong)' }}
          >
            Kebijakan Privasi
          </button>
          <button
            type="button"
            onClick={() => onOpenTerms('safety')}
            className="tap-target -ml-2 px-2 font-semibold underline underline-offset-4 text-left"
            style={{ color: 'var(--ink)', textDecorationColor: 'var(--rule-strong)' }}
          >
            Pedoman Keamanan Medis
          </button>
        </nav>
        <p className="leading-relaxed">
          ArisMom memberikan edukasi kesehatan kebidanan dan kandungan, serta bukan pengganti pemeriksaan langsung oleh dokter spesialis.
        </p>
      </footer>
    </div>
  );
}
