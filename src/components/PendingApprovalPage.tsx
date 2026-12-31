interface PendingApprovalPageProps {
  schoolName?: string | null;
  onBackHome: () => void;
  onGoSignIn: () => void;
}

export function PendingApprovalPage({
  schoolName,
  onBackHome,
  onGoSignIn,
}: PendingApprovalPageProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 py-12 text-center">
      <div className="flex max-w-lg flex-col items-center">
        <div
          role="status"
          className="flex h-48 w-48 items-center justify-center rounded-full bg-red-600 p-6 text-center text-white shadow-lg sm:h-56 sm:w-56"
        >
          <span className="font-display text-2xl font-bold leading-tight sm:text-3xl">
            Pending Approval
          </span>
        </div>

        {schoolName && (
          <p className="mt-8 font-display text-lg font-semibold text-navy-ink">
            {schoolName}
          </p>
        )}

        <p className="mt-5 text-lg leading-relaxed text-slate-700 sm:text-xl">
          Contact admin for approval or come back later to access using your username
          and password used during registration.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex h-13 items-center justify-center rounded-xl border-2 border-slate-300 bg-white px-7 text-base font-semibold text-navy-ink transition-colors hover:bg-surface-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-ink"
          >
            Back to Home
          </button>

          <button
            type="button"
            onClick={onGoSignIn}
            className="inline-flex h-13 items-center justify-center rounded-xl bg-navy-ink px-7 text-base font-semibold text-white transition-colors hover:bg-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-ink"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
