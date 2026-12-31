import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CalendarCheck,
  ClipboardCheck,
  Edit3,
  FileSpreadsheet,
  LogOut,
  Menu,
  Save,
  User,
  Users,
} from 'lucide-react';
import {
  fetchStaffPortalDashboard,
  fetchStaffPortalInfo,
  loginStaffPortal,
  logoutSession,
  saveStaffAttendance,
  saveStaffExamScores,
  saveStaffMockScores,
  saveStaffRemarks,
  saveStaffSbaScores,
} from '../lib/api';
import type {
  AttendanceMode,
  StaffPortalDashboardData,
  StaffPortalInfo,
  StaffPortalSession,
} from '../types/auth';
import { ModalShell } from './school/ModalShell';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  getDivisionForClassName,
  round1,
  toNumberOrZero,
} from './school/constants';
import { computeBeceGrade } from './school/mockUtils';
import {
  CUSTOM_REMARK_VALUE,
  DEFAULT_REMARK_PRESETS,
  isPresetValue,
} from '../lib/remarkPresets';
import { Footer } from './Footer';

interface StaffPortalPageProps {
  portalToken: string;
  initialSession?: StaffPortalSession | null;
  onBackHome: () => void;
}

type StaffModalType = 'students' | 'sba' | 'exams' | 'edit' | 'attendance' | 'remarks' | 'mock' | null;

interface SbaDraft {
  individual: string;
  group: string;
  test: string;
  project: string;
  bulk: string;
}

interface RemarkDraft {
  attitude: string;
  conduct: string;
  interest: string;
  teacherRemarks: string;
}

