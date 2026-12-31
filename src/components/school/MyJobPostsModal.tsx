import { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import {
  deleteSchoolJob,
  downloadSchoolApplicantCv,
  fetchSchoolJobApplications,
  fetchSchoolJobs,
  updateSchoolJob,
  updateSchoolJobApplicationStatus,
} from '../../lib/api';
import {
  APPLICATION_STATUS_META,
  JOB_STATUS_META,
  buildJobPath,
  buildPublicUrl,
  copyTextToClipboard,
  formatBytes,
  formatJobDate,
  formatSalaryRange,
} from '../../lib/jobs';
import type { JobApplicationRecord, JobRecord } from '../../types/auth';
import { ModalShell } from './ModalShell';
import { PRIMARY_BTN_CLS, SECONDARY_BTN_CLS } from './constants';

interface MyJobPostsModalProps {
  open: boolean;
  token: string;
  refreshKey?: number;
  onCreateNew: () => void;
  onEditJob: (job: JobRecord) => void;
  onClose: () => void;
}

type ModalTab = 'posts' | 'applications';

export function MyJobPostsModal({
  open,
  token,
  refreshKey = 0,
  onCreateNew,
  onEditJob,
  onClose,
}: MyJobPostsModalProps) {
  const [tab, setTab] = useState<ModalTab>('posts');
  const [schoolSlug, setSchoolSlug] = useState('');
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [selectedJobFilter, setSelectedJobFilter] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [interviewPromptId, setInterviewPromptId] = useState<string | null>(null);
  const [interviewDateDraft, setInterviewDateDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const [jobsRes, appsList] = await Promise.all([
        fetchSchoolJobs(token),
        fetchSchoolJobApplications(token),
      ]);
      setSchoolSlug(jobsRes.schoolSlug);
      setJobs(jobsRes.jobs);
      setApplications(appsList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job posts.');
    } finally {
      setLoading(false);
    }
  }, [open, token]);

  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open, refreshKey, loadData]);

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    }
  };

  const handleCloseJob = async (job: JobRecord) => {
    setBusyId(job.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSchoolJob(token, job.id, { status: 'closed' });
      setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
      setNotice(`"${updated.title}" is now closed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to close job.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteJob = async (job: JobRecord) => {
    setBusyId(job.id);
    setError(null);
    setNotice(null);
    try {
      await deleteSchoolJob(token, job.id);
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
      setApplications((prev) => prev.filter((a) => a.jobId !== job.id));
      setConfirmDeleteId(null);
      setNotice(`"${job.title}" was deleted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete job.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSetAppStatus = async (
    appRec: JobApplicationRecord,
    status: 'interview' | 'hired' | 'rejected',
    interviewDate?: string | null,
  ) => {
    setBusyId(appRec.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSchoolJobApplicationStatus(
        token,
        appRec.id,
        status,
        interviewDate,
      );
      setApplications((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      if (status === 'interview') {
        setInterviewPromptId(null);
        setInterviewDateDraft('');
      }
      setNotice(
        status === 'interview' && updated.interviewDate
          ? `${updated.fullName} scheduled for interview on ${formatJobDate(updated.interviewDate)}.`
          : `${updated.fullName} marked as ${APPLICATION_STATUS_META[status].label}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update application status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadCv = async (appRec: JobApplicationRecord) => {
    setBusyId(`cv-${appRec.id}`);
    setError(null);
    try {
      await downloadSchoolApplicantCv(
        token,
        appRec.id,
        appRec.cvFileName || `${appRec.fullName}-CV.pdf`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download CV.');
    } finally {
      setBusyId(null);
    }
  };

  const visibleApps = selectedJobFilter
    ? applications.filter((a) => a.jobId === selectedJobFilter)
    : applications;

  const schoolJobsPath = schoolSlug ? `/schools/${encodeURIComponent(schoolSlug)}/jobs` : '';
  const schoolJobsUrl = schoolJobsPath ? buildPublicUrl(schoolJobsPath) : '';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      size="2xl"
      title="My Job Posts"
      subtitle="Manage vacancies and review applications forwarded by Super Admin."
    >
      <div className="space-y-5">
        {/* Top Action & Public School Jobs Page Link */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`inline-flex h-12 items-center gap-2 rounded-xl px-5 font-display text-base font-bold transition-colors sm:text-lg ${
                tab === 'posts'
                  ? 'bg-[#002060] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Briefcase className="h-5 w-5" aria-hidden="true" />
              <span>My Posts ({jobs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedJobFilter('');
                setTab('applications');
              }}
              className={`inline-flex h-12 items-center gap-2 rounded-xl px-5 font-display text-base font-bold transition-colors sm:text-lg ${
                tab === 'applications'
                  ? 'bg-[#002060] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Users className="h-5 w-5" aria-hidden="true" />
              <span>Applications ({applications.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={loadData} disabled={loading} className={SECONDARY_BTN_CLS}>
              <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            <button type="button" onClick={onCreateNew} className={PRIMARY_BTN_CLS}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>Post Job</span>
            </button>
          </div>
        </div>

        {schoolJobsUrl && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-5 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-wide text-[#002060] uppercase sm:text-base">
                Your Public Job Page Link
              </p>
              <p className="mt-0.5 truncate text-base font-medium text-slate-700 sm:text-lg">
                {schoolJobsUrl}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopy('school-page', schoolJobsUrl)}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#002060]/25 bg-white px-4 text-base font-bold text-[#002060] hover:bg-blue-50"
              >
                {copiedKey === 'school-page' ? (
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copiedKey === 'school-page' ? 'Copied' : 'Copy Link'}</span>
              </button>
              <a
                href={schoolJobsPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#002060] px-4 text-base font-bold text-white hover:bg-brand-blue"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span>Open Page</span>
              </a>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700 sm:text-lg"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-semibold text-emerald-800 sm:text-lg"
          >
            {notice}
          </div>
        )}

        {tab === 'posts' ? (
          loading && jobs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center text-lg text-slate-700">
              Loading your job posts...
            </div>
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <Briefcase className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-bold text-[#002060]">
                No job posts yet
              </p>
              <p className="mt-1 text-base text-slate-600 sm:text-lg">
                Create your first teaching or non-teaching vacancy to start receiving applications.
              </p>
              <button type="button" onClick={onCreateNew} className={`${PRIMARY_BTN_CLS} mt-5`}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                <span>Post Job</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {jobs.map((job) => {
                const statusMeta = JOB_STATUS_META[job.status];
                const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.hideSalary);
                const jobPath = buildJobPath(job.jobSlug);
                const jobUrl = buildPublicUrl(jobPath);
                const displayClosed = job.status === 'closed' || job.isExpired;

                return (
                  <article
                    key={job.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-display text-xl font-bold text-[#002060] sm:text-2xl">
                            {job.title}
                          </h3>
                          <span
                            className={`rounded-md border px-2.5 py-0.5 text-sm font-bold ${statusMeta.badgeClass}`}
                          >
                            {job.status === 'approved' && job.isExpired
                              ? 'Closed (Expired)'
                              : statusMeta.label}
                          </span>
                        </div>

                        <p className="text-base font-medium text-slate-700 sm:text-lg">
                          {job.staffType}
                          {job.subjectOrClass ? ` · ${job.subjectOrClass}` : ''} · {job.location}
                        </p>

                        <p className="text-base text-slate-600 sm:text-lg">
                          Qualification: <strong className="text-slate-800">{job.qualification}</strong> ·
                          Deadline:{' '}
                          <strong className={displayClosed ? 'text-red-700' : 'text-slate-800'}>
                            {formatJobDate(job.deadline)}
                          </strong>
                          {salary ? ` · ${salary}` : job.hideSalary ? ' · Salary hidden' : ''}
                        </p>

                        {job.status === 'rejected' && job.rejectionReason && (
                          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-base font-medium text-red-700">
                            Super Admin note: {job.rejectionReason}
                          </p>
                        )}

                        {job.status === 'approved' && (
                          <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2">
                            <p className="text-xs font-bold tracking-wide text-[#002060] uppercase">
                              Applicant Apply Link
                            </p>
                            <p className="mt-0.5 break-all text-sm font-medium text-slate-800 sm:text-base">
                              {jobUrl}
                            </p>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-4 pt-1 text-base font-semibold text-slate-600">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedJobFilter(job.id);
                              setTab('applications');
                            }}
                            className="text-[#002060] underline-offset-2 hover:underline"
                          >
                            Forwarded Applications: {job.forwardedCount}
                          </button>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {job.status === 'approved' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopy(job.id, jobUrl)}
                              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-base font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {copiedKey === job.id ? (
                                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                              ) : (
                                <Copy className="h-4 w-4" aria-hidden="true" />
                              )}
                              <span>{copiedKey === job.id ? 'Copied' : 'Copy Link'}</span>
                            </button>
                            <a
                              href={jobPath}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#002060]/30 bg-blue-50 px-3.5 text-base font-semibold text-[#002060] hover:bg-blue-100"
                            >
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                              <span>View</span>
                            </a>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => onEditJob(job)}
                          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-base font-semibold text-[#002060] hover:bg-slate-50"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          <span>Edit</span>
                        </button>

                        {job.status !== 'closed' && (
                          <button
                            type="button"
                            disabled={busyId === job.id}
                            onClick={() => handleCloseJob(job)}
                            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-slate-700 px-3.5 text-base font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            <Lock className="h-4 w-4" aria-hidden="true" />
                            <span>Close</span>
                          </button>
                        )}

                        {confirmDeleteId === job.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === job.id}
                              onClick={() => handleDeleteJob(job)}
                              className="inline-flex h-11 items-center rounded-xl bg-red-700 px-3.5 text-base font-bold text-white hover:bg-red-800 disabled:opacity-50"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex h-11 items-center rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-700 hover:bg-slate-50"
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
                            className="inline-flex h-11 items-center rounded-xl border border-red-200 bg-white px-3 text-base font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
          <div className="space-y-4">
            {jobs.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <label htmlFor="school-app-job-filter" className="text-base font-bold text-[#002060]">
                  Filter by Job:
                </label>
                <select
                  id="school-app-job-filter"
                  value={selectedJobFilter}
                  onChange={(e) => setSelectedJobFilter(e.target.value)}
                  className="h-11 rounded-lg border-2 border-slate-500 bg-white px-3 text-base font-medium text-slate-800 focus:border-[#002060] focus:outline-none"
                >
                  <option value="">All Jobs ({applications.length})</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({applications.filter((a) => a.jobId === j.id).length})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {visibleApps.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <Users className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
                <p className="mt-3 font-display text-xl font-bold text-[#002060]">
                  No forwarded applications yet
                </p>
                <p className="mt-1 text-base text-slate-600 sm:text-lg">
                  Applications appear here only after Super Admin reviews and forwards them to your school.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {visibleApps.map((appRec) => {
                  const statusMeta = APPLICATION_STATUS_META[appRec.status];
                  return (
                    <article
                      key={appRec.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
                    >
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="font-display text-xl font-bold text-[#002060] sm:text-2xl">
                              {appRec.fullName}
                            </h3>
                            <span
                              className={`rounded-md border px-2.5 py-0.5 text-sm font-bold ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>
                          <p className="text-base font-semibold text-slate-700 sm:text-lg">
                            Applied for: {appRec.jobTitle}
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
                            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-700 sm:text-lg">
                              <p className="text-sm font-bold tracking-wide text-slate-700 uppercase">
                                Cover Note
                              </p>
                              <p className="mt-1 whitespace-pre-line">{appRec.coverNote}</p>
                            </div>
                          )}
                          {appRec.status === 'interview' && appRec.interviewDate && (
                            <p className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-base font-bold text-amber-900">
                              <Calendar className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                              <span>Interview Date: {formatJobDate(appRec.interviewDate)}</span>
                            </p>
                          )}
                          <p className="text-sm text-slate-700">
                            Forwarded on {appRec.forwardedAt ? formatJobDate(appRec.forwardedAt) : '—'}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-col gap-2.5 sm:min-w-[230px]">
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

                          <div className="flex flex-col gap-1.5 border-t border-slate-200 pt-2">
                            <span className="text-sm font-bold tracking-wide text-slate-700 uppercase">
                              Update Status
                            </span>

                            {interviewPromptId === appRec.id ? (
                              <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
                                <label
                                  htmlFor={`interview-date-${appRec.id}`}
                                  className="block text-sm font-bold text-amber-900"
                                >
                                  Interview Date *
                                </label>
                                <input
                                  id={`interview-date-${appRec.id}`}
                                  type="date"
                                  value={interviewDateDraft}
                                  onChange={(e) => setInterviewDateDraft(e.target.value)}
                                  className="h-11 w-full rounded-lg border border-amber-300 bg-white px-3 text-base font-medium text-slate-900 focus:border-[#002060] focus:outline-none"
                                />
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyId === appRec.id || !interviewDateDraft}
                                    onClick={() =>
                                      handleSetAppStatus(appRec, 'interview', interviewDateDraft)
                                    }
                                    className="h-10 flex-1 rounded-lg bg-amber-500 px-3 text-sm font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                                  >
                                    Save Date
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInterviewPromptId(null);
                                      setInterviewDateDraft('');
                                    }}
                                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === appRec.id}
                                onClick={() => {
                                  setInterviewPromptId(appRec.id);
                                  setInterviewDateDraft(appRec.interviewDate || '');
                                }}
                                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-base font-bold text-white hover:bg-amber-600 disabled:opacity-45"
                              >
                                <Calendar className="h-4 w-4" aria-hidden="true" />
                                <span>
                                  {appRec.status === 'interview'
                                    ? appRec.interviewDate
                                      ? 'Change Interview Date'
                                      : 'Set Interview Date'
                                    : 'Interview'}
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busyId === appRec.id || appRec.status === 'hired'}
                              onClick={() => {
                                setInterviewPromptId(null);
                                handleSetAppStatus(appRec, 'hired', null);
                              }}
                              className="h-11 rounded-xl bg-emerald-600 px-4 text-base font-bold text-white hover:bg-emerald-700 disabled:opacity-45"
                            >
                              Hired
                            </button>
                            <button
                              type="button"
                              disabled={busyId === appRec.id || appRec.status === 'rejected'}
                              onClick={() => {
                                setInterviewPromptId(null);
                                handleSetAppStatus(appRec, 'rejected', null);
                              }}
                              className="h-11 rounded-xl bg-red-600 px-4 text-base font-bold text-white hover:bg-red-700 disabled:opacity-45"
                            >
                              Rejected
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
