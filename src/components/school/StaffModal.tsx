import { useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { addStaff, deleteStaff, updateStaff } from '../../lib/api';
import type { SchoolDashboardData, StaffRecord } from '../../types/auth';
import { ModalShell } from './ModalShell';
import { INPUT_CLS, LABEL_CLS, PRIMARY_BTN_CLS, SECONDARY_BTN_CLS } from './constants';

interface StaffModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

export function StaffModal({ open, token, data, onUpdated, onClose }: StaffModalProps) {
  const [editing, setEditing] = useState<StaffRecord | null>(null);
  const [name, setName] = useState('');
  const [staffId, setStaffId] = useState('');
  const [staffRole, setStaffRole] = useState<'main' | 'subject'>('main');
  const [assignedClasses, setAssignedClasses] = useState<string[]>([]);
  const [assignedSubjects, setAssignedSubjects] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const toggleItem = (
    list: string[],
    value: string,
    setter: (next: string[]) => void,
  ) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const resetForm = () => {
    setEditing(null);
    setName('');
    setStaffId('');
    setStaffRole('main');
    setAssignedClasses([]);
    setAssignedSubjects([]);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !staffId.trim() || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    const payload = {
      name: name.trim(),
      staffId: staffId.trim(),
      staffRole,
      assignedClasses,
      assignedSubjects,
    };

    try {
      const updated = editing
        ? await updateStaff(token, editing.id, payload)
        : await addStaff(token, payload);
      onUpdated(updated);
      setNotice(editing ? 'Staff details and assignments updated.' : 'Staff member added.');
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save staff member.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (member: StaffRecord) => {
    setEditing(member);
    setName(member.name);
    setStaffId(member.staffId || '');
    setStaffRole(member.staffRole || 'main');
    setAssignedClasses(
      member.assignedClasses?.length
        ? [...member.assignedClasses]
        : member.assignedClass
          ? [member.assignedClass]
          : [],
    );
    setAssignedSubjects(member.assignedSubjects ? [...member.assignedSubjects] : []);
    setError(null);
    setNotice(null);
  };

  const handleDelete = async (member: StaffRecord) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await deleteStaff(token, member.id);
      onUpdated(updated);
      if (editing?.id === member.id) resetForm();
      setNotice(`Removed ${member.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete staff member.');
    } finally {
      setSaving(false);
    }
  };

  const classOptions = data.availableClasses;
  const subjectOptions = data.subjects.map((s) => s.name);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Staff"
      subtitle="Add staff and assign classes or subjects."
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-surface-mist/60 p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#002060]">
              {editing ? `Edit / Reassign: ${editing.name}` : 'Add New Staff'}
            </h3>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-base font-semibold text-slate-600 hover:bg-slate-200/70"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </button>
            )}
          </div>

          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="stf-modal-name" className={LABEL_CLS}>
                  Staff Name *
                </label>
                <input
                  id="stf-modal-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mr. Ibrahim Yakubu"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="stf-modal-id" className={LABEL_CLS}>
                  Staff ID *
                </label>
                <input
                  id="stf-modal-id"
                  type="text"
                  required
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  placeholder="e.g. STF-101"
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div>
              <span className={LABEL_CLS}>Teacher Role *</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStaffRole('main')}
                  className={`rounded-xl border px-3 py-2.5 text-base font-bold transition-colors sm:text-lg ${
                    staffRole === 'main'
                      ? 'border-[#002060] bg-[#002060] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Main Class Teacher
                </button>
                <button
                  type="button"
                  onClick={() => setStaffRole('subject')}
                  className={`rounded-xl border px-3 py-2.5 text-base font-bold transition-colors sm:text-lg ${
                    staffRole === 'subject'
                      ? 'border-[#002060] bg-[#002060] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Subject Teacher
                </button>
              </div>
              <p className="mt-1 text-sm text-slate-700">
                Main Class Teachers also get Attitude, Conduct, Interest, and Teacher&apos;s Remarks in their staff portal.
              </p>
            </div>

            <div>
              <span className={LABEL_CLS}>Assign Class(es)</span>
              {classOptions.length === 0 ? (
                <p className="mt-1 text-base text-slate-700">Add classes first to assign them.</p>
              ) : (
                <div className="mt-1.5 grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2.5">
                  {classOptions.map((cls) => (
                    <label
                      key={cls}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-base font-medium text-slate-800 hover:bg-surface-mist"
                    >
                      <input
                        type="checkbox"
                        checked={assignedClasses.includes(cls)}
                        onChange={() => toggleItem(assignedClasses, cls, setAssignedClasses)}
                        className="h-3.5 w-3.5 rounded accent-[#002060]"
                      />
                      <span className="truncate">{cls}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div>
              <span className={LABEL_CLS}>Assign Subject(s)</span>
              {subjectOptions.length === 0 ? (
                <p className="mt-1 text-base text-slate-700">Add subjects first to assign them.</p>
              ) : (
                <div className="mt-1.5 grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2.5">
                  {subjectOptions.map((sub) => (
                    <label
                      key={sub}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-base font-medium text-slate-800 hover:bg-surface-mist"
                    >
                      <input
                        type="checkbox"
                        checked={assignedSubjects.includes(sub)}
                        onChange={() => toggleItem(assignedSubjects, sub, setAssignedSubjects)}
                        className="h-3.5 w-3.5 rounded accent-[#002060]"
                      />
                      <span className="truncate">{sub}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={saving || !name.trim() || !staffId.trim()}
                className={`${PRIMARY_BTN_CLS} flex-1`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : editing ? 'Save Assignment' : 'Add Staff'}</span>
              </button>
              {editing && (
                <button type="button" onClick={resetForm} className={SECONDARY_BTN_CLS}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 bg-surface-mist px-4 py-3">
            <h3 className="font-display text-base font-bold text-[#002060]">
              Staff List ({data.staff.length})
            </h3>
          </div>
          {data.staff.length === 0 ? (
            <p className="px-6 py-12 text-center text-lg text-slate-700">
              No staff added yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-lg">
                <thead>
                  <tr className="border-b border-slate-200 text-base font-semibold uppercase tracking-wide text-slate-700">
                    <th className="px-4 py-3">Name &amp; ID</th>
                    <th className="px-3 py-3">Role</th>
                    <th className="px-3 py-3">Classes</th>
                    <th className="px-3 py-3">Subjects</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.staff.map((member) => {
                    const clsList =
                      member.assignedClasses?.length
                        ? member.assignedClasses
                        : member.assignedClass
                          ? [member.assignedClass]
                          : [];
                    return (
                      <tr key={member.id} className="hover:bg-surface-mist/50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{member.name}</p>
                          <p className="text-base font-medium text-slate-700">{member.staffId}</p>
                        </td>
                        <td className="px-3 py-3 text-base font-bold text-[#002060]">
                          {member.staffRole === 'main' ? 'Main Class Teacher' : 'Subject Teacher'}
                        </td>
                        <td className="px-3 py-3 text-base text-slate-700">
                          {clsList.length > 0 ? clsList.join(', ') : '—'}
                        </td>
                        <td className="px-3 py-3 text-base text-slate-600">
                          {member.assignedSubjects?.length
                            ? member.assignedSubjects.join(', ')
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(member)}
                              aria-label={`Edit ${member.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#002060] hover:bg-blue-50"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(member)}
                              aria-label={`Delete ${member.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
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
