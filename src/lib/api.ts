import type {
  AdminMessageRecord,
  AdminOverviewData,
  AttendanceMode,
  BehaviorCategory,
  BehaviorSentiment,
  Division,
  GradeBand,
  JobApplicationRecord,
  JobApplicationStatus,
  JobPendingCounts,
  JobRecord,
  JobStaffType,
  JobStatus,
  MessagePriority,
  MockConfig,
  MockPortalDashboardData,
  MockPortalInfo,
  MockPortalSession,
  PublicJobRecord,
  PublicSchoolJobsInfo,
  RemarkPresetsCollection,
  SbaMode,
  SchoolDashboardData,
  SchoolRecord,
  SchoolStatus,
  SchoolType,
  StaffPortalDashboardData,
  StaffPortalInfo,
  StaffPortalSession,
} from '../types/auth';

interface ApiErrorBody {
  error?: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }

  if (!res.ok) {
    const err = data as ApiErrorBody;
    throw new ApiError(
      err.error || 'Something went wrong. Please try again.',
      res.status,
    );
  }

  return data as T;
}

export interface RegisterSchoolPayload {
  name: string;
  username: string;
  region: string;
  district: string;
  motto: string;
  headteacherName: string;
  email: string;
  phone: string;
  logoDataUrl: string | null;
  password: string;
}

