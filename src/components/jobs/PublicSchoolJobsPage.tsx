import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Calendar,
  Check,
  Copy,
  MapPin,
  Share2,
} from 'lucide-react';
import { fetchPublicSchoolJobs } from '../../lib/api';
import {
  buildPublicUrl,
  buildWhatsAppSchoolJobsShareUrl,
  copyTextToClipboard,
  formatJobDate,
  formatSalaryRange,
  updateClientMetaTags,
} from '../../lib/jobs';
import type { PublicJobRecord, PublicSchoolJobsInfo } from '../../types/auth';
import { Footer } from '../Footer';
import { PublicJobsHeader } from './PublicJobsHeader';

interface PublicSchoolJobsPageProps {
  schoolSlug: string;
  onOpenJob: (jobSlug: string) => void;
  onNavigateAllJobs: () => void;
  onOpenPortal: () => void;
}

export function PublicSchoolJobsPage({
  schoolSlug,
  onOpenJob,
  onNavigateAllJobs,
  onOpenPortal,
}: PublicSchoolJobsPageProps) {
  const [school, setSchool] = useState<PublicSchoolJobsInfo | null>(null);
  const [jobs, setJobs] = useState<PublicJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPublicSchoolJobs(schoolSlug)
      .then((res) => {
        if (!active) return;
        setSchool(res.school);
        setJobs(res.jobs);
        updateClientMetaTags({
          title: `Jobs at ${res.school.schoolName} | Admoh Edu Consult`,
          description: `View approved teaching and non-teaching job vacancies at ${res.school.schoolName} (${res.school.location}). Apply online with no account needed.`,
          image: buildPublicUrl(
            `/api/public/schools/${encodeURIComponent(res.school.schoolSlug)}/og-image`,
          ),
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load school jobs.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [schoolSlug]);

  const pageUrl = buildPublicUrl(`/schools/${encodeURIComponent(schoolSlug)}/jobs`);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(pageUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="dashboard-canvas flex min-h-screen flex-col text-slate-900">
      <PublicJobsHeader
        onNavigateJobs={onNavigateAllJobs}
        onOpenPortal={onOpenPortal}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-8">
        <button
          type="button"
          onClick={onNavigateAllJobs}
          className="inline-flex items-center gap-2 text-base font-bold text-[#002060] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to all school jobs</span>
        </button>

        {loading ? (
          <div className="mt-6 h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : error || !school ? (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-red-800">
              School Job Page Not Found
            </h1>
            <p className="mt-2 text-base text-red-700">
              {error || 'This school page does not exist or is not yet published.'}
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
          <>
            <section className="mt-5 rounded-2xl bg-[#002060] p-6 text-white shadow-lg sm:p-8">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-4">
                  {school.schoolLogoDataUrl ? (
                    <img
                      src={school.schoolLogoDataUrl}
                      alt={`${school.schoolName} logo`}
                      className="h-18 w-18 shrink-0 rounded-2xl bg-white object-contain p-1.5 shadow-sm sm:h-20 sm:w-20"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-white/15 font-display text-2xl font-extrabold text-white sm:h-20 sm:w-20"
                    >
                      {school.schoolName.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                      {school.schoolName}
                    </h1>
                    {school.schoolMotto && (
                      <p className="mt-1 text-sm italic text-yellow-200 sm:text-base">
                        “{school.schoolMotto}”
                      </p>
                    )}
                    <p className="mt-1.5 flex items-center gap-1.5 text-base font-medium text-blue-100">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{school.location}</span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-base font-bold text-white hover:bg-white/20"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-yellow-300" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={buildWhatsAppSchoolJobsShareUrl(school.schoolName, pageUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-base font-bold text-white hover:bg-emerald-600"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            </section>

            <section className="mt-7">
              <h2 className="font-display text-2xl font-extrabold text-[#002060]">
                Open &amp; Recent Vacancies ({jobs.length})
              </h2>

              {jobs.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                  <Briefcase className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
                  <p className="mt-3 font-display text-xl font-bold text-[#002060]">
                    No active vacancies at the moment
                  </p>
                  <p className="mt-1 text-base text-slate-600">
                    Check back later or explore vacancies from other schools.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {jobs.map((job) => {
                    const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.hideSalary);
                    return (
                      <article
                        key={job.id}
                        className="exec-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:p-6"
                      >
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="font-display text-xl font-extrabold text-[#002060] sm:text-2xl">
                              <button
                                type="button"
                                onClick={() => onOpenJob(job.jobSlug)}
                                className="text-left hover:underline"
                              >
                                {job.title}
                              </button>
                            </h3>
                            <span
                              className={`rounded-md border px-2.5 py-0.5 text-sm font-bold ${
                                job.isClosed
                                  ? 'border-red-200 bg-red-100 text-red-700'
                                  : 'border-emerald-200 bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {job.isClosed ? 'Closed' : 'Open'}
                            </span>
                          </div>
                          <p className="text-base font-medium text-slate-700">
                            {job.staffType}
                            {job.subjectOrClass ? ` · ${job.subjectOrClass}` : ''} · {job.location}
                          </p>
                          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-slate-600">
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="h-4 w-4 text-[#002060]" aria-hidden="true" />
                              Deadline: <strong>{formatJobDate(job.deadline)}</strong>
                            </span>
                            {salary && <strong className="text-emerald-700">{salary}</strong>}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenJob(job.jobSlug)}
                          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-yellow-400 px-5 font-display text-base font-bold text-[#002060] hover:bg-yellow-500"
                        >
                          <span>{job.isClosed ? 'View Details' : 'Apply Now'}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <Footer compact />
    </div>
  );
}
