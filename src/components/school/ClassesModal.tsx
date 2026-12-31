import { useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { addClasses, deleteClass, updateClass } from '../../lib/api';
import type { ClassRecord, SchoolDashboardData } from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  ALL_CLASS_LEVELS,
  INPUT_CLS,
  LABEL_CLS,
  LEVEL_GROUPS,
  PRIMARY_BTN_CLS,
  SECONDARY_BTN_CLS,
} from './constants';

interface ClassesModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

export function ClassesModal({ open, token, data, onUpdated, onClose }: ClassesModalProps) {
  const [editing, setEditing] = useState<ClassRecord | null>(null);
  const [level, setLevel] = useState<string>('Basic 1');
  const [streamMode, setStreamMode] = useState<'single' | 'multiple'>('single');
  const [singleStream, setSingleStream] = useState('');
  const [multipleStreams, setMultipleStreams] = useState('A, B');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const resetForm = () => {
    setEditing(null);
    setLevel('Basic 1');
    setStreamMode('single');
    setSingleStream('');
    setMultipleStreams('A, B');
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      let updated: SchoolDashboardData;
      if (editing) {
        updated = await updateClass(token, editing.id, {
          level,
          stream: singleStream.trim(),
        });
        setNotice('Class updated successfully.');
      } else {
        const parsedStreams =
          streamMode === 'multiple'
            ? multipleStreams
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : singleStream.trim()
              ? [singleStream.trim()]
              : [''];

        if (streamMode === 'multiple' && parsedStreams.length === 0) {
          setError('Enter at least one stream name separated by commas (e.g. A, B, C).');
          setSaving(false);
          return;
        }

        updated = await addClasses(token, {
          level,
          streamMode,
          streams: parsedStreams,
        });
        setNotice(
          streamMode === 'multiple'
            ? `Added ${parsedStreams.length} stream(s) for ${level}.`
            : `${level}${singleStream.trim() ? ` ${singleStream.trim()}` : ''} added.`,
        );
      }
      onUpdated(updated);
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save class.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (cls: ClassRecord) => {
    setEditing(cls);
    setLevel(cls.level);
    setStreamMode('single');
    setSingleStream(cls.stream || '');
    setError(null);
    setNotice(null);
  };

  const handleDelete = async (cls: ClassRecord) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await deleteClass(token, cls.id);
      onUpdated(updated);
      if (editing?.id === cls.id) resetForm();
      setNotice(`Removed class ${cls.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete class.');
    } finally {
      setSaving(false);
    }
  };

  const grouped = LEVEL_GROUPS.map((group) => ({
    ...group,
    items: data.classes.filter((c) => c.division === group.division),
  }));

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Classes"
      subtitle="Manage classes and streams."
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
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#002060]">
              {editing ? `Edit Class: ${editing.name}` : 'Add New Class'}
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
              <label htmlFor="cls-level" className={LABEL_CLS}>
                Class Level
              </label>
              <select
                id="cls-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className={INPUT_CLS}
              >
                {LEVEL_GROUPS.map((group) => (
                  <optgroup key={group.division} label={group.label}>
                    {group.levels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </optgroup>
                ))}
                {!ALL_CLASS_LEVELS.includes(level) && <option value={level}>{level}</option>}
              </select>
            </div>

            {!editing && (
              <div>
                <span className={LABEL_CLS}>Stream Setup</span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStreamMode('single')}
                    className={`rounded-xl border px-3 py-2.5 text-lg font-semibold transition-colors ${
                      streamMode === 'single'
                        ? 'border-[#002060] bg-[#002060] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Single Stream
                  </button>
                  <button
                    type="button"
                    onClick={() => setStreamMode('multiple')}
                    className={`rounded-xl border px-3 py-2.5 text-lg font-semibold transition-colors ${
                      streamMode === 'multiple'
                        ? 'border-[#002060] bg-[#002060] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Multiple Streams
                  </button>
                </div>
              </div>
            )}

            {editing || streamMode === 'single' ? (
              <div>
                <label htmlFor="cls-single-stream" className={LABEL_CLS}>
                  Stream Label <span className="font-normal text-slate-700">(optional, e.g. A, Gold)</span>
                </label>
                <input
                  id="cls-single-stream"
                  type="text"
                  value={singleStream}
                  onChange={(e) => setSingleStream(e.target.value)}
                  placeholder="Leave blank for single class"
                  className={INPUT_CLS}
                />
              </div>
            ) : (
              <div>
                <label htmlFor="cls-multi-stream" className={LABEL_CLS}>
                  Streams (comma-separated)
                </label>
                <input
                  id="cls-multi-stream"
                  type="text"
                  value={multipleStreams}
                  onChange={(e) => setMultipleStreams(e.target.value)}
                  placeholder="e.g. A, B, C"
                  className={INPUT_CLS}
                />
                <p className="mt-1 text-base text-slate-700">
                  Creates {level} A, {level} B, etc. in one step.
                </p>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={saving} className={`${PRIMARY_BTN_CLS} flex-1`}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving...' : editing ? 'Update Class' : 'Add Class'}</span>
              </button>
              {editing && (
                <button type="button" onClick={resetForm} className={SECONDARY_BTN_CLS}>
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="space-y-4 lg:col-span-3">
          {grouped.map((group) => (
            <div key={group.division} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex items-center justify-between bg-surface-mist px-4 py-2.5">
                <h4 className="font-display text-lg font-bold text-[#002060]">
                  {group.label}{' '}
                  <span className="font-medium text-slate-700">
                    ({group.levels[0]} – {group.levels[group.levels.length - 1]})
                  </span>
                </h4>
                <span className="text-base font-semibold text-slate-600">
                  {group.items.length} {group.items.length === 1 ? 'class' : 'classes'}
                </span>
              </div>

              {group.items.length === 0 ? (
                <p className="px-4 py-4 text-base text-slate-700">No classes added in {group.label} yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {group.items.map((cls) => (
                    <li key={cls.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div>
                        <p className="text-lg font-semibold text-slate-900">{cls.name}</p>
                        <p className="text-base text-slate-700">
                          {cls.level}
                          {cls.stream ? ` · Stream ${cls.stream}` : ' · Single Stream'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(cls)}
                          aria-label={`Edit ${cls.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#002060] hover:bg-blue-50"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cls)}
                          aria-label={`Delete ${cls.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}
