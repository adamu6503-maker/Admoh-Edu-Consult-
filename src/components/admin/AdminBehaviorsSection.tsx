import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import {
  addAdminBehavior,
  deleteAdminBehavior,
  fetchAdminBehaviors,
} from '../../lib/api';
import type {
  BehaviorCategory,
  BehaviorSentiment,
  RemarkPresetsCollection,
} from '../../types/auth';

interface AdminBehaviorsSectionProps {
  token: string;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

const CATEGORIES: Array<{ id: BehaviorCategory; label: string; description: string }> = [
  { id: 'attitude', label: 'Attitude', description: 'Learner attitude options for report cards' },
  { id: 'conduct', label: 'Conduct', description: 'Learner conduct options for report cards' },
  { id: 'interest', label: 'Interest', description: 'Learner interest options for report cards' },
];

export function AdminBehaviorsSection({
  token,
  onError,
  onNotice,
}: AdminBehaviorsSectionProps) {
  const [presets, setPresets] = useState<RemarkPresetsCollection | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<BehaviorCategory>('attitude');
  const [sentiment, setSentiment] = useState<BehaviorSentiment>('positive');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadBehaviors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminBehaviors(token);
      setPresets(res.remarkPresets);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load behaviors.');
    } finally {
      setLoading(false);
    }
  }, [token, onError]);

  useEffect(() => {
    loadBehaviors();
  }, [loadBehaviors]);

  const handleAdd = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned || submitting) return;
    setSubmitting(true);
    onError(null);
    onNotice(null);
    try {
      const res = await addAdminBehavior(token, {
        category: activeCategory,
        sentiment,
        text: cleaned,
      });
      setPresets(res.remarkPresets);
      setText('');
      const label = CATEGORIES.find((c) => c.id === activeCategory)?.label ?? activeCategory;
      onNotice(`Added "${cleaned}" to ${label}. All registered schools will now see it.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to add behavior.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (targetSentiment: BehaviorSentiment, itemText: string) => {
    const key = `${activeCategory}:${targetSentiment}:${itemText}`;
    if (busyKey) return;
    setBusyKey(key);
    onError(null);
    onNotice(null);
    try {
      const res = await deleteAdminBehavior(token, {
        category: activeCategory,
        sentiment: targetSentiment,
        text: itemText,
      });
      setPresets(res.remarkPresets);
      onNotice(`Removed "${itemText}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to remove behavior.');
    } finally {
      setBusyKey(null);
    }
  };

  const currentGroup = presets ? presets[activeCategory] : null;
  const activeMeta = CATEGORIES.find((c) => c.id === activeCategory)!;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-[-0.02em] text-[#002060] sm:text-3xl">
            <Sparkles className="h-7 w-7 text-brand-gold" aria-hidden="true" />
            <span>Behaviors</span>
          </h1>
          <p className="mt-1 text-lg text-slate-700">
            Manage Attitude, Conduct, and Interest choices shown to Main Class Teachers across all registered schools.
          </p>
        </div>

        <button
          type="button"
          onClick={loadBehaviors}
          disabled={loading}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Behavior categories"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-300 bg-white p-2 shadow-xs"
      >
        {CATEGORIES.map((cat) => {
          const count = presets
            ? presets[cat.id].positive.length + presets[cat.id].negative.length
            : 0;
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveCategory(cat.id);
                onError(null);
                onNotice(null);
              }}
              className={`inline-flex h-12 items-center gap-2 rounded-xl px-5 font-display text-lg font-bold transition-colors ${
                isActive
                  ? 'bg-[#002060] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-[#002060]'
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-sm font-bold ${
                  isActive ? 'bg-yellow-400 text-[#002060]' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Add Behavior Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs sm:p-6"
      >
        <h2 className="font-display text-xl font-bold text-[#002060]">
          Add New {activeMeta.label} Option
        </h2>
        <p className="mt-1 text-base text-slate-700">{activeMeta.description}.</p>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[220px_1fr_auto] md:items-end">
          <div>
            <label
              htmlFor="behavior-sentiment"
              className="mb-1.5 block text-base font-bold text-[#002060]"
            >
              Side / Type
            </label>
            <select
              id="behavior-sentiment"
              value={sentiment}
              onChange={(e) => setSentiment(e.target.value as BehaviorSentiment)}
              className="h-12 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-base font-semibold text-slate-900 focus:border-[#003da5] focus:ring-2 focus:ring-[#003da5]/15 focus:outline-none"
            >
              <option value="positive">Positive</option>
              <option value="negative">Needs Improvement</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="behavior-text"
              className="mb-1.5 block text-base font-bold text-[#002060]"
            >
              {activeMeta.label} Text
            </label>
            <input
              id="behavior-text"
              type="text"
              required
              maxLength={120}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                activeCategory === 'attitude'
                  ? 'e.g. Always eager to help classmates'
                  : activeCategory === 'conduct'
                    ? 'e.g. Shows honesty in all school activities'
                    : 'e.g. Robotics and coding club'
              }
              className="h-12 w-full rounded-xl border-2 border-slate-500 bg-white px-4 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#003da5] focus:ring-2 focus:ring-[#003da5]/15 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !text.trim()}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#002060] px-6 font-display text-base font-bold text-white shadow-xs transition-colors hover:bg-brand-blue disabled:opacity-60"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>{submitting ? 'Adding...' : 'Add Option'}</span>
          </button>
        </div>
      </form>

      {/* Existing Lists */}
      {loading && !currentGroup ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-lg font-medium text-slate-700">
          Loading {activeMeta.label.toLowerCase()} options...
        </div>
      ) : currentGroup ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Positive Column */}
          <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
              <h3 className="font-display text-xl font-bold text-emerald-900">
                Positive ({currentGroup.positive.length})
              </h3>
            </div>
            {currentGroup.positive.length === 0 ? (
              <p className="py-8 text-center text-base text-slate-700">
                No positive options yet. Add one above.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-200">
                {currentGroup.positive.map((item) => {
                  const key = `${activeCategory}:positive:${item}`;
                  return (
                    <li key={item} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-base font-medium text-slate-900 sm:text-lg">
                        {item}
                      </span>
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => handleDelete('positive', item)}
                        aria-label={`Remove ${item}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Needs Improvement Column */}
          <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-amber-100 pb-3">
              <h3 className="font-display text-xl font-bold text-amber-900">
                Needs Improvement ({currentGroup.negative.length})
              </h3>
            </div>
            {currentGroup.negative.length === 0 ? (
              <p className="py-8 text-center text-base text-slate-700">
                No needs-improvement options yet. Add one above.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-200">
                {currentGroup.negative.map((item) => {
                  const key = `${activeCategory}:negative:${item}`;
                  return (
                    <li key={item} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-base font-medium text-slate-900 sm:text-lg">
                        {item}
                      </span>
                      <button
                        type="button"
                        disabled={busyKey === key}
                        onClick={() => handleDelete('negative', item)}
                        aria-label={`Remove ${item}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
