import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Lock,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  deleteAdminJob,
  fetchAdminJobs,
  updateAdminJob,
} from '../../lib/api';
import {
  JOB_STATUS_META,
  buildJobPath,
  buildPublicUrl,
  copyTextToClipboard,
  formatJobDate,
  formatSalaryRange,
} from '../../lib/jobs';
import type { JobPendingCounts, JobRecord, JobStatus } from '../../types/auth';
import { PostJobModal } from '../school/PostJobModal';

interface AdminJobPostsSectionProps {
  token: string;
  onCountsChange: (counts: JobPendingCounts) => void;
  onOpenApplications: (jobId: string) => void;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

type FilterStatus = 'all' | JobStatus;

export function AdminJobPostsSection({
  token,
  onCountsChange,
  onOpenApplications,
  onError,
  onNotice,
}: AdminJobPostsSectionProps) {
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editingJob, setEditingJob] = useState<JobRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    onError(null);
    try {
      const res = await fetchAdminJobs(token, 'all');
      setJobs(res.jobs);
      onCountsChange(res.counts);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load job posts.');
    } finally {
      setLoading(false);
    }
  }, [token, onCountsChange, onError]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const counts = useMemo(
    () => ({
      all: jobs.length,
      pending: jobs.filter((j) => j.status === 'pending').length,
      approved: jobs.filter((j) => j.status === 'approved').length,
      rejected: jobs.filter((j) => j.status === 'rejected').length,
      closed: jobs.filter((j) => j.status === 'closed').length,
    }),
    [jobs],
  );

  const filteredJobs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter !== 'all' && job.status !== statusFilter) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.schoolName.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.subjectOrClass.toLowerCase().includes(q) ||
        job.staffType.toLowerCase().includes(q)
      );
    });
  }, [jobs, statusFilter, query]);

  const handleStatusChange = async (
    job: JobRecord,
    status: JobStatus,
    rejectionReason = '',
  ) => {
    setBusyId(job.id);
    onError(null);
    onNotice(null);
    try {
      const res = await updateAdminJob(token, job.id, { status, rejectionReason });
      setJobs((prev) => prev.map((j) => (j.id === res.job.id ? res.job : j)));
      onCountsChange(res.counts);
      setRejectingId(null);
      setRejectReason('');
      onNotice(`"${res.job.title}" is now ${JOB_STATUS_META[status].label}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update job post.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (job: JobRecord) => {
    setBusyId(job.id);
    onError(null);
    onNotice(null);
    try {
      const res = await deleteAdminJob(token, job.id);
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
      onCountsChange(res.counts);
      setConfirmDeleteId(null);
      onNotice(`"${job.title}" was deleted.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete job post.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopy = async (id: string, url: string) => {
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    }
  };

  return (
    <section className="exec-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
            Job Posts
          </h1>
          <p className="mt-1 text-lg text-slate-600">
            Review, approve, reject, edit, or close school vacancies. Only approved jobs go public.
          </p>
        </div>

        <button
          type="button"
          onClick={loadJobs}
          disabled={loading}
          className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] transition-colors hover:bg-surface-mist disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(
          [
            ['all', 'All', counts.all],
            ['pending', 'Pending', counts.pending],
            ['approved', 'Approved', counts.approved],
            ['rejected', 'Rejected', counts.rejected],
            ['closed', 'Closed', counts.closed],
          ] as Array<[FilterStatus, string, number]>
        ).map(([key, label, value]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`flex items-baseline justify-between rounded-xl border-2 px-4 py-3 text-left transition-colors ${
              statusFilter === key
                ? 'border-[#002060] bg-surface-mist'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <span className="text-lg font-semibold text-slate-600">{label}</span>
            <span className="font-display text-2xl font-bold text-[#002060] tabular-nums">
              {value}
            </span>
          </button>
        ))}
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
          placeholder="Search by job title, school name, location, or subject..."
          aria-label="Search job posts"
          className="block h-12 w-full rounded-xl border-2 border-slate-300 bg-white pr-4 pl-12 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
        />
      </div>

      {loading && jobs.length === 0 ? (
        <p className="py-14 text-center text-lg text-slate-700">Loading job posts...</p>
      ) : filteredJobs.length === 0 ? (
        <p className="py-14 text-center text-lg text-slate-700">
          {jobs.length === 0
            ? 'No schools have posted any job vacancies yet.'
            : 'No job posts match your current filter.'}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {filteredJobs.map((job) => {
            const statusMeta = JOB_STATUS_META[job.status];
            const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.hideSalary);
            const jobPath = buildJobPath(job.jobSlug);
            const jobUrl = buildPublicUrl(jobPath);

            return (
              <article
                key={job.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="flex min-w-0 items-start gap-4">
                    {job.schoolLogoDataUrl ? (
                      <img
                        src={job.schoolLogoDataUrl}
                        alt={`${job.schoolName} logo`}
                        className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-surface-mist font-display text-base font-bold text-[#002060]"
                      >
                        {job.schoolName.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-xl font-bold text-[#002060]">
                          {job.title}
                        </h2>
                        <span
                          className={`rounded-md border px-2.5 py-0.5 text-sm font-bold ${statusMeta.badgeClass}`}
                        >
                          {job.status === 'approved' && job.isExpired
                            ? 'Approved (Expired)'
                            : statusMeta.label}
                        </span>
                      </div>

                      <p className="text-lg font-semibold text-slate-800">
                        {job.schoolName} · <span className="font-medium text-slate-600">{job.location}</span>
                      </p>

                      <p className="text-base text-slate-600 sm:text-lg">
                        {job.staffType}
                        {job.subjectOrClass ? ` · ${job.subjectOrClass}` : ''} · Qualification:{' '}
                        <strong className="text-slate-800">{job.qualification}</strong> · Experience:{' '}
                        <strong className="text-slate-800">{job.experience}</strong>
                      </p>

                      <p className="text-base text-slate-600 sm:text-lg">
                        Deadline: <strong>{formatJobDate(job.deadline)}</strong>
                        {salary ? ` · ${salary}` : job.hideSalary ? ' · Salary hidden' : ''}
                      </p>

                      {job.rejectionReason && (
                        <p className="text-base font-medium text-red-700">
                          Rejection reason: {job.rejectionReason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 pt-1 text-base font-semibold">
                        <button
                          type="button"
                          onClick={() => onOpenApplications(job.id)}
                          className="inline-flex items-center gap-1.5 text-[#002060] hover:underline"
                        >
                          <Users className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {job.applicationsCount} application{job.applicationsCount === 1 ? '' : 's'}
                            {job.newApplicationsCount ? ` (${job.newApplicationsCount} new)` : ''}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {job.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleStatusChange(job, 'approved')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-base font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                    )}

                    {job.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => {
                          setRejectingId(job.id);
                          setRejectReason(job.rejectionReason || '');
                        }}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-base font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <Ban className="h-4 w-4" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setEditingJob(job)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-base font-semibold text-[#002060] hover:bg-slate-50"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      <span>Edit</span>
                    </button>

                    {job.status !== 'closed' && (
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleStatusChange(job, 'closed')}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-700 px-3.5 text-base font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        <span>Close</span>
                      </button>
                    )}

                    {job.status === 'approved' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopy(job.id, jobUrl)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {copiedId === job.id ? (
                            <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>{copiedId === job.id ? 'Copied' : 'Copy Link'}</span>
                        </button>
                        <a
                          href={jobPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#002060] px-3.5 text-base font-semibold text-white hover:bg-brand-blue"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          <span>Open</span>
                        </a>
                      </>
                    )}

                    {confirmDeleteId === job.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === job.id}
                          onClick={() => handleDelete(job)}
                          className="inline-flex h-10 items-center rounded-xl bg-red-700 px-3 text-base font-bold text-white hover:bg-red-800"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => setConfirmDeleteId(job.id)}
                        aria-label={`Delete ${job.title}`}
                        className="inline-flex h-10 items-center rounded-xl border border-red-200 bg-white px-3 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {rejectingId === job.id && (
                  <div className="mt-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Optional rejection reason for the school..."
                      className="h-11 flex-1 rounded-lg border border-red-200 bg-white px-3 text-base text-slate-900 focus:border-red-500 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === job.id}
                        onClick={() => handleStatusChange(job, 'rejected', rejectReason)}
                        className="h-11 rounded-lg bg-red-600 px-4 text-base font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Confirm Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId(null);
                          setRejectReason('');
                        }}
                        className="h-11 rounded-lg border border-slate-300 bg-white px-4 text-base font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <PostJobModal
        open={Boolean(editingJob)}
        token={token}
        mode="admin"
        editingJob={editingJob}
        onSaved={(updated) => {
          setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
          setEditingJob(null);
          onNotice(`"${updated.title}" was updated.`);
        }}
        onClose={() => setEditingJob(null)}
      />
    </section>
  );
}
