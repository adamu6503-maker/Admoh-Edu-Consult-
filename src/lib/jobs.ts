import type { JobApplicationStatus, JobStatus } from '../types/auth';

export const JOB_STATUS_META: Record<
  JobStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'Pending Approval',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-red-100 text-red-800 border-red-200',
  },
  closed: {
    label: 'Closed',
    badgeClass: 'bg-slate-200 text-slate-700 border-slate-300',
  },
};

export const APPLICATION_STATUS_META: Record<
  JobApplicationStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: 'New',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  forwarded: {
    label: 'Forwarded',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
  interview: {
    label: 'Interview',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  hired: {
    label: 'Hired',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-red-100 text-red-800 border-red-200',
  },
};

export function formatSalaryRange(
  salaryMin: number | null,
  salaryMax: number | null,
  hideSalary: boolean,
): string | null {
  if (hideSalary) return null;
  if (salaryMin === null && salaryMax === null) return null;
  const fmt = (n: number) => `GH₵ ${n.toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;
  if (salaryMin !== null && salaryMax !== null) {
    if (salaryMin === salaryMax) return fmt(salaryMin);
    return `${fmt(salaryMin)} – ${fmt(salaryMax)}`;
  }
  if (salaryMin !== null) return `From ${fmt(salaryMin)}`;
  return `Up to ${fmt(salaryMax as number)}`;
}

export function formatJobDate(isoOrDate: string): string {
  if (!isoOrDate) return '—';
  const normalized = isoOrDate.length === 10 ? `${isoOrDate}T00:00:00` : isoOrDate;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return isoOrDate;
  return dt.toLocaleDateString('en-GH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildJobPath(jobSlug: string): string {
  return `/${encodeURIComponent(jobSlug)}/job`;
}

export function buildPublicUrl(path: string): string {
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`;
}

export function buildWhatsAppJobShareUrl(params: {
  schoolName: string;
  jobTitle: string;
  location: string;
  deadline: string;
  jobUrl: string;
  isClosed: boolean;
}): string {
  const statusLine = params.isClosed
    ? 'Status: Closed'
    : `Deadline: ${formatJobDate(params.deadline)}`;
  const text = [
    `Job Vacancy: ${params.jobTitle}`,
    `School: ${params.schoolName}`,
    `Location: ${params.location}`,
    statusLine,
    '',
    `View details and apply online:`,
    params.jobUrl,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildWhatsAppSchoolJobsShareUrl(schoolName: string, url: string): string {
  const text = `View all current teaching and non-teaching job vacancies at ${schoolName}:\n${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export const MAX_CV_SIZE_BYTES = 2 * 1024 * 1024;

export function readPdfAsDataUrl(file: File): Promise<{ dataUrl: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    const lowerName = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
    if (!isPdf) {
      reject(new Error('Only PDF files (.pdf) are allowed for CV upload.'));
      return;
    }
    if (file.size > MAX_CV_SIZE_BYTES) {
      reject(new Error('CV PDF must be 2 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:application/pdf;base64,')) {
        resolve({ dataUrl: reader.result, fileName: file.name });
      } else if (typeof reader.result === 'string' && reader.result.includes(',')) {
        const base64 = reader.result.split(',')[1];
        resolve({ dataUrl: `data:application/pdf;base64,${base64}`, fileName: file.name });
      } else {
        reject(new Error('Unable to read PDF file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read PDF file.'));
    reader.readAsDataURL(file);
  });
}

export function splitRequirementLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\s]+/, '').trim())
    .filter(Boolean);
}

export function updateClientMetaTags(meta: {
  title: string;
  description: string;
  image?: string;
}): void {
  if (typeof document === 'undefined') return;
  document.title = meta.title;
  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };
  setMeta('meta[name="description"]', 'name', 'description', meta.description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', meta.title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
  if (meta.image) {
    setMeta('meta[property="og:image"]', 'property', 'og:image', meta.image);
  }
}
