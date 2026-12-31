import { useEffect, useState } from 'react';
import { BookOpen, Calculator, Check, CheckCircle2, Layers, Save, Users } from 'lucide-react';
import { saveAdminSbaScores, updateSchoolConfig } from '../../lib/api';
import type { SbaMode, SchoolDashboardData } from '../../types/auth';
import { ModalShell } from './ModalShell';
import { StaffPortalLinkPanel } from './StaffPortalLinkPanel';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  getDivisionForClassName,
  round1,
  toNumberOrZero,
} from './constants';

interface SbaEntryModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

interface SbaDraft {
  individual: string;
  group: string;
  test: string;
  project: string;
  bulk: string;
}

export function SbaEntryModal({ open, token, data, onUpdated, onClose }: SbaEntryModalProps) {
  const [sbaMode, setSbaMode] = useState<SbaMode>(data.config.sbaMode);
  const [className, setClassName] = useState(data.availableClasses[0] ?? '');
  const [subjectName, setSubjectName] = useState('');
  const [drafts, setDrafts] = useState<Record<string, SbaDraft>>({});
  const [savingMode, setSavingMode] = useState(false);
  const [savingScores, setSavingScores] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sbaWithheld = Boolean(data.school.sbaWithheld);

  const division = className ? getDivisionForClassName(className) : 'Primary';
  const eligibleSubjects = data.subjects.filter((s) => s.divisions.includes(division));

  useEffect(() => {
    setSbaMode(data.config.sbaMode);
  }, [data.config.sbaMode]);

  useEffect(() => {
    if (!className && data.availableClasses.length > 0) {
      setClassName(data.availableClasses[0]);
    }
  }, [className, data.availableClasses]);

  useEffect(() => {
    if (eligibleSubjects.length > 0) {
      setSubjectName((prev) =>
        eligibleSubjects.some((s) => s.name === prev) ? prev : eligibleSubjects[0].name,
      );
    } else {
      setSubjectName('');
    }
  }, [className, data.subjects]); // eslint-disable-line react-hooks/exhaustive-deps

  const classStudents = data.students.filter((s) => s.className === className);

  useEffect(() => {
    const next: Record<string, SbaDraft> = {};
    for (const stu of classStudents) {
      const existing = data.scores.find(
        (sc) => sc.studentRecordId === stu.id && sc.subjectName === subjectName,
      );
      next[stu.id] = {
        individual: existing?.sbaIndividual !== undefined ? String(existing.sbaIndividual) : '',
        group: existing?.sbaGroup !== undefined ? String(existing.sbaGroup) : '',
        test: existing?.sbaTest !== undefined ? String(existing.sbaTest) : '',
        project: existing?.sbaProject !== undefined ? String(existing.sbaProject) : '',
        bulk:
          existing?.sbaBulk !== undefined
            ? String(existing.sbaBulk)
            : existing?.sbaRaw60
              ? String(existing.sbaRaw60)
              : '',
      };
    }
    setDrafts(next);
  }, [className, subjectName, data.scores]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChangeMode = async (mode: SbaMode) => {
    setSbaMode(mode);
    setSavingMode(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSchoolConfig(token, { sbaMode: mode });
      onUpdated(updated);
      setNotice(mode === 'split' ? 'Split SBA selected.' : 'Bulk SBA selected.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch SBA mode.');
    } finally {
      setSavingMode(false);
    }
  };

  const updateDraft = (studentId: string, field: keyof SbaDraft, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || { individual: '', group: '', test: '', project: '', bulk: '' }),
        [field]: value,
      },
    }));
  };

  const computeRowTotals = (studentId: string) => {
    const d = drafts[studentId] || { individual: '', group: '', test: '', project: '', bulk: '' };
    if (sbaMode === 'split') {
      const ind = Math.max(0, Math.min(15, toNumberOrZero(d.individual)));
      const grp = Math.max(0, Math.min(15, toNumberOrZero(d.group)));
      const tst = Math.max(0, Math.min(15, toNumberOrZero(d.test)));
      const prj = Math.max(0, Math.min(15, toNumberOrZero(d.project)));
      const raw60 = round1(ind + grp + tst + prj);
      return { raw60, sba50: round1((raw60 / 60) * 50) };
    }
    const bulk = Math.max(0, Math.min(60, toNumberOrZero(d.bulk)));
    return { raw60: round1(bulk), sba50: round1((bulk / 60) * 50) };
  };

  const handleSave = async () => {
    if (sbaWithheld) {
      setError('SBA entry is locked by Super Admin.');
      return;
    }
    if (!className || !subjectName || classStudents.length === 0 || savingScores) return;
    setSavingScores(true);
    setError(null);
    setNotice(null);
    try {
      const entries = classStudents.map((stu) => {
        const d = drafts[stu.id] || { individual: '', group: '', test: '', project: '', bulk: '' };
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
      const updated = await saveAdminSbaScores(token, { className, subjectName, entries });
      onUpdated(updated);
      setNotice(`Saved for ${className} — ${subjectName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save SBA scores.');
    } finally {
      setSavingScores(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="SBA Entry"
      subtitle="60% converts to 50%"
      size="2xl"
    >
      <div className="space-y-6">
        {sbaWithheld && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-semibold text-red-800"
          >
            SBA entry is locked by Super Admin.
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {/* 1. SBA Mode Configuration */}
        <section className="exec-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#002060]">
                SBA Mode
              </h3>
            </div>
            {savingMode && (
              <span className="text-base font-medium text-slate-700">Saving...</span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={savingMode}
              onClick={() => handleChangeMode('split')}
              className={`group flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                sbaMode === 'split'
                  ? 'border-[#002060] bg-[#002060]/[0.03] ring-1 ring-[#002060]'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  sbaMode === 'split'
                    ? 'bg-[#002060] text-white'
                    : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200/70'
                }`}
              >
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-lg font-bold text-[#002060]">
                    Split SBA
                  </p>
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      sbaMode === 'split'
                        ? 'border-[#002060] bg-[#002060] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {sbaMode === 'split' && <Check className="h-3 w-3" />}
                  </span>
                </div>
                <p className="mt-1 text-base text-slate-600">
                  15 + 15 + 15 + 15 = 60% → 50%
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={savingMode}
              onClick={() => handleChangeMode('bulk')}
              className={`group flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all ${
                sbaMode === 'bulk'
                  ? 'border-[#002060] bg-[#002060]/[0.03] ring-1 ring-[#002060]'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  sbaMode === 'bulk'
                    ? 'bg-[#002060] text-white'
                    : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200/70'
                }`}
              >
                <Calculator className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-lg font-bold text-[#002060]">
                    Bulk SBA
                  </p>
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      sbaMode === 'bulk'
                        ? 'border-[#002060] bg-[#002060] text-white'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {sbaMode === 'bulk' && <Check className="h-3 w-3" />}
                  </span>
                </div>
                <p className="mt-1 text-base text-slate-600">
                  Single score: 0–60% → 50%
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* 2. Shareable Staff Portal Link */}
        <StaffPortalLinkPanel
          token={token}
          schoolName={data.school.name}
          portalToken={data.school.staffPortalToken}
          title="Staff Link"
          description="Share with staff to enter marks."
          onUpdated={onUpdated}
        />

        {/* 3. Direct Admin Score Entry */}
        <section className="exec-card overflow-hidden rounded-2xl">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-slate-50/60 p-5 sm:p-6 lg:flex-row lg:items-end">
            <div className="grid flex-1 grid-cols-1 gap-3.5 sm:max-w-xl sm:grid-cols-2">
              <div>
                <label htmlFor="sba-class" className={LABEL_CLS}>
                  Class
                </label>
                <select
                  id="sba-class"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className={INPUT_CLS}
                >
                  {data.availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sba-subject" className={LABEL_CLS}>
                  Subject · {division}
                </label>
                <select
                  id="sba-subject"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className={INPUT_CLS}
                  disabled={eligibleSubjects.length === 0}
                >
                  {eligibleSubjects.length === 0 ? (
                    <option value="">No subjects for {division}</option>
                  ) : (
                    eligibleSubjects.map((sub) => (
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
              disabled={sbaWithheld || savingScores || !subjectName || classStudents.length === 0}
              onClick={handleSave}
              className={PRIMARY_BTN_CLS}
            >
              {sbaMode === 'bulk' ? (
                <Calculator className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {savingScores
                  ? 'Saving...'
                  : sbaMode === 'bulk'
                    ? 'Convert & Save'
                    : 'Save SBA'}
              </span>
            </button>
          </div>

          {!subjectName ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#002060]/[0.07] text-[#002060]">
                <BookOpen className="h-6 w-6" aria-hidden="true" />
              </div>
              <h4 className="mt-4 font-display text-base font-bold text-[#002060]">
                No subjects for {division}
              </h4>
              <p className="mt-1 text-lg text-slate-600">
                Add subjects in <strong>Subjects</strong> first.
              </p>
            </div>
          ) : classStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#002060]/[0.07] text-[#002060]">
                <Users className="h-6 w-6" aria-hidden="true" />
              </div>
              <h4 className="mt-4 font-display text-base font-bold text-[#002060]">
                No students in {className}
              </h4>
              <p className="mt-1 text-lg text-slate-600">
                Add students in <strong>Students</strong> first.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-left text-lg">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-base font-semibold tracking-wide text-slate-600 uppercase">
                    <th className="px-5 py-3">Student</th>
                    {sbaMode === 'split' ? (
                      <>
                        <th className="px-2 py-3 text-center">Ind. (15)</th>
                        <th className="px-2 py-3 text-center">Group (15)</th>
                        <th className="px-2 py-3 text-center">Test (15)</th>
                        <th className="px-2 py-3 text-center">Project (15)</th>
                      </>
                    ) : (
                      <th className="px-3 py-3 text-center">Raw SBA (0–60)</th>
                    )}
                    <th className="px-3 py-3 text-center">Total /60</th>
                    <th className="px-5 py-3 text-center">Conv. /50%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu) => {
                    const d = drafts[stu.id] || {
                      individual: '',
                      group: '',
                      test: '',
                      project: '',
                      bulk: '',
                    };
                    const { raw60, sba50 } = computeRowTotals(stu.id);
                    return (
                      <tr key={stu.id} className="hover:bg-surface-mist/40">
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-slate-900">{stu.name}</p>
                          <p className="text-sm text-slate-700">{stu.studentId}</p>
                        </td>
                        {sbaMode === 'split' ? (
                          <>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                disabled={sbaWithheld}
                                value={d.individual}
                                onChange={(e) => updateDraft(stu.id, 'individual', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </td>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                disabled={sbaWithheld}
                                value={d.group}
                                onChange={(e) => updateDraft(stu.id, 'group', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </td>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                disabled={sbaWithheld}
                                value={d.test}
                                onChange={(e) => updateDraft(stu.id, 'test', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg disabled:bg-slate-100 disabled:text-slate-500"
                              />
                            </td>
                            <td className="px-2 py-2 text-center">
                              <input
                                type="number"
                                min={0}
                                max={15}
                                step="0.5"
                                disabled={sbaWithheld}
                                value={d.project}
                                onChange={(e) => updateDraft(stu.id, 'project', e.target.value)}
                                className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg disabled:bg-slate-100 disabled:text-slate-500"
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
                              disabled={sbaWithheld}
                              value={d.bulk}
                              onChange={(e) => updateDraft(stu.id, 'bulk', e.target.value)}
                              placeholder="0–60"
                              className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold disabled:bg-slate-100 disabled:text-slate-500"
                            />
                          </td>
                        )}
                        <td className="px-3 py-2 text-center font-semibold text-slate-700">
                          {raw60}
                        </td>
                        <td className="px-3 py-2 text-center font-display font-bold text-[#002060]">
                          {sba50}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </ModalShell>
  );
}
