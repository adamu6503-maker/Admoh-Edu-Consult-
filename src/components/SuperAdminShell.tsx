import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  Ban,
  Briefcase,
  Building2,
  Camera,
  Check,
  ClipboardCheck,
  DatabaseBackup,
  Eye,
  FileLock2,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Lock,
  LockOpen,
  LogOut,
  Megaphone,
  Menu,
  PauseCircle,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  cleanAdminData,
  deleteSchool,
  fetchAdminJobCounts,
  fetchAdminOverview,
  fetchAdminSchoolDashboard,
  fetchAdminSchools,
  updateSchoolPassportAccess,
  updateSchoolReportsAccess,
  updateSchoolStatus,
} from '../lib/api';
import type { CleanScope } from '../lib/api';
import type {
  AdminOverviewData,
  JobPendingCounts,
  SchoolDashboardData,
  SchoolRecord,
  SchoolStatus,
} from '../types/auth';
import { SchoolProfileDashboard } from './SchoolProfileDashboard';
import { AdminMockAccessSection } from './admin/AdminMockAccessSection';
import { AdminInformationSection } from './admin/AdminInformationSection';
import { AdminBackupSection } from './admin/AdminBackupSection';
import { AdminCleanSection } from './admin/AdminCleanSection';
import { AdminScoreAccessSection } from './admin/AdminScoreAccessSection';
import { AdminCredentialsSection } from './admin/AdminCredentialsSection';
import { AdminJobPostsSection } from './admin/AdminJobPostsSection';
import { AdminJobApplicationsSection } from './admin/AdminJobApplicationsSection';
import { AdminBehaviorsSection } from './admin/AdminBehaviorsSection';
import { Footer } from './Footer';

interface SuperAdminShellProps {
  token: string;
  onSignOut: () => void;
}

type AdminSection =
  | 'overview'
  | 'schools'
  | 'credentials'
  | 'reports'
  | 'passport'
  | 'score-access'
  | 'mock-access'
  | 'jobs'
  | 'job-applications'
  | 'behaviors'
  | 'information'
  | 'backup'
  | 'clean';
type StatusFilter = 'all' | SchoolStatus;

const NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  icon: typeof Building2;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'schools', label: 'Registered schools', icon: Building2 },
  { id: 'jobs', label: 'Job Posts', icon: Briefcase },
  { id: 'job-applications', label: 'Job Applications', icon: FileText },
  { id: 'behaviors', label: 'Behaviors', icon: Sparkles },
  { id: 'credentials', label: 'Credentials', icon: KeyRound },
  { id: 'reports', label: 'Reports', icon: FileLock2 },
  { id: 'passport', label: 'Passport', icon: Camera },
  { id: 'score-access', label: 'Score Entry', icon: ClipboardCheck },
  { id: 'mock-access', label: 'Mock Analyzer', icon: Award },
  { id: 'backup', label: 'Backup', icon: DatabaseBackup },
  { id: 'clean', label: 'Clean', icon: Trash2 },
];

const STATUS_META: Record<SchoolStatus, { label: string; className: string }> = {
  approved: { label: 'Approved', className: 'text-emerald-700' },
  pending: { label: 'Pending Approval', className: 'text-amber-700' },
  rejected: { label: 'Rejected', className: 'text-red-700' },
  withheld: { label: 'Withheld', className: 'text-slate-700' },
};

const BOYS_COLOR = '#1d4ed8';
const GIRLS_COLOR = '#db2777';
const LOCATION_COLORS = [
  '#002060',
  '#1d4ed8',
  '#059669',
  '#d98a1c',
  '#9333ea',
  '#0284c7',
  '#dc2626',
  '#475569',
];

