import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  GraduationCap,
  MapPin,
  Share2,
  Wallet,
} from 'lucide-react';
import { fetchPublicJobDetail } from '../../lib/api';
import {
  buildJobPath,
  buildPublicUrl,
  buildWhatsAppJobShareUrl,
  copyTextToClipboard,
  formatJobDate,
  formatSalaryRange,
  splitRequirementLines,
  updateClientMetaTags,
} from '../../lib/jobs';
import type { PublicJobRecord, PublicSchoolJobsInfo } from '../../types/auth';
import { Footer } from '../Footer';
import { JobApplyModal } from './JobApplyModal';
import { PublicJobsHeader } from './PublicJobsHeader';

interface PublicJobDetailPageProps {
  jobSlug: string;
  onNavigateAllJobs: () => void;
  onOpenSchoolJobs: (schoolSlug: string) => void;
  onOpenPortal: () => void;
}

export function PublicJobDetailPage({
  jobSlug,
  onNavigateAllJobs,
  onOpenSchoolJobs,
  onOpenPortal,
}: PublicJobDetailPageProps) {
  const [job, setJob] = useState<PublicJobRecord | null>(null);
  const [school, setSchool] = useState<PublicSchoolJobsInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPublicJobDetail(jobSlug)
      .then((res) => {
        if (!active) return;
        setJob(res.job);
        setSchool(res.school);
        const salary = formatSalaryRange(
          res.job.salaryMin,
          res.job.salaryMax,
          res.job.hideSalary,
        );
        updateClientMetaTags({
          title: `${res.job.title} at ${res.school.schoolName} | Admoh Edu Consult`,
          description: `${res.school.schoolName} is hiring a ${res.job.title} in ${res.job.location}.${salary ? ` Salary: ${salary}.` : ''} ${res.job.isClosed ? 'Applications closed.' : `Deadline: ${res.job.deadline}. Apply online now.`}`,
          image: buildPublicUrl(
            `/api/public/schools/${encodeURIComponent(res.school.schoolSlug)}/og-image`,
          ),
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Job vacancy not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [jobSlug]);

  const jobUrl = buildPublicUrl(buildJobPath(jobSlug));

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(jobUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const salary = job ? formatSalaryRange(job.salaryMin, job.salaryMax, job.hideSalary) : null;
  const requirementItems = job ? splitRequirementLines(job.requirements) : [];

  return (
    <div className="dashboard-canvas flex min-h-screen flex-col text-slate-900">
      <PublicJobsHeader
        onNavigateJobs={onNavigateAllJobs}
        onOpenPortal={onOpenPortal}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onNavigateAllJobs}
            className="inline-flex items-center gap-2 text-base font-bold text-[#002060] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All job vacancies</span>
          </button>

          {school && (
            <button
              type="button"
              onClick={() => onOpenSchoolJobs(school.schoolSlug)}
              className="text-base font-bold text-[#002060] hover:underline"
            >
              More jobs at {school.schoolName}
            </button>
          )}
        </div>

        {loading ? (
          <div className="mt-6 h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : error || !job || !school ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-red-800">
              Vacancy Not Found
            </h1>
            <p className="mt-2 text-base text-red-700">
              {error || 'This vacancy may have been removed or is not yet approved.'}
            </p>
            <button
              type="button"
              onClick={onNavigateAllJobs}
              className="mt-5 inline-flex h-11 items-center rounded-xl bg-yellow-400 px-6 font-display text-base font-bold text-[#002060]"
            >
              Browse All Jobs
            </button>
          </div>
        ) : (
          <article className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Top Banner */}
            <div className="bg-[#002060] p-6 text-white sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onOpenSchoolJobs(school.schoolSlug)}
                  className="flex min-w-0 items-center gap-3.5 text-left group"
                >
                  {school.schoolLogoDataUrl ? (
                    <img
                      src={school.schoolLogoDataUrl}
                      alt={`${school.schoolName} logo`}
                      className="h-16 w-16 shrink-0 rounded-2xl bg-white object-contain p-1 sm:h-18 sm:w-18"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 font-display text-xl font-extrabold text-white"
                    >
                      {school.schoolName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold text-yellow-300 group-hover:underline sm:text-xl">
                      {school.schoolName}
                    </p>
                    <p className="text-sm text-blue-100 sm:text-base">{job.location}</p>
                  </div>
                </button>

                <span
                  className={`shrink-0 rounded-lg px-3.5 py-1 text-sm font-extrabold uppercase tracking-wide ${
                    job.isClosed
                      ? 'bg-red-500 text-white'
                      : 'bg-emerald-500 text-white'
                  }`}
                >
                  {job.isClosed ? 'Closed' : 'Now Hiring'}
                </span>
              </div>

              <h1 className="mt-5 font-display text-2xl font-extrabold leading-tight sm:text-4xl">
                {job.title}
              </h1>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={job.isClosed}
                  onClick={() => setApplyOpen(true)}
                  className="inline-flex h-12 items-center justify-center rounded-xl bg-yellow-400 px-7 font-display text-lg font-extrabold text-[#002060] shadow-sm transition-colors hover:bg-yellow-500 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:text-slate-100"
                >
                  {job.isClosed ? 'Applications Closed' : 'Apply Now'}
                </button>

                <a
                  href={buildWhatsAppJobShareUrl({
                    schoolName: school.schoolName,
                    jobTitle: job.title,
                    location: job.location,
                    deadline: job.deadline,
                    jobUrl,
                    isClosed: job.isClosed,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 font-display text-base font-bold text-white hover:bg-emerald-700"
                >
                  <Share2 className="h-5 w-5" aria-hidden="true" />
                  <span>WhatsApp Share</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 font-display text-base font-bold text-white hover:bg-white/20"
                >
                  {copied ? (
                    <Check className="h-5 w-5 text-yellow-300" aria-hidden="true" />
                  ) : (
                    <Copy className="h-5 w-5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>

            {job.isClosed && (
              <div
                role="status"
                className="border-b border-red-200 bg-red-50 px-6 py-3.5 text-base font-semibold text-red-800"
              >
                {job.isExpired
                  ? 'This job vacancy has passed its application deadline and is now closed.'
                  : 'This job vacancy has been closed and is no longer accepting applications.'}
              </div>
            )}

            {/* Quick Facts Grid (NO school phone or email shown) */}
            <div className="grid grid-cols-1 gap-4 border-b border-slate-200 bg-slate-50/70 p-6 sm:grid-cols-2 lg:grid-cols-3 sm:p-8">
              <div className="flex items-start gap-3">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold tracking-wide text-slate-700 uppercase">Location</p>
                  <p className="text-base font-bold text-slate-900 sm:text-lg">{job.location}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Briefcase className="mt-1 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                    Staff Type
                  </p>
                  <p className="text-base font-bold text-slate-900 sm:text-lg">
                    {job.staffType}
                    {job.subjectOrClass ? ` · ${job.subjectOrClass}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <GraduationCap className="mt-1 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                    Qualification
                  </p>
                  <p className="text-base font-bold text-slate-900 sm:text-lg">
                    {job.qualification}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="mt-1 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                    Experience
                  </p>
                  <p className="text-base font-bold text-slate-900 sm:text-lg">{job.experience}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Calendar className="mt-1 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                    Application Deadline
                  </p>
                  <p
                    className={`text-base font-bold sm:text-lg ${
                      job.isClosed ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatJobDate(job.deadline)}
                  </p>
                </div>
              </div>

              {salary && (
                <div className="flex items-start gap-3">
                  <Wallet className="mt-1 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                      Salary Range
                    </p>
                    <p className="text-base font-extrabold text-emerald-700 sm:text-lg">{salary}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Body */}
            <div className="space-y-8 p-6 sm:p-8">
              <section>
                <h2 className="font-display text-xl font-extrabold text-[#002060] sm:text-2xl">
                  Job Description
                </h2>
                <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-slate-700 sm:text-lg">
                  {job.description}
                </p>
              </section>

              <section>
                <h2 className="font-display text-xl font-extrabold text-[#002060] sm:text-2xl">
                  Requirements
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {requirementItems.map((line, i) => (
                    <li
                      key={`${i}-${line.slice(0, 12)}`}
                      className="flex items-start gap-2.5 text-base leading-relaxed text-slate-700 sm:text-lg"
                    >
                      <CheckCircle2
                        className="mt-1 h-5 w-5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Bottom CTA */}
              <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center sm:p-6">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#002060]">
                    {job.isClosed ? 'This vacancy is closed' : 'Interested in this position?'}
                  </h3>
                  <p className="mt-0.5 text-base text-slate-600">
                    {job.isClosed
                      ? 'Browse other open school vacancies on Admoh Edu Consult.'
                      : 'Submit your application online in minutes — no account required.'}
                  </p>
                </div>

                {job.isClosed ? (
                  <button
                    type="button"
                    onClick={onNavigateAllJobs}
                    className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl bg-[#002060] px-6 font-display text-base font-bold text-white hover:bg-brand-blue"
                  >
                    Browse Open Jobs
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setApplyOpen(true)}
                    className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl bg-yellow-400 px-7 font-display text-lg font-extrabold text-[#002060] hover:bg-yellow-500"
                  >
                    Apply Now
                  </button>
                )}
              </section>
            </div>
          </article>
        )}
      </main>

      {job && (
        <JobApplyModal
          open={applyOpen}
          job={job}
          onClose={() => setApplyOpen(false)}
        />
      )}

      <Footer compact />
    </div>
  );
}
