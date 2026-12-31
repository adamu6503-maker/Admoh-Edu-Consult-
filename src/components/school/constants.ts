import type { Division, GradeBand } from '../../types/auth';

export const DIVISIONS: Division[] = ['Nursery', 'KG', 'Primary', 'JHS'];

export const DIVISION_LABEL: Record<Division, string> = {
  Nursery: 'Nursery (Nursery 1–2)',
  KG: 'Kindergarten (KG 1–2)',
  Primary: 'Primary (Basic 1–6)',
  JHS: 'JHS (Basic 7–9)',
};

export const LEVEL_GROUPS: Array<{ division: Division; label: string; levels: string[] }> = [
  { division: 'Nursery', label: 'Nursery', levels: ['Nursery 1', 'Nursery 2'] },
  { division: 'KG', label: 'Kindergarten', levels: ['KG 1', 'KG 2'] },
  {
    division: 'Primary',
    label: 'Primary',
    levels: ['Basic 1', 'Basic 2', 'Basic 3', 'Basic 4', 'Basic 5', 'Basic 6'],
  },
  { division: 'JHS', label: 'JHS', levels: ['Basic 7', 'Basic 8', 'Basic 9'] },
];

export const ALL_CLASS_LEVELS: string[] = LEVEL_GROUPS.flatMap((g) => g.levels);

export const LEVEL_TO_DIVISION: Record<string, Division> = {
  'Nursery 1': 'Nursery',
  'Nursery 2': 'Nursery',
  'KG 1': 'KG',
  'KG 2': 'KG',
  KG1: 'KG',
  KG2: 'KG',
  'Basic 1': 'Primary',
  'Basic 2': 'Primary',
  'Basic 3': 'Primary',
  'Basic 4': 'Primary',
  'Basic 5': 'Primary',
  'Basic 6': 'Primary',
  'Class 1': 'Primary',
  'Class 2': 'Primary',
  'Class 3': 'Primary',
  'Class 4': 'Primary',
  'Class 5': 'Primary',
  'Class 6': 'Primary',
  'Basic 7': 'JHS',
  'Basic 8': 'JHS',
  'Basic 9': 'JHS',
  'JHS 1': 'JHS',
  'JHS 2': 'JHS',
  'JHS 3': 'JHS',
};

export function getDivisionForClassName(className: string): Division {
  const trimmed = (className || '').trim();
  if (LEVEL_TO_DIVISION[trimmed]) return LEVEL_TO_DIVISION[trimmed];
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('nursery')) return 'Nursery';
  if (lower.startsWith('kg')) return 'KG';
  if (lower.startsWith('jhs')) return 'JHS';
  const basicMatch = /^basic\s*(\d+)/i.exec(trimmed);
  if (basicMatch) {
    const n = Number(basicMatch[1]);
    return n >= 7 ? 'JHS' : 'Primary';
  }
  const classMatch = /^class\s*(\d+)/i.exec(trimmed);
  if (classMatch) return 'Primary';
  return 'Primary';
}

export function computeGradeForScore(
  totalScore: number,
  division: Division,
  grading: Record<Division, GradeBand[]>,
): { grade: string; remark: string } {
  const bands = grading[division] ?? [];
  const rounded = Math.round(totalScore);
  const match = bands.find((b) => rounded >= b.minScore && rounded <= b.maxScore);
  if (match) return { grade: match.grade, remark: match.remark };
  if (bands.length > 0) {
    const sorted = [...bands].sort((a, b) => b.minScore - a.minScore);
    if (rounded >= sorted[0].minScore) return { grade: sorted[0].grade, remark: sorted[0].remark };
    const last = sorted[sorted.length - 1];
    return { grade: last.grade, remark: last.remark };
  }
  return { grade: '-', remark: '-' };
}

export function formatMoney(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return `GH₵ ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function toNumberOrZero(value: string): number {
  if (value.trim() === '') return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 500 * 1024;

export function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_TYPES.has(file.type)) {
      reject(new Error('Please select a PNG, JPEG, or WebP image.'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error('Image must be 500 KB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const INPUT_CLS =
  'mt-2 block h-13 w-full rounded-xl border-2 border-slate-500 bg-white px-4 text-base font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-14 sm:text-lg';

export const LABEL_CLS = 'block text-sm font-bold tracking-wide text-slate-800 uppercase sm:text-base';

export const PRIMARY_BTN_CLS =
  'inline-flex h-13 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-yellow-400 px-6 font-display text-base font-bold text-[#002060] shadow-xs transition-colors hover:bg-yellow-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500 disabled:cursor-not-allowed disabled:opacity-50 sm:h-14 sm:text-lg';

export const SECONDARY_BTN_CLS =
  'inline-flex h-13 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-slate-400 bg-white px-5 font-display text-base font-semibold text-slate-800 shadow-xs transition-colors hover:border-[#002060] hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060] disabled:opacity-50 sm:h-14 sm:text-lg';
