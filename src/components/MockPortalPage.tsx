import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Award, LogOut, Save } from 'lucide-react';
import {
  fetchMockPortalDashboard,
  fetchMockPortalInfo,
  loginMockPortal,
  logoutSession,
  saveMockPortalScores,
} from '../lib/api';
import type {
  MockPortalDashboardData,
  MockPortalInfo,
  MockPortalSession,
} from '../types/auth';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  toNumberOrZero,
} from './school/constants';
import { computeBeceGrade } from './school/mockUtils';

interface MockPortalPageProps {
  portalToken: string;
  onBackHome: () => void;
}

export function MockPortalPage({ portalToken, onBackHome }: MockPortalPageProps) {
  const [info, setInfo] = useState<MockPortalInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [infoError, setInfoError] = useState<string | null>(null);

  const [staffIdInput, setStaffIdInput] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [session, setSession] = useState<MockPortalSession | null>(null);
  const [dashboard, setDashboard] = useState<MockPortalDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);

  const [subjectName, setSubjectName] = useState('');
  const [draftMarks, setDraftMarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setInfoLoading(true);
    setInfoError(null);
    fetchMockPortalInfo(portalToken)
      .then((res) => {
        if (active) setInfo(res);
      })
      .catch((err) => {
        if (active) {
          setInfoError(
            err instanceof Error ? err.message : 'Invalid or expired mock portal link.',
          );
        }
      })
      .finally(() => {
        if (active) setInfoLoading(false);
      });
    return () => {
      active = false;
    };
  }, [portalToken]);

  const loadDashboard = useCallback(async (tok: string) => {
    setDashLoading(true);
    try {
      const data = await fetchMockPortalDashboard(tok);
      setDashboard(data);
      const firstSub = data.mockConfig.subjects[0]?.name ?? '';
      setSubjectName((prev) =>
        prev && data.mockConfig.subjects.some((s) => s.name === prev) ? prev : firstSub,
      );
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to load mock portal.');
    } finally {
      setDashLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!dashboard || !subjectName) return;
    const next: Record<string, string> = {};
    for (const stu of dashboard.students) {
      const existing = dashboard.mockScores.find(
        (sc) =>
          sc.studentRecordId === stu.id &&
          sc.subjectName.toLowerCase() === subjectName.toLowerCase(),
      );
      next[stu.id] = existing !== undefined ? String(existing.mark) : '';
    }
    setDraftMarks(next);
  }, [dashboard, subjectName]);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!staffIdInput.trim() || loginLoading) return;
    setLoginLoading(true);
    setLoginError(null);
    try {
      const sess = await loginMockPortal(portalToken, staffIdInput.trim());
      setSession(sess);
      await loadDashboard(sess.token);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogOut = async () => {
    if (session?.token) await logoutSession(session.token);
    setSession(null);
    setDashboard(null);
    setStaffIdInput('');
    setError(null);
    setNotice(null);
  };

  const handleSave = async () => {
    if (!session || !dashboard || !subjectName || saving) return;
    const entries = dashboard.students
      .filter((stu) => (draftMarks[stu.id] ?? '').trim() !== '')
      .map((stu) => ({
        studentRecordId: stu.id,
        mark: Math.max(0, Math.min(100, toNumberOrZero(draftMarks[stu.id] || ''))),
      }));
    if (entries.length === 0) {
      setError('Enter at least one student mark before submitting.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await saveMockPortalScores(session.token, { subjectName, entries });
      setDashboard(updated);
      setNotice(
        `Submitted & BECE-graded ${entries.length} mark(s) for ${subjectName}. Updated live in admin Mock Analyzer.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit mock marks.');
    } finally {
      setSaving(false);
    }
  };

  // --- Staff ID Login Card ---
  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#002060] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl sm:p-9">
          {infoLoading ? (
            <p className="py-10 text-center text-lg font-medium text-slate-700">
              Loading Mock Analyzer portal...
            </p>
          ) : infoError || !info ? (
            <div className="text-center">
              <h1 className="font-display text-xl font-bold text-[#002060]">
                Link Unavailable
              </h1>
              <p className="mt-2 text-lg text-red-600">
                {infoError || 'This mock portal link is invalid or has been replaced.'}
              </p>
              <button
                type="button"
                onClick={onBackHome}
                className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-[#002060] px-6 font-display text-lg font-bold text-white hover:bg-brand-blue"
              >
                Go to Home
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center">
                {info.schoolLogo && (
                  <img
                    src={info.schoolLogo}
                    alt={`${info.schoolName} logo`}
                    className="mb-3 h-16 w-16 rounded-xl border border-slate-200 bg-white object-contain p-1"
                  />
                )}
                <h1 className="font-display text-2xl font-extrabold text-[#002060]">
                  {info.schoolName}
                </h1>
                <p className="mt-1 text-base font-medium italic text-slate-700">
                  &ldquo;{info.schoolMotto}&rdquo;
                </p>
                <div className="mt-3 h-1 w-14 rounded-full bg-brand-gold" />
                <p className="mt-3 font-display text-lg font-bold uppercase tracking-wider text-slate-800">
                  {info.mockTitle}
                </p>
                <p className="mt-0.5 text-base text-slate-700">
                  Basic 9 (BECE) Mock Marks Upload · No SBA Required
                </p>
              </div>

              {info.mockWithheld ? (
                <div
                  role="alert"
                  className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-5 text-center text-red-800"
                >
                  <h2 className="font-display text-base font-bold text-red-800">
                    Mock Analyzer Access Withheld
                  </h2>
                  <p className="mt-2 text-lg">
                    <strong>Reason:</strong>{' '}
                    {info.mockWithheldReason ||
                      'Access has been temporarily withheld by Super Admin. Please contact your school administrator.'}
                  </p>
                </div>
              ) : (
                <>
              {loginError && (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700"
                >
                  {loginError}
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="mock-staff-id" className={LABEL_CLS}>
                    Basic 9 Staff ID
                  </label>
                  <input
                    id="mock-staff-id"
                    type="text"
                    required
                    autoFocus
                    value={staffIdInput}
                    onChange={(e) => setStaffIdInput(e.target.value)}
                    placeholder="Enter your Staff ID"
                    className={INPUT_CLS}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loginLoading || !staffIdInput.trim()}
                  className={`${PRIMARY_BTN_CLS} w-full`}
                >
                  {loginLoading ? 'Signing in...' : 'Open Mock Analyzer'}
                </button>
              </form>
                </>
              )}

              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="text-base font-semibold text-slate-700 hover:text-[#002060]"
                >
                  Back to Home
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // --- Dedicated Basic 9 Mock Marks Upload Dashboard ---
  const staff = dashboard?.staff ?? session.staff;
  const school = dashboard?.school ?? session.school;

  return (
    <div className="flex min-h-screen flex-col bg-surface-mist text-slate-900">
      <header className="dashboard-header fixed inset-x-0 top-0 z-30 text-white">
        <div className="flex min-h-[88px] w-full items-center justify-between gap-4 px-4 py-3 sm:min-h-[96px] sm:px-6 lg:px-8">
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold text-white sm:text-2xl">
              {staff.name}
            </h1>
            <p className="mt-0.5 truncate text-base font-medium text-blue-100 sm:text-lg">
              ID: <strong className="text-white">{staff.staffId}</strong>
              {' · '}
              Class:{' '}
              <strong className="text-white">
                {staff.assignedClasses?.join(', ') || 'Basic 9'}
              </strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogOut}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-white/10 px-4 font-display text-lg font-bold text-yellow-400 transition-colors hover:bg-white/20"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 pt-[115px] pb-6 sm:px-6 sm:pt-[131px] sm:pb-8">
        {dashLoading && !dashboard ? (
          <div className="py-20 text-center text-lg font-medium text-slate-700">
            Loading Basic 9 candidates...
          </div>
        ) : dashboard ? (
          <>
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#002060] text-white">
                    <Award className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-base font-bold uppercase tracking-wider text-brand-blue">
                      {school.name}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#002060]">
                      {dashboard.mockConfig.title}
                    </h2>
                    <p className="text-base text-slate-600">
                      Exact marks out of 100% (No SBA). Graded automatically on BECE 1–9 scale.
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-surface-mist px-4 py-2.5 text-right">
                  <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                    Candidates
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[#002060]">
                    {dashboard.students.length}
                  </p>
                </div>
              </div>
            </section>

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
                {error}
              </div>
            )}
            {notice && (
              <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800">
                {notice}
              </div>
            )}

            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-[240px] flex-1 sm:max-w-sm">
                  <label htmlFor="mp-sub" className={LABEL_CLS}>
                    Select Subject
                  </label>
                  <select
                    id="mp-sub"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    className={INPUT_CLS}
                  >
                    <optgroup label="Core Subjects">
                      {dashboard.mockConfig.subjects
                        .filter((s) => s.category === 'core')
                        .map((sub) => (
                          <option key={sub.name} value={sub.name}>
                            {sub.name} (Core)
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Elective Subjects">
                      {dashboard.mockConfig.subjects
                        .filter((s) => s.category === 'elective')
                        .map((sub) => (
                          <option key={sub.name} value={sub.name}>
                            {sub.name} (Elective)
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>

                <button
                  type="button"
                  disabled={saving || dashboard.students.length === 0}
                  onClick={handleSave}
                  className={PRIMARY_BTN_CLS}
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? 'Submitting...' : 'Submit & Auto-Grade Marks'}</span>
                </button>
              </div>

              {dashboard.students.length === 0 ? (
                <p className="mt-6 rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
                  No Basic 9 students found in your assigned class(es) yet.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[540px] border-collapse text-left text-lg">
                    <thead>
                      <tr className="bg-surface-mist text-[#002060]">
                        <th className="px-4 py-2.5 font-semibold">Candidate</th>
                        <th className="px-3 py-2.5 font-semibold">Class</th>
                        <th className="px-3 py-2.5 text-center font-semibold">
                          Exact Mark (0–100)
                        </th>
                        <th className="px-3 py-2.5 text-center font-semibold">BECE Grade</th>
                        <th className="px-4 py-2.5 font-semibold">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dashboard.students.map((stu) => {
                        const rawStr = draftMarks[stu.id] ?? '';
                        const hasVal = rawStr.trim() !== '';
                        const graded = hasVal
                          ? computeBeceGrade(
                              Math.max(0, Math.min(100, toNumberOrZero(rawStr))),
                              dashboard.mockConfig.grading,
                            )
                          : null;
                        return (
                          <tr key={stu.id} className="hover:bg-surface-mist/40">
                            <td className="px-4 py-2.5">
                              <p className="font-semibold text-slate-900">{stu.name}</p>
                              <p className="text-sm text-slate-700">{stu.studentId}</p>
                            </td>
                            <td className="px-3 py-2.5 text-base font-medium text-slate-600">
                              {stu.className}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                step="0.5"
                                value={rawStr}
                                onChange={(e) =>
                                  setDraftMarks((prev) => ({
                                    ...prev,
                                    [stu.id]: e.target.value,
                                  }))
                                }
                                placeholder="0–100"
                                className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold"
                              />
                            </td>
                            <td className="px-3 py-2 text-center font-display text-base font-extrabold text-[#002060]">
                              {graded ? graded.grade : '—'}
                            </td>
                            <td className="px-4 py-2 text-base font-medium text-slate-700">
                              {graded ? graded.remark : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
