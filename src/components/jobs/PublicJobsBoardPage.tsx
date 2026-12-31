import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  Calendar,
  MapPin,
  Search,
} from 'lucide-react';
import { fetchPublicJobs } from '../../lib/api';
import {
  formatJobDate,
  formatSalaryRange,
  updateClientMetaTags,
} from '../../lib/jobs';
import type { JobStaffType, PublicJobRecord } from '../../types/auth';
import { Footer } from '../Footer';
import { PublicJobsHeader } from './PublicJobsHeader';

interface PublicJobsBoardPageProps {
  onOpenJob: (jobSlug: string) => void;
  onOpenSchoolJobs: (schoolSlug: string) => void;
  onOpenPortal: () => void;
}

export function PublicJobsBoardPage({
  onOpenJob,
  onOpenSchoolJobs,
  onOpenPortal,
}: PublicJobsBoardPageProps) {
  const [jobs, setJobs] = useState<PublicJobRecord[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [staffTypeFilter, setStaffTypeFilter] = useState<'' | JobStaffType>('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPublicJobs({
        q: query,
        location: locationFilter,
        subject: subjectFilter,
        staffType: staffTypeFilter,
      });
      setJobs(res.jobs);
      setLocations(res.filters.locations);
      setSubjects(res.filters.subjects);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load job vacancies.');
    } finally {
      setLoading(false);
    }
  }, [query, locationFilter, subjectFilter, staffTypeFilter]);

  useEffect(() => {
    updateClientMetaTags({
      title: 'School Job Vacancies | Admoh Edu Consult',
      description:
        'Browse approved teaching and non-teaching job vacancies across registered schools. Apply online directly with no account required.',
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadJobs();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadJobs]);

  const clearFilters = () => {
    setQuery('');
    setLocationFilter('');
    setSubjectFilter('');
    setStaffTypeFilter('');
  };

  return (
    <div className="dashboard-canvas flex min-h-screen flex-col text-slate-900">
      <PublicJobsHeader
        onNavigateJobs={clearFilters}
        onOpenPortal={onOpenPortal}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-7 pb-24 sm:px-6 sm:pt-10">
        {/* Hero Search Card */}
        <section className="rounded-2xl bg-[#002060] p-6 text-white shadow-lg sm:p-8">
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Find Teaching &amp; School Jobs
          </h1>
          <p className="mt-2 max-w-2xl text-base text-blue-100 sm:text-lg">
            Browse verified vacancies from schools across the platform. Apply directly online — no account needed.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search
                className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-600"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, school, subject..."
                aria-label="Search job vacancies"
                className="h-12 w-full rounded-xl bg-white pr-4 pl-12 text-base font-medium text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
              />
            </div>

            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              aria-label="Filter by location"
              className="h-12 rounded-xl bg-white px-3 text-base font-medium text-slate-900 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            >
              <option value="">All Locations</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <select
              value={staffTypeFilter}
              onChange={(e) => setStaffTypeFilter(e.target.value as '' | JobStaffType)}
              aria-label="Filter by staff type"
              className="h-12 rounded-xl bg-white px-3 text-base font-medium text-slate-900 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            >
              <option value="">All Staff Types</option>
              <option value="Teaching">Teaching</option>
              <option value="Non-Teaching">Non-Teaching</option>
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject or class"
              className="h-11 rounded-xl bg-white px-3 text-base font-medium text-slate-900 focus:ring-2 focus:ring-yellow-400 focus:outline-none sm:min-w-[240px]"
            >
              <option value="">All Subjects / Classes</option>
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>

            {(query || locationFilter || subjectFilter || staffTypeFilter) && (
              <button
                type="button"
                onClick={clearFilters}
                className="h-11 rounded-xl border border-white/30 px-4 text-base font-semibold text-yellow-300 hover:bg-white/10"
              >
                Clear filters
              </button>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center justify-between">
          <p className="text-base font-bold text-[#002060] sm:text-lg">
            {loading ? 'Loading vacancies...' : `${jobs.length} vacanc${jobs.length === 1 ? 'y' : 'ies'} found`}
          </p>
        </div>

        {loading && jobs.length === 0 ? (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white/80"
              />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <Briefcase className="mx-auto h-12 w-12 text-slate-500" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-bold text-[#002060]">
              No matching vacancies right now
            </h2>
            <p className="mt-1 text-base text-slate-600 sm:text-lg">
              Try adjusting your search or check back soon for newly approved school jobs.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {jobs.map((job) => {
              const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.hideSalary);
              return (
                <article
                  key={job.id}
                  className="exec-card flex flex-col justify-between rounded-2xl p-5 transition-shadow hover:shadow-md sm:p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenSchoolJobs(job.schoolSlug)}
                        className="flex min-w-0 items-center gap-3 text-left group"
                      >
                        {job.schoolLogoDataUrl ? (
                          <img
                            src={job.schoolLogoDataUrl}
                            alt={`${job.schoolName} logo`}
                            className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 font-display text-sm font-bold text-[#002060]"
                          >
                            {job.schoolName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <span className="truncate text-base font-bold text-slate-700 group-hover:text-[#002060] group-hover:underline">
                          {job.schoolName}
                        </span>
                      </button>

                      <span
                        className={`shrink-0 rounded-md border px-2.5 py-0.5 text-sm font-bold ${
                          job.isClosed
                            ? 'border-red-200 bg-red-100 text-red-700'
                            : 'border-emerald-200 bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {job.isClosed ? 'Closed' : 'Open'}
                      </span>
                    </div>

                    <h2 className="mt-4 font-display text-xl font-extrabold text-[#002060] sm:text-2xl">
                      <button
                        type="button"
                        onClick={() => onOpenJob(job.jobSlug)}
                        className="text-left hover:underline"
                      >
                        {job.title}
                      </button>
                    </h2>

                    <p className="mt-1 text-base font-semibold text-slate-600">
                      {job.staffType}
                      {job.subjectOrClass ? ` · ${job.subjectOrClass}` : ''}
                    </p>

                    <div className="mt-3 space-y-1.5 text-base text-slate-700">
                      <p className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-[#002060]" aria-hidden="true" />
                        <span>{job.location}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 shrink-0 text-[#002060]" aria-hidden="true" />
                        <span>
                          Deadline:{' '}
                          <strong className={job.isClosed ? 'text-red-700' : 'text-slate-900'}>
                            {formatJobDate(job.deadline)}
                          </strong>
                        </span>
                      </p>
                      {salary && (
                        <p className="font-bold text-emerald-700">{salary}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
                    <span className="truncate text-sm font-medium text-slate-700 sm:text-base">
                      {job.qualification}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenJob(job.jobSlug)}
                      className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-yellow-400 px-4 font-display text-base font-bold text-[#002060] hover:bg-yellow-500"
                    >
                      <span>{job.isClosed ? 'View Details' : 'View & Apply'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Footer compact />
    </div>
  );
}
