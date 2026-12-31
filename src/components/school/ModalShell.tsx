import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalShellProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  size?: 'md' | 'lg' | 'xl' | '2xl';
  children: ReactNode;
}

const SIZE_MAP: Record<NonNullable<ModalShellProps['size']>, string> = {
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
  '2xl': 'max-w-6xl',
};

export function ModalShell({
  open,
  title,
  subtitle,
  onClose,
  size = 'xl',
  children,
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#02122e]/70 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[92vh] w-full ${SIZE_MAP[size]} flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_24px_64px_-20px_rgba(2,18,46,0.45)]`}
      >
        <div className="dashboard-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 text-white sm:px-7 sm:py-5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-xl font-bold tracking-tight sm:text-2xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-sm text-blue-100/90 sm:text-base">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="dashboard-canvas flex-1 overflow-y-auto p-5 sm:p-7">
          {children}
        </div>
      </div>
    </div>
  );
}
