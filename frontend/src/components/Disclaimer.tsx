import { AlertCircle } from 'lucide-react';

export default function Disclaimer() {
  return (
    <div className="bg-[#5A7D7C] text-white py-2 px-6 text-[10px] tracking-widest uppercase font-semibold text-center flex items-center justify-center shrink-0">
      <p className="leading-tight">
        <span className="font-bold">Penting: </span>
        AI ini cuma buat info tambahan ya, bukan pengganti konsultasi langsung sama dokter aslinya.
      </p>
    </div>
  );
}
