import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Edit3,
  Lock,
  LockOpen,
  RefreshCw,
  Search,
} from 'lucide-react';
import { updateSchoolMockAccess } from '../../lib/api';
import type { SchoolRecord } from '../../types/auth';

interface AdminMockAccessSectionProps {
  token: string;
  schools: SchoolRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSchoolUpdated: (updated: SchoolRecord) => void;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

const REASON_PRESETS = [
  'Pending Mock Analyzer payment.',
  'Mock subscription has expired. Please renew to restore access.',
  'Account under administrative review. Contact Admoh Edu Consult.',
];

export function AdminMockAccessSection({
  token,
  schools,
  loading,
  onRefresh,
  onSchoolUpdated,
  onError,
  onNotice,
}: AdminMockAccessSectionProps) {
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(null);
  const [reasonDraft, setReasonDraft] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const withheld = schools.filter((s) => s.mockWithheld).length;
    return {
      total: schools.length,
      allowed: schools.length - withheld,
      withheld,
    };
  }, [schools]);

  const filteredSchools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        (s.mockWithheldReason || '').toLowerCase().includes(q),
    );
  }, [schools, query]);

  const formatDate = (iso?: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const openWithholdEditor = (school: SchoolRecord) => {
    setEditingSchoolId(school.id);
    setReasonDraft(school.mockWithheldReason || '');
    setLocalError(null);
    onError(null);
    onNotice(null);
  };

  const handleConfirmWithhold = async (school: SchoolRecord) => {
    const trimmed = reasonDraft.trim();
    if (!trimmed) {
      setLocalError('Please enter a reason so the school admin understands why access is withheld.');
      return;
    }
    setBusyId(school.id);
    setLocalError(null);
    onError(null);
    onNotice(null);
    try {
      const updated = await updateSchoolMockAccess(token, school.id, true, trimmed);
      onSchoolUpdated(updated);
      setEditingSchoolId(null);
      setReasonDraft('');
      onNotice(`Mock Analyzer access withheld for ${updated.name}. Reason is now visible on their dashboard.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to withhold Mock Analyzer access.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAllowAccess = async (school: SchoolRecord) => {
    setBusyId(school.id);
    setLocalError(null);
    onError(null);
    onNotice(null);
    try {
      const updated = await updateSchoolMockAccess(token, school.id, false, '');
      onSchoolUpdated(updated);
      if (editingSchoolId === school.id) {
        setEditingSchoolId(null);
        setReasonDraft('');
      }
      onNotice(`Mock Analyzer access allowed for ${updated.name}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to allow Mock Analyzer access.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="exec-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <Award className="h-6 w-6 text-[#002060]" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
              Mock Analyzer Access
            </h1>
          </div>
          <p className="mt-1 text-lg text-slate-600">
            Allow or block Basic 9 Mock Analyzer per school.
          </p>
        </div>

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

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-baseline justify-between rounded-xl border-2 border-slate-200 px-5 py-4">
          <span className="text-lg font-semibold text-slate-600">Total Schools</span>
          <span className="font-display text-3xl font-bold text-[#002060] tabular-nums">
            {counts.total}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-emerald-200 bg-emerald-50/40 px-5 py-4">
          <span className="text-lg font-semibold text-emerald-800">Mock Allowed</span>
          <span className="font-display text-3xl font-bold text-emerald-700 tabular-nums">
            {counts.allowed}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-red-200 bg-red-50/40 px-5 py-4">
          <span className="text-lg font-semibold text-red-800">Mock Withheld</span>
          <span className="font-display text-3xl font-bold text-red-700 tabular-nums">
            {counts.withheld}
          </span>
        </div>
      </div>

      <div className="relative mt-6">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-600"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search school name, username, location, or withheld reason..."
          aria-label="Search schools for Mock Analyzer control"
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
            const isEditing = editingSchoolId === school.id;
            return (
              <div key={school.id} className="py-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-display text-lg font-bold text-[#002060]">
                        {school.name}
                      </p>
                      {school.mockWithheld ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2.5 py-0.5 text-base font-bold text-red-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Withheld
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2.5 py-0.5 text-base font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Allowed
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-lg text-slate-600">
                      @{school.username} · {school.location} · {school.phone}
                    </p>

                    {school.mockWithheld && school.mockWithheldReason && !isEditing && (
                      <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-lg text-red-800">
                        <p className="font-bold">Reason shown to school:</p>
                        <p className="mt-0.5">{school.mockWithheldReason}</p>
                        {school.mockAccessUpdatedAt && (
                          <p className="mt-1 text-base text-red-600">
                            Updated {formatDate(school.mockAccessUpdatedAt)}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {school.mockWithheld ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === school.id}
                            onClick={() => openWithholdEditor(school)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] transition-colors hover:bg-surface-mist disabled:opacity-60"
                          >
                            <Edit3 className="h-4 w-4" aria-hidden="true" />
                            <span>Edit Reason</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === school.id}
                            onClick={() => handleAllowAccess(school)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-lg font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <LockOpen className="h-4 w-4" aria-hidden="true" />
                            <span>Allow Access</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === school.id}
                          onClick={() => openWithholdEditor(school)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-lg font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
                        >
                          <Lock className="h-4 w-4" aria-hidden="true" />
                          <span>Withhold Access</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isEditing && (
                  <div className="mt-4 rounded-2xl border border-red-200 bg-red-50/50 p-4">
                    <label
                      htmlFor={`mock-reason-${school.id}`}
                      className="block text-lg font-bold text-[#002060]"
                    >
                      Reason for withholding Mock Analyzer ({school.name})
                    </label>
                    <p className="mt-0.5 text-base text-slate-600">
                      This reason will appear clearly on the school admin&apos;s dashboard and inside their Mock Analyzer.
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {REASON_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setReasonDraft(preset);
                            setLocalError(null);
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-base font-medium text-slate-700 hover:border-[#002060] hover:text-[#002060]"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>

                    <textarea
                      id={`mock-reason-${school.id}`}
                      rows={3}
                      maxLength={400}
                      value={reasonDraft}
                      onChange={(e) => {
                        setReasonDraft(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      placeholder="Write the reason why Mock Analyzer access is being withheld..."
                      className="mt-3 block w-full rounded-xl border-2 border-slate-500 bg-white px-3.5 py-2.5 text-lg text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
                    />

                    {localError && (
                      <p role="alert" className="mt-2 text-base font-semibold text-red-700">
                        {localError}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === school.id}
                        onClick={() => handleConfirmWithhold(school)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-lg font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                      >
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {busyId === school.id
                            ? 'Saving...'
                            : school.mockWithheld
                              ? 'Update Reason'
                              : 'Confirm Withhold'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === school.id}
                        onClick={() => {
                          setEditingSchoolId(null);
                          setReasonDraft('');
                          setLocalError(null);
                        }}
                        className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-4 text-lg font-semibold text-slate-700 hover:bg-surface-mist"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
