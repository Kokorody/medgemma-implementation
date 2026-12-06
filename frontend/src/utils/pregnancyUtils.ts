/**
 * Deterministic obstetric gestational age and EDD (HPL) calculator using Naegele's rule (LMP + 280 days).
 * Zero network calls, zero AI guessing.
 */

export interface GestationalInfo {
  weeks: number;
  days: number;
  totalDays: number;
  trimester: 1 | 2 | 3;
  lmpFormatted: string;
  eddFormatted: string;
  shortBadge: string;
}

export function formatIndonesianDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return iso;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortIndonesianDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return iso;
  const [y, m, d] = parts;
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function calculateGestationalInfo(lmpIso?: string | null, referenceDate: Date = new Date()): GestationalInfo | null {
  if (!lmpIso) return null;
  const parts = lmpIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;

  const [y, m, d] = parts;
  const lmpDate = new Date(y, m - 1, d);
  if (isNaN(lmpDate.getTime())) return null;

  const todayMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const lmpMidnight = new Date(y, m - 1, d);

  const diffMs = todayMidnight.getTime() - lmpMidnight.getTime();
  const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Valid obstetric window: 0 days to 308 days (44 weeks)
  if (totalDays < 0 || totalDays > 308) return null;

  const weeks = Math.floor(totalDays / 7);
  const days = totalDays % 7;

  let trimester: 1 | 2 | 3 = 1;
  if (weeks >= 28) {
    trimester = 3;
  } else if (weeks >= 14) {
    trimester = 2;
  }

  // Naegele's rule: LMP + 280 days
  const eddDate = new Date(y, m - 1, d + 280);
  const eddFormatted = eddDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const lmpFormatted = formatIndonesianDate(lmpIso);
  const shortBadge = days > 0 ? `~${weeks} mgg ${days} hr · TM${trimester}` : `~${weeks} mgg · TM${trimester}`;

  return {
    weeks,
    days,
    totalDays,
    trimester,
    lmpFormatted,
    eddFormatted,
    shortBadge,
  };
}
