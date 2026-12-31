import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarCheck, Save } from 'lucide-react';
import { saveAdminAttendance } from '../../lib/api';
import type { SchoolDashboardData } from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  toNumberOrZero,
} from './constants';

interface AttendanceModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (next: SchoolDashboardData) => void;
  onClose: () => void;
}

export function AttendanceModal({
  open,
  token,
  data,
  onUpdated,
  onClose,
}: AttendanceModalProps) {
  const [totalDays, setTotalDays] = useState('0');
  const [selectedClass, setSelectedClass] = useState('');
  const [presentDrafts, setPresentDrafts] = useState<Record<string, string>>({});
  const [savingTotal, setSavingTotal] = useState(false);
  const [savingClass, setSavingClass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const classOptions = data.availableClasses;

  useEffect(() => {
    if (!open) return;
    setTotalDays(String(data.config.attendanceTotal ?? 0));
    setError(null);
    setNotice(null);
    setSelectedClass((prev) =>
      prev && classOptions.includes(prev) ? prev : (classOptions[0] ?? ''),
    );
  }, [open, data.config.attendanceTotal, classOptions]);

  useEffect(() => {
    if (!open) return;
    const next: Record<string, string> = {};
    for (const stu of data.students) {
      const rec = data.attendance.find((a) => a.studentRecordId === stu.id);
      next[stu.id] = rec !== undefined ? String(rec.presentCount) : '';
    }
    setPresentDrafts(next);
  }, [open, data.students, data.attendance, selectedClass]);

  const classStudents = data.students
    .filter((s) => !selectedClass || s.className === selectedClass)
    .sort((a, b) => a.name.localeCompare(b.name));

  const currentTotal = data.config.attendanceTotal ?? 0;

  const handleSaveTotal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSavingTotal(true);
    setError(null);
    setNotice(null);
    try {
      const cleanTotal = Math.max(0, Math.min(300, Math.round(toNumberOrZero(totalDays))));
      const updated = await saveAdminAttendance(token, { totalDays: cleanTotal });
      onUpdated(updated);
      setTotalDays(String(cleanTotal));
      setNotice(`Total attendance set to ${cleanTotal} days for all levels.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save total attendance.');
    } finally {
      setSavingTotal(false);
    }
  };

  const handleSaveClass = async () => {
    if (classStudents.length === 0) return;
    setSavingClass(true);
    setError(null);
    setNotice(null);
    try {
      const entries = classStudents
        .filter((stu) => (presentDrafts[stu.id] ?? '').trim() !== '')
        .map((stu) => ({
          studentRecordId: stu.id,
          presentCount: Math.max(
            0,
            Math.min(300, Math.round(toNumberOrZero(presentDrafts[stu.id] ?? '0'))),
          ),
        }));
      if (entries.length === 0) {
        setError('Enter attendance for at least one student.');
        setSavingClass(false);
        return;
      }
      const cleanTotal = Math.max(0, Math.min(300, Math.round(toNumberOrZero(totalDays))));
      const updated = await saveAdminAttendance(token, {
        totalDays: cleanTotal,
        entries,
      });
      onUpdated(updated);
      setNotice(`Attendance saved for ${entries.length} student(s) in ${selectedClass || 'class'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save class attendance.');
    } finally {
      setSavingClass(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Attendance"
      subtitle="Set total school days once for all levels."
      size="xl"
    >
      <div className="space-y-6">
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
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800"
          >
            {notice}
          </div>
        )}

        {/* Total Attendance (All Levels) */}
        <form
          onSubmit={handleSaveTotal}
          className="exec-card flex flex-col gap-4 rounded-2xl border border-slate-200 bg-surface-mist/60 p-5 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="admin-attendance-total" className={LABEL_CLS}>
              Total Attendance (All Levels)
            </label>
            <input
              id="admin-attendance-total"
              type="number"
              min={0}
              max={300}
              step={1}
              value={totalDays}
              onChange={(e) => setTotalDays(e.target.value)}
              placeholder="e.g. 60"
              className={INPUT_CLS}
            />
          </div>
          <button
            type="submit"
            disabled={savingTotal}
            className={PRIMARY_BTN_CLS}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{savingTotal ? 'Saving...' : 'Save Total'}</span>
          </button>
        </form>

        {/* Class Attendance View & Edit */}
        <div className="exec-card rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <label htmlFor="admin-attendance-class" className={LABEL_CLS}>
                Class
              </label>
              <select
                id="admin-attendance-class"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className={INPUT_CLS}
              >
                {classOptions.length === 0 ? (
                  <option value="">No classes yet</option>
                ) : (
                  classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))
                )}
              </select>
            </div>

            <button
              type="button"
              disabled={savingClass || classStudents.length === 0}
              onClick={handleSaveClass}
              className={PRIMARY_BTN_CLS}
            >
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>{savingClass ? 'Saving...' : 'Save Class Attendance'}</span>
            </button>
          </div>

          {classStudents.length === 0 ? (
            <p className="rounded-xl bg-surface-mist px-4 py-10 text-center text-lg text-slate-600">
              No students in this class yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[460px] border-collapse text-left text-lg">
                <thead>
                  <tr className="bg-surface-mist text-[#002060]">
                    <th className="px-4 py-2.5 font-semibold">Student</th>
                    <th className="px-3 py-2.5 font-semibold">Class</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Present</th>
                    <th className="px-4 py-2.5 text-center font-semibold">Report Display</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu) => {
                    const draft = presentDrafts[stu.id] ?? '';
                    const rec = data.attendance.find((a) => a.studentRecordId === stu.id);
                    const displayPresent = draft.trim() !== '' ? draft.trim() : rec ? String(rec.presentCount) : '—';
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
                            max={currentTotal > 0 ? currentTotal : 300}
                            step={1}
                            value={draft}
                            onChange={(e) =>
                              setPresentDrafts((prev) => ({
                                ...prev,
                                [stu.id]: e.target.value,
                              }))
                            }
                            placeholder="0"
                            className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2 text-center text-lg font-semibold"
                          />
                        </td>
                        <td className="px-4 py-2 text-center font-display text-lg font-bold text-[#002060]">
                          {currentTotal > 0 ? `${displayPresent} / ${currentTotal}` : displayPresent}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