export function SuperAdminShell({ token, onSignOut }: SuperAdminShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [viewedSchool, setViewedSchool] = useState<SchoolDashboardData | null>(null);
  const [viewingLoadingId, setViewingLoadingId] = useState<string | null>(null);

  const [schools, setSchools] = useState<SchoolRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [confirmCleanScope, setConfirmCleanScope] = useState<CleanScope | null>(null);
  const [cleanBusy, setCleanBusy] = useState<CleanScope | null>(null);

  const [jobCounts, setJobCounts] = useState<JobPendingCounts>({
    pendingJobs: 0,
    newApplications: 0,
  });
  const [selectedJobForApps, setSelectedJobForApps] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [overviewData, schoolList, jCounts] = await Promise.all([
        fetchAdminOverview(token),
        fetchAdminSchools(token),
        fetchAdminJobCounts(token).catch(() => ({ pendingJobs: 0, newApplications: 0 })),
      ]);
      setOverview(overviewData);
      setSchools(schoolList);
      setJobCounts(jCounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const counts = useMemo(() => {
    return {
      total: schools.length,
      approved: schools.filter((s) => s.status === 'approved').length,
      pending: schools.filter((s) => s.status === 'pending').length,
      rejected: schools.filter((s) => s.status === 'rejected').length,
      withheld: schools.filter((s) => s.status === 'withheld').length,
      reportsWithheld: schools.filter((s) => s.reportsWithheld).length,
      reportsAllowed: schools.filter((s) => !s.reportsWithheld).length,
      passportBlocked: schools.filter((s) => s.passportBlocked).length,
      passportAllowed: schools.filter((s) => !s.passportBlocked).length,
    };
  }, [schools]);

  const filteredSchools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schools.filter((school) => {
      if (activeSection === 'schools' && statusFilter !== 'all' && school.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        school.name.toLowerCase().includes(q) ||
        school.username.toLowerCase().includes(q) ||
        school.location.toLowerCase().includes(q) ||
        school.headteacherName.toLowerCase().includes(q) ||
        school.email.toLowerCase().includes(q) ||
        school.phone.toLowerCase().includes(q)
      );
    });
  }, [schools, activeSection, statusFilter, query]);

  const handleViewSchool = async (schoolId: string) => {
    setViewingLoadingId(schoolId);
    setError(null);
    try {
      const data = await fetchAdminSchoolDashboard(token, schoolId);
      setViewedSchool(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open school profile.');
    } finally {
      setViewingLoadingId(null);
    }
  };

  const handleSetStatus = async (school: SchoolRecord, status: SchoolStatus) => {
    setBusyId(school.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSchoolStatus(token, school.id, status);
      setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      const overviewData = await fetchAdminOverview(token);
      setOverview(overviewData);
      setNotice(`${updated.name} is now marked as ${STATUS_META[status].label}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update school status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleReports = async (school: SchoolRecord) => {
    const nextWithheld = !school.reportsWithheld;
    setBusyId(school.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSchoolReportsAccess(token, school.id, nextWithheld);
      setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      const overviewData = await fetchAdminOverview(token);
      setOverview(overviewData);
      setNotice(
        nextWithheld
          ? `Reports withheld for ${updated.name} until payment is confirmed.`
          : `Reports released for ${updated.name}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update report access.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePassport = async (school: SchoolRecord) => {
    const nextBlocked = !school.passportBlocked;
    setBusyId(school.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSchoolPassportAccess(token, school.id, nextBlocked);
      setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      const overviewData = await fetchAdminOverview(token);
      setOverview(overviewData);
      setNotice(
        nextBlocked
          ? `Student passport picture uploads blocked for ${updated.name} to save storage space.`
          : `Student passport picture uploads allowed for ${updated.name}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update passport access.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (school: SchoolRecord) => {
    setBusyId(school.id);
    setError(null);
    setNotice(null);
    try {
      await deleteSchool(token, school.id);
      setSchools((prev) => prev.filter((s) => s.id !== school.id));
      const overviewData = await fetchAdminOverview(token);
      setOverview(overviewData);
      setConfirmDeleteId(null);
      setNotice(`${school.name} was removed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete school.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClean = async (scope: CleanScope) => {
    setCleanBusy(scope);
    setError(null);
    setNotice(null);
    try {
      const result = await cleanAdminData(token, scope);
      setConfirmCleanScope(null);
      await loadOverview();
      if (scope === 'sessions') {
        setNotice(`Signed out ${result.removedCount} active school session(s).`);
      } else if (scope === 'all') {
        setNotice(`Cleared all ${result.removedCount} registered school record(s).`);
      } else {
        setNotice(`Removed ${result.removedCount} ${scope} school record(s).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clean records.');
    } finally {
      setCleanBusy(null);
    }
  };

  const selectSection = (section: AdminSection) => {
    setError(null);
    setNotice(null);
    setQuery('');
    setConfirmDeleteId(null);
    setConfirmCleanScope(null);
    setViewedSchool(null);
    if (section !== 'job-applications') {
      setSelectedJobForApps('');
    }
    setActiveSection(section);
    setSidebarOpen(false);
  };

  const combinedGenderPie = overview
    ? [
        { name: 'Boys', value: overview.totals.totalBoys, color: BOYS_COLOR },
        { name: 'Girls', value: overview.totals.totalGirls, color: GIRLS_COLOR },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="dashboard-canvas relative flex min-h-screen flex-col overflow-x-hidden text-slate-900">
      <header className="dashboard-header fixed inset-x-0 top-0 z-30 text-white">
        <div className="flex h-[88px] w-full items-center justify-between gap-4 px-4 sm:h-[96px] sm:px-6 lg:px-8">
          <span className="font-display text-xl font-bold tracking-[-0.02em] text-white sm:text-2xl">
            Super Admin
          </span>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/25 px-3 font-display text-lg font-semibold text-yellow-400 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 sm:px-4 sm:text-xl"
            >
              <LogOut className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </button>

            <button
              type="button"
              onClick={() => selectSection('information')}
              aria-current={activeSection === 'information' ? 'page' : undefined}
              aria-label="Notice"
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-lg border px-3 font-display text-lg font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-4 sm:text-xl ${
                activeSection === 'information'
                  ? 'border-white/40 bg-white/20'
                  : 'border-white/25 bg-white/10 hover:bg-white/20'
              }`}
            >
              <Megaphone className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
              <span className="hidden sm:inline">Notice</span>
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={sidebarOpen}
              aria-controls="superadmin-sidebar"
              aria-label="Open menu"
              className="relative inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Menu className="h-8 w-8 sm:h-9 sm:w-9" />
              {jobCounts.pendingJobs + jobCounts.newApplications > 0 && (
                <span className="absolute top-2 right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-yellow-400 px-1 text-xs font-extrabold text-[#002060] ring-2 ring-[#002060]">
                  {jobCounts.pendingJobs + jobCounts.newApplications}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col pt-[91px] pb-[75px] sm:pt-[99px]">
        {viewedSchool ? (
          <SchoolProfileDashboard
            data={viewedSchool}
            onBack={() => setViewedSchool(null)}
            backLabel="Back to Super Admin Overview"
          />
        ) : activeSection === 'overview' ? (
          <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-[-0.02em] text-[#002060] sm:text-3xl">
                  System Overview
                </h1>
                <p className="mt-1 text-lg text-slate-600">
                  Schools, students, and staff summary.
                </p>
              </div>

              <button
                type="button"
                onClick={loadOverview}
                disabled={loading}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700"
              >
                {error}
              </div>
            )}

            {loading && !overview ? (
              <div className="py-20 text-center text-base font-medium text-slate-700">
                Loading analytics overview...
              </div>
            ) : overview ? (
              <>
                {(jobCounts.pendingJobs > 0 || jobCounts.newApplications > 0) && (
                  <section
                    role="status"
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 shadow-xs sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3">
                      <Briefcase className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" aria-hidden="true" />
                      <div>
                        <p className="font-display text-lg font-bold text-[#002060] sm:text-xl">
                          Job Vacancy Action Required
                        </p>
                        <p className="text-base text-slate-700 sm:text-lg">
                          {jobCounts.pendingJobs} pending job post
                          {jobCounts.pendingJobs === 1 ? '' : 's'} and {jobCounts.newApplications}{' '}
                          new application{jobCounts.newApplications === 1 ? '' : 's'} waiting for review.
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {jobCounts.pendingJobs > 0 && (
                        <button
                          type="button"
                          onClick={() => selectSection('jobs')}
                          className="inline-flex h-11 items-center rounded-xl bg-yellow-400 px-4 text-base font-bold text-[#002060] hover:bg-yellow-500"
                        >
                          Review Jobs ({jobCounts.pendingJobs})
                        </button>
                      )}
                      {jobCounts.newApplications > 0 && (
                        <button
                          type="button"
                          onClick={() => selectSection('job-applications')}
                          className="inline-flex h-11 items-center rounded-xl bg-[#002060] px-4 text-base font-bold text-white hover:bg-brand-blue"
                        >
                          View Applications ({jobCounts.newApplications})
                        </button>
                      )}
                    </div>
                  </section>
                )}

                {/* 1. 5 Stat Cards */}
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="exec-card flex items-center justify-between rounded-2xl p-5">
                    <div>
                      <p className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                        Total Schools
                      </p>
                      <p className="mt-1.5 font-display text-3xl font-extrabold text-[#002060] tabular-nums">
                        {overview.totals.totalSchools}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#002060]/[0.08] text-[#002060]">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="exec-card flex items-center justify-between rounded-2xl p-5">
                    <div>
                      <p className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                        Total Students
                      </p>
                      <p className="mt-1.5 font-display text-3xl font-extrabold text-indigo-700 tabular-nums">
                        {overview.totals.totalStudents}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                      <GraduationCap className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="exec-card flex items-center justify-between rounded-2xl p-5">
                    <div>
                      <p className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                        Total Boys
                      </p>
                      <p className="mt-1.5 font-display text-3xl font-extrabold text-blue-700 tabular-nums">
                        {overview.totals.totalBoys}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                      <Users className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="exec-card flex items-center justify-between rounded-2xl p-5">
                    <div>
                      <p className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                        Total Girls
                      </p>
                      <p className="mt-1.5 font-display text-3xl font-extrabold text-pink-700 tabular-nums">
                        {overview.totals.totalGirls}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pink-50 text-pink-700">
                      <Users className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="exec-card flex items-center justify-between rounded-2xl p-5">
                    <div>
                      <p className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                        Total Staff
                      </p>
                      <p className="mt-1.5 font-display text-3xl font-extrabold text-emerald-700 tabular-nums">
                        {overview.totals.totalStaff}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Users className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>
                </section>

                {/* 2. Charts Section */}
                <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* Bar Graph: Students per School */}
                  <div className="exec-card rounded-2xl p-5 sm:p-6 lg:col-span-2">
                    <h2 className="font-display text-lg font-bold text-[#002060]">
                      Students per School
                    </h2>
                    <div className="mt-4 h-80 w-full">
                      {overview.totals.totalStudents === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-surface-mist/60 px-4 text-center">
                          <div className="mb-4 flex items-end gap-2">
                            <div className="h-10 w-6 rounded-t bg-slate-200" />
                            <div className="h-16 w-6 rounded-t bg-slate-200" />
                            <div className="h-12 w-6 rounded-t bg-slate-200" />
                          </div>
                          <p className="text-lg font-semibold text-slate-600">
                            No students added yet
                          </p>
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={overview.studentsPerSchool}
                            margin={{ top: 10, right: 16, left: -12, bottom: 24 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="name"
                              tick={{ fill: '#334155', fontSize: 14 }}
                              interval={0}
                              angle={-15}
                              textAnchor="end"
                              height={54}
                            />
                            <YAxis allowDecimals={false} tick={{ fill: '#334155', fontSize: 14 }} />
                            <Tooltip />
                            <Legend wrapperStyle={{ paddingTop: 10 }} />
                            <Bar dataKey="boys" name="Boys" fill={BOYS_COLOR} radius={[6, 6, 0, 0]} />
                            <Bar dataKey="girls" name="Girls" fill={GIRLS_COLOR} radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>

                  {/* Pie Chart: Boys vs Girls Combined */}
                  <div className="exec-card rounded-2xl p-5 sm:p-6">
                    <h2 className="font-display text-lg font-bold text-[#002060]">
                      Boys vs Girls (All Schools)
                    </h2>
                    <div className="mt-4 h-72 w-full">
                      {overview.totals.totalStudents === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-surface-mist/60 px-4 text-center">
                          <div className="mb-3 h-28 w-28 rounded-full border-[14px] border-slate-200" />
                          <p className="text-lg font-semibold text-slate-600">
                            No students added yet
                          </p>
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={combinedGenderPie}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              outerRadius={92}
                              label={({ name, percent }) =>
                                `${name}: ${Math.round((percent ?? 0) * 100)}%`
                              }
                            >
                              {combinedGenderPie.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value: unknown) => [`${String(value)} students`, '']}
                            />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>

                  {/* Pie Chart: Schools by Location/District */}
                  <div className="exec-card rounded-2xl p-5 sm:p-6">
                    <h2 className="font-display text-lg font-bold text-[#002060]">
                      Schools by Location / District
                    </h2>
                    <div className="mt-4 h-72 w-full">
                      {overview.schoolsByLocation.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-surface-mist/60 px-4 text-center">
                          <div className="mb-3 h-28 w-28 rounded-full border-[14px] border-slate-200" />
                          <p className="text-lg font-semibold text-slate-600">
                            No schools registered yet
                          </p>
                        </div>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={overview.schoolsByLocation}
                              dataKey="count"
                              nameKey="location"
                              cx="50%"
                              cy="50%"
                              outerRadius={92}
                              label={({ name, value }) => `${name} (${value})`}
                            >
                              {overview.schoolsByLocation.map((entry, idx) => (
                                <Cell
                                  key={entry.location}
                                  fill={LOCATION_COLORS[idx % LOCATION_COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value: unknown) => [`${String(value)} school(s)`, '']}
                            />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                  </div>
                </section>

                {/* 3. Schools Summary Table */}
                <section className="exec-card overflow-hidden rounded-2xl">
                  <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
                    <h2 className="font-display text-lg font-bold text-[#002060]">
                      Schools Directory
                    </h2>
                  </div>

                  {overview.schools.length === 0 ? (
                    <p className="px-6 py-12 text-center text-lg font-medium text-slate-700">
                      No schools have registered yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] border-collapse text-left text-lg">
                        <thead>
                          <tr className="bg-[#002060] text-white">
                            <th className="px-5 py-3.5 font-display font-semibold">School Name</th>
                            <th className="px-4 py-3.5 font-display font-semibold">Location</th>
                            <th className="px-4 py-3.5 text-right font-display font-semibold">Students</th>
                            <th className="px-4 py-3.5 text-right font-display font-semibold">Boys</th>
                            <th className="px-4 py-3.5 text-right font-display font-semibold">Girls</th>
                            <th className="px-4 py-3.5 text-right font-display font-semibold">Staff</th>
                            <th className="px-5 py-3.5 text-right font-display font-semibold">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {overview.schools.map((row) => (
                            <tr key={row.id} className="transition-colors hover:bg-surface-mist">
                              <td className="px-5 py-3.5 font-semibold text-slate-900">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span>{row.name}</span>
                                  {row.mockWithheld && (
                                    <span
                                      title={row.mockWithheldReason || 'Mock Analyzer withheld'}
                                      className="rounded-md bg-red-100 px-1.5 py-0.5 text-sm font-bold text-red-700"
                                    >
                                      Mock Withheld
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-slate-600">{row.location}</td>
                              <td className="px-4 py-3.5 text-right font-bold text-[#002060] tabular-nums">
                                {row.students}
                              </td>
                              <td className="px-4 py-3.5 text-right font-medium text-blue-700 tabular-nums">
                                {row.boys}
                              </td>
                              <td className="px-4 py-3.5 text-right font-medium text-pink-700 tabular-nums">
                                {row.girls}
                              </td>
                              <td className="px-4 py-3.5 text-right font-medium text-emerald-700 tabular-nums">
                                {row.staff}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <button
                                  type="button"
                                  disabled={viewingLoadingId === row.id}
                                  onClick={() => handleViewSchool(row.id)}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#002060] px-3.5 text-base font-semibold text-white transition-colors hover:bg-brand-blue disabled:opacity-60"
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{viewingLoadingId === row.id ? 'Loading...' : 'View'}</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            ) : null}
          </div>
        ) : (
          <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
            {error && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700"
              >
                {error}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800"
              >
                {notice}
              </div>
            )}

            {/* REGISTERED SCHOOLS */}
            {activeSection === 'schools' && (
              <section className="exec-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
                      Registered schools
                    </h1>
                    <p className="mt-1 text-lg text-slate-600">
                      Manage registered schools.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={loadOverview}
                    disabled={loading}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] transition-colors hover:bg-surface-mist disabled:opacity-60"
                  >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {(
                    [
                      ['all', 'All', counts.total],
                      ['pending', 'Pending', counts.pending],
                      ['approved', 'Approved', counts.approved],
                      ['rejected', 'Rejected', counts.rejected],
                      ['withheld', 'Withheld', counts.withheld],
                    ] as Array<[StatusFilter, string, number]>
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
                    placeholder="Search by school name, username, location, email, or phone..."
                    aria-label="Search registered schools"
                    className="block h-12 w-full rounded-xl border-2 border-slate-300 bg-white pr-4 pl-12 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
                  />
                </div>

                {loading && schools.length === 0 ? (
                  <p className="py-14 text-center text-base text-slate-700">Loading schools...</p>
                ) : filteredSchools.length === 0 ? (
                  <p className="py-14 text-center text-base text-slate-700">
                    {schools.length === 0
                      ? 'No schools have registered yet.'
                      : 'No schools match your current filter.'}
                  </p>
                ) : (
                  <div className="mt-6 divide-y divide-slate-200 border-t border-b border-slate-200">
                    {filteredSchools.map((school) => (
                      <div
                        key={school.id}
                        className="flex flex-col justify-between gap-4 py-6 lg:flex-row lg:items-center"
                      >
                        <div className="flex min-w-0 items-start gap-4">
                          {school.logoDataUrl ? (
                            <img
                              src={school.logoDataUrl}
                              alt={`${school.name} logo`}
                              className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5"
                            />
                          ) : (
                            <div
                              aria-hidden="true"
                              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-surface-mist font-display text-base font-bold text-[#002060]"
                            >
                              {school.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <p className="truncate font-display text-lg font-bold text-[#002060]">
                              {school.name}
                            </p>
                            <p className="text-lg text-slate-700">
                              <span className="font-semibold text-[#002060]">@{school.username}</span> ·{' '}
                              {school.location} · {school.headteacherName}
                            </p>
                            <p className="text-lg text-slate-700">
                              {school.email} · {school.phone}
                            </p>
                            <p className="text-base text-slate-700">
                              Motto: {school.motto} ·{' '}
                              <span className={`font-bold ${STATUS_META[school.status].className}`}>
                                {STATUS_META[school.status].label}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleViewSchool(school.id)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#002060] px-3.5 text-lg font-semibold text-white transition-colors hover:bg-brand-blue"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyId === school.id || school.status === 'approved'}
                            onClick={() => handleSetStatus(school, 'approved')}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-lg font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            <span>Approve</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyId === school.id || school.status === 'rejected'}
                            onClick={() => handleSetStatus(school, 'rejected')}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-lg font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <Ban className="h-4 w-4" aria-hidden="true" />
                            <span>Reject</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyId === school.id || school.status === 'withheld'}
                            onClick={() => handleSetStatus(school, 'withheld')}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-700 px-3.5 text-lg font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <PauseCircle className="h-4 w-4" aria-hidden="true" />
                            <span>Withhold</span>
                          </button>

                          {confirmDeleteId === school.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === school.id}
                                onClick={() => handleDelete(school)}
                                className="inline-flex h-10 items-center rounded-xl bg-red-700 px-3.5 text-lg font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex h-10 items-center rounded-xl border border-slate-300 bg-white px-3 text-lg font-medium text-slate-700 hover:bg-surface-mist"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === school.id}
                              onClick={() => setConfirmDeleteId(school.id)}
                              aria-label={`Delete ${school.name}`}
                              className="inline-flex h-10 items-center rounded-xl border-2 border-red-200 bg-white px-3 text-lg font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* REGISTERED SCHOOL LOGIN CREDENTIALS */}
            {activeSection === 'credentials' && (
              <AdminCredentialsSection
                token={token}
                schools={schools}
                loading={loading}
                onRefresh={loadOverview}
                onSchoolUpdated={(updated) =>
                  setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
                }
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* REPORTS */}
            {activeSection === 'reports' && (
              <section className="exec-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
                      Reports
                    </h1>
                    <p className="mt-1 text-lg text-slate-600">
                      Allow or withhold school reports.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={loadOverview}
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
                    <span className="text-lg font-semibold text-emerald-800">Reports Allowed</span>
                    <span className="font-display text-3xl font-bold text-emerald-700 tabular-nums">
                      {counts.reportsAllowed}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between rounded-xl border-2 border-red-200 bg-red-50/40 px-5 py-4">
                    <span className="text-lg font-semibold text-red-800">Reports Withheld</span>
                    <span className="font-display text-3xl font-bold text-red-700 tabular-nums">
                      {counts.reportsWithheld}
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
                    placeholder="Search school name or username..."
                    aria-label="Search schools for report control"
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
                    {filteredSchools.map((school) => (
                      <div
                        key={school.id}
                        className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-lg font-bold text-[#002060]">
                            {school.name}
                          </p>
                          <p className="mt-0.5 text-lg text-slate-600">
                            @{school.username} · {school.location} ·{' '}
                            <span
                              className={
                                school.reportsWithheld
                                  ? 'font-bold text-red-700'
                                  : 'font-bold text-emerald-700'
                              }
                            >
                              {school.reportsWithheld ? 'Withheld (Unpaid)' : 'Reports Allowed'}
                            </span>
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={busyId === school.id}
                          onClick={() => handleToggleReports(school)}
                          className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-5 text-lg font-semibold text-white transition-colors disabled:opacity-60 ${
                            school.reportsWithheld
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-red-600 hover:bg-red-700'
                          }`}
                        >
                          {school.reportsWithheld ? (
                            <>
                              <LockOpen className="h-4 w-4" aria-hidden="true" />
                              <span>Release Reports</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-4 w-4" aria-hidden="true" />
                              <span>Withhold Reports</span>
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* PASSPORT PICTURE CONTROL */}
            {activeSection === 'passport' && (
              <section className="exec-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
                      Passport
                    </h1>
                    <p className="mt-1 text-lg text-slate-600">
                      Allow or block student passport photos.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={loadOverview}
                    disabled={loading}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] transition-colors hover:bg-surface-mist disabled:opacity-60"
                  >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div className="flex items-baseline justify-between rounded-xl border-2 border-slate-200 px-5 py-4">
                    <span className="text-lg font-semibold text-slate-600">Total Schools</span>
                    <span className="font-display text-3xl font-bold text-[#002060] tabular-nums">
                      {counts.total}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between rounded-xl border-2 border-emerald-200 bg-emerald-50/40 px-5 py-4">
                    <span className="text-lg font-semibold text-emerald-800">Allowed</span>
                    <span className="font-display text-3xl font-bold text-emerald-700 tabular-nums">
                      {counts.passportAllowed}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between rounded-xl border-2 border-red-200 bg-red-50/40 px-5 py-4">
                    <span className="text-lg font-semibold text-red-800">Blocked</span>
                    <span className="font-display text-3xl font-bold text-red-700 tabular-nums">
                      {counts.passportBlocked}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between rounded-xl border-2 border-indigo-200 bg-indigo-50/40 px-5 py-4">
                    <span className="text-lg font-semibold text-indigo-800">Saved Photos</span>
                    <span className="font-display text-3xl font-bold text-indigo-700 tabular-nums">
                      {(overview?.schools ?? []).reduce(
                        (sum, row) => sum + (row.passportPhotosCount ?? 0),
                        0,
                      )}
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
                    placeholder="Search school name or username..."
                    aria-label="Search schools for passport picture control"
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
                      const ovRow = overview?.schools.find((o) => o.id === school.id);
                      const photoCount = ovRow?.passportPhotosCount ?? 0;
                      return (
                        <div
                          key={school.id}
                          className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-lg font-bold text-[#002060]">
                              {school.name}
                            </p>
                            <p className="mt-0.5 text-lg text-slate-600">
                              @{school.username} · {school.location} · {photoCount} saved photo{photoCount === 1 ? '' : 's'} ·{' '}
                              <span
                                className={
                                  school.passportBlocked
                                    ? 'font-bold text-red-700'
                                    : 'font-bold text-emerald-700'
                                }
                              >
                                {school.passportBlocked ? 'Blocked' : 'Allowed'}
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={busyId === school.id}
                            onClick={() => handleTogglePassport(school)}
                            className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-5 text-lg font-semibold text-white transition-colors disabled:opacity-60 ${
                              school.passportBlocked
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'bg-red-600 hover:bg-red-700'
                            }`}
                          >
                            {school.passportBlocked ? (
                              <>
                                <LockOpen className="h-4 w-4" aria-hidden="true" />
                                <span>Allow</span>
                              </>
                            ) : (
                              <>
                                <Ban className="h-4 w-4" aria-hidden="true" />
                                <span>Block</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* SCORE ENTRY ACCESS CONTROL (SBA & EXAMS) */}
            {activeSection === 'score-access' && (
              <AdminScoreAccessSection
                token={token}
                schools={schools}
                loading={loading}
                onRefresh={loadOverview}
                onSchoolUpdated={async (updated) => {
                  setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
                  try {
                    const overviewData = await fetchAdminOverview(token);
                    setOverview(overviewData);
                  } catch {
                    // keep updated school row
                  }
                }}
                onOpenMockAccess={() => selectSection('mock-access')}
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* MOCK ANALYZER ACCESS CONTROL */}
            {activeSection === 'mock-access' && (
              <AdminMockAccessSection
                token={token}
                schools={schools}
                loading={loading}
                onRefresh={loadOverview}
                onSchoolUpdated={async (updated) => {
                  setSchools((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
                  try {
                    const overviewData = await fetchAdminOverview(token);
                    setOverview(overviewData);
                  } catch {
                    // keep updated school row
                  }
                }}
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* JOB POSTS */}
            {activeSection === 'jobs' && (
              <AdminJobPostsSection
                token={token}
                onCountsChange={setJobCounts}
                onOpenApplications={(jobId) => {
                  setSelectedJobForApps(jobId);
                  setActiveSection('job-applications');
                  setError(null);
                  setNotice(null);
                }}
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* JOB APPLICATIONS */}
            {activeSection === 'job-applications' && (
              <AdminJobApplicationsSection
                token={token}
                schools={schools}
                initialJobId={selectedJobForApps}
                onCountsChange={setJobCounts}
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* BEHAVIORS (ATTITUDE, CONDUCT, INTEREST PRESETS) */}
            {activeSection === 'behaviors' && (
              <AdminBehaviorsSection
                token={token}
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* INFORMATION (DASHBOARD MESSAGES + WHATSAPP) */}
            {activeSection === 'information' && (
              <AdminInformationSection
                token={token}
                schools={schools}
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* BACKUP */}
            {activeSection === 'backup' && (
              <AdminBackupSection
                token={token}
                schools={schools}
                overviewSchools={overview?.schools ?? []}
                counts={counts}
                onRestored={loadOverview}
                onError={setError}
                onNotice={setNotice}
              />
            )}

            {/* CLEAN */}
            {activeSection === 'clean' && (
              <AdminCleanSection
                token={token}
                schools={schools}
                overviewSchools={overview?.schools ?? []}
                counts={counts}
                confirmCleanScope={confirmCleanScope}
                cleanBusy={cleanBusy}
                onSetConfirmScope={setConfirmCleanScope}
                onCleanScope={handleClean}
                onGoToBackup={() => selectSection('backup')}
                onCleaned={loadOverview}
                onError={setError}
                onNotice={setNotice}
              />
            )}
          </div>
        )}
      </main>

      <Footer compact />

      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setSidebarOpen(false)}
        className={`fixed inset-0 z-40 bg-black/35 transition-opacity duration-200 ${
          sidebarOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Right Slide-in Blue Sidebar */}
      <aside
        id="superadmin-sidebar"
        aria-label="Super Admin navigation"
        aria-hidden={!sidebarOpen}
        className={`fixed top-0 right-0 z-50 flex h-full w-72 max-w-[82vw] flex-col bg-[#002060] text-white shadow-2xl transition-transform duration-200 ease-out sm:w-80 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-[88px] items-center justify-start border-b border-white/15 px-4 sm:h-[96px] sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            tabIndex={sidebarOpen ? 0 : -1}
            className="inline-flex h-12 w-12 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ArrowRight className="h-7 w-7" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-4">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const badgeCount =
              id === 'jobs'
                ? jobCounts.pendingJobs
                : id === 'job-applications'
                  ? jobCounts.newApplications
                  : 0;
            return (
              <button
                key={id}
                type="button"
                tabIndex={sidebarOpen ? 0 : -1}
                onClick={() => selectSection(id)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-4 py-3.5 text-left font-display text-xl font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-2xl ${
                  activeSection === id && !viewedSchool ? 'bg-white/15' : ''
                }`}
              >
                <span className="flex min-w-0 items-center gap-3.5">
                  <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {badgeCount > 0 && (
                  <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-yellow-400 px-2 text-sm font-extrabold text-[#002060]">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/15 px-4 py-5">
          <button
            type="button"
            tabIndex={sidebarOpen ? 0 : -1}
            onClick={onSignOut}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-4 text-left font-display text-xl font-bold text-yellow-400 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 sm:text-2xl"
          >
            <LogOut className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