export function StaffPortalPage({
  portalToken,
  initialSession = null,
  onBackHome,
}: StaffPortalPageProps) {
  const [info, setInfo] = useState<StaffPortalInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(!initialSession);
  const [infoError, setInfoError] = useState<string | null>(null);

  const [staffIdInput, setStaffIdInput] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [session, setSession] = useState<StaffPortalSession | null>(initialSession);
  const [dashboard, setDashboard] = useState<StaffPortalDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(Boolean(initialSession));

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<StaffModalType>(null);

  // Scoring state
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [sbaDrafts, setSbaDrafts] = useState<Record<string, SbaDraft>>({});
  const [examDrafts, setExamDrafts] = useState<Record<string, string>>({});
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, RemarkDraft>>({});
  const [customRemarkFields, setCustomRemarkFields] = useState<Record<string, boolean>>({});
  const [attMode, setAttMode] = useState<AttendanceMode>('daily');
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attWeek, setAttWeek] = useState('Week 1');
  const [attDailyDrafts, setAttDailyDrafts] = useState<Record<string, boolean>>({});
  const [attWeeklyDrafts, setAttWeeklyDrafts] = useState<Record<string, string>>({});
  const [attTermlyDrafts, setAttTermlyDrafts] = useState<Record<string, string>>({});
  const [mockSubject, setMockSubject] = useState('');
  const [mockDrafts, setMockDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);

  // Load minimal public school info for login card (skipped when launched via direct Staff ID session)
  useEffect(() => {
    if (initialSession) return;
    let active = true;
    setInfoLoading(true);
    setInfoError(null);
    fetchStaffPortalInfo(portalToken)
      .then((res) => {
        if (active) setInfo(res);
      })
      .catch((err) => {
        if (active) {
          setInfoError(err instanceof Error ? err.message : 'Invalid or expired staff portal link.');
        }
      })
      .finally(() => {
        if (active) setInfoLoading(false);
      });
    return () => {
      active = false;
    };
  }, [portalToken, initialSession]);

  const loadDashboard = useCallback(async (tok: string) => {
    setDashLoading(true);
    try {
      const data = await fetchStaffPortalDashboard(tok);
      setDashboard(data);
      const classes = data.staff.assignedClasses || [];
      if (classes.length > 0) {
        setSelectedClass((prev) => (classes.includes(prev) ? prev : classes[0]));
      }
      const subs = data.subjects.map((s) => s.name);
      if (subs.length > 0) {
        setSelectedSubject((prev) => (subs.includes(prev) ? prev : subs[0]));
      }
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to load staff dashboard.');
    } finally {
      setDashLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialSession?.token) {
      loadDashboard(initialSession.token);
    }
  }, [initialSession?.token, loadDashboard]);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!staffIdInput.trim() || loginLoading) return;
    setLoginLoading(true);
    setLoginError(null);
    try {
      const sess = await loginStaffPortal(portalToken, staffIdInput.trim());
      setSession(sess);
      await loadDashboard(sess.token);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Invalid Staff ID.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogOut = async () => {
    if (session?.token) {
      await logoutSession(session.token);
    }
    setSession(null);
    setDashboard(null);
    setActiveModal(null);
    setSidebarOpen(false);
    setStaffIdInput('');
    if (initialSession) {
      onBackHome();
    }
  };

  const assignedClasses = dashboard?.staff.assignedClasses ?? [];
  const classStudents = (dashboard?.students ?? []).filter(
    (s) => !selectedClass || s.className === selectedClass,
  );
  const division = selectedClass ? getDivisionForClassName(selectedClass) : 'Primary';
  const eligibleSubjects = (dashboard?.subjects ?? []).filter(
    (sub) => sub.divisions.includes(division),
  );
  const subjectChoices =
    eligibleSubjects.length > 0 ? eligibleSubjects : (dashboard?.subjects ?? []);

  useEffect(() => {
    if (subjectChoices.length > 0 && !subjectChoices.some((s) => s.name === selectedSubject)) {
      setSelectedSubject(subjectChoices[0].name);
    }
  }, [selectedClass, dashboard?.subjects]); // eslint-disable-line react-hooks/exhaustive-deps

  // Populate drafts whenever class/subject/scores change
  useEffect(() => {
    if (!dashboard) return;
    const nextSba: Record<string, SbaDraft> = {};
    const nextExam: Record<string, string> = {};
    const nextRem: Record<string, RemarkDraft> = {};
    for (const stu of dashboard.students) {
      const sc = dashboard.scores.find(
        (rec) => rec.studentRecordId === stu.id && rec.subjectName === selectedSubject,
      );
      nextSba[stu.id] = {
        individual: sc?.sbaIndividual !== undefined ? String(sc.sbaIndividual) : '',
        group: sc?.sbaGroup !== undefined ? String(sc.sbaGroup) : '',
        test: sc?.sbaTest !== undefined ? String(sc.sbaTest) : '',
        project: sc?.sbaProject !== undefined ? String(sc.sbaProject) : '',
        bulk:
          sc?.sbaBulk !== undefined
            ? String(sc.sbaBulk)
            : sc?.sbaRaw60
              ? String(sc.sbaRaw60)
              : '',
      };
      nextExam[stu.id] = sc?.examRaw100 !== undefined ? String(sc.examRaw100) : '';
      const rem = dashboard.remarks.find((r) => r.studentRecordId === stu.id);
      nextRem[stu.id] = {
        attitude: rem?.attitude ?? '',
        conduct: rem?.conduct ?? '',
        interest: rem?.interest ?? '',
        teacherRemarks: rem?.teacherRemarks ?? '',
      };
    }
    setSbaDrafts(nextSba);
    setExamDrafts(nextExam);
    setRemarkDrafts(nextRem);
  }, [dashboard, selectedSubject]);

  useEffect(() => {
    if (!dashboard) return;
    const nextDaily: Record<string, boolean> = {};
    const nextWeekly: Record<string, string> = {};
    const nextTermly: Record<string, string> = {};
    for (const stu of dashboard.students) {
      const rec = dashboard.attendance?.find((a) => a.studentRecordId === stu.id);
      nextDaily[stu.id] = Boolean(rec?.dailyRecords?.[attDate]);
      const wkVal = rec?.weeklyCounts?.[attWeek];
      nextWeekly[stu.id] = wkVal !== undefined ? String(wkVal) : '';
      nextTermly[stu.id] = rec !== undefined ? String(rec.presentCount) : '';
    }
    setAttDailyDrafts(nextDaily);
    setAttWeeklyDrafts(nextWeekly);
    setAttTermlyDrafts(nextTermly);
  }, [dashboard, attDate, attWeek]);

  useEffect(() => {
    if (!dashboard || !dashboard.isBasic9Staff) return;
    const mockSubs = dashboard.mockConfig.subjects;
    const effectiveSub =
      mockSubject && mockSubs.some((s) => s.name === mockSubject)
        ? mockSubject
        : (mockSubs[0]?.name ?? '');
    if (effectiveSub && effectiveSub !== mockSubject) {
      setMockSubject(effectiveSub);
    }
    const nextMock: Record<string, string> = {};
    for (const stu of dashboard.mockStudents) {
      const existing = dashboard.mockScores.find(
        (sc) =>
          sc.studentRecordId === stu.id &&
          sc.subjectName.toLowerCase() === effectiveSub.toLowerCase(),
      );
      nextMock[stu.id] = existing !== undefined ? String(existing.mark) : '';
    }
    setMockDrafts(nextMock);
  }, [dashboard, mockSubject]);

  const openModal = (type: StaffModalType) => {
    setSidebarOpen(false);
    setModalError(null);
    setModalNotice(null);
    setActiveModal(type);
  };

  // --- Staff Login Screen ---
  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#002060] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl sm:p-9">
          {infoLoading ? (
            <p className="py-10 text-center text-lg font-medium text-slate-700">
              Loading staff portal...
            </p>
          ) : infoError || !info ? (
            <div className="text-center">
              <h1 className="font-display text-xl font-bold text-[#002060]">
                Link Unavailable
              </h1>
              <p className="mt-2 text-lg text-red-600">
                {infoError || 'This staff portal link is invalid or has been replaced.'}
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
                <p className="mt-3 font-display text-lg font-bold uppercase tracking-wider text-slate-700">
                  Staff Portal Sign In
                </p>
              </div>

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
                  <label htmlFor="staff-id-input" className={LABEL_CLS}>
                    Staff ID
                  </label>
                  <input
                    id="staff-id-input"
                    type="text"
                    required
                    autoFocus
                    value={staffIdInput}
                    onChange={(e) => setStaffIdInput(e.target.value)}
                    placeholder="Enter your Staff ID (e.g. STF-101)"
                    className={INPUT_CLS}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loginLoading || !staffIdInput.trim()}
                  className={`${PRIMARY_BTN_CLS} w-full`}
                >
                  {loginLoading ? 'Signing in...' : 'Open Staff Dashboard'}
                </button>
              </form>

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

  // --- Staff Portal Dashboard ---
  const staff = dashboard?.staff ?? session.staff;
  const school = dashboard?.school ?? session.school;
  const isMainTeacher = staff.staffRole === 'main';
  const sbaMode = dashboard?.config.sbaMode ?? 'split';

  const handleSaveSba = async () => {
    if (!session || !selectedClass || !selectedSubject || classStudents.length === 0) return;
    setSaving(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const entries = classStudents.map((stu) => {
        const d = sbaDrafts[stu.id] || { individual: '', group: '', test: '', project: '', bulk: '' };
        if (sbaMode === 'split') {
          return {
            studentRecordId: stu.id,
            individual: Math.max(0, Math.min(15, toNumberOrZero(d.individual))),
            group: Math.max(0, Math.min(15, toNumberOrZero(d.group))),
            test: Math.max(0, Math.min(15, toNumberOrZero(d.test))),
            project: Math.max(0, Math.min(15, toNumberOrZero(d.project))),
          };
        }
        return {
          studentRecordId: stu.id,
          bulk: Math.max(0, Math.min(60, toNumberOrZero(d.bulk))),
        };
      });
      const updated = await saveStaffSbaScores(session.token, {
        className: selectedClass,
        subjectName: selectedSubject,
        entries,
      });
      setDashboard(updated);
      setModalNotice(
        `SBA scores saved & converted (60% → 50%) for ${selectedClass} — ${selectedSubject}. Updated live in admin dashboard.`,
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save SBA scores.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExams = async () => {
    if (!session || !selectedClass || !selectedSubject || classStudents.length === 0) return;
    setSaving(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const entries = classStudents.map((stu) => ({
        studentRecordId: stu.id,
        examRaw100: Math.max(0, Math.min(100, toNumberOrZero(examDrafts[stu.id] || ''))),
      }));
      const updated = await saveStaffExamScores(session.token, {
        className: selectedClass,
        subjectName: selectedSubject,
        entries,
      });
      setDashboard(updated);
      setModalNotice(
        `Exams marks saved & converted (100% → 50%) for ${selectedClass} — ${selectedSubject}. Updated live in admin dashboard.`,
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save exams marks.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRemarks = async () => {
    if (!session || !isMainTeacher || classStudents.length === 0) return;
    setSaving(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const entries = classStudents.map((stu) => {
        const r = remarkDrafts[stu.id] || {
          attitude: '',
          conduct: '',
          interest: '',
          teacherRemarks: '',
        };
        return {
          studentRecordId: stu.id,
          attitude: r.attitude.trim(),
          conduct: r.conduct.trim(),
          interest: r.interest.trim(),
          teacherRemarks: r.teacherRemarks.trim(),
        };
      });
      const updated = await saveStaffRemarks(session.token, entries);
      setDashboard(updated);
      setModalNotice('Attitude, Conduct, Interest, and Teacher\'s Remarks saved live.');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save remarks.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAttendance = async () => {
    if (!session || !isMainTeacher || classStudents.length === 0) return;
    setSaving(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const entries =
        attMode === 'daily'
          ? classStudents.map((stu) => ({
              studentRecordId: stu.id,
              present: Boolean(attDailyDrafts[stu.id]),
            }))
          : attMode === 'weekly'
            ? classStudents.map((stu) => ({
                studentRecordId: stu.id,
                daysPresent: Math.max(
                  0,
                  Math.min(7, Math.round(toNumberOrZero(attWeeklyDrafts[stu.id] || '0'))),
                ),
              }))
            : classStudents.map((stu) => ({
                studentRecordId: stu.id,
                presentCount: Math.max(
                  0,
                  Math.min(300, Math.round(toNumberOrZero(attTermlyDrafts[stu.id] || '0'))),
                ),
              }));

      const updated = await saveStaffAttendance(session.token, {
        mode: attMode,
        date: attMode === 'daily' ? attDate : undefined,
        week: attMode === 'weekly' ? attWeek : undefined,
        entries,
      });
      setDashboard(updated);
      const label =
        attMode === 'daily'
          ? `Daily attendance saved for ${attDate}.`
          : attMode === 'weekly'
            ? `Weekly attendance saved for ${attWeek}.`
            : 'Termly attendance saved.';
      setModalNotice(label);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const sbaWithheld = Boolean(dashboard?.school.sbaWithheld);
  const examsWithheld = Boolean(dashboard?.school.examsWithheld);

  const handleSaveViewAndEdit = async () => {
    if (!session || !selectedClass || !selectedSubject || classStudents.length === 0) return;
    if (sbaWithheld && examsWithheld) {
      setModalError('Both SBA and Exams score entry are currently disallowed by the Super Admin.');
      return;
    }
    setSaving(true);
    setModalError(null);
    setModalNotice(null);
    try {
      let updated = dashboard;
      if (!sbaWithheld) {
        const sbaEntries = classStudents.map((stu) => {
          const d = sbaDrafts[stu.id] || { individual: '', group: '', test: '', project: '', bulk: '' };
          if (sbaMode === 'split') {
            return {
              studentRecordId: stu.id,
              individual: Math.max(0, Math.min(15, toNumberOrZero(d.individual))),
              group: Math.max(0, Math.min(15, toNumberOrZero(d.group))),
              test: Math.max(0, Math.min(15, toNumberOrZero(d.test))),
              project: Math.max(0, Math.min(15, toNumberOrZero(d.project))),
            };
          }
          return {
            studentRecordId: stu.id,
            bulk: Math.max(0, Math.min(60, toNumberOrZero(d.bulk))),
          };
        });
        updated = await saveStaffSbaScores(session.token, {
          className: selectedClass,
          subjectName: selectedSubject,
          entries: sbaEntries,
        });
      }
      if (!examsWithheld) {
        const examEntries = classStudents.map((stu) => ({
          studentRecordId: stu.id,
          examRaw100: Math.max(0, Math.min(100, toNumberOrZero(examDrafts[stu.id] || ''))),
        }));
        updated = await saveStaffExamScores(session.token, {
          className: selectedClass,
          subjectName: selectedSubject,
          entries: examEntries,
        });
      }
      if (updated) setDashboard(updated);
      setModalNotice(
        sbaWithheld
          ? 'Exams changes saved (SBA is currently locked by Super Admin).'
          : examsWithheld
            ? 'SBA changes saved (Exams is currently locked by Super Admin).'
            : 'Changes saved and synced to the school admin dashboard.',
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to update scores.');
    } finally {
      setSaving(false);
    }
  };

  const isBasic9Staff = Boolean(dashboard?.isBasic9Staff);

  const handleSaveMockMarks = async () => {
    if (!session || !isBasic9Staff || !mockSubject || !dashboard) return;
    const targets = dashboard.mockStudents;
    if (targets.length === 0) return;
    setSaving(true);
    setModalError(null);
    setModalNotice(null);
    try {
      const entries = targets
        .filter((stu) => (mockDrafts[stu.id] ?? '').trim() !== '')
        .map((stu) => ({
          studentRecordId: stu.id,
          mark: Math.max(0, Math.min(100, toNumberOrZero(mockDrafts[stu.id] || ''))),
        }));
      if (entries.length === 0) {
        setModalError('Enter at least one student mark before submitting.');
        setSaving(false);
        return;
      }
      const updated = await saveStaffMockScores(session.token, {
        subjectName: mockSubject,
        entries,
      });
      setDashboard(updated);
      setModalNotice(
        `Submitted & BECE-graded ${entries.length} mark(s) for ${mockSubject}. Synced live to admin Mock Analyzer.`,
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save mock marks.');
    } finally {
      setSaving(false);
    }
  };

  const menuActions: Array<{ id: Exclude<StaffModalType, null>; label: string; desc: string }> = [
    { id: 'students', label: 'Students', desc: 'View your assigned classes.' },
    { id: 'sba', label: 'SBA Scores', desc: sbaMode === 'split' ? 'Split (15×4 → 50%)' : 'Bulk (0–60% → 50%)' },
    { id: 'exams', label: 'Exams Scores', desc: 'Marks out of 100%.' },
    { id: 'edit', label: 'View & Edit', desc: 'Update saved marks.' },
    ...(isBasic9Staff
      ? [
          {
            id: 'mock' as const,
            label: 'Mock Analyzer',
            desc: 'Basic 9 marks (1–9).',
          },
        ]
      : []),
    ...(isMainTeacher
      ? [
          {
            id: 'attendance' as const,
            label: 'Attendance',
            desc: 'Daily, weekly or termly.',
          },
          {
            id: 'remarks' as const,
            label: 'Remarks & Conduct',
            desc: 'Attitude, conduct & remarks.',
          },
        ]
      : []),
  ];

  const getIcon = (id: Exclude<StaffModalType, null>) => {
    switch (id) {
      case 'students':
        return <Users className="h-5 w-5" aria-hidden="true" />;
      case 'sba':
        return <Calculator className="h-5 w-5" aria-hidden="true" />;
      case 'exams':
        return <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />;
      case 'edit':
        return <Edit3 className="h-5 w-5" aria-hidden="true" />;
      case 'attendance':
        return <CalendarCheck className="h-5 w-5" aria-hidden="true" />;
      case 'mock':
        return <Award className="h-5 w-5" aria-hidden="true" />;
      case 'remarks':
        return <ClipboardCheck className="h-5 w-5" aria-hidden="true" />;
    }
  };

  return (
    <div className="dashboard-canvas relative flex min-h-screen flex-col overflow-x-hidden text-slate-900">
      {/* Staff Header: Top-left shows Staff Name, Class Assigned, Staff ID; Top-right has 3 lines */}
      <header className="dashboard-header fixed inset-x-0 top-0 z-30 text-white">
        <div className="flex min-h-[88px] w-full items-center justify-between gap-4 px-4 py-3 sm:min-h-[96px] sm:px-6 lg:px-8">
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold tracking-tight text-white sm:text-2xl">
              {staff.name}
            </h1>
            <p className="mt-0.5 truncate text-base font-medium text-blue-100 sm:text-lg">
              ID: <span className="font-bold text-white">{staff.staffId}</span>
              {' · '}
              Class: <span className="font-bold text-white">
                {assignedClasses.length > 0 ? assignedClasses.join(', ') : 'Unassigned'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-expanded={sidebarOpen}
            aria-controls="staff-sidebar"
            aria-label="Open staff menu"
            className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Menu className="h-8 w-8 sm:h-9 sm:w-9" />
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 pt-[115px] pb-[91px] sm:px-6 sm:pt-[131px] sm:pb-[99px] lg:px-8">
        {dashLoading && !dashboard ? (
          <div className="flex flex-1 items-center justify-center py-20 text-lg font-medium text-slate-700">
            Loading your workspace...
          </div>
        ) : (
          <>
            <section className="exec-card overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-5 p-6 sm:p-7">
                <div className="min-w-0">
                  <p className="text-base font-semibold tracking-wide text-[#0b57bc] uppercase">
                    {school.name}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.015em] text-[#002060] sm:text-2xl">
                    {isMainTeacher ? 'Class Teacher Portal' : 'Subject Teacher Portal'}
                  </h2>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 px-5 py-3.5 text-right">
                  <p className="text-sm font-semibold tracking-wide text-slate-700 uppercase">
                    Assigned Students
                  </p>
                  <p className="mt-0.5 font-display text-3xl font-extrabold text-[#002060] tabular-nums">
                    {dashboard?.students.length ?? 0}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5 text-base text-slate-600 sm:px-7 sm:text-lg">
                <span className="inline-flex items-center gap-2 font-medium">
                  <Users className="h-4 w-4 text-[#002060]" aria-hidden="true" />
                  <span>
                    Classes: <strong className="font-semibold text-slate-900">{assignedClasses.join(', ') || 'None'}</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 font-medium">
                  <BookOpen className="h-4 w-4 text-[#002060]" aria-hidden="true" />
                  <span>
                    Subjects:{' '}
                    <strong className="font-semibold text-slate-900">
                      {staff.assignedSubjects?.length ? staff.assignedSubjects.join(', ') : 'All assigned class subjects'}
                    </strong>
                  </span>
                </span>
              </div>
            </section>

            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {menuActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => openModal(act.id)}
                  className="exec-card exec-card-hover group flex flex-col items-start rounded-2xl p-5 text-left sm:p-6"
                >
                  <div className="flex w-full items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#002060] text-white shadow-xs transition-colors group-hover:bg-[#0a3580]">
                      {getIcon(act.id)}
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-slate-500 transition-all group-hover:translate-x-0.5 group-hover:text-[#002060]"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#002060]">
                    {act.label}
                  </h3>
                  <p className="mt-1 text-base leading-relaxed text-slate-600 sm:text-lg">
                    {act.desc}
                  </p>
                </button>
              ))}
            </section>
          </>
        )}
      </main>

      <Footer compact />

      {/* Modals */}
      <ModalShell
        open={activeModal === 'students'}
        onClose={() => setActiveModal(null)}
        title="View students"
        subtitle={`Learners assigned to ${staff.name}`}
        size="xl"
      >
        <div className="space-y-4">
          {assignedClasses.length > 1 && (
            <div className="max-w-xs">
              <label htmlFor="stf-view-cls" className={LABEL_CLS}>
                Class
              </label>
              <select
                id="stf-view-cls"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className={INPUT_CLS}
              >
                {assignedClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          )}

          {classStudents.length === 0 ? (
            <p className="rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
              No students found in your assigned class(es) yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[460px] border-collapse text-left text-lg">
                <thead>
                  <tr className="bg-surface-mist text-[#002060]">
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-3 py-3 font-semibold">Student ID</th>
                    <th className="px-3 py-3 font-semibold">Gender</th>
                    <th className="px-4 py-3 font-semibold">Class</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu) => (
                    <tr key={stu.id}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                            {stu.photoDataUrl ? (
                              <img src={stu.photoDataUrl} alt={stu.name} className="h-full w-full object-cover" />
                            ) : (
                              <User className="h-4 w-4 text-slate-600" aria-hidden="true" />
                            )}
                          </div>
                          <span className="font-semibold text-slate-900">{stu.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-base text-slate-600">{stu.studentId || '—'}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-700">{stu.gender}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-800">{stu.className}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ModalShell>

      <ModalShell
        open={activeModal === 'sba'}
        onClose={() => setActiveModal(null)}
        title="Enter SBA Scores"
        subtitle={
          sbaMode === 'split'
            ? '15 + 15 + 15 + 15 = 60% → 50%'
            : '0–60% → 50%'
        }
        size="2xl"
      >
        <div className="space-y-4">
          {modalError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
              {modalError}
            </div>
          )}
          {modalNotice && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800">
              {modalNotice}
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:max-w-lg sm:grid-cols-2">
              <div>
                <label htmlFor="stf-sba-cls" className={LABEL_CLS}>
                  Class
                </label>
                <select
                  id="stf-sba-cls"
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className={INPUT_CLS}
                >
                  {assignedClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stf-sba-sub" className={LABEL_CLS}>
                  Subject
                </label>
                <select
                  id="stf-sba-sub"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className={INPUT_CLS}
                >
                  {subjectChoices.length === 0 ? (
                    <option value="">No subjects assigned</option>
                  ) : (
                    subjectChoices.map((sub) => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={sbaWithheld || saving || !selectedSubject || classStudents.length === 0}
              onClick={handleSaveSba}
              className={PRIMARY_BTN_CLS}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Convert & Submit SBA'}</span>
            </button>
          </div>
          {sbaWithheld && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-semibold text-red-800">
              SBA score entry is currently disallowed for this school by the Super Admin.
            </div>
          )}

          {classStudents.length === 0 || !selectedSubject ? (
            <p className="rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
              No students or subjects available for this class yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] border-collapse text-left text-lg">
                <thead>
                  <tr className="bg-surface-mist text-[#002060]">
                    <th className="px-3 py-2.5 font-semibold">Student</th>
                    {sbaMode === 'split' ? (
                      <>
                        <th className="px-2 py-2.5 text-center font-semibold">Ind. (15)</th>
                        <th className="px-2 py-2.5 text-center font-semibold">Group (15)</th>
                        <th className="px-2 py-2.5 text-center font-semibold">Test (15)</th>
                        <th className="px-2 py-2.5 text-center font-semibold">Project (15)</th>
                      </>
                    ) : (
                      <th className="px-3 py-2.5 text-center font-semibold">Bulk SBA (0–60)</th>
                    )}
                    <th className="px-3 py-2.5 text-center font-semibold">/60</th>
                    <th className="px-3 py-2.5 text-center font-semibold">/50%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu) => {
                    const d = sbaDrafts[stu.id] || {
                      individual: '',
                      group: '',
                      test: '',
                      project: '',
                      bulk: '',
                    };
                    const raw60 =
                      sbaMode === 'split'
                        ? round1(
                            Math.max(0, Math.min(15, toNumberOrZero(d.individual))) +
                              Math.max(0, Math.min(15, toNumberOrZero(d.group))) +
                              Math.max(0, Math.min(15, toNumberOrZero(d.test))) +
                              Math.max(0, Math.min(15, toNumberOrZero(d.project))),
                          )
                        : round1(Math.max(0, Math.min(60, toNumberOrZero(d.bulk))));
                    const sba50 = round1((raw60 / 60) * 50);

                    const update = (field: keyof SbaDraft, val: string) =>
                      setSbaDrafts((prev) => ({
                        ...prev,
                        [stu.id]: {
                          ...(prev[stu.id] || {
                            individual: '',
                            group: '',
                            test: '',
                            project: '',
                            bulk: '',
                          }),
                          [field]: val,
                        },
                      }));

                    return (
                      <tr key={stu.id}>
                        <td className="px-3 py-2 font-semibold text-slate-900">{stu.name}</td>
                        {sbaMode === 'split' ? (
                          <>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.individual}
                                onChange={(e) => update('individual', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg"
                              />
                            </td>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.group}
                                onChange={(e) => update('group', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg"
                              />
                            </td>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.test}
                                onChange={(e) => update('test', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg"
                              />
                            </td>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.project}
                                onChange={(e) => update('project', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg"
                              />
                            </td>
                          </>
                        ) : (
                          <td className="px-3 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={60}
                              step="0.5"
                              value={d.bulk}
                              onChange={(e) => update('bulk', e.target.value)}
                              className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold"
                            />
                          </td>
                        )}
                        <td className="px-3 py-2 text-center font-medium text-slate-700">
                          {raw60}
                        </td>
                        <td className="px-3 py-2 text-center font-bold text-[#002060]">{sba50}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ModalShell>

      <ModalShell
        open={activeModal === 'exams'}
        onClose={() => setActiveModal(null)}
        title="Enter Exams Scores"
        subtitle="Marks out of 100% (converts to 50%)."
        size="xl"
      >
        <div className="space-y-4">
          {modalError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
              {modalError}
            </div>
          )}
          {modalNotice && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800">
              {modalNotice}
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:max-w-lg sm:grid-cols-2">
              <div>
                <label htmlFor="stf-exm-cls" className={LABEL_CLS}>
                  Class
                </label>
                <select
                  id="stf-exm-cls"
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className={INPUT_CLS}
                >
                  {assignedClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stf-exm-sub" className={LABEL_CLS}>
                  Subject
                </label>
                <select
                  id="stf-exm-sub"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className={INPUT_CLS}
                >
                  {subjectChoices.length === 0 ? (
                    <option value="">No subjects assigned</option>
                  ) : (
                    subjectChoices.map((sub) => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={examsWithheld || saving || !selectedSubject || classStudents.length === 0}
              onClick={handleSaveExams}
              className={PRIMARY_BTN_CLS}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Submitting...' : 'Submit Exams Marks'}</span>
            </button>
          </div>
          {examsWithheld && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-semibold text-red-800">
              Exams score entry is currently disallowed for this school by the Super Admin.
            </div>
          )}

          {classStudents.length === 0 || !selectedSubject ? (
            <p className="rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
              No students or subjects available for this class yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[460px] border-collapse text-left text-lg">
                <thead>
                  <tr className="bg-surface-mist text-[#002060]">
                    <th className="px-4 py-2.5 font-semibold">Student</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Exam /100</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Converted /50%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu) => {
                    const raw = Math.max(0, Math.min(100, toNumberOrZero(examDrafts[stu.id] || '')));
                    return (
                      <tr key={stu.id}>
                        <td className="px-4 py-2 font-semibold text-slate-900">{stu.name}</td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={examDrafts[stu.id] ?? ''}
                            onChange={(e) =>
                              setExamDrafts((prev) => ({ ...prev, [stu.id]: e.target.value }))
                            }
                            placeholder="0–100"
                            className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold"
                          />
                        </td>
                        <td className="px-4 py-2 text-center font-bold text-[#002060]">
                          {round1(raw * 0.5)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ModalShell>

      <ModalShell
        open={activeModal === 'edit'}
        onClose={() => setActiveModal(null)}
        title="View and Edit"
        subtitle="Review and update saved scores."
        size="2xl"
      >
        <div className="space-y-4">
          {modalError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
              {modalError}
            </div>
          )}
          {modalNotice && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800">
              {modalNotice}
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:max-w-lg sm:grid-cols-2">
              <div>
                <label htmlFor="stf-edit-cls" className={LABEL_CLS}>
                  Class
                </label>
                <select
                  id="stf-edit-cls"
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className={INPUT_CLS}
                >
                  {assignedClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stf-edit-sub" className={LABEL_CLS}>
                  Subject
                </label>
                <select
                  id="stf-edit-sub"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className={INPUT_CLS}
                >
                  {subjectChoices.length === 0 ? (
                    <option value="">No subjects assigned</option>
                  ) : (
                    subjectChoices.map((sub) => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={(sbaWithheld && examsWithheld) || saving || !selectedSubject || classStudents.length === 0}
              onClick={handleSaveViewAndEdit}
              className={PRIMARY_BTN_CLS}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Updating...' : 'Update Changes'}</span>
            </button>
          </div>
          {(sbaWithheld || examsWithheld) && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-semibold text-red-800">
              {sbaWithheld && examsWithheld
                ? 'Both SBA and Exams score entry are currently disallowed by the Super Admin.'
                : sbaWithheld
                  ? 'SBA score entry is locked by the Super Admin. Only Exams updates will be saved.'
                  : 'Exams score entry is locked by the Super Admin. Only SBA updates will be saved.'}
            </div>
          )}

          {classStudents.length === 0 || !selectedSubject ? (
            <p className="rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
              No scores available to edit yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[680px] border-collapse text-left text-lg">
                <thead>
                  <tr className="bg-surface-mist text-[#002060]">
                    <th className="px-3 py-2.5 font-semibold">Student</th>
                    {sbaMode === 'split' ? (
                      <>
                        <th className="px-1.5 py-2.5 text-center font-semibold">Ind</th>
                        <th className="px-1.5 py-2.5 text-center font-semibold">Grp</th>
                        <th className="px-1.5 py-2.5 text-center font-semibold">Tst</th>
                        <th className="px-1.5 py-2.5 text-center font-semibold">Prj</th>
                      </>
                    ) : (
                      <th className="px-2 py-2.5 text-center font-semibold">SBA /60</th>
                    )}
                    <th className="px-2 py-2.5 text-center font-semibold">SBA /50</th>
                    <th className="px-2 py-2.5 text-center font-semibold">Exam /100</th>
                    <th className="px-2 py-2.5 text-center font-semibold">Exam /50</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu) => {
                    const d = sbaDrafts[stu.id] || {
                      individual: '',
                      group: '',
                      test: '',
                      project: '',
                      bulk: '',
                    };
                    const raw60 =
                      sbaMode === 'split'
                        ? round1(
                            Math.max(0, Math.min(15, toNumberOrZero(d.individual))) +
                              Math.max(0, Math.min(15, toNumberOrZero(d.group))) +
                              Math.max(0, Math.min(15, toNumberOrZero(d.test))) +
                              Math.max(0, Math.min(15, toNumberOrZero(d.project))),
                          )
                        : round1(Math.max(0, Math.min(60, toNumberOrZero(d.bulk))));
                    const sba50 = round1((raw60 / 60) * 50);
                    const raw100 = Math.max(0, Math.min(100, toNumberOrZero(examDrafts[stu.id] || '')));
                    const exam50 = round1(raw100 * 0.5);
                    const total = round1(sba50 + exam50);

                    const updateSba = (field: keyof SbaDraft, val: string) =>
                      setSbaDrafts((prev) => ({
                        ...prev,
                        [stu.id]: {
                          ...(prev[stu.id] || {
                            individual: '',
                            group: '',
                            test: '',
                            project: '',
                            bulk: '',
                          }),
                          [field]: val,
                        },
                      }));

                    return (
                      <tr key={stu.id}>
                        <td className="px-3 py-2 font-semibold text-slate-900">{stu.name}</td>
                        {sbaMode === 'split' ? (
                          <>
                            <td className="px-1 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.individual}
                                onChange={(e) => updateSba('individual', e.target.value)}
                                className="h-10 w-[4.5rem] rounded-lg border-2 border-slate-500 bg-white px-1 text-center text-base"
                              />
                            </td>
                            <td className="px-1 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.group}
                                onChange={(e) => updateSba('group', e.target.value)}
                                className="h-10 w-[4.5rem] rounded-lg border-2 border-slate-500 bg-white px-1 text-center text-base"
                              />
                            </td>
                            <td className="px-1 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.test}
                                onChange={(e) => updateSba('test', e.target.value)}
                                className="h-10 w-[4.5rem] rounded-lg border-2 border-slate-500 bg-white px-1 text-center text-base"
                              />
                            </td>
                            <td className="px-1 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                value={d.project}
                                onChange={(e) => updateSba('project', e.target.value)}
                                className="h-10 w-[4.5rem] rounded-lg border-2 border-slate-500 bg-white px-1 text-center text-base"
                              />
                            </td>
                          </>
                        ) : (
                          <td className="px-2 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={60}
                              step="0.5"
                              value={d.bulk}
                              onChange={(e) => updateSba('bulk', e.target.value)}
                              className="h-10 w-20 rounded-lg border-2 border-slate-500 bg-white px-1 text-center text-base"
                            />
                          </td>
                        )}
                        <td className="px-2 py-2 text-center font-semibold text-slate-700">{sba50}</td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            value={examDrafts[stu.id] ?? ''}
                            onChange={(e) =>
                              setExamDrafts((prev) => ({ ...prev, [stu.id]: e.target.value }))
                            }
                            className="h-10 w-20 rounded-lg border-2 border-slate-500 bg-white px-1 text-center text-base"
                          />
                        </td>
                        <td className="px-2 py-2 text-center font-semibold text-slate-700">{exam50}</td>
                        <td className="px-3 py-2 text-center font-bold text-[#002060]">{total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ModalShell>

      {/* Main Class Teacher ONLY: Remarks & Conduct */}
      {isMainTeacher && (
        <ModalShell
          open={activeModal === 'remarks'}
          onClose={() => setActiveModal(null)}
          title="Remarks & Conduct"
          subtitle="Attitude, conduct, interest, and remarks."
          size="2xl"
        >
          <div className="space-y-4">
            {modalError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
                {modalError}
              </div>
            )}
            {modalNotice && (
              <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800">
                {modalNotice}
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-4">
              {assignedClasses.length > 0 && (
                <div className="min-w-[180px]">
                  <label htmlFor="stf-rem-cls" className={LABEL_CLS}>
                    Class
                  </label>
                  <select
                    id="stf-rem-cls"
                    value={selectedClass}
                    onChange={(e) => setSelectedClass(e.target.value)}
                    className={INPUT_CLS}
                  >
                    {assignedClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                disabled={saving || classStudents.length === 0}
                onClick={handleSaveRemarks}
                className={PRIMARY_BTN_CLS}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save Remarks'}</span>
              </button>
            </div>

            {classStudents.length === 0 ? (
              <p className="rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
                No students in this class yet.
              </p>
            ) : (
              <div className="space-y-3">
                {classStudents.map((stu) => {
                  const r = remarkDrafts[stu.id] || {
                    attitude: '',
                    conduct: '',
                    interest: '',
                    teacherRemarks: '',
                  };
                  const updateR = (field: keyof RemarkDraft, val: string) =>
                    setRemarkDrafts((prev) => ({
                      ...prev,
                      [stu.id]: {
                        ...(prev[stu.id] || {
                          attitude: '',
                          conduct: '',
                          interest: '',
                          teacherRemarks: '',
                        }),
                        [field]: val,
                      },
                    }));
                  const livePresets = dashboard?.remarkPresets ?? DEFAULT_REMARK_PRESETS;
                  const renderPresetField = (
                    field: 'attitude' | 'conduct' | 'interest',
                    label: string,
                    group: { positive: readonly string[]; negative: readonly string[] },
                    placeholder: string,
                  ) => {
                    const key = `${stu.id}:${field}`;
                    const value = r[field];
                    const inPreset = isPresetValue(value, group);
                    const isCustom =
                      Boolean(customRemarkFields[key]) || (value !== '' && !inPreset);
                    const selectValue = isCustom ? CUSTOM_REMARK_VALUE : value;

                    return (
                      <div>
                        <label
                          htmlFor={`stf-${field}-${stu.id}`}
                          className="text-base font-bold text-[#002060]"
                        >
                          {label}
                        </label>
                        <select
                          id={`stf-${field}-${stu.id}`}
                          value={selectValue}
                          onChange={(e) => {
                            const next = e.target.value;
                            if (next === CUSTOM_REMARK_VALUE) {
                              setCustomRemarkFields((prev) => ({ ...prev, [key]: true }));
                              if (inPreset) updateR(field, '');
                            } else {
                              setCustomRemarkFields((prev) => ({ ...prev, [key]: false }));
                              updateR(field, next);
                            }
                          }}
                          className="mt-1 h-11 w-full rounded-lg border-2 border-slate-500 bg-white px-2.5 text-base font-medium text-slate-900 focus:border-[#003da5] focus:ring-2 focus:ring-[#003da5]/15 focus:outline-none"
                        >
                          <option value="">— Select {label} —</option>
                          <optgroup label={`Positive (${group.positive.length})`}>
                            {group.positive.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label={`Needs Improvement (${group.negative.length})`}>
                            {group.negative.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </optgroup>
                          <option value={CUSTOM_REMARK_VALUE}>
                            Other (type your own)...
                          </option>
                        </select>
                        {isCustom && (
                          <input
                            type="text"
                            maxLength={120}
                            value={value}
                            onChange={(e) => updateR(field, e.target.value)}
                            placeholder={placeholder}
                            className="mt-2 h-11 w-full rounded-lg border-2 border-slate-500 bg-white px-3 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#003da5] focus:ring-2 focus:ring-[#003da5]/15 focus:outline-none"
                          />
                        )}
                      </div>
                    );
                  };

                  return (
                    <div
                      key={stu.id}
                      className="rounded-xl border border-slate-300 bg-white p-4 shadow-2xs"
                    >
                      <p className="font-display text-lg font-bold text-[#002060]">
                        {stu.name}{' '}
                        <span className="text-base font-medium text-slate-700">
                          ({stu.studentId})
                        </span>
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-3.5 md:grid-cols-3">
                        {renderPresetField(
                          'attitude',
                          'Attitude',
                          livePresets.attitude,
                          'Type custom attitude...',
                        )}
                        {renderPresetField(
                          'conduct',
                          'Conduct',
                          livePresets.conduct,
                          'Type custom conduct...',
                        )}
                        {renderPresetField(
                          'interest',
                          'Interest',
                          livePresets.interest,
                          'Type custom interest...',
                        )}
                      </div>
                      <div className="mt-3.5">
                        <label
                          htmlFor={`stf-rem-${stu.id}`}
                          className="text-base font-bold text-[#002060]"
                        >
                          Teacher&apos;s Remarks (appears on terminal report)
                        </label>
                        <textarea
                          id={`stf-rem-${stu.id}`}
                          rows={2}
                          maxLength={300}
                          value={r.teacherRemarks}
                          onChange={(e) => updateR('teacherRemarks', e.target.value)}
                          placeholder="Type teacher's remarks for this learner's terminal report..."
                          className="mt-1 w-full rounded-lg border-2 border-slate-500 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#003da5] focus:ring-2 focus:ring-[#003da5]/15 focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </ModalShell>
      )}

      {/* Basic 9 Staff ONLY: Mock Analyzer */}
      {isBasic9Staff && dashboard && (
        <ModalShell
          open={activeModal === 'mock'}
          onClose={() => setActiveModal(null)}
          title={`Mock Analyzer — ${dashboard.mockConfig.title}`}
          subtitle="Marks 0–100, graded 1–9."
          size="2xl"
        >
          <div className="space-y-4">
            {dashboard.school.mockWithheld ? (
              <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-8 text-center text-red-800">
                <h3 className="font-display text-lg font-bold">
                  Mock Analyzer Access Withheld
                </h3>
                <p className="mt-2 text-lg">
                  <strong>Reason:</strong>{' '}
                  {dashboard.school.mockWithheldReason ||
                    'Access has been temporarily withheld by Super Admin. Please contact your school administrator.'}
                </p>
              </div>
            ) : (
              <>
            {modalError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
                {modalError}
              </div>
            )}
            {modalNotice && (
              <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800">
                {modalNotice}
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-surface-mist/60 p-4">
              <div className="min-w-[240px] flex-1 sm:max-w-sm">
                <label htmlFor="stf-mock-sub" className={LABEL_CLS}>
                  Subject (No SBA · Exact Mark 0–100)
                </label>
                <select
                  id="stf-mock-sub"
                  value={mockSubject}
                  onChange={(e) => setMockSubject(e.target.value)}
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
                disabled={saving || dashboard.mockStudents.length === 0}
                onClick={handleSaveMockMarks}
                className={PRIMARY_BTN_CLS}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Submitting...' : 'Submit Mock Marks'}</span>
              </button>
            </div>

            {dashboard.mockStudents.length === 0 ? (
              <p className="rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
                No Basic 9 students found in your assigned class(es) yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[540px] border-collapse text-left text-lg">
                  <thead>
                    <tr className="bg-surface-mist text-[#002060]">
                      <th className="px-4 py-2.5 font-semibold">Candidate</th>
                      <th className="px-3 py-2.5 font-semibold">Class</th>
                      <th className="px-3 py-2.5 text-center font-semibold">Exact Mark (0–100)</th>
                      <th className="px-3 py-2.5 text-center font-semibold">BECE Grade</th>
                      <th className="px-4 py-2.5 font-semibold">Remark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard.mockStudents.map((stu) => {
                      const rawStr = mockDrafts[stu.id] ?? '';
                      const hasVal = rawStr.trim() !== '';
                      const graded = hasVal
                        ? computeBeceGrade(
                            Math.max(0, Math.min(100, toNumberOrZero(rawStr))),
                            dashboard.mockConfig.grading,
                          )
                        : null;
                      return (
                        <tr key={stu.id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {stu.name}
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
                                setMockDrafts((prev) => ({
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
              </>
            )}
          </div>
        </ModalShell>
      )}

      {/* Attendance Modal (Main Class Teacher only) */}
      {isMainTeacher && (
        <ModalShell
          open={activeModal === 'attendance'}
          onClose={() => setActiveModal(null)}
          title="Attendance"
          subtitle="Record daily, weekly, or termly attendance."
          size="xl"
        >
          <div className="space-y-5">
            {modalError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700"
              >
                {modalError}
              </div>
            )}
            {modalNotice && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800"
              >
                {modalNotice}
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-surface-mist/60 p-4">
              <div className="flex flex-wrap items-end gap-3">
                {assignedClasses.length > 1 && (
                  <div className="min-w-[140px]">
                    <label htmlFor="stf-att-class" className={LABEL_CLS}>
                      Class
                    </label>
                    <select
                      id="stf-att-class"
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {assignedClasses.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <span className={LABEL_CLS}>Mode</span>
                  <div className="flex rounded-xl border border-slate-200 bg-white p-1">
                    {(['daily', 'weekly', 'termly'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setAttMode(mode);
                          setModalNotice(null);
                          setModalError(null);
                        }}
                        className={`rounded-lg px-3.5 py-2 text-base font-bold capitalize transition-colors sm:text-lg ${
                          attMode === mode
                            ? 'bg-[#002060] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {attMode === 'daily' && (
                  <div>
                    <label htmlFor="stf-att-date" className={LABEL_CLS}>
                      Date
                    </label>
                    <input
                      id="stf-att-date"
                      type="date"
                      value={attDate}
                      onChange={(e) => setAttDate(e.target.value)}
                      className={INPUT_CLS}
                    />
                  </div>
                )}

                {attMode === 'weekly' && (
                  <div>
                    <label htmlFor="stf-att-week" className={LABEL_CLS}>
                      Week
                    </label>
                    <select
                      id="stf-att-week"
                      value={attWeek}
                      onChange={(e) => setAttWeek(e.target.value)}
                      className={INPUT_CLS}
                    >
                      {Array.from({ length: 20 }, (_, i) => `Week ${i + 1}`).map((wk) => (
                        <option key={wk} value={wk}>
                          {wk}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={saving || classStudents.length === 0}
                onClick={handleSaveAttendance}
                className={PRIMARY_BTN_CLS}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
              </button>
            </div>

            {classStudents.length === 0 ? (
              <p className="rounded-xl bg-surface-mist px-4 py-10 text-center text-lg text-slate-600">
                No students in your assigned class yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[460px] border-collapse text-left text-lg">
                  <thead>
                    <tr className="bg-surface-mist text-[#002060]">
                      <th className="px-4 py-2.5 font-semibold">Student</th>
                      <th className="px-3 py-2.5 text-center font-semibold">
                        {attMode === 'daily'
                          ? 'Present'
                          : attMode === 'weekly'
                            ? 'Days Present (0–7)'
                            : 'Total Present'}
                      </th>
                      <th className="px-4 py-2.5 text-center font-semibold">Saved Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classStudents.map((stu) => {
                      const rec = dashboard?.attendance?.find((a) => a.studentRecordId === stu.id);
                      const totalDays = dashboard?.config.attendanceTotal ?? 0;
                      const savedDisplay =
                        totalDays > 0
                          ? `${rec?.presentCount ?? 0} / ${totalDays}`
                          : String(rec?.presentCount ?? 0);
                      return (
                        <tr key={stu.id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {stu.name}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {attMode === 'daily' ? (
                              <input
                                type="checkbox"
                                checked={Boolean(attDailyDrafts[stu.id])}
                                onChange={(e) =>
                                  setAttDailyDrafts((prev) => ({
                                    ...prev,
                                    [stu.id]: e.target.checked,
                                  }))
                                }
                                aria-label={`Mark ${stu.name} present`}
                                className="h-5 w-5 rounded border-slate-300 text-[#059669] accent-[#059669]"
                              />
                            ) : attMode === 'weekly' ? (
                              <input
                                type="number"
                                min={0}
                                max={7}
                                step={1}
                                value={attWeeklyDrafts[stu.id] ?? ''}
                                onChange={(e) =>
                                  setAttWeeklyDrafts((prev) => ({
                                    ...prev,
                                    [stu.id]: e.target.value,
                                  }))
                                }
                                placeholder="0–7"
                                className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold"
                              />
                            ) : (
                              <input
                                type="number"
                                min={0}
                                max={totalDays > 0 ? totalDays : 300}
                                step={1}
                                value={attTermlyDrafts[stu.id] ?? ''}
                                onChange={(e) =>
                                  setAttTermlyDrafts((prev) => ({
                                    ...prev,
                                    [stu.id]: e.target.value,
                                  }))
                                }
                                placeholder="0"
                                className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold"
                              />
                            )}
                          </td>
                          <td className="px-4 py-2 text-center font-display text-lg font-bold text-[#002060]">
                            {savedDisplay}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </ModalShell>
      )}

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
        id="staff-sidebar"
        aria-label="Staff navigation"
        aria-hidden={!sidebarOpen}
        className={`fixed top-0 right-0 z-50 flex h-full w-72 max-w-[82vw] flex-col bg-[#002060] text-white shadow-2xl transition-transform duration-200 ease-out sm:w-80 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-[88px] shrink-0 items-center justify-start border-b border-white/15 px-4 sm:h-[96px] sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close staff menu"
            tabIndex={sidebarOpen ? 0 : -1}
            className="inline-flex h-12 w-12 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ArrowRight className="h-7 w-7" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-5">
          {menuActions.map((act) => (
            <button
              key={act.id}
              type="button"
              tabIndex={sidebarOpen ? 0 : -1}
              onClick={() => openModal(act.id)}
              className={`flex w-full items-center gap-3.5 rounded-xl px-4 py-4 text-left font-display text-xl font-bold text-white transition-colors hover:bg-white/10 sm:text-2xl ${
                activeModal === act.id ? 'bg-white/15' : ''
              }`}
            >
              {getIcon(act.id)}
              <span>{act.label}</span>
            </button>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/15 px-4 py-4">
          <button
            type="button"
            tabIndex={sidebarOpen ? 0 : -1}
            onClick={handleLogOut}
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
