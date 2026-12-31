export type ViewMode =
  | 'home'
  | 'register'
  | 'pending'
  | 'signin'
  | 'school-dashboard'
  | 'superadmin-dashboard'
  | 'staff-portal'
  | 'mock-portal'
  | 'jobs-board'
  | 'school-jobs'
  | 'job-detail';

export type SchoolStatus = 'pending' | 'approved' | 'rejected' | 'withheld';
export type SchoolType = 'Basic (KG–JHS)' | 'Primary' | 'JHS' | 'SHS';
export type Division = 'Nursery' | 'KG' | 'Primary' | 'JHS';
export type SbaMode = 'split' | 'bulk';
export type AttendanceMode = 'daily' | 'weekly' | 'termly';

export interface ClassRecord {
  id: string;
  level: string;
  division: Division;
  stream: string;
  name: string;
  createdAt: string;
}

export interface StudentRecord {
  id: string;
  studentId: string;
  name: string;
  gender: 'Boy' | 'Girl';
  dateOfBirth: string;
  className: string;
  photoDataUrl: string | null;
  createdAt: string;
}

export interface SubjectRecord {
  id: string;
  name: string;
  divisions: Division[];
  createdAt: string;
}

export interface GradeBand {
  minScore: number;
  maxScore: number;
  grade: string;
  remark: string;
}

export interface SchoolConfig {
  academicYear: string;
  term: string;
  reopeningDate: string;
  vacationDate: string;
  signatureDataUrl: string | null;
  sbaMode: SbaMode;
  attendanceTotal?: number;
  grading: Record<Division, GradeBand[]>;
}

export interface StaffRecord {
  id: string;
  staffId: string;
  name: string;
  staffRole: 'main' | 'subject';
  assignedClasses: string[];
  assignedSubjects: string[];
  gender?: 'Male' | 'Female';
  roleType?: 'Teaching' | 'Non-Teaching';
  assignedClass?: string;
  phone?: string;
  createdAt: string;
}

export interface ScoreRecord {
  id: string;
  studentRecordId: string;
  className: string;
  subjectName: string;
  sbaIndividual?: number;
  sbaGroup?: number;
  sbaTest?: number;
  sbaProject?: number;
  sbaBulk?: number;
  sbaRaw60: number;
  sba50: number;
  examRaw100?: number;
  exam50: number;
  total100: number;
  updatedAt: string;
  updatedBy?: string;
  term?: string;
  academicYear?: string;
}

export interface RemarkRecord {
  studentRecordId: string;
  attitude: string;
  conduct: string;
  interest: string;
  teacherRemarks: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  studentRecordId: string;
  className: string;
  mode: AttendanceMode;
  presentCount: number;
  dailyRecords?: Record<string, boolean>;
  weeklyCounts?: Record<string, number>;
  updatedAt: string;
  updatedBy?: string;
}

export interface FeeRecord {
  studentRecordId: string;
  previousDebit: number;
  newTermFees: number;
  otherBills: number;
  otherBillsNote: string;
  amountPaid: number;
  updatedAt: string;
}

export interface MockGradeBand {
  minScore: number;
  maxScore: number;
  grade: number;
  remark: string;
}

export interface MockSubject {
  name: string;
  category: 'core' | 'elective';
}

export interface MockConfig {
  title: string;
  subjects: MockSubject[];
  grading: MockGradeBand[];
}

