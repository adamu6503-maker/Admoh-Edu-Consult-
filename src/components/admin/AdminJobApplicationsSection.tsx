import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  Download,
  RefreshCw,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  deleteAdminJobApplication,
  downloadAdminApplicantCv,
  fetchAdminJobApplications,
  updateAdminJobApplicationStatus,
} from '../../lib/api';
import {
  APPLICATION_STATUS_META,
  formatBytes,
  formatJobDate,
} from '../../lib/jobs';
import type {
  JobApplicationRecord,
  JobApplicationStatus,
  JobPendingCounts,
  SchoolRecord,
} from '../../types/auth';

interface AdminJobApplicationsSectionProps {
  token: string;
  schools: SchoolRecord[];
  initialJobId?: string;
  onCountsChange: (counts: JobPendingCounts) => void;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

type FilterStatus = 'all' | JobApplicationStatus;

export function AdminJobApplicationsSection({
  token,
  schools,
  initialJobId = '',
  onCountsChange,
  onError,
  onNotice,
}: AdminJobApplicationsSectionProps) {
  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [schoolFilter, setSchoolFilter] = useState('');
  const [jobFilter, setJobFilter] = useState(initialJobId);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setJobFilter(initialJobId);
  }, [initialJobId]);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    onError(null);
    try {
      const res = await fetchAdminJobApplications(token);
      setApplications(res.applications);
      onCountsChange(res.counts);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, [token, onCountsChange, onError]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const counts = useMemo(
    () => ({
      all: applications.length,
      new: applications.filter((a) => a.status === 'new').length,
      forwarded: applications.filter((a) => a.status === 'forwarded').length,
      interview: applications.filter((a) => a.status === 'interview').length,
      hired: applications.filter((a) => a.status === 'hired').length,
      rejected: applications.filter((a) => a.status === 'rejected').length,
    }),
    [applications],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (schoolFilter && a.schoolId !== schoolFilter) return false;
      if (jobFilter && a.jobId !== jobFilter) return false;
      if (!q) return true;
      return (
        a.fullName.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q) ||
        a.jobTitle.toLowerCase().includes(q) ||
        a.schoolName.toLowerCase().includes(q) ||
        a.specialization.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
      );
    });
  }, [applications, statusFilter, schoolFilter, jobFilter, query]);

  const handleSetStatus = async (
    appRec: JobApplicationRecord,
    status: JobApplicationStatus,
  ) => {
    setBusyId(appRec.id);
    onError(null);
    onNotice(null);
    try {
      const res = await updateAdminJobApplicationStatus(token, appRec.id, status);
      setApplications((prev) =>
        prev.map((a) => (a.id === res.application.id ? res.application : a)),
      );
      onCountsChange(res.counts);
      onNotice(
        status === 'forwarded'
          ? `${res.application.fullName}'s application was forwarded to ${res.application.schoolName}.`
          : `${res.application.fullName}'s application marked as ${APPLICATION_STATUS_META[status].label}.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update application status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (appRec: JobApplicationRecord) => {
    setBusyId(appRec.id);
    onError(null);
    onNotice(null);
    try {
      const res = await deleteAdminJobApplication(token, appRec.id);
      setApplications((prev) => prev.filter((a) => a.id !== appRec.id));
      onCountsChange(res.counts);
      setConfirmDeleteId(null);
      onNotice(`Deleted application from ${appRec.fullName}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete application.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadCv = async (appRec: JobApplicationRecord) => {
    setBusyId(`cv-${appRec.id}`);
    onError(null);
    try {
      await downloadAdminApplicantCv(
        token,
        appRec.id,
        appRec.cvFileName || `${appRec.fullName}-CV.pdf`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to download CV.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="exec-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
            Job Applications
          </h1>
          <p className="mt-1 text-lg text-slate-600">
            Review applicants and CVs across all schools. Schools only see applications after you forward them.
          </p>
        </div>

        <button
          type="button"
          onClick={loadApplications}
          disabled={loading}
          className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] transition-colors hover:bg-surface-mist disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-6">
        {(
          [
            ['all', 'All', counts.all],
            ['new', 'New', counts.new],
            ['forwarded', 'Forwarded', counts.forwarded],
            ['interview', 'Interview', counts.interview],
            ['hired', 'Hired', counts.hired],
            ['rejected', 'Rejected', counts.rejected],
          ] as Array<[FilterStatus, string, number]>
        ).map(([key, label, value]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={`flex items-baseline justify-between rounded-xl border-2 px-3.5 py-3 text-left transition-colors ${
              statusFilter === key
                ? 'border-[#002060] bg-surface-mist'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <span className="text-base font-semibold text-slate-600">{label}</span>
            <span className="font-display text-2xl font-bold text-[#002060] tabular-nums">
              {value}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-600"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search applicant name, phone, job title, school, or specialization..."
            aria-label="Search applications"
            className="block h-12 w-full rounded-xl border-2 border-slate-300 bg-white pr-4 pl-12 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-none"
          />
        </div>

        <select
          value={schoolFilter}
          onChange={(e) => {
            setSchoolFilter(e.target.value);
            setJobFilter('');
          }}
          aria-label="Filter by school"
          className="h-12 rounded-xl border-2 border-slate-300 bg-white px-3 text-base font-medium text-slate-800 focus:border-[#002060] focus:outline-none"
        >
          <option value="">All Schools</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {jobFilter && (
        <div className="mt-3 flex items-center gap-3 text-base text-slate-700">
          <span>Filtered to selected job post.</span>
          <button
            type="button"
            onClick={() => setJobFilter('')}
            className="font-bold text-[#002060] underline"
          >
            Clear job filter
          </button>
        </div>
      )}

      {loading && applications.length === 0 ? (
        <p className="py-14 text-center text-lg text-slate-700">Loading applications...</p>
      ) : filtered.length === 0 ? (
        <p className="py-14 text-center text-lg text-slate-700">
          {applications.length === 0
            ? 'No job applications have been submitted yet.'
            : 'No applications match your current filter.'}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {filtered.map((appRec) => {
            const statusMeta = APPLICATION_STATUS_META[appRec.status];
            return (
              <article
                key={appRec.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-xl font-bold text-[#002060]">
                        {appRec.fullName}
                      </h2>
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-sm font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      {appRec.forwardedAt && (
                        <span className="text-sm font-semibold text-indigo-700">
                          Forwarded {formatJobDate(appRec.forwardedAt)}
                        </span>
                      )}
                      {appRec.status === 'interview' && appRec.interviewDate && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-bold text-amber-900">
                          <Calendar className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                          Interview: {formatJobDate(appRec.interviewDate)}
                        </span>
                      )}
                    </div>

                    <p className="text-lg font-semibold text-slate-800">
                      {appRec.jobTitle}{' '}
                      <span className="font-medium text-slate-600">at {appRec.schoolName}</span>
                    </p>

                    <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 pt-1 text-base text-slate-700 sm:grid-cols-2 sm:text-lg">
                      <p>
                        <strong>Phone:</strong> {appRec.phone}
                      </p>
                      <p>
                        <strong>WhatsApp:</strong> {appRec.whatsapp}
                      </p>
                      {appRec.email && (
                        <p>
                          <strong>Email:</strong> {appRec.email}
                        </p>
                      )}
                      <p>
                        <strong>Gender:</strong> {appRec.gender}
                      </p>
                      <p>
                        <strong>Location:</strong> {appRec.location}
                      </p>
                      <p>
                        <strong>Specialization:</strong> {appRec.specialization}
                      </p>
                      <p>
                        <strong>Qualification:</strong> {appRec.highestQualification}
                      </p>
                      <p>
                        <strong>Experience:</strong> {appRec.yearsExperience}
                      </p>
                      {appRec.currentSchool && (
                        <p className="sm:col-span-2">
                          <strong>Current School:</strong> {appRec.currentSchool}
                        </p>
                      )}
                    </div>

                    {appRec.coverNote && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-700 sm:text-lg">
                        <p className="text-sm font-bold tracking-wide text-slate-700 uppercase">
                          Cover Note
                        </p>
                        <p className="mt-1 whitespace-pre-line">{appRec.coverNote}</p>
                      </div>
                    )}

                    <p className="text-sm text-slate-700">
                      Submitted on {formatJobDate(appRec.createdAt)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col gap-2 sm:min-w-[220px]">
                    {appRec.hasCv && (
                      <button
                        type="button"
                        disabled={busyId === `cv-${appRec.id}`}
                        onClick={() => handleDownloadCv(appRec)}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#002060]/30 bg-blue-50 px-4 text-base font-bold text-[#002060] hover:bg-blue-100 disabled:opacity-50"
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {busyId === `cv-${appRec.id}`
                            ? 'Downloading...'
                            : `Download CV (${formatBytes(appRec.cvSizeBytes)})`}
                        </span>
                      </button>
                    )}

                    {!appRec.forwardedAt && appRec.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === appRec.id}
                        onClick={() => handleSetStatus(appRec, 'forwarded')}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-yellow-400 px-4 text-base font-bold text-[#002060] hover:bg-yellow-500 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>Forward to School</span>
                      </button>
                    )}

                    {appRec.status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busyId === appRec.id}
                        onClick={() => handleSetStatus(appRec, 'rejected')}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-base font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <Ban className="h-4 w-4" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    )}

                    {confirmDeleteId === appRec.id ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === appRec.id}
                          onClick={() => handleDelete(appRec)}
                          className="h-10 flex-1 rounded-xl bg-red-700 px-3 text-base font-bold text-white hover:bg-red-800"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === appRec.id}
                        onClick={() => setConfirmDeleteId(appRec.id)}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-base font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
