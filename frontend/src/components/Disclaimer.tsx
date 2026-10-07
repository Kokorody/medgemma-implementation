import { AlertCircle } from 'lucide-react';

export default function Disclaimer() {
  return (
    <div className="bg-brand-pink-50/80 border-b border-brand-pink-200/20 text-brand-indigo-700 py-2.5 px-4 sm:px-6 text-[11px] sm:text-xs font-semibold text-center flex items-center justify-center gap-2 shrink-0 backdrop-blur-sm">
      <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-pink-500 shrink-0 animate-breathe" />
      <p className="leading-tight">
        <span className="font-bold uppercase tracking-wider text-[9px] sm:text-[10px] bg-brand-pink-200/40 text-brand-pink-700 px-1.5 py-0.5 rounded mr-1.5">Penting</span>
        ArisMom adalah asisten informasi. Bukan pengganti diagnosis langsung oleh dokter kandungan Mommy.
      </p>
    </div>
  );
}
