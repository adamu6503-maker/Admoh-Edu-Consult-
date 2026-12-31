import { useMemo, useState } from 'react';
import { Award, Ban, LockOpen, RefreshCw, Search } from 'lucide-react';
import { updateSchoolScoresAccess } from '../../lib/api';
import type { SchoolRecord } from '../../types/auth';

interface AdminScoreAccessSectionProps {
  token: string;
  schools: SchoolRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSchoolUpdated: (school: SchoolRecord) => Promise<void>;
  onOpenMockAccess: () => void;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

export function AdminScoreAccessSection({
  token,
  schools,
  loading,
  onRefresh,
  onSchoolUpdated,
  onOpenMockAccess,
  onError,
  onNotice,
}: AdminScoreAccessSectionProps) {
  const [query, setQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const counts = useMemo(() => {
    const sbaDisallowed = schools.filter((s) => s.sbaWithheld).length;
    const examsDisallowed = schools.filter((s) => s.examsWithheld).length;
    return {
      total: schools.length,
      sbaAllowed: schools.length - sbaDisallowed,
      sbaDisallowed,
      examsAllowed: schools.length - examsDisallowed,
      examsDisallowed,
    };
  }, [schools]);

  const filteredSchools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q),
    );
  }, [schools, query]);

  const handleToggle = async (school: SchoolRecord, type: 'sba' | 'exams') => {
    const current = type === 'sba' ? school.sbaWithheld : school.examsWithheld;
    const nextWithheld = !current;
    const label = type === 'sba' ? 'SBA' : 'Exams';
    const key = `${school.id}:${type}`;
    setBusyKey(key);
    onError(null);
    onNotice(null);
    try {
      const updated = await updateSchoolScoresAccess(token, school.id, type, nextWithheld);
      await onSchoolUpdated(updated);
      onNotice(
        nextWithheld
          ? `${label} score entry disallowed for ${updated.name}.`
          : `${label} score entry allowed for ${updated.name}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : `Unable to update ${label} score entry access.`);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="exec-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
            Score Entry
          </h1>
          <p className="mt-1 text-lg text-slate-600">
            Allow or block SBA and Exams entry per school.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenMockAccess}
            className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-[#002060]/25 bg-surface-mist px-4 text-lg font-semibold text-[#002060] transition-colors hover:border-[#002060]"
          >
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Mock Access</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] transition-colors hover:bg-surface-mist disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="flex items-baseline justify-between rounded-xl border-2 border-slate-200 px-4 py-3.5">
          <span className="text-base font-semibold text-slate-600 sm:text-lg">Schools</span>
          <span className="font-display text-2xl font-bold text-[#002060] tabular-nums">
            {counts.total}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-emerald-200 bg-emerald-50/40 px-4 py-3.5">
          <span className="text-base font-semibold text-emerald-800 sm:text-lg">SBA Open</span>
          <span className="font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {counts.sbaAllowed}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-red-200 bg-red-50/40 px-4 py-3.5">
          <span className="text-base font-semibold text-red-800 sm:text-lg">SBA Locked</span>
          <span className="font-display text-2xl font-bold text-red-700 tabular-nums">
            {counts.sbaDisallowed}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-emerald-200 bg-emerald-50/40 px-4 py-3.5">
          <span className="text-base font-semibold text-emerald-800 sm:text-lg">Exams Open</span>
          <span className="font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {counts.examsAllowed}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-red-200 bg-red-50/40 px-4 py-3.5">
          <span className="text-base font-semibold text-red-800 sm:text-lg">Exams Locked</span>
          <span className="font-display text-2xl font-bold text-red-700 tabular-nums">
            {counts.examsDisallowed}
          </span>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-base font-medium text-[#002060]">
        Mock Analyzer access is already controlled inside the <strong>Mock Analyzer</strong> menu item (with reason notes).
      </div>

      <div className="relative mt-5">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-600"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search school name, username, or location..."
          aria-label="Search schools for score entry control"
          className="block h-12 w-full rounded-xl border-2 border-slate-300 bg-white pr-4 pl-12 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
        />
      </div>

      {loading && schools.length === 0 ? (
        <p className="py-14 text-center text-base text-slate-700">Loading schools...</p>
      ) : filteredSchools.length === 0 ? (
        <p className="py-14 text-center text-base text-slate-700">
          {schools.length === 0
            ? 'No schools have registered yet.'
            : 'No schools match your search.'}
        </p>
      ) : (
        <div className="mt-6 divide-y divide-slate-200 border-t border-b border-slate-200">
          {filteredSchools.map((school) => {
            const sbaBusy = busyKey === `${school.id}:sba`;
            const examsBusy = busyKey === `${school.id}:exams`;
            return (
              <div
                key={school.id}
                className="flex flex-col justify-between gap-4 py-5 lg:flex-row lg:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-bold text-[#002060]">
                    {school.name}
                  </p>
                  <p className="mt-0.5 text-lg text-slate-600">
                    @{school.username} · {school.location} · SBA:{' '}
                    <span
                      className={
                        school.sbaWithheld
                          ? 'font-bold text-red-700'
                          : 'font-bold text-emerald-700'
                      }
                    >
                      {school.sbaWithheld ? 'Disallowed' : 'Allowed'}
                    </span>{' '}
                    · Exams:{' '}
                    <span
                      className={
                        school.examsWithheld
                          ? 'font-bold text-red-700'
                          : 'font-bold text-emerald-700'
                      }
                    >
                      {school.examsWithheld ? 'Disallowed' : 'Allowed'}
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={sbaBusy || examsBusy}
                    onClick={() => handleToggle(school, 'sba')}
                    className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-lg font-semibold text-white transition-colors disabled:opacity-60 ${
                      school.sbaWithheld
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    {school.sbaWithheld ? (
                      <>
                        <LockOpen className="h-4 w-4" aria-hidden="true" />
                        <span>Allow SBA</span>
                      </>
                    ) : (
                      <>
                        <Ban className="h-4 w-4" aria-hidden="true" />
                        <span>Disallow SBA</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={sbaBusy || examsBusy}
                    onClick={() => handleToggle(school, 'exams')}
                    className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-lg font-semibold text-white transition-colors disabled:opacity-60 ${
                      school.examsWithheld
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    {school.examsWithheld ? (
                      <>
                        <LockOpen className="h-4 w-4" aria-hidden="true" />
                        <span>Allow Exams</span>
                      </>
                    ) : (
                      <>
                        <Ban className="h-4 w-4" aria-hidden="true" />
                        <span>Disallow Exams</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
