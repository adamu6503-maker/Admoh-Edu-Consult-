import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  DatabaseBackup,
  Eraser,
  Trash2,
} from 'lucide-react';
import { cleanSchoolTermScores } from '../../lib/api';
import type { CleanScope } from '../../lib/api';
import type { AdminOverviewSchoolRow, SchoolRecord } from '../../types/auth';

interface AdminCleanSectionProps {
  token: string;
  schools: SchoolRecord[];
  overviewSchools: AdminOverviewSchoolRow[];
  counts: {
    total: number;
    rejected: number;
    pending: number;
  };
  confirmCleanScope: CleanScope | null;
  cleanBusy: CleanScope | null;
  onSetConfirmScope: (scope: CleanScope | null) => void;
  onCleanScope: (scope: CleanScope) => Promise<void>;
  onGoToBackup: () => void;
  onCleaned: () => Promise<void>;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

const TERM_OPTIONS = ['Term 1', 'Term 2', 'Term 3', 'All Terms'] as const;

export function AdminCleanSection({
  token,
  schools,
  overviewSchools,
  counts,
  confirmCleanScope,
  cleanBusy,
  onSetConfirmScope,
  onCleanScope,
  onGoToBackup,
  onCleaned,
  onError,
  onNotice,
}: AdminCleanSectionProps) {
  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [selectedTerm, setSelectedTerm] = useState<string>('Term 1');
  const [confirmTermClean, setConfirmTermClean] = useState(false);
  const [cleaningTerm, setCleaningTerm] = useState(false);

  useEffect(() => {
    if (!selectedSchoolId && schools.length > 0) {
      setSelectedSchoolId(schools[0].id);
      const ov = overviewSchools.find((o) => o.id === schools[0].id);
      if (ov?.currentTerm && TERM_OPTIONS.includes(ov.currentTerm as (typeof TERM_OPTIONS)[number])) {
        setSelectedTerm(ov.currentTerm);
      }
    } else if (selectedSchoolId && !schools.some((s) => s.id === selectedSchoolId)) {
      setSelectedSchoolId(schools[0]?.id ?? '');
    }
  }, [schools, overviewSchools, selectedSchoolId]);

  const selectedOverview = overviewSchools.find((o) => o.id === selectedSchoolId);
  const selectedSchool = schools.find((s) => s.id === selectedSchoolId);

  const matchingScoreCount = (() => {
    if (!selectedOverview) return 0;
    if (selectedTerm === 'All Terms') return selectedOverview.scoresCount ?? 0;
    return selectedOverview.scoresByTerm?.[selectedTerm] ?? 0;
  })();

  const handleCleanSchoolScores = async () => {
    if (!selectedSchoolId || !selectedTerm || cleaningTerm) return;
    setCleaningTerm(true);
    onError(null);
    onNotice(null);
    try {
      const res = await cleanSchoolTermScores(token, selectedSchoolId, selectedTerm);
      setConfirmTermClean(false);
      await onCleaned();
      onNotice(
        `Cleaned ${res.removedCount} SBA & Exams score record(s) for ${res.schoolName} (${res.term}). Students, staff, classes, subjects, fees, and other details remain untouched.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to clean term scores.');
    } finally {
      setCleaningTerm(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* 1. CLEAN SCHOOL TERM SCORES (SBA & EXAMS ONLY) */}
      <section className="exec-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <Eraser className="h-6 w-6 text-[#002060]" aria-hidden="true" />
              <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
                Clean Term Scores (SBA &amp; Exams)
              </h1>
            </div>
            <p className="mt-1 text-lg text-slate-600">
              Clear SBA and Exams marks for one school and term.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToBackup}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border-2 border-[#002060]/30 bg-surface-mist px-4 text-base font-bold text-[#002060] hover:border-[#002060]"
          >
            <DatabaseBackup className="h-4 w-4" aria-hidden="true" />
            <span>Export Backup First</span>
          </button>
        </div>

        {schools.length === 0 ? (
          <p className="py-10 text-center text-lg text-slate-700">
            No registered schools available yet.
          </p>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="clean-score-school"
                  className="block text-lg font-semibold text-slate-700"
                >
                  Select School
                </label>
                <select
                  id="clean-score-school"
                  value={selectedSchoolId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedSchoolId(nextId);
                    setConfirmTermClean(false);
                    const ov = overviewSchools.find((o) => o.id === nextId);
                    if (
                      ov?.currentTerm &&
                      TERM_OPTIONS.includes(ov.currentTerm as (typeof TERM_OPTIONS)[number])
                    ) {
                      setSelectedTerm(ov.currentTerm);
                    }
                  }}
                  className="mt-1.5 block h-11 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-lg font-medium text-slate-900 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
                >
                  {schools.map((s) => {
                    const ov = overviewSchools.find((o) => o.id === s.id);
                    return (
                      <option key={s.id} value={s.id}>
                        {s.name} ({ov?.scoresCount ?? 0} total score records)
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label
                  htmlFor="clean-score-term"
                  className="block text-lg font-semibold text-slate-700"
                >
                  Select Term
                </label>
                <select
                  id="clean-score-term"
                  value={selectedTerm}
                  onChange={(e) => {
                    setSelectedTerm(e.target.value);
                    setConfirmTermClean(false);
                  }}
                  className="mt-1.5 block h-11 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-lg font-medium text-slate-900 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
                >
                  {TERM_OPTIONS.map((term) => {
                    const cnt =
                      term === 'All Terms'
                        ? selectedOverview?.scoresCount ?? 0
                        : selectedOverview?.scoresByTerm?.[term] ?? 0;
                    return (
                      <option key={term} value={term}>
                        {term} ({cnt} score record{cnt === 1 ? '' : 's'})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-surface-mist/70 p-4 text-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#002060]">
                  Selected: {selectedSchool?.name} · {selectedTerm}
                </p>
                <span className="rounded-md bg-white px-2.5 py-1 text-base font-bold text-red-700 ring-1 ring-red-200">
                  {matchingScoreCount} SBA &amp; Exam score record{matchingScoreCount === 1 ? '' : 's'} will be cleaned
                </span>
              </div>
              <p className="mt-2 text-base text-slate-600">
                <strong>Kept safely:</strong> School profile, logo, password, classes, students, subjects, staff, fees, grading system, signature, dates, remarks, and Basic 9 Mock Analyzer data.
              </p>
            </div>

            {confirmTermClean ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <p className="flex items-center gap-2 text-base font-semibold text-red-800 sm:text-lg">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Confirm removing {matchingScoreCount} score record(s) for {selectedSchool?.name} ({selectedTerm})?
                  </span>
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={cleaningTerm}
                    onClick={handleCleanSchoolScores}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-lg font-bold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>{cleaningTerm ? 'Cleaning...' : 'Confirm Clean Scores'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={cleaningTerm}
                    onClick={() => setConfirmTermClean(false)}
                    className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-lg font-semibold text-slate-700 hover:bg-surface-mist"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  disabled={!selectedSchoolId || matchingScoreCount === 0}
                  onClick={() => setConfirmTermClean(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-600 px-6 font-display text-lg font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Eraser className="h-4 w-4" aria-hidden="true" />
                  <span>Clean {selectedTerm} Scores</span>
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. SYSTEM CLEAN OPTIONS */}
      <section className="exec-card rounded-2xl p-6 sm:p-8">
        <div className="border-b border-slate-200 pb-5">
          <h2 className="font-display text-xl font-bold text-[#002060]">
            System Maintenance Clean
          </h2>
          <p className="mt-1 text-lg text-slate-600">
            Clear old records or active sessions.
          </p>
        </div>

        <div className="mt-2 divide-y divide-slate-200">
          {(
            [
              {
                scope: 'rejected' as CleanScope,
                title: 'Clear Rejected Schools',
                desc: `Permanently remove all rejected school registrations (${counts.rejected}).`,
                btnLabel: 'Clear Rejected',
                danger: false,
              },
              {
                scope: 'pending' as CleanScope,
                title: 'Clear Pending Schools',
                desc: `Permanently remove all pending school registrations (${counts.pending}).`,
                btnLabel: 'Clear Pending',
                danger: false,
              },
              {
                scope: 'sessions' as CleanScope,
                title: 'Sign Out All Schools',
                desc: 'End all active school, staff, and mock portal login sessions immediately.',
                btnLabel: 'Reset Sessions',
                danger: false,
              },
              {
                scope: 'all' as CleanScope,
                title: 'Clear All School Data',
                desc: `Remove every registered school record (${counts.total}) and start fresh. Export a backup first!`,
                btnLabel: 'Clear All',
                danger: true,
              },
            ]
          ).map((item) => (
            <div
              key={item.scope}
              className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-[#002060]">
                  {item.title}
                </h3>
                <p className="mt-0.5 text-lg text-slate-600">{item.desc}</p>
              </div>

              {confirmCleanScope === item.scope ? (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={cleanBusy === item.scope}
                    onClick={() => onCleanScope(item.scope)}
                    className="inline-flex h-10 items-center rounded-xl bg-red-600 px-4 text-lg font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {cleanBusy === item.scope ? 'Cleaning...' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetConfirmScope(null)}
                    className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-lg font-medium text-slate-700 hover:bg-surface-mist"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onSetConfirmScope(item.scope)}
                  className={`inline-flex h-10 shrink-0 items-center justify-center rounded-xl px-5 text-lg font-semibold transition-colors ${
                    item.danger
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'border-2 border-slate-300 bg-white text-[#002060] hover:bg-surface-mist'
                  }`}
                >
                  {item.btnLabel}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
