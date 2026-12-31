import { useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { addSubject, deleteSubject, updateSubject } from '../../lib/api';
import type { Division, SchoolDashboardData, SubjectRecord } from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  DIVISIONS,
  DIVISION_LABEL,
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  SECONDARY_BTN_CLS,
} from './constants';

interface SubjectsModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

export function SubjectsModal({ open, token, data, onUpdated, onClose }: SubjectsModalProps) {
  const [editing, setEditing] = useState<SubjectRecord | null>(null);
  const [name, setName] = useState('');
  const [selectedDivisions, setSelectedDivisions] = useState<Division[]>(['Primary', 'JHS']);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const toggleDivision = (div: Division) => {
    setSelectedDivisions((prev) =>
      prev.includes(div) ? prev.filter((d) => d !== div) : [...prev, div],
    );
  };

  const resetForm = () => {
    setEditing(null);
    setName('');
    setSelectedDivisions(['Primary', 'JHS']);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || selectedDivisions.length === 0 || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const updated = editing
        ? await updateSubject(token, editing.id, { name: name.trim(), divisions: selectedDivisions })
        : await addSubject(token, { name: name.trim(), divisions: selectedDivisions });
      onUpdated(updated);
      setNotice(editing ? 'Subject updated.' : 'Subject added.');
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subject.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (sub: SubjectRecord) => {
    setEditing(sub);
    setName(sub.name);
    setSelectedDivisions([...sub.divisions]);
    setError(null);
    setNotice(null);
  };

  const handleDelete = async (sub: SubjectRecord) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await deleteSubject(token, sub.id);
      onUpdated(updated);
      if (editing?.id === sub.id) resetForm();
      setNotice(`Removed ${sub.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete subject.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Subjects"
      subtitle="Manage subjects by division."
      size="xl"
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-surface-mist/60 p-5 lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#002060]">
              {editing ? `Edit Subject: ${editing.name}` : 'Add Subject'}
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
            <div>
              <label htmlFor="sub-name" className={LABEL_CLS}>
                Subject Name *
              </label>
              <input
                id="sub-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mathematics, English Language"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <span className={LABEL_CLS}>Applies To Divisions *</span>
              <div className="mt-2 space-y-2">
                {DIVISIONS.map((div) => (
                  <label
                    key={div}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-lg font-medium text-slate-800 hover:border-[#002060]/40"
                  >
                    <input
                      type="checkbox"
                      checked={selectedDivisions.includes(div)}
                      onChange={() => toggleDivision(div)}
                      className="h-4 w-4 rounded accent-[#002060]"
                    />
                    <span>{DIVISION_LABEL[div]}</span>
                  </label>
                ))}
              </div>
              {selectedDivisions.length === 0 && (
                <p className="mt-1 text-base font-medium text-red-600">Select at least one division.</p>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={saving || !name.trim() || selectedDivisions.length === 0}
                className={`${PRIMARY_BTN_CLS} flex-1`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : editing ? 'Update Subject' : 'Add Subject'}</span>
              </button>
              {editing && (
                <button type="button" onClick={resetForm} className={SECONDARY_BTN_CLS}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-3">
          <div className="border-b border-slate-200 bg-surface-mist px-4 py-3">
            <h3 className="font-display text-base font-bold text-[#002060]">
              Subjects ({data.subjects.length})
            </h3>
          </div>
          {data.subjects.length === 0 ? (
            <p className="px-6 py-12 text-center text-lg text-slate-700">
              No subjects added yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-lg">
                <thead>
                  <tr className="border-b border-slate-200 text-base font-semibold uppercase tracking-wide text-slate-700">
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Divisions</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.subjects.map((sub) => (
                    <tr key={sub.id} className="hover:bg-surface-mist/50">
                      <td className="px-4 py-3 font-semibold text-slate-900">{sub.name}</td>
                      <td className="px-4 py-3 text-base font-medium text-slate-600">
                        {sub.divisions.join(', ')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(sub)}
                            aria-label={`Edit ${sub.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#002060] hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(sub)}
                            aria-label={`Delete ${sub.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
