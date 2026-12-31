import { Briefcase, LogIn } from 'lucide-react';
import { AdmohLogoMark } from '../AdmohLogoMark';

interface PublicJobsHeaderProps {
  onNavigateJobs: () => void;
  onOpenPortal: () => void;
}

export function PublicJobsHeader({
  onNavigateJobs,
  onOpenPortal,
}: PublicJobsHeaderProps) {
  return (
    <header className="dashboard-header sticky top-0 z-30 border-b-[3px] border-yellow-400 text-white">
      <div className="mx-auto flex h-[78px] w-full max-w-6xl items-center justify-between gap-3 px-4 sm:h-[88px] sm:px-6">
        <button
          type="button"
          onClick={onNavigateJobs}
          className="flex min-w-0 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-xs sm:h-12 sm:w-12">
            <AdmohLogoMark className="h-9 w-9 sm:h-10 sm:w-10" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
              Admoh Edu Consult
            </p>
            <p className="truncate text-xs font-semibold tracking-wide text-yellow-300 uppercase sm:text-sm">
              School Job Vacancies
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onNavigateJobs}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 font-display text-sm font-bold text-white transition-colors hover:bg-white/20 sm:h-11 sm:px-4 sm:text-base"
          >
            <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>All Jobs</span>
          </button>

          <button
            type="button"
            onClick={onOpenPortal}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-yellow-400 px-3 font-display text-sm font-bold text-[#002060] transition-colors hover:bg-yellow-500 sm:h-11 sm:px-4 sm:text-base"
          >
            <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">School Portal</span>
            <span className="sm:hidden">Portal</span>
          </button>
        </div>
      </div>
    </header>
  );
}
