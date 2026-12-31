import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Camera, Plus, Save, Trash2, Upload } from 'lucide-react';
import { updateSchoolConfig } from '../../lib/api';
import type { Division, GradeBand, SbaMode, SchoolDashboardData } from '../../types/auth';
import { ModalShell } from './ModalShell';
import {
  DIVISIONS,
  INPUT_CLS,
  LABEL_CLS,
  PRIMARY_BTN_CLS,
  readImageFileAsDataUrl,
} from './constants';

interface ConfigureModalProps {
  open: boolean;
  token: string;
  data: SchoolDashboardData;
  onUpdated: (data: SchoolDashboardData) => void;
  onClose: () => void;
}

export function ConfigureModal({ open, token, data, onUpdated, onClose }: ConfigureModalProps) {
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  const [academicYear, setAcademicYear] = useState(data.config.academicYear);
  const [term, setTerm] = useState(data.config.term);
  const [reopeningDate, setReopeningDate] = useState(data.config.reopeningDate);
  const [vacationDate, setVacationDate] = useState(data.config.vacationDate);
  const [sbaMode, setSbaMode] = useState<SbaMode>(data.config.sbaMode);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(
    data.config.signatureDataUrl,
  );
  const [gradingDiv, setGradingDiv] = useState<Division>('Primary');
  const [grading, setGrading] = useState<Record<Division, GradeBand[]>>(() => ({
    Nursery: data.config.grading.Nursery.map((b) => ({ ...b })),
    KG: data.config.grading.KG.map((b) => ({ ...b })),
    Primary: data.config.grading.Primary.map((b) => ({ ...b })),
    JHS: data.config.grading.JHS.map((b) => ({ ...b })),
  }));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSignatureFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      setSignatureDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid signature image.');
    } finally {
      e.target.value = '';
    }
  };

  const updateBand = (index: number, field: keyof GradeBand, raw: string) => {
    setGrading((prev) => ({
      ...prev,
      [gradingDiv]: prev[gradingDiv].map((band, idx) =>
        idx === index
          ? {
              ...band,
              [field]:
                field === 'minScore' || field === 'maxScore'
                  ? Math.max(0, Math.min(100, Number(raw) || 0))
                  : raw,
            }
          : band,
      ),
    }));
  };

  const addBand = () => {
    setGrading((prev) => ({
      ...prev,
      [gradingDiv]: [...prev[gradingDiv], { minScore: 0, maxScore: 0, grade: '', remark: '' }],
    }));
  };

  const removeBand = (index: number) => {
    setGrading((prev) => ({
      ...prev,
      [gradingDiv]: prev[gradingDiv].filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateSchoolConfig(token, {
        academicYear: academicYear.trim(),
        term: term.trim(),
        reopeningDate: reopeningDate.trim(),
        vacationDate: vacationDate.trim(),
        signatureDataUrl,
        sbaMode,
        grading,
      });
      onUpdated(updated);
      setNotice('School configuration saved. Report cards will use these details automatically.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const activeBands = grading[gradingDiv];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Configure"
      subtitle="Year, term dates, SBA mode, and grading."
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

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Term & Dates */}
        <section className="rounded-2xl border border-slate-200 bg-surface-mist/50 p-5">
          <h3 className="font-display text-base font-bold text-[#002060]">
            Academic Term &amp; Dates
          </h3>
          <p className="mt-0.5 text-base text-slate-600">
            These details appear automatically on every learner&apos;s terminal report card.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="cfg-year" className={LABEL_CLS}>
                Academic Year
              </label>
              <input
                id="cfg-year"
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="e.g. 2026/2027"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor="cfg-term" className={LABEL_CLS}>
                Term
              </label>
              <select
                id="cfg-term"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="First Term">First Term</option>
                <option value="Second Term">Second Term</option>
                <option value="Third Term">Third Term</option>
              </select>
            </div>
            <div>
              <label htmlFor="cfg-vacation" className={LABEL_CLS}>
                Vacation Date
              </label>
              <input
                id="cfg-vacation"
                type="date"
                value={vacationDate}
                onChange={(e) => setVacationDate(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor="cfg-reopen" className={LABEL_CLS}>
                Reopening Date
              </label>
              <input
                id="cfg-reopen"
                type="date"
                value={reopeningDate}
                onChange={(e) => setReopeningDate(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
          </div>
        </section>

        {/* Headteacher Signature & SBA Mode */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-surface-mist/50 p-5">
            <h3 className="font-display text-base font-bold text-[#002060]">
              Headteacher Signature
            </h3>
            <p className="mt-0.5 text-base text-slate-600">
              Take a photo or upload a clear image of your signature to appear on all report cards.
            </p>
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-24 w-48 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white p-2">
                {signatureDataUrl ? (
                  <img
                    src={signatureDataUrl}
                    alt="Headteacher signature preview"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-base font-medium text-slate-600">No signature uploaded</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={uploadRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleSignatureFile}
                  className="hidden"
                  id="cfg-sig-upload"
                />
                <input
                  ref={cameraRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  capture="environment"
                  onChange={handleSignatureFile}
                  className="hidden"
                  id="cfg-sig-camera"
                />
                <label
                  htmlFor="cfg-sig-camera"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#002060] px-3.5 py-2 text-base font-bold text-white hover:bg-brand-blue"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  Take Photo
                </label>
                <label
                  htmlFor="cfg-sig-upload"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Upload Image
                </label>
                {signatureDataUrl && (
                  <button
                    type="button"
                    onClick={() => setSignatureDataUrl(null)}
                    className="rounded-xl px-3 py-2 text-base font-semibold text-red-600 hover:bg-red-50"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-surface-mist/50 p-5">
            <h3 className="font-display text-base font-bold text-[#002060]">
              Default SBA Entry Mode
            </h3>
            <p className="mt-0.5 text-base text-slate-600">
              Choose how teachers enter SBA scores (both automatically convert 60% → 50%).
            </p>
            <div className="mt-4 space-y-2.5">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-3.5 transition-colors ${
                  sbaMode === 'split' ? 'border-[#002060] ring-1 ring-[#002060]' : 'border-slate-200'
                }`}
              >
                <input
                  type="radio"
                  name="sbaMode"
                  checked={sbaMode === 'split'}
                  onChange={() => setSbaMode('split')}
                  className="mt-0.5 accent-[#002060]"
                />
                <div>
                  <p className="text-lg font-bold text-slate-900">Split SBA (Recommended)</p>
                  <p className="text-base text-slate-600">
                    Individual (15) + Group Work (15) + Class Test (15) + Project (15) = 60% → 50%.
                  </p>
                </div>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-3.5 transition-colors ${
                  sbaMode === 'bulk' ? 'border-[#002060] ring-1 ring-[#002060]' : 'border-slate-200'
                }`}
              >
                <input
                  type="radio"
                  name="sbaMode"
                  checked={sbaMode === 'bulk'}
                  onChange={() => setSbaMode('bulk')}
                  className="mt-0.5 accent-[#002060]"
                />
                <div>
                  <p className="text-lg font-bold text-slate-900">Bulk SBA</p>
                  <p className="text-base text-slate-600">
                    Enter one total score from 0 to 60 and convert straight to 50%.
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Grading System */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#002060]">
                Grading System
              </h3>
              <p className="text-base text-slate-600">
                Configure score bands, grades, and remarks separately for Nursery, KG, Primary, and JHS.
              </p>
            </div>
            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-surface-mist p-1">
              {DIVISIONS.map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setGradingDiv(div)}
                  className={`rounded-lg px-3.5 py-1.5 text-base font-bold transition-colors ${
                    gradingDiv === div
                      ? 'bg-[#002060] text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {div}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-lg">
              <thead>
                <tr className="border-b border-slate-200 text-base font-semibold uppercase tracking-wide text-slate-700">
                  <th className="py-2 pr-3">Min Score</th>
                  <th className="py-2 pr-3">Max Score</th>
                  <th className="py-2 pr-3">Grade</th>
                  <th className="py-2 pr-3">Remark</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeBands.map((band, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={band.minScore}
                        onChange={(e) => updateBand(idx, 'minScore', e.target.value)}
                        className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={band.maxScore}
                        onChange={(e) => updateBand(idx, 'maxScore', e.target.value)}
                        className="h-11 w-20 rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={band.grade}
                        onChange={(e) => updateBand(idx, 'grade', e.target.value)}
                        placeholder="e.g. 1 or A"
                        className="h-11 w-24 rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg font-semibold"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        value={band.remark}
                        onChange={(e) => updateBand(idx, 'remark', e.target.value)}
                        placeholder="e.g. Highest"
                        className="h-11 w-full min-w-[160px] rounded-lg border-2 border-slate-500 bg-white px-2.5 text-lg"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeBand(idx)}
                        aria-label="Remove grade band"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            onClick={addBand}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#002060]/40 px-3 py-1.5 text-base font-semibold text-[#002060] hover:bg-blue-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Grade Band ({gradingDiv})
          </button>
        </section>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className={PRIMARY_BTN_CLS}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving Configuration...' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
