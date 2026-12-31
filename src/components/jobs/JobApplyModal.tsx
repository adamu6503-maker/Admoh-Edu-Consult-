import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { CheckCircle2, FileText, Send, Upload, X } from 'lucide-react';
import { applyToPublicJob } from '../../lib/api';
import { insertJobApplication } from '../../lib/supabaseForms';
import { readPdfAsDataUrl } from '../../lib/jobs';
import type { PublicJobRecord } from '../../types/auth';

interface JobApplyModalProps {
  open: boolean;
  job: PublicJobRecord;
  onClose: () => void;
}

const INPUT_CLS =
  'mt-1.5 block h-12 w-full rounded-xl border-2 border-slate-500 bg-white px-4 text-base font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:text-lg';
const LABEL_CLS = 'block text-sm font-bold text-[#002060] sm:text-base';

export function JobApplyModal({ open, job, onClose }: JobApplyModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [location, setLocation] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [highestQualification, setHighestQualification] = useState('');
  const [yearsExperience, setYearsExperience] = useState('');
  const [currentSchool, setCurrentSchool] = useState('');
  const [cvDataUrl, setCvDataUrl] = useState<string | null>(null);
  const [cvFileName, setCvFileName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleCvChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setError(null);
    if (!file) return;
    try {
      const parsed = await readPdfAsDataUrl(file);
      setCvDataUrl(parsed.dataUrl);
      setCvFileName(parsed.fileName);
    } catch (err) {
      setCvDataUrl(null);
      setCvFileName('');
      if (fileRef.current) fileRef.current.value = '';
      setError(err instanceof Error ? err.message : 'Unable to attach CV.');
    }
  };

  const handleRemoveCv = () => {
    setCvDataUrl(null);
    setCvFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const digits = phone.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
      setError('Please enter a valid phone number (9 to 15 digits).');
      return;
    }
    const waDigits = whatsapp.replace(/\D/g, '');
    if (waDigits.length < 9 || waDigits.length > 15) {
      setError('Please enter a valid WhatsApp number (9 to 15 digits).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await applyToPublicJob(job.jobSlug, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        gender,
        location: location.trim(),
        specialization: specialization.trim(),
        highestQualification: highestQualification.trim(),
        yearsExperience: yearsExperience.trim(),
        currentSchool: currentSchool.trim(),
        cvDataUrl,
        cvFileName,
        coverNote: '',
      });
      const supa = await insertJobApplication({
        jobSlug: job.jobSlug,
        jobTitle: job.title,
        schoolName: job.schoolName,
        fullName: fullName.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim(),
        email: email.trim(),
        gender,
        location: location.trim(),
        specialization: specialization.trim(),
        highestQualification: highestQualification.trim(),
        yearsExperience: yearsExperience.trim(),
        currentSchool: currentSchool.trim(),
        cvFileName,
        coverNote: '',
      });
      setSyncWarning(supa.ok ? null : supa.error || null);
      setSuccessMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02122e]/72 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="dashboard-header flex shrink-0 items-center justify-between gap-4 px-5 py-4 text-white sm:px-6">
          <div className="min-w-0">
            <h2
              id="apply-modal-title"
              className="truncate font-display text-xl font-bold sm:text-2xl"
            >
              Apply for {job.title}
            </h2>
            <p className="truncate text-sm text-yellow-300 sm:text-base">
              {job.schoolName} · No account required
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application form"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {successMessage ? (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-2xl font-extrabold text-[#002060]">
                Application Submitted
              </h3>
              <p className="mx-auto mt-2 max-w-md text-lg font-medium text-slate-700">
                {successMessage}
              </p>
              {syncWarning && (
                <p role="alert" className="mx-auto mt-3 max-w-md rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800">
                  {syncWarning}
                </p>
              )}
              <button
                type="button"
                onClick={onClose}
                className="mt-7 inline-flex h-12 items-center justify-center rounded-xl bg-yellow-400 px-8 font-display text-lg font-bold text-[#002060] hover:bg-yellow-500"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="app-full-name" className={LABEL_CLS}>
                    Full Name *
                  </label>
                  <input
                    id="app-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="app-phone" className={LABEL_CLS}>
                    Phone Number *
                  </label>
                  <input
                    id="app-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 0241234567"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="app-whatsapp" className={LABEL_CLS}>
                    WhatsApp Number *
                  </label>
                  <input
                    id="app-whatsapp"
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="e.g. 0241234567"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="app-email" className={LABEL_CLS}>
                    Email (optional)
                  </label>
                  <input
                    id="app-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="app-gender" className={LABEL_CLS}>
                    Gender *
                  </label>
                  <select
                    id="app-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'Male' | 'Female')}
                    className={INPUT_CLS}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="app-location" className={LABEL_CLS}>
                    Location *
                  </label>
                  <input
                    id="app-location"
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City / Town"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="app-specialization" className={LABEL_CLS}>
                    Subject / Area of Specialization *
                  </label>
                  <input
                    id="app-specialization"
                    type="text"
                    required
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. Mathematics / Primary"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="app-qualification" className={LABEL_CLS}>
                    Highest Qualification *
                  </label>
                  <input
                    id="app-qualification"
                    type="text"
                    required
                    value={highestQualification}
                    onChange={(e) => setHighestQualification(e.target.value)}
                    placeholder="e.g. B.Ed., Diploma, HND"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label htmlFor="app-experience" className={LABEL_CLS}>
                    Years of Experience *
                  </label>
                  <input
                    id="app-experience"
                    type="text"
                    required
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    placeholder="e.g. 3 years"
                    className={INPUT_CLS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="app-current-school" className={LABEL_CLS}>
                    Current School (optional)
                  </label>
                  <input
                    id="app-current-school"
                    type="text"
                    value={currentSchool}
                    onChange={(e) => setCurrentSchool(e.target.value)}
                    placeholder="School where you currently teach or work"
                    className={INPUT_CLS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="app-cv" className={LABEL_CLS}>
                    Upload CV (PDF only, optional — max 2 MB)
                  </label>
                  <input
                    ref={fileRef}
                    id="app-cv"
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleCvChange}
                    className="sr-only"
                  />
                  {cvFileName ? (
                    <div className="mt-1.5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                      <div className="flex min-w-0 items-center gap-2.5 text-emerald-900">
                        <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
                        <span className="truncate text-base font-semibold">{cvFileName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCv}
                        className="shrink-0 rounded-lg px-2.5 py-1 text-sm font-bold text-red-700 hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="mt-1.5 flex h-13 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-base font-semibold text-slate-700 transition-colors hover:border-[#002060] hover:bg-blue-50/40"
                    >
                      <Upload className="h-5 w-5 text-[#002060]" aria-hidden="true" />
                      <span>Choose PDF CV</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 font-display text-base font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-yellow-400 px-6 font-display text-base font-bold text-[#002060] shadow-xs hover:bg-yellow-500 disabled:opacity-60 sm:text-lg"
                >
                  <Send className="h-5 w-5" aria-hidden="true" />
                  <span>{submitting ? 'Submitting...' : 'Submit Application'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
