import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Link2,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Settings,
  Trash2,
} from 'lucide-react';
import {
  generateMockPortalLink,
  saveAdminMockScores,
  updateMockConfig,
} from '../../lib/api';
import type {
  MockGradeBand,
  MockSubject,
  SchoolDashboardData,
} from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  SECONDARY_BTN_CLS,
  toNumberOrZero,
} from './constants';
import {
  compileMockMasterList,
  computeBeceGrade,
  downloadMockMasterCsv,
  isBasic9ClassName,
  slugifySchoolName,
} from './mockUtils';

interface MockAnalyzerModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

type MockTab = 'master' | 'entry' | 'link' | 'config';

export function MockAnalyzerModal({
  open,
  token,
  data,
  onUpdated,
  onClose,
}: MockAnalyzerModalProps) {
  const [tab, setTab] = useState<MockTab>('master');
  const [compiled, setCompiled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Entry state
  const [entrySubject, setEntrySubject] = useState(data.mockConfig.subjects[0]?.name ?? 'English');
  const [draftMarks, setDraftMarks] = useState<Record<string, string>>({});
  const [savingMarks, setSavingMarks] = useState(false);

  // Link state
  const [generatingLink, setGeneratingLink] = useState(false);
  const [copied, setCopied] = useState(false);

  // Config state
  const [cfgTitle, setCfgTitle] = useState(data.mockConfig.title);
  const [cfgSubjects, setCfgSubjects] = useState<MockSubject[]>(() =>
    data.mockConfig.subjects.map((s) => ({ ...s })),
  );
  const [cfgGrading, setCfgGrading] = useState<MockGradeBand[]>(() =>
    data.mockConfig.grading.map((b) => ({ ...b })),
  );
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCat, setNewSubjectCat] = useState<'core' | 'elective'>('elective');
  const [savingCfg, setSavingCfg] = useState(false);

  useEffect(() => {
    setCfgTitle(data.mockConfig.title);
    setCfgSubjects(data.mockConfig.subjects.map((s) => ({ ...s })));
    setCfgGrading(data.mockConfig.grading.map((b) => ({ ...b })));
    if (
      data.mockConfig.subjects.length > 0 &&
      !data.mockConfig.subjects.some((s) => s.name === entrySubject)
    ) {
      setEntrySubject(data.mockConfig.subjects[0].name);
    }
  }, [data.mockConfig]); // eslint-disable-line react-hooks/exhaustive-deps

  const basic9Students = useMemo(
    () =>
      data.students
        .filter((s) => isBasic9ClassName(s.className))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data.students],
  );

  // Hydrate marks draft for selected subject
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const stu of basic9Students) {
      const existing = data.mockScores.find(
        (sc) =>
          sc.studentRecordId === stu.id &&
          sc.subjectName.toLowerCase() === entrySubject.toLowerCase(),
      );
      next[stu.id] = existing !== undefined ? String(existing.mark) : '';
    }
    setDraftMarks(next);
  }, [entrySubject, basic9Students, data.mockScores]);

  const masterRows = useMemo(
    () => compileMockMasterList(data.students, data.mockConfig, data.mockScores),
    [data.students, data.mockConfig, data.mockScores],
  );

  const coreSubjects = data.mockConfig.subjects.filter((s) => s.category === 'core');
  const electiveSubjects = data.mockConfig.subjects.filter((s) => s.category === 'elective');
  const completeCount = masterRows.filter((r) => r.complete).length;

  const mockPortalUrl = data.school.mockPortalToken
    ? `${window.location.origin}/?school=${encodeURIComponent(
        slugifySchoolName(data.school.name),
      )}&mockPortal=${encodeURIComponent(data.school.mockPortalToken)}`
    : '';

  const handleSaveMarks = async () => {
    if (!entrySubject || basic9Students.length === 0 || savingMarks) return;
    setSavingMarks(true);
    setError(null);
    setNotice(null);
    try {
      const entries = basic9Students
        .filter((stu) => (draftMarks[stu.id] ?? '').trim() !== '')
        .map((stu) => ({
          studentRecordId: stu.id,
          mark: Math.max(0, Math.min(100, toNumberOrZero(draftMarks[stu.id] || ''))),
        }));
      if (entries.length === 0) {
        setError('Enter at least one student mark before saving.');
        setSavingMarks(false);
        return;
      }
      const updated = await saveAdminMockScores(token, {
        subjectName: entrySubject,
        entries,
      });
      onUpdated(updated);
      setCompiled(true);
      setNotice(`Saved and BECE-graded ${entries.length} mark(s) for ${entrySubject}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save mock marks.');
    } finally {
      setSavingMarks(false);
    }
  };

  const handleGenerateLink = async (regenerate: boolean) => {
    setGeneratingLink(true);
    setError(null);
    setNotice(null);
    setCopied(false);
    try {
      const updated = await generateMockPortalLink(token, regenerate);
      onUpdated(updated);
      setNotice(
        regenerate
          ? 'New Mock URL generated. Previous mock portal sessions have been cleared.'
          : 'Shareable Basic 9 Mock URL generated.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate mock URL.');
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleCopyLink = async () => {
    if (!mockPortalUrl) return;
    try {
      await navigator.clipboard.writeText(mockPortalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.createElement('input');
      input.value = mockPortalUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleAddSubject = () => {
    const clean = newSubjectName.trim();
    if (!clean) return;
    if (cfgSubjects.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
      setError('This mock subject already exists.');
      return;
    }
    setCfgSubjects((prev) => [...prev, { name: clean, category: newSubjectCat }]);
    setNewSubjectName('');
    setError(null);
  };

  const handleSaveConfig = async () => {
    setSavingCfg(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateMockConfig(token, {
        title: cfgTitle.trim() || 'BECE Mock Examination',
        subjects: cfgSubjects,
        grading: cfgGrading,
      });
      onUpdated(updated);
      setNotice('Mock grading system and subjects saved. All saved marks were automatically re-graded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save mock configuration.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleCompile = () => {
    setCompiled(true);
    setTab('master');
    setError(null);
    setNotice(
      `Compiled Basic 9 master list for ${masterRows.length} candidate(s) using 4 Core + Best 2 Electives.`,
    );
  };

  const handleDownloadCsv = () => {
    downloadMockMasterCsv(data.school.name, data.mockConfig, masterRows);
  };

  const handlePrintMaster = () => {
    window.print();
  };

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        title="Mock Analyzer — Basic 9"
        subtitle="BECE 1–9 grading and master list."
        size="2xl"
      >
        <div className="space-y-5">
          {data.school.mockWithheld ? (
            <div className="rounded-2xl border-2 border-red-200 bg-red-50 px-6 py-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Lock className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-red-800">
                Mock Analyzer Access Withheld
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-lg text-red-800">
                Super Admin has temporarily withheld your school&apos;s access to the Basic 9 BECE Mock Analyzer.
              </p>
              <div className="mx-auto mt-4 max-w-lg rounded-xl border border-red-200 bg-white px-4 py-3 text-left text-lg text-slate-800">
                <p className="text-base font-bold uppercase tracking-wide text-red-700">
                  Reason from Super Admin
                </p>
                <p className="mt-1 whitespace-pre-line font-medium">
                  {data.school.mockWithheldReason ||
                    'Please contact Admoh Edu Consult to restore Mock Analyzer access.'}
                </p>
              </div>
            </div>
          ) : (
            <>
          {/* Tabs */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-surface-mist p-1.5">
            {[
              { id: 'master' as const, label: 'Master List', icon: Award },
              { id: 'entry' as const, label: 'Enter Marks (No SBA)', icon: FileSpreadsheet },
              { id: 'link' as const, label: 'Mock URL Link', icon: Link2 },
              { id: 'config' as const, label: 'Configure Grading', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-base font-bold whitespace-nowrap transition-colors sm:flex-initial sm:text-lg ${
                    tab === item.id
                      ? 'bg-[#002060] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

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

          {/* TAB 1: MASTER LIST */}
          {tab === 'master' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-surface-mist/60 p-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#002060]">
                    {data.mockConfig.title}
                  </h3>
                  <p className="text-base text-slate-600">
                    {basic9Students.length} Basic 9 candidate{basic9Students.length === 1 ? '' : 's'} ·{' '}
                    {completeCount} complete aggregate{completeCount === 1 ? '' : 's'} (4 Core + Best 2 Electives)
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCompile}
                    className={PRIMARY_BTN_CLS}
                  >
                    <Award className="h-4 w-4" aria-hidden="true" />
                    <span>Compile Master List</span>
                  </button>
                  <button
                    type="button"
                    disabled={masterRows.length === 0}
                    onClick={handleDownloadCsv}
                    className={SECONDARY_BTN_CLS}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Download Excel / CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={masterRows.length === 0}
                    onClick={handlePrintMaster}
                    className={SECONDARY_BTN_CLS}
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Print / PDF</span>
                  </button>
                </div>
              </div>

              {basic9Students.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-surface-mist/50 px-6 py-14 text-center">
                  <Award className="mx-auto h-10 w-10 text-[#002060]/40" aria-hidden="true" />
                  <h4 className="mt-3 font-display text-lg font-bold text-[#002060]">
                    No Basic 9 students found yet
                  </h4>
                  <p className="mt-1 text-lg text-slate-600">
                    Add learners assigned to <strong>Basic 9</strong> (or Basic 9 A, B, etc.) in the Students menu to use the Mock Analyzer.
                  </p>
                </div>
              ) : (
                compiled && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[920px] border-collapse text-left text-base">
                        <thead>
                          <tr className="bg-[#002060] text-white">
                            <th className="sticky left-0 z-10 border-r border-white/15 bg-[#002060] px-3 py-2.5 font-bold">
                              Pos
                            </th>
                            <th className="sticky left-12 z-10 border-r border-white/15 bg-[#002060] px-3 py-2.5 font-bold">
                              Candidate Name
                            </th>
                            {coreSubjects.map((sub) => (
                              <th
                                key={sub.name}
                                className="border-r border-white/15 px-2.5 py-2.5 text-center font-bold"
                                title="Core Subject"
                              >
                                <div className="whitespace-nowrap">{sub.name}</div>
                                <div className="text-sm font-medium text-amber-300">Core</div>
                              </th>
                            ))}
                            {electiveSubjects.map((sub) => (
                              <th
                                key={sub.name}
                                className="border-r border-white/15 px-2.5 py-2.5 text-center font-bold"
                                title="Elective Subject"
                              >
                                <div className="whitespace-nowrap">{sub.name}</div>
                                <div className="text-sm font-medium text-blue-200">Elective</div>
                              </th>
                            ))}
                            <th className="border-r border-white/15 px-2.5 py-2.5 text-center font-bold">
                              Best 2 Electives
                            </th>
                            <th className="bg-[#0b3c8a] px-3 py-2.5 text-center font-extrabold">
                              Aggregate (6)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {masterRows.map((row) => {
                            const bestSet = new Set(row.bestElectives.map((e) => e.subjectName));
                            return (
                              <tr key={row.student.id} className="hover:bg-surface-mist/60">
                                <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2.5 font-bold text-[#002060]">
                                  {row.positionLabel}
                                </td>
                                <td className="sticky left-12 z-10 border-r border-slate-200 bg-white px-3 py-2.5">
                                  <p className="whitespace-nowrap font-bold text-slate-900">
                                    {row.student.name}
                                  </p>
                                  <p className="text-sm text-slate-700">
                                    {row.student.className}
                                    {row.student.studentId ? ` · ${row.student.studentId}` : ''}
                                  </p>
                                </td>
                                {coreSubjects.map((sub) => {
                                  const res = row.subjectResults[sub.name];
                                  return (
                                    <td
                                      key={sub.name}
                                      className="border-r border-slate-100 px-2.5 py-2.5 text-center"
                                    >
                                      {res ? (
                                        <div>
                                          <span className="font-semibold text-slate-900">
                                            {res.mark}
                                          </span>{' '}
                                          <span className="font-extrabold text-[#002060]">
                                            ({res.grade})
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="text-slate-500">—</span>
                                      )}
                                    </td>
                                  );
                                })}
                                {electiveSubjects.map((sub) => {
                                  const res = row.subjectResults[sub.name];
                                  const picked = bestSet.has(sub.name);
                                  return (
                                    <td
                                      key={sub.name}
                                      className={`border-r border-slate-100 px-2.5 py-2.5 text-center ${
                                        picked ? 'bg-emerald-50/70' : ''
                                      }`}
                                    >
                                      {res ? (
                                        <div>
                                          <span className="font-semibold text-slate-900">
                                            {res.mark}
                                          </span>{' '}
                                          <span
                                            className={`font-extrabold ${
                                              picked ? 'text-emerald-700' : 'text-slate-600'
                                            }`}
                                          >
                                            ({res.grade})
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="text-slate-500">—</span>
                                      )}
                                    </td>
                                  );
                                })}
                                <td className="border-r border-slate-200 px-2.5 py-2.5 text-center text-sm font-medium text-emerald-800">
                                  {row.bestElectives.length > 0
                                    ? row.bestElectives
                                        .map((e) => `${e.subjectName} (${e.grade})`)
                                        .join(', ')
                                    : '—'}
                                </td>
                                <td className="bg-blue-50/60 px-3 py-2.5 text-center">
                                  {row.complete && row.totalAggregate !== null ? (
                                    <span className="font-display text-base font-extrabold text-[#002060]">
                                      {row.totalAggregate}
                                    </span>
                                  ) : (
                                    <div>
                                      <span className="font-bold text-amber-700">
                                        {row.partialAggregate > 0
                                          ? `${row.partialAggregate}*`
                                          : '—'}
                                      </span>
                                      <p className="text-xs font-semibold uppercase text-amber-700">
                                        Incomplete
                                      </p>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}
              <p className="text-base text-slate-700">
                Green-shaded elective cells indicate each candidate&apos;s best 2 electives counted in their 6-subject BECE aggregate (4 Core + Best 2 Electives). Lower aggregate is better (best possible is 6).
              </p>
            </div>
          )}

          {/* TAB 2: DIRECT MARK ENTRY (NO SBA) */}
          {tab === 'entry' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-surface-mist/60 p-4">
                <div className="min-w-[240px] flex-1 sm:max-w-sm">
                  <label htmlFor="mock-entry-sub" className={LABEL_CLS}>
                    Subject (Exact Mark 0–100 · No SBA)
                  </label>
                  <select
                    id="mock-entry-sub"
                    value={entrySubject}
                    onChange={(e) => setEntrySubject(e.target.value)}
                    className={INPUT_CLS}
                  >
                    <optgroup label="Core Subjects (All 4 Counted)">
                      {coreSubjects.map((sub) => (
                        <option key={sub.name} value={sub.name}>
                          {sub.name} (Core)
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Elective Subjects (Best 2 Counted)">
                      {electiveSubjects.map((sub) => (
                        <option key={sub.name} value={sub.name}>
                          {sub.name} (Elective)
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <button
                  type="button"
                  disabled={savingMarks || basic9Students.length === 0}
                  onClick={handleSaveMarks}
                  className={PRIMARY_BTN_CLS}
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{savingMarks ? 'Grading & Saving...' : 'Save & Auto-Grade Marks'}</span>
                </button>
              </div>

              {basic9Students.length === 0 ? (
                <p className="rounded-xl bg-surface-mist px-4 py-12 text-center text-lg text-slate-600">
                  No Basic 9 students added yet. Add learners to Basic 9 first.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full min-w-[560px] border-collapse text-left text-lg">
                    <thead>
                      <tr className="bg-surface-mist text-[#002060]">
                        <th className="px-4 py-2.5 font-semibold">Student</th>
                        <th className="px-3 py-2.5 font-semibold">Class</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Exact Mark (0–100)</th>
                        <th className="px-3 py-2.5 text-center font-semibold">BECE Grade (1–9)</th>
                        <th className="px-4 py-2.5 font-semibold">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {basic9Students.map((stu) => {
                        const rawStr = draftMarks[stu.id] ?? '';
                        const hasVal = rawStr.trim() !== '';
                        const numVal = Math.max(0, Math.min(100, toNumberOrZero(rawStr)));
                        const graded = hasVal
                          ? computeBeceGrade(numVal, data.mockConfig.grading)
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
            </div>
          )}

          {/* TAB 3: GENERATE MOCK URL */}
          {tab === 'link' && (
            <div className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50/60 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#002060]">
                    Basic 9 Mock Teacher Upload URL
                  </h3>
                  <p className="mt-1 max-w-2xl text-lg text-slate-700">
                    Share this link with your Basic 9 teachers. When they open it, they sign in with their <strong>Staff ID</strong> only and upload exact subject marks (no SBA). Only staff assigned to Basic 9 classes can access this link.
                  </p>
                </div>
                {!data.school.mockPortalToken ? (
                  <button
                    type="button"
                    disabled={generatingLink}
                    onClick={() => handleGenerateLink(false)}
                    className={PRIMARY_BTN_CLS}
                  >
                    <Link2 className="h-4 w-4" aria-hidden="true" />
                    <span>{generatingLink ? 'Generating...' : 'Generate Mock URL'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={generatingLink}
                    onClick={() => handleGenerateLink(true)}
                    className={SECONDARY_BTN_CLS}
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${generatingLink ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Regenerate URL</span>
                  </button>
                )}
              </div>

              {mockPortalUrl && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    readOnly
                    value={mockPortalUrl}
                    aria-label="Mock Portal URL"
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-11 flex-1 rounded-xl border border-blue-200 bg-white px-3.5 text-base font-medium text-slate-800 sm:text-lg"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={PRIMARY_BTN_CLS}
                  >
                    {copied ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copied!' : 'Copy Mock URL'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: CONFIGURE GRADING & SUBJECTS */}
          {tab === 'config' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-surface-mist/50 p-5">
                <label htmlFor="mock-title-input" className={LABEL_CLS}>
                  Mock Examination Title
                </label>
                <input
                  id="mock-title-input"
                  type="text"
                  value={cfgTitle}
                  onChange={(e) => setCfgTitle(e.target.value)}
                  placeholder="e.g. Mock 1 — 2027 BECE Preparation"
                  className={`${INPUT_CLS} max-w-md`}
                />
              </div>

              {/* Subjects Core vs Elective */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-display text-base font-bold text-[#002060]">
                  Mock Subjects (Core vs Elective)
                </h3>
                <p className="mt-0.5 text-base text-slate-600">
                  Aggregate uses all 4 Core subjects plus each candidate&apos;s best 2 Elective subjects.
                </p>

                <div className="mt-4 flex flex-wrap items-end gap-2">
                  <div className="min-w-[200px] flex-1">
                    <label htmlFor="mock-new-sub" className={LABEL_CLS}>
                      Add Subject
                    </label>
                    <input
                      id="mock-new-sub"
                      type="text"
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      placeholder="e.g. Home Economics, Arabic"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div className="w-36">
                    <label htmlFor="mock-new-cat" className={LABEL_CLS}>
                      Type
                    </label>
                    <select
                      id="mock-new-cat"
                      value={newSubjectCat}
                      onChange={(e) => setNewSubjectCat(e.target.value as 'core' | 'elective')}
                      className={INPUT_CLS}
                    >
                      <option value="core">Core</option>
                      <option value="elective">Elective</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSubject}
                    className={PRIMARY_BTN_CLS}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {cfgSubjects.map((sub, idx) => (
                    <div
                      key={`${sub.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-surface-mist/50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-lg font-semibold text-slate-900">
                          {sub.name}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setCfgSubjects((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? {
                                      ...s,
                                      category: s.category === 'core' ? 'elective' : 'core',
                                    }
                                  : s,
                              ),
                            )
                          }
                          className={`rounded-lg px-2 py-1 text-sm font-bold ${
                            sub.category === 'core'
                              ? 'bg-[#002060] text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {sub.category === 'core' ? 'Core' : 'Elective'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCfgSubjects((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove ${sub.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* BECE Grading Table (1-9) */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-display text-base font-bold text-[#002060]">
                  BECE Grading System (1–9)
                </h3>
                <p className="mt-0.5 text-base text-slate-600">
                  Adjust score ranges, grades (1 = Highest, 9 = Lowest), and remarks. Saving automatically re-grades existing mock marks.
                </p>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[500px] border-collapse text-left text-lg">
                    <thead>
                      <tr className="border-b border-slate-200 text-base font-semibold uppercase tracking-wide text-slate-700">
                        <th className="py-2 pr-3">Min %</th>
                        <th className="py-2 pr-3">Max %</th>
                        <th className="py-2 pr-3">BECE Grade (1–9)</th>
                        <th className="py-2 pr-3">Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cfgGrading.map((band, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 pr-3">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={band.minScore}
                              onChange={(e) =>
                                setCfgGrading((prev) =>
                                  prev.map((b, i) =>
                                    i === idx
                                      ? { ...b, minScore: Number(e.target.value) || 0 }
                                      : b,
                                  ),
                                )
                              }
                              className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg"
                            />
                          </td>
                          <td className="py-1.5 pr-3">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={band.maxScore}
                              onChange={(e) =>
                                setCfgGrading((prev) =>
                                  prev.map((b, i) =>
                                    i === idx
                                      ? { ...b, maxScore: Number(e.target.value) || 0 }
                                      : b,
                                  ),
                                )
                              }
                              className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg"
                            />
                          </td>
                          <td className="py-1.5 pr-3">
                            <input
                              type="number"
                              min={1}
                              max={9}
                              value={band.grade}
                              onChange={(e) =>
                                setCfgGrading((prev) =>
                                  prev.map((b, i) =>
                                    i === idx
                                      ? {
                                          ...b,
                                          grade: Math.max(1, Math.min(9, Number(e.target.value) || 9)),
                                        }
                                      : b,
                                  ),
                                )
                              }
                              className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg font-bold text-[#002060]"
                            />
                          </td>
                          <td className="py-1.5 pr-3">
                            <input
                              type="text"
                              value={band.remark}
                              onChange={(e) =>
                                setCfgGrading((prev) =>
                                  prev.map((b, i) =>
                                    i === idx ? { ...b, remark: e.target.value } : b,
                                  ),
                                )
                              }
                              className="h-11 w-full min-w-[160px] rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    disabled={savingCfg}
                    onClick={handleSaveConfig}
                    className={PRIMARY_BTN_CLS}
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>{savingCfg ? 'Saving...' : 'Save Mock Grading & Subjects'}</span>
                  </button>
                </div>
              </section>
            </div>
          )}
            </>
          )}
        </div>
      </ModalShell>

      {/* Dedicated A4 Landscape print container for Master List */}
      {open && !data.school.mockWithheld && tab === 'master' && masterRows.length > 0 && (
        <div className="print-only-root print-landscape-root hidden bg-white p-2 text-slate-900">
          <div className="mb-3 border-b-2 border-[#002060] pb-2 text-center">
            <h1 className="font-display text-lg font-extrabold uppercase text-[#002060]">
              {data.school.name}
            </h1>
            <p className="text-base font-semibold text-slate-700">
              {data.mockConfig.title} — Basic 9 (BECE) Master List
            </p>
            <p className="text-sm text-slate-700">
              Aggregate computed from all 4 Core subjects + Best 2 Elective subjects (lower is better)
            </p>
          </div>
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-[#002060] text-white">
                <th className="border border-slate-300 px-1.5 py-1">Pos</th>
                <th className="border border-slate-300 px-1.5 py-1 text-left">Candidate</th>
                <th className="border border-slate-300 px-1 py-1">Class</th>
                {coreSubjects.map((s) => (
                  <th key={s.name} className="border border-slate-300 px-1 py-1">
                    {s.name}*
                  </th>
                ))}
                {electiveSubjects.map((s) => (
                  <th key={s.name} className="border border-slate-300 px-1 py-1">
                    {s.name}
                  </th>
                ))}
                <th className="border border-slate-300 px-1.5 py-1">Best 2 Elect.</th>
                <th className="border border-slate-300 px-1.5 py-1">Agg.</th>
              </tr>
            </thead>
            <tbody>
              {masterRows.map((row) => (
                <tr key={`pr-${row.student.id}`}>
                  <td className="border border-slate-300 px-1 py-1 text-center font-bold">
                    {row.positionLabel}
                  </td>
                  <td className="border border-slate-300 px-1.5 py-1 font-semibold">
                    {row.student.name}
                  </td>
                  <td className="border border-slate-300 px-1 py-1 text-center">
                    {row.student.className}
                  </td>
                  {coreSubjects.map((s) => {
                    const res = row.subjectResults[s.name];
                    return (
                      <td key={s.name} className="border border-slate-300 px-1 py-1 text-center">
                        {res ? `${res.mark} (${res.grade})` : '—'}
                      </td>
                    );
                  })}
                  {electiveSubjects.map((s) => {
                    const res = row.subjectResults[s.name];
                    return (
                      <td key={s.name} className="border border-slate-300 px-1 py-1 text-center">
                        {res ? `${res.mark} (${res.grade})` : '—'}
                      </td>
                    );
                  })}
                  <td className="border border-slate-300 px-1 py-1 text-center">
                    {row.bestElectives.map((e) => `${e.subjectName}(${e.grade})`).join(', ') || '—'}
                  </td>
                  <td className="border border-slate-300 px-1 py-1 text-center font-extrabold">
                    {row.complete && row.totalAggregate !== null ? row.totalAggregate : `${row.partialAggregate}*`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
