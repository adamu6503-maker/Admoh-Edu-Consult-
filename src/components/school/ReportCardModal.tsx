import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  FileText,
  Lock,
  Printer,
  User,
  Users,
} from 'lucide-react';
import type { SchoolDashboardData, StudentRecord } from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  SECONDARY_BTN_CLS,
  computeGradeForScore,
  formatMoney,
  getDivisionForClassName,
  round1,
} from './constants';

interface ReportCardModalProps {
  open: boolean;
  data: SchoolDashboardData;
  onClose: () => void;
}

function ordinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

interface ReportCardSheetProps {
  data: SchoolDashboardData;
  student: StudentRecord;
  positionLabel: string;
  classSize: number;
}

function ReportCardSheet({ data, student, positionLabel, classSize }: ReportCardSheetProps) {
  const { school, config } = data;
  const division = getDivisionForClassName(student.className);
  const subjectsForClass = data.subjects.filter((s) => s.divisions.includes(division));
  const studentScores = data.scores.filter((sc) => sc.studentRecordId === student.id);

  // Merge configured subjects + any scored subjects
  const subjectNames = Array.from(
    new Set([
      ...subjectsForClass.map((s) => s.name),
      ...studentScores.map((sc) => sc.subjectName),
    ]),
  );

  const rows = subjectNames.map((subName) => {
    const sc = studentScores.find((s) => s.subjectName === subName);
    const sba50 = sc?.sba50 ?? 0;
    const exam50 = sc?.exam50 ?? 0;
    const total = round1(sba50 + exam50);
    const { grade, remark } = sc
      ? computeGradeForScore(total, division, config.grading)
      : { grade: '-', remark: '-' };
    return { subject: subName, sba50, exam50, total, grade, remark, hasScore: Boolean(sc) };
  });

  const scoredRows = rows.filter((r) => r.hasScore);
  const overallTotal = round1(scoredRows.reduce((sum, r) => sum + r.total, 0));
  const overallAverage = scoredRows.length > 0 ? round1(overallTotal / scoredRows.length) : 0;

  const remarkRec = data.remarks.find((r) => r.studentRecordId === student.id);
  const attendanceRec = data.attendance?.find((a) => a.studentRecordId === student.id);
  const totalSchoolDays = config.attendanceTotal ?? 0;
  const attendanceDisplay =
    totalSchoolDays > 0
      ? `${attendanceRec?.presentCount ?? '—'} / ${totalSchoolDays}`
      : attendanceRec
        ? `${attendanceRec.presentCount}`
        : '—';
  const feeRec = data.fees.find((f) => f.studentRecordId === student.id);
  const prevDebit = feeRec?.previousDebit ?? 0;
  const termFees = feeRec?.newTermFees ?? 0;
  const otherBills = feeRec?.otherBills ?? 0;
  const paid = feeRec?.amountPaid ?? 0;
  const totalPayable = prevDebit + termFees + otherBills;
  const balance = totalPayable - paid;

  const initials = school.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <article className="report-card-sheet mx-auto w-full max-w-[794px] rounded-xl border border-slate-300 bg-white p-5 text-slate-900 shadow-sm sm:p-7">
      {/* School Header */}
      <div className="flex items-center justify-between gap-4 border-b-2 border-[#002060] pb-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1">
          {school.logoDataUrl ? (
            <img src={school.logoDataUrl} alt={`${school.name} logo`} className="h-full w-full object-contain" />
          ) : (
            <span className="font-display text-lg font-extrabold text-[#002060]">
              {initials || 'SC'}
            </span>
          )}
        </div>

        <div className="flex-1 text-center">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-[#002060] sm:text-xl">
            {school.name}
          </h2>
          <p className="text-xs font-medium text-slate-700">
            {school.location}
            {school.district && school.district !== school.location ? ` · ${school.district}` : ''}
          </p>
          <p className="text-xs italic text-slate-600">&ldquo;{school.motto}&rdquo;</p>
          <p className="text-[11px] font-medium text-slate-700">
            Tel: {school.phone} · Email: {school.email}
          </p>
        </div>

        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-slate-50">
          {student.photoDataUrl ? (
            <img src={student.photoDataUrl} alt={student.name} className="h-full w-full object-cover" />
          ) : (
            <User className="h-8 w-8 text-slate-500" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* Report Title Bar */}
      <div className="mt-3 rounded-lg bg-[#002060] px-4 py-1.5 text-center font-display text-xs font-bold uppercase tracking-widest text-white sm:text-sm">
        Terminal Report Card — {division}
      </div>

      {/* Learner & Term Meta */}
      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs sm:grid-cols-3">
        <div>
          <span className="font-semibold text-slate-700">Student Name:</span>{' '}
          <strong className="text-slate-900">{student.name}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Student ID:</span>{' '}
          <strong className="text-slate-900">{student.studentId || '—'}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Class:</span>{' '}
          <strong className="text-slate-900">{student.className}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Gender:</span>{' '}
          <strong className="text-slate-900">{student.gender}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Academic Year:</span>{' '}
          <strong className="text-slate-900">{config.academicYear || '—'}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Term:</span>{' '}
          <strong className="text-slate-900">{config.term || '—'}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">No. on Roll:</span>{' '}
          <strong className="text-slate-900">{classSize}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Position:</span>{' '}
          <strong className="text-[#002060]">{positionLabel}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Average:</span>{' '}
          <strong className="text-[#002060]">{overallAverage}%</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Vacation Date:</span>{' '}
          <strong className="text-slate-900">{config.vacationDate || '—'}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Reopening Date:</span>{' '}
          <strong className="text-slate-900">{config.reopeningDate || '—'}</strong>
        </div>
        <div>
          <span className="font-semibold text-slate-700">Total Score:</span>{' '}
          <strong className="text-[#002060]">{overallTotal}</strong>
        </div>
      </div>

      {/* Scores Table */}
      <table className="mt-3 w-full border-collapse border border-slate-300 text-xs">
        <thead>
          <tr className="bg-[#002060] text-white">
            <th className="border border-slate-300 px-3 py-2 text-left font-bold">Subject</th>
            <th className="border border-slate-300 px-2 py-2 text-center font-bold">SBA (50%)</th>
            <th className="border border-slate-300 px-2 py-2 text-center font-bold">Exams (50%)</th>
            <th className="border border-slate-300 px-2 py-2 text-center font-bold">Total (100%)</th>
            <th className="border border-slate-300 px-2 py-2 text-center font-bold">Grade</th>
            <th className="border border-slate-300 px-3 py-2 text-left font-bold">Remark</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="border border-slate-300 px-3 py-4 text-center text-slate-700">
                No subjects or scores recorded yet for this learner.
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.subject} className="even:bg-slate-50/70">
                <td className="border border-slate-300 px-3 py-1.5 font-semibold text-slate-900">
                  {row.subject}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-center">{row.sba50}</td>
                <td className="border border-slate-300 px-2 py-1.5 text-center">{row.exam50}</td>
                <td className="border border-slate-300 px-2 py-1.5 text-center font-bold text-[#002060]">
                  {row.total}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                  {row.grade}
                </td>
                <td className="border border-slate-300 px-3 py-1.5">{row.remark}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Remarks & Conduct */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-300 p-3 text-xs">
          <h4 className="mb-1.5 font-display text-[11px] font-bold uppercase tracking-wide text-[#002060]">
            Teacher&apos;s Assessment
          </h4>
          <p className="py-0.5">
            <span className="font-semibold text-slate-600">Attendance:</span>{' '}
            <strong className="text-[#002060]">{attendanceDisplay}</strong>
          </p>
          <p className="py-0.5 break-words">
            <span className="font-semibold text-slate-600">Attitude:</span>{' '}
            {remarkRec?.attitude || '—'}
          </p>
          <p className="py-0.5 break-words">
            <span className="font-semibold text-slate-600">Conduct:</span>{' '}
            {remarkRec?.conduct || '—'}
          </p>
          <p className="py-0.5 break-words">
            <span className="font-semibold text-slate-600">Interest:</span>{' '}
            {remarkRec?.interest || '—'}
          </p>
          <p className="mt-1 border-t border-slate-200 pt-1 break-words">
            <span className="font-semibold text-slate-600">Teacher&apos;s Remarks:</span>{' '}
            {remarkRec?.teacherRemarks || '—'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-300 p-3 text-xs">
          <h4 className="mb-1.5 font-display text-[11px] font-bold uppercase tracking-wide text-[#002060]">
            School Fees Summary
          </h4>
          <div className="space-y-0.5">
            <div className="flex justify-between">
              <span className="text-slate-600">Previous Debit:</span>
              <span className="font-medium">{formatMoney(prevDebit)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">New Term Fees:</span>
              <span className="font-medium">{formatMoney(termFees)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">
                Other Bills{feeRec?.otherBillsNote ? ` (${feeRec.otherBillsNote})` : ''}:
              </span>
              <span className="font-medium">{formatMoney(otherBills)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-0.5">
              <span className="font-semibold text-slate-700">Total Payable:</span>
              <span className="font-bold">{formatMoney(totalPayable)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Amount Paid:</span>
              <span className="font-semibold text-emerald-700">{formatMoney(paid)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-0.5">
              <span className="font-bold text-[#002060]">Balance Due:</span>
              <span className={`font-extrabold ${balance > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                {formatMoney(balance)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Signature Footer */}
      <div className="mt-4 flex items-end justify-between gap-6 border-t border-slate-200 pt-3 text-xs">
        <div>
          <p className="font-semibold text-slate-700">Headteacher</p>
          <p className="font-bold text-slate-900">{school.headteacherName}</p>
        </div>
        <div className="flex flex-col items-end">
          <div className="flex h-12 w-36 items-end justify-center border-b border-slate-400 pb-0.5">
            {config.signatureDataUrl ? (
              <img
                src={config.signatureDataUrl}
                alt="Headteacher Signature"
                className="max-h-11 max-w-full object-contain"
              />
            ) : (
              <span className="text-[10px] text-slate-600">Signature not set</span>
            )}
          </div>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
            Headteacher&apos;s Signature &amp; Stamp
          </p>
        </div>
      </div>
    </article>
  );
}

export function ReportCardModal({ open, data, onClose }: ReportCardModalProps) {
  const defaultClass = useMemo(() => {
    const firstWithStudents = data.availableClasses.find((cls) =>
      data.students.some((s) => s.className === cls),
    );
    return firstWithStudents ?? data.availableClasses[0] ?? '';
  }, [data.availableClasses, data.students]);

  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [className, setClassName] = useState(defaultClass);
  const [studentId, setStudentId] = useState('');
  const [viewing, setViewing] = useState(false);

  const selectedClass = data.availableClasses.includes(className) ? className : defaultClass;

  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cls of data.availableClasses) map.set(cls, 0);
    for (const stu of data.students) {
      map.set(stu.className, (map.get(stu.className) ?? 0) + 1);
    }
    return map;
  }, [data.availableClasses, data.students]);

  const populatedClasses = useMemo(
    () => data.availableClasses.filter((cls) => (classCounts.get(cls) ?? 0) > 0),
    [data.availableClasses, classCounts],
  );

  const classStudents = useMemo(
    () => data.students.filter((s) => s.className === selectedClass),
    [data.students, selectedClass],
  );

  const activeStudentId = classStudents.some((s) => s.id === studentId)
    ? studentId
    : (classStudents[0]?.id ?? '');

  // Compute class rankings based on overall total score
  const rankings = useMemo(() => {
    const totals = classStudents.map((stu) => {
      const sum = data.scores
        .filter((sc) => sc.studentRecordId === stu.id)
        .reduce((acc, sc) => acc + sc.total100, 0);
      return { id: stu.id, sum: round1(sum) };
    });
    totals.sort((a, b) => b.sum - a.sum);
    const map = new Map<string, string>();
    let currentRank = 0;
    totals.forEach((item, idx) => {
      if (item.sum <= 0) {
        map.set(item.id, '—');
        return;
      }
      if (idx === 0 || item.sum !== totals[idx - 1].sum) {
        currentRank = idx + 1;
      }
      map.set(item.id, ordinal(currentRank));
    });
    return map;
  }, [classStudents, data.scores]);

  const studentsWithScoresCount = useMemo(() => {
    const set = new Set(data.scores.map((sc) => sc.studentRecordId));
    return classStudents.filter((stu) => set.has(stu.id)).length;
  }, [classStudents, data.scores]);

  const studentsToRender =
    mode === 'bulk'
      ? classStudents
      : classStudents.filter((s) => s.id === activeStudentId);

  const handlePrint = () => {
    window.print();
  };

  const handleSelectClass = (nextClass: string) => {
    setClassName(nextClass);
    setStudentId('');
    setViewing(false);
  };

  const handleQuickViewStudent = (id: string) => {
    setMode('single');
    setStudentId(id);
    setViewing(true);
  };

  if (data.school.reportsWithheld) {
    return (
      <ModalShell open={open} onClose={onClose} title="Report Card" size="md">
        <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-700">
            <Lock className="h-8 w-8" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-xl font-bold text-[#002060]">
            Reports Withheld
          </h3>
          <p className="mt-2 text-lg leading-relaxed text-slate-600">
            Your school reports are currently withheld until payment is confirmed.
            Please contact Admoh Edu Consult admin for assistance.
          </p>
        </div>
      </ModalShell>
    );
  }

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        title="Report Card"
        subtitle="Preview, print, or save report cards."
        size="2xl"
      >
        <div className="space-y-6">
          {/* Structured Setup Card */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Header & Mode Switch */}
            <div className="flex flex-col gap-3 border-b border-slate-100 bg-surface-mist/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#002060]">
                  Report Generator
                </h3>
                <p className="text-base text-slate-600">
                  {data.config.term || 'Term not set'} · {data.config.academicYear || 'Academic year not set'}
                </p>
              </div>

              <div className="inline-grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode('single');
                    setViewing(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-base font-bold transition-colors sm:text-lg ${
                    mode === 'single'
                      ? 'bg-[#002060] text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="h-4 w-4" aria-hidden="true" />
                  <span>Single Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('bulk');
                    setViewing(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-base font-bold transition-colors sm:text-lg ${
                    mode === 'bulk'
                      ? 'bg-[#002060] text-white'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>Bulk Class</span>
                </button>
              </div>
            </div>

            {/* Selection Inputs */}
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
              <div className={mode === 'single' ? 'lg:col-span-4' : 'lg:col-span-6'}>
                <label htmlFor="rc-class" className={LABEL_CLS}>
                  Select Class
                </label>
                <select
                  id="rc-class"
                  value={selectedClass}
                  onChange={(e) => handleSelectClass(e.target.value)}
                  className={INPUT_CLS}
                >
                  {data.availableClasses.length === 0 ? (
                    <option value="">No classes added</option>
                  ) : (
                    data.availableClasses.map((cls) => {
                      const count = classCounts.get(cls) ?? 0;
                      return (
                        <option key={cls} value={cls}>
                          {cls} ({count} {count === 1 ? 'student' : 'students'})
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              {mode === 'single' && (
                <div className="lg:col-span-4">
                  <label htmlFor="rc-student" className={LABEL_CLS}>
                    Select Student
                  </label>
                  <select
                    id="rc-student"
                    value={activeStudentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className={INPUT_CLS}
                    disabled={classStudents.length === 0}
                  >
                    {classStudents.length === 0 ? (
                      <option value="">No students in class</option>
                    ) : (
                      classStudents.map((stu) => (
                        <option key={stu.id} value={stu.id}>
                          {stu.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <div
                className={`flex flex-wrap gap-2.5 sm:col-span-2 ${
                  mode === 'single' ? 'lg:col-span-4 lg:justify-end' : 'lg:col-span-6 lg:justify-end'
                }`}
              >
                <button
                  type="button"
                  disabled={studentsToRender.length === 0}
                  onClick={() => setViewing(true)}
                  className={`${PRIMARY_BTN_CLS} flex-1 sm:flex-initial`}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {mode === 'bulk' ? `View All (${studentsToRender.length})` : 'View Report'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={studentsToRender.length === 0}
                  onClick={handlePrint}
                  className={`${SECONDARY_BTN_CLS} flex-1 sm:flex-initial`}
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>Print / PDF</span>
                </button>
              </div>
            </div>
          </section>

          {/* Compact Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-surface-mist/60 px-4 py-3">
              <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                Selected Class
              </p>
              <p className="mt-0.5 truncate font-display text-base font-bold text-[#002060]">
                {selectedClass || '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface-mist/60 px-4 py-3">
              <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                Students
              </p>
              <p className="mt-0.5 font-display text-base font-bold text-[#002060]">
                {classStudents.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface-mist/60 px-4 py-3">
              <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                With Scores
              </p>
              <p className="mt-0.5 font-display text-base font-bold text-emerald-700">
                {studentsWithScoresCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface-mist/60 px-4 py-3">
              <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                Selected to Print
              </p>
              <p className="mt-0.5 font-display text-base font-bold text-brand-blue">
                {studentsToRender.length}
              </p>
            </div>
          </div>

          {/* Content Area: Empty State / Student Directory / Full A4 Preview */}
          {classStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-surface-mist/50 px-6 py-14 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#002060]/10 text-[#002060]">
                <FileText className="h-7 w-7" aria-hidden="true" />
              </div>
              <h4 className="mt-4 font-display text-lg font-bold text-[#002060]">
                No students in {selectedClass || 'this class'} yet
              </h4>
              <p className="mt-1 max-w-md text-lg text-slate-600">
                Add learners to {selectedClass || 'a class'} from the Students menu, or jump to a class that already has learners below.
              </p>
              {populatedClasses.length > 0 && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {populatedClasses.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => handleSelectClass(cls)}
                      className="rounded-xl border border-[#002060]/25 bg-white px-4 py-2 text-base font-bold text-[#002060] shadow-xs transition-colors hover:bg-[#002060] hover:text-white"
                    >
                      {cls} ({classCounts.get(cls)})
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : viewing ? (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setViewing(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-base font-bold text-[#002060] hover:bg-surface-mist"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back to {selectedClass} List</span>
                </button>
                <div className="flex items-center gap-3">
                  <span className="text-base font-semibold text-slate-600">
                    Showing {studentsToRender.length} A4 report{studentsToRender.length === 1 ? '' : 's'}
                  </span>
                  <button type="button" onClick={handlePrint} className={PRIMARY_BTN_CLS}>
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>Print / Download PDF</span>
                  </button>
                </div>
              </div>

              <div className="space-y-6 rounded-2xl bg-slate-100 p-4 sm:p-6">
                {studentsToRender.map((stu) => (
                  <ReportCardSheet
                    key={stu.id}
                    data={data}
                    student={stu}
                    positionLabel={rankings.get(stu.id) ?? '—'}
                    classSize={classStudents.length}
                  />
                ))}
              </div>
            </section>
          ) : (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-surface-mist/70 px-5 py-3.5">
                <h4 className="font-display text-lg font-bold text-[#002060] sm:text-xl">
                  {selectedClass} Reports ({classStudents.length})
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setMode('bulk');
                    setViewing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#002060] px-3.5 py-1.5 text-base font-bold text-white hover:bg-brand-blue"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View Entire Class</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {classStudents.map((stu) => {
                  const stuScores = data.scores.filter((sc) => sc.studentRecordId === stu.id);
                  const total = round1(stuScores.reduce((acc, sc) => acc + sc.total100, 0));
                  const avg = stuScores.length > 0 ? round1(total / stuScores.length) : 0;
                  const pos = rankings.get(stu.id) ?? '—';
                  return (
                    <div
                      key={stu.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-mist/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100">
                          {stu.photoDataUrl ? (
                            <img src={stu.photoDataUrl} alt={stu.name} className="h-full w-full object-cover" />
                          ) : (
                            <User className="h-5 w-5 text-slate-600" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{stu.name}</p>
                          <p className="text-base text-slate-700">
                            {stu.studentId || 'No ID'} · {stu.gender}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-5">
                        <div className="hidden text-right text-base sm:block">
                          <p className="text-slate-700">
                            Subjects: <strong className="text-slate-800">{stuScores.length}</strong>
                          </p>
                          <p className="text-slate-700">
                            Avg: <strong className="text-[#002060]">{stuScores.length > 0 ? `${avg}%` : '—'}</strong> · Pos: <strong className="text-[#002060]">{pos}</strong>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleQuickViewStudent(stu.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#002060]/25 bg-white px-4 py-2 text-base font-bold text-[#002060] transition-colors hover:bg-[#002060] hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>View Report</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </ModalShell>

      {/* Dedicated A4 print container (hidden on screen, sole output on print) */}
      {open && studentsToRender.length > 0 && (
        <div className="print-only-root hidden">
          {studentsToRender.map((stu) => (
            <ReportCardSheet
              key={`print-${stu.id}`}
              data={data}
              student={stu}
              positionLabel={rankings.get(stu.id) ?? '—'}
              classSize={classStudents.length}
            />
          ))}
        </div>
      )}
    </>
  );
}
