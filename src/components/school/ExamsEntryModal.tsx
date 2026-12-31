import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { saveAdminExamScores } from '../../lib/api';
import type { SchoolDashboardData } from '../../types/auth';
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

interface ExamsEntryModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

export function ExamsEntryModal({ open, token, data, onUpdated, onClose }: ExamsEntryModalProps) {
  const [className, setClassName] = useState(data.availableClasses[0] ?? '');
  const [subjectName, setSubjectName] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const examsWithheld = Boolean(data.school.examsWithheld);

  const division = className ? getDivisionForClassName(className) : 'Primary';
  const eligibleSubjects = data.subjects.filter((s) => s.divisions.includes(division));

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
    const next: Record<string, string> = {};
    for (const stu of classStudents) {
      const existing = data.scores.find(
        (sc) => sc.studentRecordId === stu.id && sc.subjectName === subjectName,
      );
      next[stu.id] = existing?.examRaw100 !== undefined ? String(existing.examRaw100) : '';
    }
    setDrafts(next);
  }, [className, subjectName, data.scores]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (examsWithheld) {
      setError('Exams entry is locked by Super Admin.');
      return;
    }
    if (!className || !subjectName || classStudents.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const entries = classStudents.map((stu) => ({
        studentRecordId: stu.id,
        examRaw100: Math.max(0, Math.min(100, toNumberOrZero(drafts[stu.id] || ''))),
      }));
      const updated = await saveAdminExamScores(token, { className, subjectName, entries });
      onUpdated(updated);
      setNotice(`Saved for ${className} — ${subjectName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save exam scores.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Exams Entry"
      subtitle="100% converts to 50%"
      size="2xl"
    >
      <div className="space-y-5">
        {examsWithheld && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-semibold text-red-800">
            Exams entry is locked by Super Admin.
          </div>
        )}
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

        <StaffPortalLinkPanel
          token={token}
          schoolName={data.school.name}
          portalToken={data.school.staffPortalToken}
          title="Staff Link"
          description="Share with staff to enter exam marks."
          onUpdated={onUpdated}
        />

        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 sm:max-w-lg">
              <div>
                <label htmlFor="exm-class" className={LABEL_CLS}>
                  Class
                </label>
                <select
                  id="exm-class"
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
                <label htmlFor="exm-subject" className={LABEL_CLS}>
                  Subject ({division})
                </label>
                <select
                  id="exm-subject"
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
              disabled={examsWithheld || saving || !subjectName || classStudents.length === 0}
              onClick={handleSave}
              className={PRIMARY_BTN_CLS}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save Exams'}</span>
            </button>
          </div>

          {!subjectName ? (
            <p className="mt-6 rounded-xl bg-surface-mist px-4 py-10 text-center text-lg text-slate-600">
              Add a subject for <strong>{division}</strong> in the Subjects menu first.
            </p>
          ) : classStudents.length === 0 ? (
            <p className="mt-6 rounded-xl bg-surface-mist px-4 py-10 text-center text-lg text-slate-600">
              No students found in <strong>{className}</strong>.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-lg">
                <thead>
                  <tr className="bg-surface-mist text-[#002060]">
                    <th className="px-4 py-2.5 font-semibold">Student</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Raw Exam /100</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Exam /50%</th>
                    <th className="px-3 py-2.5 text-center font-semibold">SBA /50%</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Total /100%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu) => {
                    const existing = data.scores.find(
                      (sc) => sc.studentRecordId === stu.id && sc.subjectName === subjectName,
                    );
                    const raw100 = Math.max(0, Math.min(100, toNumberOrZero(drafts[stu.id] || '')));
                    const exam50 = round1(raw100 * 0.5);
                    const sba50 = existing?.sba50 ?? 0;
                    const total = round1(sba50 + exam50);
                    return (
                      <tr key={stu.id} className="hover:bg-surface-mist/40">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">{stu.name}</p>
                          <p className="text-sm text-slate-700">{stu.studentId}</p>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.5"
                            disabled={examsWithheld}
                            value={drafts[stu.id] ?? ''}
                            onChange={(e) =>
                              setDrafts((prev) => ({ ...prev, [stu.id]: e.target.value }))
                            }
                            placeholder="0–100"
                            className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold disabled:bg-slate-100 disabled:text-slate-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-center font-semibold text-slate-700">
                          {exam50}
                        </td>
                        <td className="px-3 py-2 text-center text-slate-600">{sba50}</td>
                        <td className="px-4 py-2 text-center font-display font-bold text-[#002060]">
                          {total}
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