export interface MockScoreRecord {
  studentRecordId: string;
  className: string;
  subjectName: string;
  mark: number;
  grade: number;
  remark: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface SchoolRecord {
  id: string;
  name: string;
  username: string;
  location: string;
  region?: string;
  district?: string;
  schoolType?: SchoolType;
  motto: string;
  headteacherName: string;
  email: string;
  phone: string;
  logoDataUrl: string | null;
  status: SchoolStatus;
  reportsWithheld: boolean;
  passportBlocked: boolean;
  sbaWithheld: boolean;
  examsWithheld: boolean;
  mockWithheld: boolean;
  mockWithheldReason: string;
  mockAccessUpdatedAt?: string | null;
  staffPortalToken?: string | null;
  mockPortalToken?: string | null;
  createdAt: string;
}

export interface ClassBreakdownRow {
  className: string;
  boys: number;
  girls: number;
  total: number;
  classTeacher: string;
}

export interface SchoolDashboardData {
  school: SchoolRecord;
  classes: ClassRecord[];
  students: StudentRecord[];
  subjects: SubjectRecord[];
  staff: StaffRecord[];
  config: SchoolConfig;
  scores: ScoreRecord[];
  remarks: RemarkRecord[];
  attendance: AttendanceRecord[];
  fees: FeeRecord[];
  mockConfig: MockConfig;
  mockScores: MockScoreRecord[];
  availableClasses: string[];
  totals: {
    totalStudents: number;
    totalBoys: number;
    totalGirls: number;
    totalStaff: number;
  };
  staffBreakdown: {
    teaching: number;
    nonTeaching: number;
    male: number;
    female: number;
    total: number;
  };
  classBreakdown: ClassBreakdownRow[];
  unreadMessages?: number;
}

export interface StaffPortalInfo {
  schoolName: string;
  schoolLogo: string | null;
  schoolMotto: string;
}

export interface StaffPortalSession {
  token: string;
  portalToken: string;
  school: SchoolRecord;
  staff: StaffRecord;
}

export type BehaviorCategory = 'attitude' | 'conduct' | 'interest';
export type BehaviorSentiment = 'positive' | 'negative';

export interface RemarkPresetGroup {
  positive: string[];
  negative: string[];
}

export interface RemarkPresetsCollection {
  attitude: RemarkPresetGroup;
  conduct: RemarkPresetGroup;
  interest: RemarkPresetGroup;
}

export interface StaffPortalDashboardData {
  school: SchoolRecord;
  staff: StaffRecord;
  config: SchoolConfig;
  students: StudentRecord[];
  subjects: SubjectRecord[];
  scores: ScoreRecord[];
  remarks: RemarkRecord[];
  attendance: AttendanceRecord[];
  isBasic9Staff: boolean;
  mockConfig: MockConfig;
  mockStudents: StudentRecord[];
  mockScores: MockScoreRecord[];
  remarkPresets?: RemarkPresetsCollection;
}

export interface MockPortalInfo {
  schoolName: string;
  schoolLogo: string | null;
  schoolMotto: string;
  mockTitle: string;
  mockWithheld?: boolean;
  mockWithheldReason?: string;
}

export interface MockPortalSession {
  token: string;
  portalToken: string;
  school: SchoolRecord;
  staff: StaffRecord;
}

export interface MockPortalDashboardData {
  school: SchoolRecord;
  staff: StaffRecord;
  mockConfig: MockConfig;
  students: StudentRecord[];
  mockScores: MockScoreRecord[];
}

export interface AdminOverviewSchoolRow {
  id: string;
  name: string;
  username: string;
  location: string;
  district: string;
  schoolType: SchoolType;
  status: SchoolStatus;
  reportsWithheld: boolean;
  passportBlocked: boolean;
  passportPhotosCount?: number;
  sbaWithheld: boolean;
  examsWithheld: boolean;
  mockWithheld: boolean;
  mockWithheldReason: string;
  phone: string;
  logoDataUrl: string | null;
  students: number;
  boys: number;
  girls: number;
  staff: number;
  currentTerm?: string;
  academicYear?: string;
  scoresCount?: number;
  scoresByTerm?: Record<string, number>;
  mockScoresCount?: number;
}

export interface AdminOverviewData {
  totals: {
    totalSchools: number;
    totalStudents: number;
    totalBoys: number;
    totalGirls: number;
    totalStaff: number;
  };
  studentsPerSchool: Array<{
    id: string;
    name: string;
    students: number;
    boys: number;
    girls: number;
  }>;
  schoolsByLocation: Array<{
    location: string;
    count: number;
  }>;
  schools: AdminOverviewSchoolRow[];
}

export type MessagePriority = 'info' | 'important' | 'urgent';

export interface AdminMessageRecord {
  id: string;
  title: string;
  body: string;
  priority: MessagePriority;
  targetType: 'all' | 'school';
  targetSchoolId: string | null;
  targetSchoolName: string | null;
  readBySchoolIds: string[];
  createdAt: string;
  isRead?: boolean;
}

export interface AuthSession {
  token: string;
  role: 'superadmin' | 'school';
  school?: SchoolRecord;
}

export type JobStaffType = 'Teaching' | 'Non-Teaching';
export type JobStatus = 'pending' | 'approved' | 'rejected' | 'closed';
export type JobApplicationStatus = 'new' | 'forwarded' | 'interview' | 'hired' | 'rejected';

export interface JobRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  schoolSlug: string;
  schoolLogoDataUrl: string | null;
  jobSlug: string;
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
  status: JobStatus;
  rejectionReason: string;
  isExpired: boolean;
  applicationsCount: number;
  forwardedCount: number;
  newApplicationsCount?: number;
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
}

export interface PublicJobRecord {
  id: string;
  schoolSlug: string;
  schoolName: string;
  schoolLogoDataUrl: string | null;
  jobSlug: string;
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
  status: 'approved' | 'closed';
  isExpired: boolean;
  isClosed: boolean;
  createdAt: string;
}

export interface PublicSchoolJobsInfo {
  schoolName: string;
  schoolSlug: string;
  schoolLogoDataUrl: string | null;
  schoolMotto: string;
  location: string;
  schoolType: SchoolType;
}

export interface JobApplicationRecord {
  id: string;
  jobId: string;
  jobSlug: string;
  jobTitle: string;
  schoolId: string;
  schoolName: string;
  schoolSlug: string;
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
  hasCv: boolean;
  cvFileName: string;
  cvSizeBytes: number;
  coverNote: string;
  status: JobApplicationStatus;
  interviewDate: string | null;
  forwardedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobPendingCounts {
  pendingJobs: number;
  newApplications: number;
}
