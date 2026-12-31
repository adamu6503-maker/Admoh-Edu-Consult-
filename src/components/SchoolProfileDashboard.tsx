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
  ArrowLeft,
  Building2,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  Phone,
  Quote,
  UserCheck,
  Users,
} from 'lucide-react';
import type { SchoolDashboardData } from '../types/auth';

interface SchoolProfileDashboardProps {
  data: SchoolDashboardData;
  onBack?: () => void;
  backLabel?: string;
}

const BOYS_COLOR = '#1d4ed8';
const GIRLS_COLOR = '#db2777';
const TEACHING_COLOR = '#002060';
const NON_TEACHING_COLOR = '#d98a1c';
const MALE_STAFF_COLOR = '#0284c7';
const FEMALE_STAFF_COLOR = '#9333ea';

export function SchoolProfileDashboard({
  data,
  onBack,
  backLabel = 'Back to Overview',
}: SchoolProfileDashboardProps) {
  const { school, totals, staffBreakdown, classBreakdown } = data;

  const initials = school.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  const genderPieData = [
    { name: 'Boys', value: totals.totalBoys, color: BOYS_COLOR },
    { name: 'Girls', value: totals.totalGirls, color: GIRLS_COLOR },
  ].filter((d) => d.value > 0);

  const staffRoleData = [
    { name: 'Teaching', value: staffBreakdown.teaching, color: TEACHING_COLOR },
    { name: 'Non-Teaching', value: staffBreakdown.nonTeaching, color: NON_TEACHING_COLOR },
  ].filter((d) => d.value > 0);

  const staffGenderData = [
    { name: 'Male', value: staffBreakdown.male, color: MALE_STAFF_COLOR },
    { name: 'Female', value: staffBreakdown.female, color: FEMALE_STAFF_COLOR },
  ].filter((d) => d.value > 0);

  const boysPct =
    totals.totalStudents > 0
      ? Math.round((totals.totalBoys / totals.totalStudents) * 100)
      : 0;
  const girlsPct =
    totals.totalStudents > 0 ? 100 - boysPct : 0;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-lg font-semibold text-[#002060] shadow-xs transition-colors hover:bg-surface-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>
      )}

      {school.mockWithheld && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-red-900 shadow-xs"
        >
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold text-red-800">
              Mock Analyzer Access Withheld
            </h2>
            <p className="mt-1 text-lg text-red-800">
              <strong>Reason:</strong>{' '}
              {school.mockWithheldReason ||
                'Access has been temporarily withheld by Super Admin. Please contact the administrator.'}
            </p>
          </div>
        </div>
      )}

      {/* 1. School Header Card */}
      <section className="exec-card overflow-hidden rounded-2xl">
        <div className="dashboard-header px-5 py-6 text-white sm:px-8 sm:py-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {school.logoDataUrl ? (
              <img
                src={school.logoDataUrl}
                alt={`${school.name} logo`}
                className="h-20 w-20 shrink-0 rounded-2xl bg-white object-contain p-1.5 shadow-sm sm:h-24 sm:w-24"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-white/15 font-display text-2xl font-extrabold text-white ring-1 ring-white/25 sm:h-24 sm:w-24 sm:text-3xl"
              >
                {initials || 'SC'}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-extrabold tracking-[-0.02em] text-white sm:text-3xl">
                  {school.name}
                </h1>
                <span className="rounded-lg bg-white/15 px-3 py-1 text-base font-semibold tracking-wide text-amber-200 ring-1 ring-white/20">
                  {school.schoolType || 'Basic (KG–JHS)'}
                </span>
              </div>

              {school.motto && (
                <p className="mt-2 flex items-center gap-2 text-lg italic text-blue-100 sm:text-xl">
                  <Quote className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>{school.motto}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 px-5 py-5 text-lg sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-base font-semibold tracking-wide text-slate-700 uppercase">
                Location / District
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">{school.location}</p>
              {school.district && school.district !== school.location && (
                <p className="text-base text-slate-600">{school.district}</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-base font-semibold tracking-wide text-slate-700 uppercase">
                Headteacher
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">{school.headteacherName}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-base font-semibold tracking-wide text-slate-700 uppercase">
                Phone
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">{school.phone}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#002060]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-base font-semibold tracking-wide text-slate-700 uppercase">
                Email
              </p>
              <p className="mt-0.5 truncate font-semibold text-slate-900">{school.email}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Top 4 Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border-l-4 border-[#002060] bg-white p-5 shadow-md ring-1 ring-slate-200/70">
          <div>
            <p className="text-lg font-semibold text-slate-600">Total Students</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-[#002060] tabular-nums">
              {totals.totalStudents}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#002060]/10 text-[#002060]">
            <GraduationCap className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border-l-4 border-blue-600 bg-white p-5 shadow-md ring-1 ring-slate-200/70">
          <div>
            <p className="text-lg font-semibold text-slate-600">Total Boys</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-blue-700 tabular-nums">
              {totals.totalBoys}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border-l-4 border-pink-600 bg-white p-5 shadow-md ring-1 ring-slate-200/70">
          <div>
            <p className="text-lg font-semibold text-slate-600">Total Girls</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-pink-700 tabular-nums">
              {totals.totalGirls}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-pink-100 text-pink-700">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border-l-4 border-emerald-600 bg-white p-5 shadow-md ring-1 ring-slate-200/70">
          <div>
            <p className="text-lg font-semibold text-slate-600">Total Staff</p>
            <p className="mt-1 font-display text-3xl font-extrabold text-emerald-700 tabular-nums">
              {totals.totalStaff}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* 3. Charts Section */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pie Chart: Boys vs Girls Percentage */}
        <div className="rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200/80 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#002060]">
              Boys vs Girls
            </h2>
            {totals.totalStudents > 0 && (
              <span className="text-base font-semibold text-slate-600 tabular-nums">
                Boys {boysPct}% · Girls {girlsPct}%
              </span>
            )}
          </div>

          <div className="relative mt-4 h-72 w-full">
            {totals.totalStudents === 0 ? (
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
                    data={genderPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={92}
                    label={({ name, percent }) =>
                      `${name}: ${Math.round((percent ?? 0) * 100)}%`
                    }
                  >
                    {genderPieData.map((entry) => (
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

        {/* Doughnut Chart: Staff by Type & Gender */}
        <div className="rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200/80 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#002060]">
              Staff Breakdown
            </h2>
            <span className="text-base font-semibold text-slate-600 tabular-nums">
              {staffBreakdown.total} total staff
            </span>
          </div>

          <div className="relative mt-4 h-60 w-full">
            {staffBreakdown.total === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-surface-mist/60 px-4 text-center">
                <div className="mb-3 h-28 w-28 rounded-full border-[14px] border-slate-200" />
                <p className="text-lg font-semibold text-slate-600">
                  No staff added yet
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={staffRoleData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={32}
                    outerRadius={58}
                  >
                    {staffRoleData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Pie
                    data={staffGenderData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={64}
                    outerRadius={86}
                  >
                    {staffGenderData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: unknown) => [`${String(value)} staff`, '']}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-base sm:grid-cols-4">
            <div className="flex items-center gap-2 rounded-lg bg-surface-mist px-2.5 py-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: TEACHING_COLOR }} />
              <span className="truncate font-semibold text-slate-700 tabular-nums">
                Teaching: {staffBreakdown.teaching}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-surface-mist px-2.5 py-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: NON_TEACHING_COLOR }} />
              <span className="truncate font-semibold text-slate-700 tabular-nums">
                Non-Teach: {staffBreakdown.nonTeaching}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-surface-mist px-2.5 py-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: MALE_STAFF_COLOR }} />
              <span className="truncate font-semibold text-slate-700 tabular-nums">
                Male: {staffBreakdown.male}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-surface-mist px-2.5 py-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: FEMALE_STAFF_COLOR }} />
              <span className="truncate font-semibold text-slate-700 tabular-nums">
                Female: {staffBreakdown.female}
              </span>
            </div>
          </div>
        </div>

        {/* Bar Graph: Students per Class */}
        <div className="rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200/80 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#002060]">
              Students per Class
            </h2>
            <span className="text-base font-semibold text-slate-700">
              Boys &amp; Girls side-by-side
            </span>
          </div>

          <div className="relative mt-4 h-80 w-full">
            {totals.totalStudents === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-surface-mist/60 px-4 text-center">
                <div className="mb-4 flex items-end gap-2">
                  <div className="h-8 w-5 rounded-t bg-slate-200" />
                  <div className="h-14 w-5 rounded-t bg-slate-200" />
                  <div className="h-11 w-5 rounded-t bg-slate-200" />
                  <div className="h-16 w-5 rounded-t bg-slate-200" />
                  <div className="h-9 w-5 rounded-t bg-slate-200" />
                </div>
                <p className="text-lg font-semibold text-slate-600">
                  No students added yet
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={classBreakdown}
                  margin={{ top: 10, right: 16, left: -12, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="className"
                    tick={{ fill: '#334155', fontSize: 14 }}
                    interval={0}
                    angle={-25}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis allowDecimals={false} tick={{ fill: '#334155', fontSize: 14 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ paddingTop: 12 }} />
                  <Bar dataKey="boys" name="Boys" fill={BOYS_COLOR} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="girls" name="Girls" fill={GIRLS_COLOR} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* 4. Class Breakdown Table */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-slate-200/80">
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 className="font-display text-lg font-bold text-[#002060]">
            Class Breakdown
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-lg">
            <thead>
              <tr className="bg-[#002060] text-white">
                <th className="px-5 py-3.5 font-display font-semibold">Class</th>
                <th className="px-4 py-3.5 text-right font-display font-semibold">Boys</th>
                <th className="px-4 py-3.5 text-right font-display font-semibold">Girls</th>
                <th className="px-4 py-3.5 text-right font-display font-semibold">Total</th>
                <th className="px-5 py-3.5 font-display font-semibold">Class Teacher</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {classBreakdown.map((row) => (
                <tr key={row.className} className="transition-colors hover:bg-surface-mist">
                  <td className="px-5 py-3 font-semibold text-slate-900">{row.className}</td>
                  <td className="px-4 py-3 text-right font-medium text-blue-700 tabular-nums">
                    {row.boys}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-pink-700 tabular-nums">
                    {row.girls}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-[#002060] tabular-nums">
                    {row.total}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{row.classTeacher}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#002060]/20 bg-surface-mist font-bold text-[#002060]">
                <td className="px-5 py-3.5">Total</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{totals.totalBoys}</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{totals.totalGirls}</td>
                <td className="px-4 py-3.5 text-right tabular-nums">{totals.totalStudents}</td>
                <td className="px-5 py-3.5 text-slate-600">
                  {totals.totalStaff} staff member{totals.totalStaff === 1 ? '' : 's'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
