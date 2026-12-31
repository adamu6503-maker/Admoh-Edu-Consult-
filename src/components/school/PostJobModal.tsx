import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Briefcase, Save } from 'lucide-react';
import type { JobFormPayload } from '../../lib/api';
import { createSchoolJob, updateAdminJob, updateSchoolJob } from '../../lib/api';
import { insertJobPost } from '../../lib/supabaseForms';
import type { JobRecord, JobStaffType } from '../../types/auth';
import { ModalShell } from './ModalShell';
import { INPUT_CLS, LABEL_CLS, PRIMARY_BTN_CLS, SECONDARY_BTN_CLS } from './constants';

interface PostJobModalProps {
  open: boolean;
  token: string;
  mode?: 'school' | 'admin';
  defaultLocation?: string;
  editingJob?: JobRecord | null;
  onSaved: (job: JobRecord) => void;
  onClose: () => void;
}

const TEXTAREA_CLS =
  'mt-2 block w-full rounded-xl border border-slate-300/90 bg-white px-4 py-3 text-base font-medium text-slate-900 shadow-xs placeholder:text-slate-500 transition-colors focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/15 sm:text-lg';

export function PostJobModal({
  open,
  token,
  mode = 'school',
  defaultLocation = '',
  editingJob = null,
  onSaved,
  onClose,
}: PostJobModalProps) {
  const [title, setTitle] = useState('');
  const [staffType, setStaffType] = useState<JobStaffType>('Teaching');
  const [subjectOrClass, setSubjectOrClass] = useState('');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [hideSalary, setHideSalary] = useState(false);
  const [location, setLocation] = useState(defaultLocation);
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');
  const [requirements, setRequirements] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuccess(null);
    if (editingJob) {
      setTitle(editingJob.title);
      setStaffType(editingJob.staffType);
      setSubjectOrClass(editingJob.subjectOrClass);
      setQualification(editingJob.qualification);
      setExperience(editingJob.experience);
      setSalaryMin(editingJob.salaryMin !== null ? String(editingJob.salaryMin) : '');
      setSalaryMax(editingJob.salaryMax !== null ? String(editingJob.salaryMax) : '');
      setHideSalary(editingJob.hideSalary);
      setLocation(editingJob.location);
      setDeadline(editingJob.deadline);
      setDescription(editingJob.description);
      setRequirements(editingJob.requirements);
    } else {
      setTitle('');
      setStaffType('Teaching');
      setSubjectOrClass('');
      setQualification('');
      setExperience('');
      setSalaryMin('');
      setSalaryMax('');
      setHideSalary(false);
      setLocation(defaultLocation);
      setDeadline('');
      setDescription('');
      setRequirements('');
    }
  }, [open, editingJob, defaultLocation]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(null);

    const parsedMin = salaryMin.trim() === '' ? null : Number(salaryMin);
    const parsedMax = salaryMax.trim() === '' ? null : Number(salaryMax);
    if (!hideSalary && parsedMin !== null && (!Number.isFinite(parsedMin) || parsedMin < 0)) {
      setError('Enter a valid minimum salary.');
      return;
    }
    if (!hideSalary && parsedMax !== null && (!Number.isFinite(parsedMax) || parsedMax < 0)) {
      setError('Enter a valid maximum salary.');
      return;
    }
    if (!hideSalary && parsedMin !== null && parsedMax !== null && parsedMax < parsedMin) {
      setError('Maximum salary cannot be lower than minimum salary.');
      return;
    }

    const payload: JobFormPayload = {
      title: title.trim(),
      staffType,
      subjectOrClass: staffType === 'Teaching' ? subjectOrClass.trim() : '',
      qualification: qualification.trim(),
      experience: experience.trim(),
      salaryMin: hideSalary ? null : parsedMin,
      salaryMax: hideSalary ? null : parsedMax,
      hideSalary,
      location: location.trim(),
      deadline,
      description: description.trim(),
      requirements: requirements.trim(),
    };

    setSubmitting(true);
    try {
      let saved: JobRecord;
      if (editingJob) {
        if (mode === 'admin') {
          const res = await updateAdminJob(token, editingJob.id, payload);
          saved = res.job;
        } else {
          saved = await updateSchoolJob(token, editingJob.id, payload);
        }
        setSuccess(
          mode === 'admin'
            ? 'Job post updated successfully.'
            : saved.status === 'pending'
              ? 'Job post updated and sent for approval.'
              : 'Job post updated successfully.',
        );
      } else {
        saved = await createSchoolJob(token, payload);
        const supa = await insertJobPost({
          title: payload.title,
          staffType: payload.staffType,
          subjectOrClass: payload.subjectOrClass,
          qualification: payload.qualification,
          experience: payload.experience,
          salaryMin: payload.salaryMin,
          salaryMax: payload.salaryMax,
          hideSalary: payload.hideSalary,
          location: payload.location,
          deadline: payload.deadline,
          description: payload.description,
          requirements: payload.requirements,
          schoolName: saved.schoolName,
          status: saved.status,
        });
        setSuccess(
          supa.ok
            ? 'Job submitted for approval. It will appear publicly once Super Admin approves it.'
            : `Job submitted for approval. (${supa.error})`,
        );
        setTitle('');
        setSubjectOrClass('');
        setQualification('');
        setExperience('');
        setSalaryMin('');
        setSalaryMax('');
        setHideSalary(false);
        setDeadline('');
        setDescription('');
        setRequirements('');
      }
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save job post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      size="xl"
      title={editingJob ? 'Edit Job Post' : 'Post Job'}
      subtitle={
        mode === 'admin'
          ? 'Update vacancy details.'
          : 'New vacancies stay Pending Approval until reviewed by Super Admin.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base font-semibold text-red-700 sm:text-lg"
          >
            {error}
          </div>
        )}
        {success && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-semibold text-emerald-800 sm:text-lg"
          >
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="job-title" className={LABEL_CLS}>
              Job Title *
            </label>
            <input
              id="job-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Primary 4 Class Teacher"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label htmlFor="job-staff-type" className={LABEL_CLS}>
              Staff Type *
            </label>
            <select
              id="job-staff-type"
              value={staffType}
              onChange={(e) => setStaffType(e.target.value as JobStaffType)}
              className={INPUT_CLS}
            >
              <option value="Teaching">Teaching</option>
              <option value="Non-Teaching">Non-Teaching</option>
            </select>
          </div>

          {staffType === 'Teaching' ? (
            <div>
              <label htmlFor="job-subject" className={LABEL_CLS}>
                Subject / Class *
              </label>
              <input
                id="job-subject"
                type="text"
                required
                value={subjectOrClass}
                onChange={(e) => setSubjectOrClass(e.target.value)}
                placeholder="e.g. Mathematics / Primary 4"
                className={INPUT_CLS}
              />
            </div>
          ) : (
            <div>
              <label htmlFor="job-location-inline" className={LABEL_CLS}>
                Location *
              </label>
              <input
                id="job-location-inline"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Kumasi, Ashanti Region"
                className={INPUT_CLS}
              />
            </div>
          )}

          <div>
            <label htmlFor="job-qualification" className={LABEL_CLS}>
              Qualification Required *
            </label>
            <input
              id="job-qualification"
              type="text"
              required
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder="e.g. B.Ed. / Diploma in Basic Education"
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label htmlFor="job-experience" className={LABEL_CLS}>
              Experience Required *
            </label>
            <input
              id="job-experience"
              type="text"
              required
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="e.g. 2+ years teaching experience"
              className={INPUT_CLS}
            />
          </div>

          {staffType === 'Teaching' && (
            <div>
              <label htmlFor="job-location" className={LABEL_CLS}>
                Location *
              </label>
              <input
                id="job-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Kumasi, Ashanti Region"
                className={INPUT_CLS}
              />
            </div>
          )}

          <div>
            <label htmlFor="job-deadline" className={LABEL_CLS}>
              Application Deadline *
            </label>
            <input
              id="job-deadline"
              type="date"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={INPUT_CLS}
            />
          </div>

          <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className={LABEL_CLS}>Salary Range (GH₵, Optional)</span>
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-base font-semibold text-slate-700 select-none sm:text-lg">
                <input
                  type="checkbox"
                  checked={hideSalary}
                  onChange={(e) => setHideSalary(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 accent-[#002060]"
                />
                <span>Hide salary on public page</span>
              </label>
            </div>
            {!hideSalary && (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="job-salary-min" className="block text-sm font-semibold text-slate-600 sm:text-base">
                    Minimum (GH₵)
                  </label>
                  <input
                    id="job-salary-min"
                    type="number"
                    min="0"
                    step="50"
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    placeholder="e.g. 1500"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label htmlFor="job-salary-max" className="block text-sm font-semibold text-slate-600 sm:text-base">
                    Maximum (GH₵)
                  </label>
                  <input
                    id="job-salary-max"
                    type="number"
                    min="0"
                    step="50"
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    placeholder="e.g. 2500"
                    className={INPUT_CLS}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="job-description" className={LABEL_CLS}>
              Job Description *
            </label>
            <textarea
              id="job-description"
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the role, responsibilities, school environment, and schedule..."
              className={TEXTAREA_CLS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="job-requirements" className={LABEL_CLS}>
              Requirements *
            </label>
            <textarea
              id="job-requirements"
              required
              rows={4}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="List key requirements (one per line works best)..."
              className={TEXTAREA_CLS}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-5">
          <button type="button" onClick={onClose} className={SECONDARY_BTN_CLS}>
            Close
          </button>
          <button type="submit" disabled={submitting} className={PRIMARY_BTN_CLS}>
            {editingJob ? (
              <Save className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Briefcase className="h-5 w-5" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? 'Saving...'
                : editingJob
                  ? 'Save Changes'
                  : 'Submit Job Post'}
            </span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