export async function registerSchool(
  payload: RegisterSchoolPayload,
): Promise<{ school: SchoolRecord }> {
  return request('/api/schools/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function signIn(
  username: string,
  password: string,
): Promise<{ token: string; role: 'superadmin' | 'school'; school?: SchoolRecord }> {
  return request('/api/auth/signin', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function loginStaffDirect(
  staffId: string,
  schoolUsername?: string,
): Promise<StaffPortalSession> {
  return request<StaffPortalSession>('/api/staff-portal/direct-login', {
    method: 'POST',
    body: JSON.stringify({ staffId, ...(schoolUsername ? { schoolUsername } : {}) }),
  });
}

export async function fetchAdminSetupStatus(): Promise<{ setupRequired: boolean }> {
  return request('/api/auth/admin-setup-status');
}

export async function claimAdminPassword(
  password: string,
): Promise<{ token: string; role: 'superadmin' }> {
  return request('/api/auth/claim-admin', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export async function forgotPassword(payload: {
  phone: string;
}): Promise<{
  schoolName: string;
  username: string;
}> {
  return request('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchCurrentSession(token: string): Promise<{
  role: 'superadmin' | 'school' | 'staff' | 'mock-staff';
  school?: SchoolRecord;
}> {
  return request('/api/auth/me', {}, token);
}

export async function logoutSession(token: string): Promise<void> {
  try {
    await request('/api/auth/logout', { method: 'POST' }, token);
  } catch {
    // Ignore logout errors if session already expired
  }
}

export async function fetchSchoolDashboard(token: string): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>('/api/school/dashboard', {}, token);
}

export async function updateSchoolProfile(
  token: string,
  payload: {
    location?: string;
    district?: string;
    schoolType?: SchoolType;
    motto?: string;
    headteacherName?: string;
    email?: string;
    phone?: string;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/profile',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

// Classes
export async function addClasses(
  token: string,
  payload: { level: string; streamMode: 'single' | 'multiple'; streams: string[] },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/classes',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function updateClass(
  token: string,
  id: string,
  payload: { level: string; stream: string },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/classes/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function deleteClass(token: string, id: string): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/classes/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token,
  );
}

// Students
export async function addStudent(
  token: string,
  payload: {
    name: string;
    studentId?: string;
    dateOfBirth?: string;
    gender: 'Boy' | 'Girl';
    className: string;
    photoDataUrl?: string | null;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/students',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function updateStudent(
  token: string,
  id: string,
  payload: {
    name: string;
    studentId?: string;
    dateOfBirth?: string;
    gender: 'Boy' | 'Girl';
    className: string;
    photoDataUrl?: string | null;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/students/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function deleteStudent(
  token: string,
  studentId: string,
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/students/${encodeURIComponent(studentId)}`,
    { method: 'DELETE' },
    token,
  );
}

// Subjects
export async function addSubject(
  token: string,
  payload: { name: string; divisions: Division[] },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/subjects',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function updateSubject(
  token: string,
  id: string,
  payload: { name: string; divisions: Division[] },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/subjects/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function deleteSubject(token: string, id: string): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/subjects/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token,
  );
}

// Configure
export async function updateSchoolConfig(
  token: string,
  payload: {
    academicYear?: string;
    term?: string;
    reopeningDate?: string;
    vacationDate?: string;
    signatureDataUrl?: string | null;
    sbaMode?: SbaMode;
    grading?: Record<Division, GradeBand[]>;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/config',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

// Staff
export async function addStaff(
  token: string,
  payload: {
    name: string;
    staffId: string;
    staffRole: 'main' | 'subject';
    assignedClasses: string[];
    assignedSubjects: string[];
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/staff',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function updateStaff(
  token: string,
  id: string,
  payload: {
    name: string;
    staffId: string;
    staffRole: 'main' | 'subject';
    assignedClasses: string[];
    assignedSubjects: string[];
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/staff/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function deleteStaff(
  token: string,
  staffId: string,
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/school/staff/${encodeURIComponent(staffId)}`,
    { method: 'DELETE' },
    token,
  );
}

export async function generateStaffPortalLink(
  token: string,
  regenerate = false,
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/staff-portal/generate',
    { method: 'POST', body: JSON.stringify({ regenerate }) },
    token,
  );
}

// Admin Score Entry / Remarks / Fees
export interface SbaEntryInput {
  studentRecordId: string;
  individual?: number;
  group?: number;
  test?: number;
  project?: number;
  bulk?: number;
}

export async function saveAdminSbaScores(
  token: string,
  payload: { className: string; subjectName: string; entries: SbaEntryInput[] },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/scores/sba',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function saveAdminExamScores(
  token: string,
  payload: {
    className: string;
    subjectName: string;
    entries: Array<{ studentRecordId: string; examRaw100: number }>;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/scores/exams',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function saveAdminFees(
  token: string,
  payload: {
    studentRecordId: string;
    previousDebit: number;
    newTermFees: number;
    otherBills: number;
    otherBillsNote: string;
    amountPaid: number;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/fees',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

// Staff Portal APIs
export async function fetchStaffPortalInfo(portalToken: string): Promise<StaffPortalInfo> {
  return request<StaffPortalInfo>(
    `/api/staff-portal/${encodeURIComponent(portalToken)}/info`,
  );
}

export async function loginStaffPortal(
  portalToken: string,
  staffId: string,
): Promise<StaffPortalSession> {
  return request<StaffPortalSession>(
    `/api/staff-portal/${encodeURIComponent(portalToken)}/login`,
    { method: 'POST', body: JSON.stringify({ staffId }) },
  );
}

export async function fetchStaffPortalDashboard(
  token: string,
): Promise<StaffPortalDashboardData> {
  return request<StaffPortalDashboardData>('/api/staff-portal/dashboard', {}, token);
}

export async function saveStaffSbaScores(
  token: string,
  payload: { className: string; subjectName: string; entries: SbaEntryInput[] },
): Promise<StaffPortalDashboardData> {
  return request<StaffPortalDashboardData>(
    '/api/staff-portal/scores/sba',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function saveStaffExamScores(
  token: string,
  payload: {
    className: string;
    subjectName: string;
    entries: Array<{ studentRecordId: string; examRaw100: number }>;
  },
): Promise<StaffPortalDashboardData> {
  return request<StaffPortalDashboardData>(
    '/api/staff-portal/scores/exams',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function saveStaffRemarks(
  token: string,
  entries: Array<{
    studentRecordId: string;
    attitude: string;
    conduct: string;
    interest: string;
    teacherRemarks: string;
  }>,
): Promise<StaffPortalDashboardData> {
  return request<StaffPortalDashboardData>(
    '/api/staff-portal/remarks',
    { method: 'POST', body: JSON.stringify({ entries }) },
    token,
  );
}

export async function saveAdminAttendance(
  token: string,
  payload: {
    totalDays?: number;
    entries?: Array<{ studentRecordId: string; presentCount: number }>;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/attendance',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function saveStaffAttendance(
  token: string,
  payload: {
    mode: AttendanceMode;
    date?: string;
    week?: string;
    entries: Array<{
      studentRecordId: string;
      present?: boolean;
      daysPresent?: number;
      presentCount?: number;
    }>;
  },
): Promise<StaffPortalDashboardData> {
  return request<StaffPortalDashboardData>(
    '/api/staff-portal/attendance',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

// Mock Analyzer APIs (Basic 9 BECE)
export async function updateMockConfig(
  token: string,
  payload: MockConfig,
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/mock/config',
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function generateMockPortalLink(
  token: string,
  regenerate = false,
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/mock/portal/generate',
    { method: 'POST', body: JSON.stringify({ regenerate }) },
    token,
  );
}

export async function saveAdminMockScores(
  token: string,
  payload: {
    subjectName: string;
    entries: Array<{ studentRecordId: string; mark: number }>;
  },
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    '/api/school/mock/scores',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function saveStaffMockScores(
  token: string,
  payload: {
    subjectName: string;
    entries: Array<{ studentRecordId: string; mark: number }>;
  },
): Promise<StaffPortalDashboardData> {
  return request<StaffPortalDashboardData>(
    '/api/staff-portal/mock/scores',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function fetchMockPortalInfo(portalToken: string): Promise<MockPortalInfo> {
  return request<MockPortalInfo>(
    `/api/mock-portal/${encodeURIComponent(portalToken)}/info`,
  );
}

export async function loginMockPortal(
  portalToken: string,
  staffId: string,
): Promise<MockPortalSession> {
  return request<MockPortalSession>(
    `/api/mock-portal/${encodeURIComponent(portalToken)}/login`,
    { method: 'POST', body: JSON.stringify({ staffId }) },
  );
}

export async function fetchMockPortalDashboard(
  token: string,
): Promise<MockPortalDashboardData> {
  return request<MockPortalDashboardData>('/api/mock-portal/dashboard', {}, token);
}

export async function saveMockPortalScores(
  token: string,
  payload: {
    subjectName: string;
    entries: Array<{ studentRecordId: string; mark: number }>;
  },
): Promise<MockPortalDashboardData> {
  return request<MockPortalDashboardData>(
    '/api/mock-portal/scores',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

// Super Admin APIs
export async function fetchAdminOverview(token: string): Promise<AdminOverviewData> {
  return request<AdminOverviewData>('/api/admin/overview', {}, token);
}

export async function fetchAdminSchoolDashboard(
  token: string,
  schoolId: string,
): Promise<SchoolDashboardData> {
  return request<SchoolDashboardData>(
    `/api/admin/schools/${encodeURIComponent(schoolId)}/dashboard`,
    {},
    token,
  );
}

export async function fetchAdminSchools(token: string): Promise<SchoolRecord[]> {
  const data = await request<{ schools: SchoolRecord[] }>('/api/admin/schools', {}, token);
  return data.schools;
}

export async function updateSchoolStatus(
  token: string,
  schoolId: string,
  status: SchoolStatus,
): Promise<SchoolRecord> {
  const data = await request<{ school: SchoolRecord }>(
    `/api/admin/schools/${encodeURIComponent(schoolId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token,
  );
  return data.school;
}

export async function resetSchoolPasswordByAdmin(
  token: string,
  schoolId: string,
  newPassword: string,
): Promise<{ school: SchoolRecord; revokedSessions: number }> {
  return request<{ school: SchoolRecord; revokedSessions: number }>(
    `/api/admin/schools/${encodeURIComponent(schoolId)}/reset-password`,
    { method: 'POST', body: JSON.stringify({ newPassword }) },
    token,
  );
}

export async function updateSchoolReportsAccess(
  token: string,
  schoolId: string,
  withheld: boolean,
): Promise<SchoolRecord> {
  const data = await request<{ school: SchoolRecord }>(
    `/api/admin/schools/${encodeURIComponent(schoolId)}/reports`,
    { method: 'PATCH', body: JSON.stringify({ withheld }) },
    token,
  );
  return data.school;
}

export async function updateSchoolPassportAccess(
  token: string,
  schoolId: string,
  blocked: boolean,
): Promise<SchoolRecord> {
  const data = await request<{ school: SchoolRecord }>(
    `/api/admin/schools/${encodeURIComponent(schoolId)}/passport`,
    { method: 'PATCH', body: JSON.stringify({ blocked }) },
    token,
  );
  return data.school;
}

export async function updateSchoolScoresAccess(
  token: string,
  schoolId: string,
  type: 'sba' | 'exams',
  withheld: boolean,
): Promise<SchoolRecord> {
  const data = await request<{ school: SchoolRecord }>(
    `/api/admin/schools/${encodeURIComponent(schoolId)}/scores-access`,
    { method: 'PATCH', body: JSON.stringify({ type, withheld }) },
    token,
  );
  return data.school;
}

export async function updateSchoolMockAccess(
  token: string,
  schoolId: string,
  withheld: boolean,
  reason = '',
): Promise<SchoolRecord> {
  const data = await request<{ school: SchoolRecord }>(
    `/api/admin/schools/${encodeURIComponent(schoolId)}/mock-access`,
    { method: 'PATCH', body: JSON.stringify({ withheld, reason }) },
    token,
  );
  return data.school;
}

// Information / Messaging APIs
export async function fetchAdminMessages(token: string): Promise<AdminMessageRecord[]> {
  const data = await request<{ messages: AdminMessageRecord[] }>('/api/admin/messages', {}, token);
  return data.messages;
}

export async function sendAdminMessage(
  token: string,
  payload: {
    title: string;
    body: string;
    priority: MessagePriority;
    targetType: 'all' | 'school';
    targetSchoolId?: string | null;
  },
): Promise<AdminMessageRecord> {
  const data = await request<{ message: AdminMessageRecord }>(
    '/api/admin/messages',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return data.message;
}

export async function deleteAdminMessage(token: string, messageId: string): Promise<void> {
  await request(
    `/api/admin/messages/${encodeURIComponent(messageId)}`,
    { method: 'DELETE' },
    token,
  );
}

export async function fetchSchoolMessages(token: string): Promise<{
  messages: AdminMessageRecord[];
  unreadCount: number;
}> {
  return request<{ messages: AdminMessageRecord[]; unreadCount: number }>(
    '/api/school/messages',
    {},
    token,
  );
}

export async function markSchoolMessageRead(
  token: string,
  messageId: string,
): Promise<{ ok: boolean; unreadCount: number }> {
  return request<{ ok: boolean; unreadCount: number }>(
    `/api/school/messages/${encodeURIComponent(messageId)}/read`,
    { method: 'POST' },
    token,
  );
}

export async function markAllSchoolMessagesRead(
  token: string,
): Promise<{ ok: boolean; unreadCount: number }> {
  return request<{ ok: boolean; unreadCount: number }>(
    '/api/school/messages/read-all',
    { method: 'POST' },
    token,
  );
}

export interface BackupPayload {
  app: string;
  format?: string;
  version: number;
  scope?: 'all' | 'school';
  exportedAt: string;
  checksum?: string;
  counts: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
    withheld: number;
    reportsWithheld: number;
    passportBlocked?: number;
    sbaWithheld?: number;
    examsWithheld?: number;
    mockWithheld?: number;
    students?: number;
    staff?: number;
    scores?: number;
    mockScores?: number;
    messages?: number;
  };
  schools: Array<Record<string, unknown>>;
  messages?: Array<Record<string, unknown>>;
}

export async function fetchAdminBackup(
  token: string,
  schoolId?: string,
): Promise<BackupPayload> {
  const qs = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : '';
  return request<BackupPayload>(`/api/admin/backup${qs}`, {}, token);
}

export interface BackupImportResult {
  mode: 'merge' | 'replace';
  restoredSchools: number;
  updatedSchools: number;
  restoredScores: number;
  restoredMockScores: number;
  restoredMessages: number;
  passwordNote?: string | null;
}

export async function importAdminBackup(
  token: string,
  backup: BackupPayload,
  mode: 'merge' | 'replace',
): Promise<BackupImportResult> {
  return request<BackupImportResult>(
    '/api/admin/backup/import',
    { method: 'POST', body: JSON.stringify({ mode, backup }) },
    token,
  );
}

export type CleanScope = 'rejected' | 'pending' | 'sessions' | 'all';

export async function cleanAdminData(
  token: string,
  scope: CleanScope,
): Promise<{ scope: CleanScope; removedCount: number }> {
  return request(
    '/api/admin/clean',
    { method: 'POST', body: JSON.stringify({ scope }) },
    token,
  );
}

export async function cleanSchoolTermScores(
  token: string,
  schoolId: string,
  term: string,
): Promise<{
  schoolId: string;
  schoolName: string;
  term: string;
  removedCount: number;
  remainingCount: number;
}> {
  return request(
    '/api/admin/clean/scores',
    { method: 'POST', body: JSON.stringify({ schoolId, term }) },
    token,
  );
}

export async function deleteSchool(token: string, schoolId: string): Promise<void> {
  await request(
    `/api/admin/schools/${encodeURIComponent(schoolId)}`,
    { method: 'DELETE' },
    token,
  );
}

// ---------- JOB VACANCY APIs ----------

export interface JobFormPayload {
  title: string;
  staffType: JobStaffType;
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
}

export interface JobApplicationPayload {
  fullName: string;
  phone: string;
  whatsapp: string;
  email: string;
  gender: 'Male' | 'Female';
  location: string;
  specialization: string;
  highestQualification: string;
  yearsExperience: string;
  currentSchool: string;
  cvDataUrl: string | null;
  cvFileName: string;
  coverNote: string;
}

async function downloadAuthenticatedPdf(
  url: string,
  token: string,
  fallbackFileName: string,
): Promise<void> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    let message = 'Unable to download CV file.';
    try {
      const data = (await res.json()) as ApiErrorBody;
      if (data.error) message = data.error;
    } catch {
      // ignore non-JSON error
    }
    throw new ApiError(message, res.status);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fallbackFileName || 'applicant-cv.pdf';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

// Public (No login required)
export async function fetchPublicJobs(params?: {
  q?: string;
  location?: string;
  subject?: string;
  staffType?: '' | JobStaffType;
}): Promise<{
  jobs: PublicJobRecord[];
  filters: { locations: string[]; subjects: string[] };
}> {
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set('q', params.q.trim());
  if (params?.location?.trim()) qs.set('location', params.location.trim());
  if (params?.subject?.trim()) qs.set('subject', params.subject.trim());
  if (params?.staffType) qs.set('staffType', params.staffType);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return request(`/api/public/jobs${suffix}`);
}

export async function fetchPublicSchoolJobs(schoolSlug: string): Promise<{
  school: PublicSchoolJobsInfo;
  jobs: PublicJobRecord[];
}> {
  return request(`/api/public/schools/${encodeURIComponent(schoolSlug)}/jobs`);
}

export async function fetchPublicJobDetail(jobSlug: string): Promise<{
  job: PublicJobRecord;
  school: PublicSchoolJobsInfo;
}> {
  return request(`/api/public/jobs/${encodeURIComponent(jobSlug)}`);
}

export async function applyToPublicJob(
  jobSlug: string,
  payload: JobApplicationPayload,
): Promise<{ ok: boolean; message: string }> {
  return request(`/api/public/jobs/${encodeURIComponent(jobSlug)}/apply`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// School Admin
export async function fetchSchoolJobs(
  token: string,
): Promise<{ schoolSlug: string; jobs: JobRecord[] }> {
  return request('/api/school/jobs', {}, token);
}

export async function createSchoolJob(
  token: string,
  payload: JobFormPayload,
): Promise<JobRecord> {
  const data = await request<{ job: JobRecord }>(
    '/api/school/jobs',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
  return data.job;
}

export async function updateSchoolJob(
  token: string,
  jobId: string,
  payload: Partial<JobFormPayload> & { status?: 'closed' },
): Promise<JobRecord> {
  const data = await request<{ job: JobRecord }>(
    `/api/school/jobs/${encodeURIComponent(jobId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
  return data.job;
}

export async function deleteSchoolJob(token: string, jobId: string): Promise<void> {
  await request(
    `/api/school/jobs/${encodeURIComponent(jobId)}`,
    { method: 'DELETE' },
    token,
  );
}

export async function fetchSchoolJobApplications(
  token: string,
  jobId?: string,
): Promise<JobApplicationRecord[]> {
  const suffix = jobId ? `?jobId=${encodeURIComponent(jobId)}` : '';
  const data = await request<{ applications: JobApplicationRecord[] }>(
    `/api/school/job-applications${suffix}`,
    {},
    token,
  );
  return data.applications;
}

export async function updateSchoolJobApplicationStatus(
  token: string,
  applicationId: string,
  status: 'interview' | 'hired' | 'rejected',
  interviewDate?: string | null,
): Promise<JobApplicationRecord> {
  const body: { status: 'interview' | 'hired' | 'rejected'; interviewDate?: string | null } = {
    status,
  };
  if (interviewDate !== undefined) {
    body.interviewDate = interviewDate;
  }
  const data = await request<{ application: JobApplicationRecord }>(
    `/api/school/job-applications/${encodeURIComponent(applicationId)}/status`,
    { method: 'PATCH', body: JSON.stringify(body) },
    token,
  );
  return data.application;
}

export async function downloadSchoolApplicantCv(
  token: string,
  applicationId: string,
  fileName: string,
): Promise<void> {
  await downloadAuthenticatedPdf(
    `/api/school/job-applications/${encodeURIComponent(applicationId)}/cv`,
    token,
    fileName,
  );
}

// Super Admin
export async function fetchAdminJobCounts(token: string): Promise<JobPendingCounts> {
  return request('/api/admin/jobs/counts', {}, token);
}

export async function fetchAdminJobs(
  token: string,
  status?: 'all' | JobStatus,
): Promise<{ jobs: JobRecord[]; counts: JobPendingCounts }> {
  const suffix = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/api/admin/jobs${suffix}`, {}, token);
}

export async function updateAdminJob(
  token: string,
  jobId: string,
  payload: Partial<JobFormPayload> & { status?: JobStatus; rejectionReason?: string },
): Promise<{ job: JobRecord; counts: JobPendingCounts }> {
  return request(
    `/api/admin/jobs/${encodeURIComponent(jobId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    token,
  );
}

export async function deleteAdminJob(
  token: string,
  jobId: string,
): Promise<{ ok: boolean; counts: JobPendingCounts }> {
  return request(
    `/api/admin/jobs/${encodeURIComponent(jobId)}`,
    { method: 'DELETE' },
    token,
  );
}

export async function fetchAdminJobApplications(
  token: string,
  params?: { status?: 'all' | JobApplicationStatus; schoolId?: string; jobId?: string },
): Promise<{ applications: JobApplicationRecord[]; counts: JobPendingCounts }> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  if (params?.schoolId) qs.set('schoolId', params.schoolId);
  if (params?.jobId) qs.set('jobId', params.jobId);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return request(`/api/admin/job-applications${suffix}`, {}, token);
}

export async function updateAdminJobApplicationStatus(
  token: string,
  applicationId: string,
  status: JobApplicationStatus,
): Promise<{ application: JobApplicationRecord; counts: JobPendingCounts }> {
  return request(
    `/api/admin/job-applications/${encodeURIComponent(applicationId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    token,
  );
}

export async function deleteAdminJobApplication(
  token: string,
  applicationId: string,
): Promise<{ ok: boolean; counts: JobPendingCounts }> {
  return request(
    `/api/admin/job-applications/${encodeURIComponent(applicationId)}`,
    { method: 'DELETE' },
    token,
  );
}

export async function downloadAdminApplicantCv(
  token: string,
  applicationId: string,
  fileName: string,
): Promise<void> {
  await downloadAuthenticatedPdf(
    `/api/admin/job-applications/${encodeURIComponent(applicationId)}/cv`,
    token,
    fileName,
  );
}

export async function fetchAdminBehaviors(
  token: string,
): Promise<{ remarkPresets: RemarkPresetsCollection }> {
  return request('/api/admin/behaviors', {}, token);
}

export async function addAdminBehavior(
  token: string,
  payload: { category: BehaviorCategory; sentiment: BehaviorSentiment; text: string },
): Promise<{ remarkPresets: RemarkPresetsCollection }> {
  return request(
    '/api/admin/behaviors',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export async function deleteAdminBehavior(
  token: string,
  payload: { category: BehaviorCategory; sentiment: BehaviorSentiment; text: string },
): Promise<{ remarkPresets: RemarkPresetsCollection }> {
  return request(
    '/api/admin/behaviors',
    { method: 'DELETE', body: JSON.stringify(payload) },
    token,
  );
}

export async function verifyInspectClearance(key: string): Promise<{ ok: boolean }> {
  return request('/api/auth/verify-clearance', {
    method: 'POST',
    body: JSON.stringify({ key }),
  });
}

