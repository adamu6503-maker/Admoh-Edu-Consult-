import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Save } from 'lucide-react';
import { saveAdminFees } from '../../lib/api';
import type { SchoolDashboardData } from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  formatMoney,
  toNumberOrZero,
} from './constants';

interface FeesModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

export function FeesModal({ open, token, data, onUpdated, onClose }: FeesModalProps) {
  const [filterClass, setFilterClass] = useState('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState(data.students[0]?.id ?? '');
  const [previousDebit, setPreviousDebit] = useState('');
  const [newTermFees, setNewTermFees] = useState('');
  const [otherBills, setOtherBills] = useState('');
  const [otherBillsNote, setOtherBillsNote] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const visibleStudents =
    filterClass === 'ALL'
      ? data.students
      : data.students.filter((s) => s.className === filterClass);

  useEffect(() => {
    if (!visibleStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(visibleStudents[0]?.id ?? '');
    }
  }, [filterClass, data.students]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedStudentId) {
      setPreviousDebit('');
      setNewTermFees('');
      setOtherBills('');
      setOtherBillsNote('');
      setAmountPaid('');
      return;
    }
    const existing = data.fees.find((f) => f.studentRecordId === selectedStudentId);
    setPreviousDebit(existing ? String(existing.previousDebit) : '0');
    setNewTermFees(existing ? String(existing.newTermFees) : '0');
    setOtherBills(existing ? String(existing.otherBills) : '0');
    setOtherBillsNote(existing?.otherBillsNote ?? '');
    setAmountPaid(existing ? String(existing.amountPaid) : '0');
  }, [selectedStudentId, data.fees]);

  const totalPayable =
    Math.max(0, toNumberOrZero(previousDebit)) +
    Math.max(0, toNumberOrZero(newTermFees)) +
    Math.max(0, toNumberOrZero(otherBills));
  const balanceDue = totalPayable - Math.max(0, toNumberOrZero(amountPaid));

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedStudentId || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await saveAdminFees(token, {
        studentRecordId: selectedStudentId,
        previousDebit: Math.max(0, toNumberOrZero(previousDebit)),
        newTermFees: Math.max(0, toNumberOrZero(newTermFees)),
        otherBills: Math.max(0, toNumberOrZero(otherBills)),
        otherBillsNote: otherBillsNote.trim(),
        amountPaid: Math.max(0, toNumberOrZero(amountPaid)),
      });
      onUpdated(updated);
      const stu = data.students.find((s) => s.id === selectedStudentId);
      setNotice(`Saved fee statement for ${stu?.name ?? 'student'}. It will appear on their terminal report card.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save fees.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Fees"
      subtitle="Track fees, arrears, and payments."
      size="2xl"
    >
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {data.students.length === 0 ? (
        <div className="rounded-2xl bg-surface-mist px-6 py-16 text-center text-lg font-medium text-slate-600">
          No students added yet. Add students first before recording fees.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-surface-mist/60 p-5 lg:col-span-5"
          >
            <h3 className="font-display text-base font-bold text-[#002060]">
              Set Student Fees &amp; Bills
            </h3>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-class" className={LABEL_CLS}>
                    Filter Class
                  </label>
                  <select
                    id="fee-class"
                    value={filterClass}
                    onChange={(e) => setFilterClass(e.target.value)}
                    className={INPUT_CLS}
                  >
                    <option value="ALL">All Classes</option>
                    {data.availableClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="fee-stu" className={LABEL_CLS}>
                    Student
                  </label>
                  <select
                    id="fee-stu"
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className={INPUT_CLS}
                  >
                    {visibleStudents.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.name} ({stu.className})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-prev" className={LABEL_CLS}>
                    Previous Debit (GH₵)
                  </label>
                  <input
                    id="fee-prev"
                    type="number"
                    min={0}
                    step="0.01"
                    value={previousDebit}
                    onChange={(e) => setPreviousDebit(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="fee-term" className={LABEL_CLS}>
                    New Term Fees (GH₵)
                  </label>
                  <input
                    id="fee-term"
                    type="number"
                    min={0}
                    step="0.01"
                    value={newTermFees}
                    onChange={(e) => setNewTermFees(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fee-other" className={LABEL_CLS}>
                    Other Bills (GH₵)
                  </label>
                  <input
                    id="fee-other"
                    type="number"
                    min={0}
                    step="0.01"
                    value={otherBills}
                    onChange={(e) => setOtherBills(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="fee-paid" className={LABEL_CLS}>
                    Amount Paid (GH₵)
                  </label>
                  <input
                    id="fee-paid"
                    type="number"
                    min={0}
                    step="0.01"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fee-note" className={LABEL_CLS}>
                  Other Bills Description <span className="font-normal text-slate-700">(optional)</span>
                </label>
                <input
                  id="fee-note"
                  type="text"
                  value={otherBillsNote}
                  onChange={(e) => setOtherBillsNote(e.target.value)}
                  placeholder="e.g. PTA levy, uniform, printing"
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                    Total Payable
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-[#002060]">
                    {formatMoney(totalPayable)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                    Balance Due
                  </p>
                  <p
                    className={`mt-0.5 font-display text-base font-bold ${
                      balanceDue > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatMoney(balanceDue)}
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || !selectedStudentId}
                className={`${PRIMARY_BTN_CLS} w-full`}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving Fees...' : 'Save Fee Record'}</span>
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-200 bg-surface-mist px-4 py-3">
              <h3 className="font-display text-base font-bold text-[#002060]">
                Student Fee Summary ({visibleStudents.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left text-base sm:text-lg">
                <thead>
                  <tr className="border-b border-slate-200 text-base font-semibold uppercase tracking-wide text-slate-700">
                    <th className="px-4 py-3">Student</th>
                    <th className="px-2 py-3 text-right">Prev.</th>
                    <th className="px-2 py-3 text-right">Term</th>
                    <th className="px-2 py-3 text-right">Other</th>
                    <th className="px-2 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleStudents.map((stu) => {
                    const f = data.fees.find((rec) => rec.studentRecordId === stu.id);
                    const prev = f?.previousDebit ?? 0;
                    const term = f?.newTermFees ?? 0;
                    const other = f?.otherBills ?? 0;
                    const paid = f?.amountPaid ?? 0;
                    const bal = prev + term + other - paid;
                    return (
                      <tr
                        key={stu.id}
                        onClick={() => setSelectedStudentId(stu.id)}
                        className={`cursor-pointer hover:bg-blue-50/60 ${
                          selectedStudentId === stu.id ? 'bg-blue-50/90' : ''
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">{stu.name}</p>
                          <p className="text-sm text-slate-700">{stu.className}</p>
                        </td>
                        <td className="px-2 py-2.5 text-right text-slate-600">{prev.toFixed(2)}</td>
                        <td className="px-2 py-2.5 text-right text-slate-600">{term.toFixed(2)}</td>
                        <td className="px-2 py-2.5 text-right text-slate-600">{other.toFixed(2)}</td>
                        <td className="px-2 py-2.5 text-right text-emerald-700">{paid.toFixed(2)}</td>
                        <td
                          className={`px-4 py-2.5 text-right font-bold ${
                            bal > 0 ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {bal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
