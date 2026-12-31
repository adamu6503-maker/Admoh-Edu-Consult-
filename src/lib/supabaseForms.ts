import { supabase } from './supabase';

export interface SupabaseInsertResult {
  ok: boolean;
  error?: string;
}

function formatSupabaseError(table: string, message: string, code?: string): string {
  if (code === 'PGRST205' || message.toLowerCase().includes('could not find the table')) {
    return `Supabase table "${table}" is not created yet. Run the provided SQL script in Supabase SQL Editor.`;
  }
  return message || `Unable to save record to Supabase (${table}).`;
}

export async function insertSchoolRegistration(payload: {
  name: string;
  username: string;
  region: string;
  district: string;
  motto: string;
  headteacherName: string;
  email: string;
  phone: string;
  hasLogo: boolean;
}): Promise<SupabaseInsertResult> {
  // Never store user passwords in public Supabase tables.
  const { error } = await supabase.from('school_registrations').insert({
    name: payload.name,
    username: payload.username,
    region: payload.region,
    district: payload.district,
    motto: payload.motto,
    headteacher_name: payload.headteacherName,
    email: payload.email,
    phone: payload.phone,
    has_logo: payload.hasLogo,
    status: 'pending',
  });

  if (error) {
    console.error('[supabase] school_registrations insert failed:', error);
    return { ok: false, error: formatSupabaseError('school_registrations', error.message, error.code) };
  }
  return { ok: true };
}

export async function insertJobApplication(payload: {
  jobSlug: string;
  jobTitle: string;
  schoolName: string;
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  gender: string;
  location: string;
  specialization: string;
  highestQualification: string;
  yearsExperience: string;
  currentSchool: string;
  cvFileName: string;
  coverNote?: string;
}): Promise<SupabaseInsertResult> {
  const { error } = await supabase.from('job_applications').insert({
    job_slug: payload.jobSlug,
    job_title: payload.jobTitle,
    school_name: payload.schoolName,
    full_name: payload.fullName,
    phone: payload.phone,
    whatsapp: payload.whatsapp,
    email: payload.email || null,
    gender: payload.gender,
    location: payload.location,
    specialization: payload.specialization,
    highest_qualification: payload.highestQualification,
    years_experience: payload.yearsExperience,
    current_school: payload.currentSchool || null,
    cv_file_name: payload.cvFileName || null,
    cover_note: payload.coverNote || null,
  });

  if (error) {
    console.error('[supabase] job_applications insert failed:', error);
    return { ok: false, error: formatSupabaseError('job_applications', error.message, error.code) };
  }
  return { ok: true };
}

export async function insertJobPost(payload: {
  title: string;
  staffType: string;
  subjectOrClass: string;
  qualification: string;
  experience: string;
  salaryMin: number | null;
  salaryMax: number | null;
  hideSalary: boolean;
  location: string;
  deadline: string;
  description: string;
  requirements: string;
  schoolName?: string;
  status?: string;
}): Promise<SupabaseInsertResult> {
  const { error } = await supabase.from('job_posts').insert({
    title: payload.title,
    staff_type: payload.staffType,
    subject_or_class: payload.subjectOrClass || null,
    qualification: payload.qualification,
    experience: payload.experience,
    salary_min: payload.salaryMin,
    salary_max: payload.salaryMax,
    hide_salary: payload.hideSalary,
    location: payload.location,
    deadline: payload.deadline || null,
    description: payload.description,
    requirements: payload.requirements,
    school_name: payload.schoolName || null,
    status: payload.status || 'pending',
  });

  if (error) {
    console.error('[supabase] job_posts insert failed:', error);
    return { ok: false, error: formatSupabaseError('job_posts', error.message, error.code) };
  }
  return { ok: true };
}

export async function insertAdminNotice(payload: {
  title: string;
  body: string;
  priority: string;
  targetType: string;
  targetSchoolName?: string | null;
}): Promise<SupabaseInsertResult> {
  const { error } = await supabase.from('admin_notices').insert({
    title: payload.title,
    body: payload.body,
    priority: payload.priority,
    target_type: payload.targetType,
    target_school_name: payload.targetSchoolName || null,
  });

  if (error) {
    console.error('[supabase] admin_notices insert failed:', error);
    return { ok: false, error: formatSupabaseError('admin_notices', error.message, error.code) };
  }
  return { ok: true };
}

export async function testSupabaseConnection(): Promise<{
  ok: boolean;
  reachable: boolean;
  message: string;
}> {
  const { error } = await supabase.from('school_registrations').select('id').limit(1);
  if (!error) {
    return { ok: true, reachable: true, message: 'Connected and table accessible.' };
  }
  if (error.code === 'PGRST205') {
    return {
      ok: false,
      reachable: true,
      message: 'Connected to Supabase, but tables are not created yet.',
    };
  }
  return { ok: false, reachable: false, message: error.message };
}
