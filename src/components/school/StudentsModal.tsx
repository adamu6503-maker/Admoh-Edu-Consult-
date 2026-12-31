import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Ban, Pencil, Plus, Search, Trash2, Upload, User, X } from 'lucide-react';
import { addStudent, deleteStudent, updateStudent } from '../../lib/api';
import type { SchoolDashboardData, StudentRecord } from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  SECONDARY_BTN_CLS,
  readImageFileAsDataUrl,
} from './constants';

interface StudentsModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

export function StudentsModal({ open, token, data, onUpdated, onClose }: StudentsModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'Boy' | 'Girl'>('Boy');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [studentId, setStudentId] = useState('');
  const [className, setClassName] = useState(data.availableClasses[0] ?? 'Basic 1');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const passportBlocked = Boolean(data.school.passportBlocked);

  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('ALL');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setGender('Boy');
    setDateOfBirth('');
    setStudentId('');
    setClassName(data.availableClasses[0] ?? 'Basic 1');
    setPhotoDataUrl(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (passportBlocked) {
      if (fileRef.current) fileRef.current.value = '';
      setError('Student passport picture uploads are blocked by the Super Admin to save storage space.');
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setPhotoDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid image file.');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim() || !className || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const existingPhoto = editing?.photoDataUrl || null;
      const shouldSendPhoto = !passportBlocked || photoDataUrl === null || photoDataUrl !== existingPhoto;
      const payload = {
        name: name.trim(),
        gender,
        dateOfBirth: dateOfBirth.trim(),
        studentId: studentId.trim(),
        className,
        ...(shouldSendPhoto ? { photoDataUrl: passportBlocked && photoDataUrl !== null ? null : photoDataUrl } : {}),
      };
      const updated = editing
        ? await updateStudent(token, editing.id, payload)
        : await addStudent(token, { ...payload, photoDataUrl: passportBlocked ? null : photoDataUrl });
      onUpdated(updated);
      setNotice(editing ? 'Student updated successfully.' : 'Student added successfully.');
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (stu: StudentRecord) => {
    setEditing(stu);
    setName(stu.name);
    setGender(stu.gender);
    setDateOfBirth(stu.dateOfBirth || '');
    setStudentId(stu.studentId || '');
    setClassName(stu.className);
    setPhotoDataUrl(stu.photoDataUrl || null);
    setError(null);
    setNotice(null);
  };

  const handleDelete = async (stu: StudentRecord) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await deleteStudent(token, stu.id);
      onUpdated(updated);
      if (editing?.id === stu.id) resetForm();
      setNotice(`Removed ${stu.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete student.');
    } finally {
      setSaving(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = data.students.filter((stu) => {
    if (filterClass !== 'ALL' && stu.className !== filterClass) return false;
    if (!q) return true;
    return (
      stu.name.toLowerCase().includes(q) ||
      (stu.studentId || '').toLowerCase().includes(q) ||
      stu.className.toLowerCase().includes(q)
    );
  });

  const classOptions =
    data.availableClasses.length > 0 ? data.availableClasses : ['Nursery 1', 'KG 1', 'Basic 1'];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Students"
      subtitle="Add, edit, or remove students."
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
          className="rounded-2xl border border-slate-200 bg-surface-mist/60 p-5 lg:col-span-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#002060]">
              {editing ? 'Edit Student' : 'Add New Student'}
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

          <div className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="stu-fullname" className={LABEL_CLS}>
                Full Name *
              </label>
              <input
                id="stu-fullname"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Amina Mohammed"
                className={INPUT_CLS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="stu-gender-sel" className={LABEL_CLS}>
                  Gender *
                </label>
                <select
                  id="stu-gender-sel"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Boy' | 'Girl')}
                  className={INPUT_CLS}
                >
                  <option value="Boy">Boy</option>
                  <option value="Girl">Girl</option>
                </select>
              </div>
              <div>
                <label htmlFor="stu-dob" className={LABEL_CLS}>
                  Date of Birth
                </label>
                <input
                  id="stu-dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="stu-code" className={LABEL_CLS}>
                  Student ID
                </label>
                <input
                  id="stu-code"
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="e.g. STU-001"
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="stu-assign-class" className={LABEL_CLS}>
                  Class *
                </label>
                <select
                  id="stu-assign-class"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className={INPUT_CLS}
                >
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className={LABEL_CLS}>
                Passport Picture <span className="font-normal text-slate-700">(optional)</span>
              </span>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-white">
                  {photoDataUrl ? (
                    <img src={photoDataUrl} alt="Student passport preview" className="h-full w-full object-cover" />
                  ) : (
                    <User className="h-7 w-7 text-slate-500" aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={passportBlocked}
                    onChange={handlePhotoChange}
                    className="hidden"
                    id="stu-photo-upload"
                  />
                  <div className="flex flex-wrap gap-2">
                    {passportBlocked ? (
                      <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-base font-semibold text-red-700">
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        Uploads Blocked
                      </span>
                    ) : (
                      <label
                        htmlFor="stu-photo-upload"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-base font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Upload Photo
                      </label>
                    )}
                    {photoDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoDataUrl(null);
                          if (fileRef.current) fileRef.current.value = '';
                        }}
                        className="rounded-lg px-2 py-1.5 text-base font-semibold text-red-600 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className={`text-sm ${passportBlocked ? 'font-medium text-red-700' : 'text-slate-700'}`}>
                    {passportBlocked
                      ? 'Passport picture uploads are currently blocked by Super Admin to save storage space.'
                      : 'PNG, JPEG, or WebP up to 500 KB.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={saving || !name.trim() || !className}
                className={`${PRIMARY_BTN_CLS} flex-1`}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : editing ? 'Update Student' : 'Add Student'}</span>
              </button>
              {editing && (
                <button type="button" onClick={resetForm} className={SECONDARY_BTN_CLS}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <h3 className="font-display text-base font-bold text-[#002060]">
              Student List ({filtered.length})
            </h3>
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2 sm:flex-initial">
              <div className="relative min-w-[180px] flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-600" aria-hidden="true" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or ID..."
                  className="h-11 w-full rounded-lg border-2 border-slate-500 bg-white pr-3 pl-9 text-lg focus:border-[#002060] focus:outline-none"
                />
              </div>
              <select
                aria-label="Filter by class"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="h-11 rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg font-medium text-slate-700 focus:border-[#002060] focus:outline-none"
              >
                <option value="ALL">All Classes</option>
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-6 py-16 text-center text-lg font-medium text-slate-700">
              {data.students.length === 0
                ? 'No students added yet. Use the form on the left to add your first learner.'
                : 'No students match your current search or class filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-lg">
                <thead>
                  <tr className="bg-surface-mist text-[#002060]">
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-3 py-3 font-semibold">ID</th>
                    <th className="px-3 py-3 font-semibold">Gender</th>
                    <th className="px-3 py-3 font-semibold">DOB</th>
                    <th className="px-3 py-3 font-semibold">Class</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((stu) => (
                    <tr key={stu.id} className="hover:bg-surface-mist/50">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                            {stu.photoDataUrl ? (
                              <img src={stu.photoDataUrl} alt={stu.name} className="h-full w-full object-cover" />
                            ) : (
                              <User className="h-4 w-4 text-slate-600" aria-hidden="true" />
                            )}
                          </div>
                          <span className="font-semibold text-slate-900">{stu.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-base font-medium text-slate-600">
                        {stu.studentId || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`font-semibold ${
                            stu.gender === 'Boy' ? 'text-blue-700' : 'text-pink-700'
                          }`}
                        >
                          {stu.gender}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-base text-slate-600">{stu.dateOfBirth || '—'}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">{stu.className}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEdit(stu)}
                            aria-label={`Edit ${stu.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#002060] hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(stu)}
                            aria-label={`Delete ${stu.name}`}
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
