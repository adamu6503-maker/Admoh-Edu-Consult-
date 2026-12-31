import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const appDir = (() => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.url) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // Fallback to process.cwd() when bundled as CommonJS
  }
  return process.cwd();
})();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const isServerless = Boolean(
  process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT,
);

const DATA_DIR = isServerless ? '/tmp/admoh-data' : path.resolve(appDir, '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

const MAX_LOGO_BYTES = 500 * 1024;
const ALLOWED_LOGO_PREFIX_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9._-]{3,32}$/;

const SESSION_TTL_MS = 1000 * 60 * 60 * 24;
const RATE_WINDOW_MS = 1000 * 60 * 5;
const RATE_MAX_ATTEMPTS = 25;

// Server-side Supabase persistence (uses service_role/secret key ONLY on the server;
// never exposed to browsers). Stores full school state and sessions in public.app_state
// which has RLS enabled with all anon/authenticated privileges revoked.
const DEFAULT_SUPABASE_URL = 'https://coqsdjdiiybmcjmopwtn.supabase.co';
const SUPABASE_SERVER_URL = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  DEFAULT_SUPABASE_URL
).trim();
const SUPABASE_SERVER_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  ''
).trim();
const APP_STATE_TABLE = 'app_state';
const supabaseAdmin: SupabaseClient | null =
  SUPABASE_SERVER_URL && SUPABASE_SERVER_KEY
    ? createClient(SUPABASE_SERVER_URL, SUPABASE_SERVER_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

interface StoredCredential {
  salt: string;
  hash: string;
}

type SchoolStatus = 'pending' | 'approved' | 'rejected' | 'withheld';
type SchoolType = 'Basic (KG–JHS)' | 'Primary' | 'JHS' | 'SHS';
type Division = 'Nursery' | 'KG' | 'Primary' | 'JHS';
type SbaMode = 'split' | 'bulk';

interface ClassRecord {
  id: string;
  level: string;
  division: Division;
  stream: string;
  name: string;
  createdAt: string;
}

interface StudentRecord {
  id: string;
  studentId?: string;
  name: string;
  gender: 'Boy' | 'Girl';
  dateOfBirth?: string;
  className: string;
  photoDataUrl?: string | null;
  createdAt: string;
}

interface SubjectRecord {
  id: string;
  name: string;
  divisions: Division[];
  createdAt: string;
}

interface GradeBand {
  minScore: number;
  maxScore: number;
  grade: string;
  remark: string;
}

interface SchoolConfig {
  academicYear: string;
  term: string;
  reopeningDate: string;
  vacationDate: string;
  signatureDataUrl: string | null;
  sbaMode: SbaMode;
  attendanceTotal?: number;
  grading: Record<Division, GradeBand[]>;
}

interface StaffRecord {
  id: string;
  staffId?: string;
  name: string;
  staffRole?: 'main' | 'subject';
  assignedClasses?: string[];
  assignedSubjects?: string[];
  gender?: 'Male' | 'Female';
  roleType?: 'Teaching' | 'Non-Teaching';
  assignedClass?: string;
  phone?: string;
  createdAt: string;
}

interface ScoreRecord {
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

interface RemarkRecord {
  studentRecordId: string;
  attitude: string;
  conduct: string;
  interest: string;
  teacherRemarks: string;
  updatedAt: string;
}

type AttendanceMode = 'daily' | 'weekly' | 'termly';

interface AttendanceRecord {
  studentRecordId: string;
  className: string;
  mode: AttendanceMode;
  presentCount: number;
  dailyRecords?: Record<string, boolean>;
  weeklyCounts?: Record<string, number>;
  updatedAt: string;
  updatedBy?: string;
}

interface FeeRecord {
  studentRecordId: string;
  previousDebit: number;
  newTermFees: number;
  otherBills: number;
  otherBillsNote: string;
  amountPaid: number;
  updatedAt: string;
}

interface MockGradeBand {
  minScore: number;
  maxScore: number;
  grade: number;
  remark: string;
}

interface MockSubject {
  name: string;
  category: 'core' | 'elective';
}

interface MockConfig {
  title: string;
  subjects: MockSubject[];
  grading: MockGradeBand[];
}

interface MockScoreRecord {
  studentRecordId: string;
  className: string;
  subjectName: string;
  mark: number;
  grade: number;
  remark: string;
  updatedAt: string;
  updatedBy?: string;
}

interface StoredSchool {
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
  reportsWithheld?: boolean;
  passportBlocked?: boolean;
  sbaWithheld?: boolean;
  examsWithheld?: boolean;
  mockWithheld?: boolean;
  mockWithheldReason?: string;
  mockAccessUpdatedAt?: string | null;
  staffPortalToken?: string | null;
  mockPortalToken?: string | null;
  classes?: ClassRecord[];
  students?: StudentRecord[];
  subjects?: SubjectRecord[];
  staff?: StaffRecord[];
  config?: SchoolConfig;
  scores?: ScoreRecord[];
  remarks?: RemarkRecord[];
  attendance?: AttendanceRecord[];
  fees?: FeeRecord[];
  mockConfig?: MockConfig;
  mockScores?: MockScoreRecord[];
  createdAt: string;
  password: StoredCredential;
}

interface PublicSchool {
  id: string;
  name: string;
  username: string;
  location: string;
  region?: string;
  district: string;
  schoolType: SchoolType;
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
  mockAccessUpdatedAt: string | null;
  staffPortalToken: string | null;
  mockPortalToken: string | null;
  createdAt: string;
}

type MessagePriority = 'info' | 'important' | 'urgent';

interface StoredMessage {
  id: string;
  title: string;
  body: string;
  priority: MessagePriority;
  targetType: 'all' | 'school';
  targetSchoolId: string | null;
  targetSchoolName: string | null;
  readBySchoolIds: string[];
  createdAt: string;
}

type JobStaffType = 'Teaching' | 'Non-Teaching';
type JobStatus = 'pending' | 'approved' | 'rejected' | 'closed';
type JobApplicationStatus = 'new' | 'forwarded' | 'interview' | 'hired' | 'rejected';

interface StoredJob {
  id: string;
  schoolId: string;
  schoolSlug: string;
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
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
}

interface StoredJobApplication {
  id: string;
  jobId: string;
  schoolId: string;
  fullName: string;
  phone: string;
  phoneNormalized: string;
  whatsapp: string;
  email: string;
  gender: 'Male' | 'Female';
  location: string;
  specialization: string;
  highestQualification: string;
  yearsExperience: string;
  currentSchool: string;
  cvStoredFile: string | null;
  cvFileName: string;
  cvSizeBytes: number;
  coverNote: string;
  status: JobApplicationStatus;
  interviewDate?: string | null;
  forwardedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

type BehaviorCategory = 'attitude' | 'conduct' | 'interest';
type BehaviorSentiment = 'positive' | 'negative';

interface RemarkPresetGroup {
  positive: string[];
  negative: string[];
}

interface RemarkPresetsCollection {
  attitude: RemarkPresetGroup;
  conduct: RemarkPresetGroup;
  interest: RemarkPresetGroup;
}

const DEFAULT_REMARK_PRESETS: RemarkPresetsCollection = {
  attitude: {
    positive: [
      'Hardworking and dedicated',
      'Curious and eager to learn',
      'Shows keen interest in classwork',
      'Always attentive during lessons',
      'Self-motivated and independent',
      'Enthusiastic and active learner',
      'Shows steady improvement',
      'Organised and well-prepared',
      'Completes assignments promptly',
      'Positive and confident towards learning',
    ],
    negative: [
      'Easily distracted during lessons',
      'Needs encouragement to stay focused',
      'Irregular in completing assignments',
      'Shows passive attitude towards classwork',
      'Needs to put in more effort',
    ],
  },
  conduct: {
    positive: [
      'Respectful and well-behaved',
      'Polite and obedient to teachers',
      'Neat, orderly, and punctual',
      'Honest and trustworthy',
      'Friendly and cooperates well with peers',
      'Shows good leadership qualities',
      'Calm and self-disciplined',
      'Helpful and considerate to others',
      'Complies with school rules at all times',
      'Exemplary character in class',
    ],
    negative: [
      'Talkative during class lessons',
      'Sometimes disobedient to instructions',
      'Needs to improve on punctuality',
      'Occasionally disrupts other learners',
      'Needs closer supervision in class',
    ],
  },
  interest: {
    positive: [
      'Reading and storytelling',
      'Mathematics and problem-solving',
      'Science and practical experiments',
      'Sports and physical activities',
      'Music, singing, and dancing',
      'Drawing, painting, and creative arts',
      'Debates and public speaking',
      'Computing and technology',
      'Group work and leadership activities',
      'Gardening and environmental care',
    ],
    negative: [
      'Shows low interest in reading',
      'Hesitant to join group activities',
      'Needs motivation in practical work',
      'Reluctant to participate in class discussions',
      'Easily loses interest in long tasks',
    ],
  },
};

function normalizePresetList(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, 120);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 200) break;
  }
  return out;
}

function normalizePresetGroup(
  raw: unknown,
  fallback: RemarkPresetGroup,
): RemarkPresetGroup {
  if (!raw || typeof raw !== 'object') {
    return { positive: [...fallback.positive], negative: [...fallback.negative] };
  }
  const obj = raw as Partial<RemarkPresetGroup>;
  return {
    positive: normalizePresetList(obj.positive, fallback.positive),
    negative: normalizePresetList(obj.negative, fallback.negative),
  };
}

function normalizeRemarkPresets(raw: unknown): RemarkPresetsCollection {
  if (!raw || typeof raw !== 'object') {
    return {
      attitude: normalizePresetGroup(null, DEFAULT_REMARK_PRESETS.attitude),
      conduct: normalizePresetGroup(null, DEFAULT_REMARK_PRESETS.conduct),
      interest: normalizePresetGroup(null, DEFAULT_REMARK_PRESETS.interest),
    };
  }
  const obj = raw as Partial<RemarkPresetsCollection>;
  return {
    attitude: normalizePresetGroup(obj.attitude, DEFAULT_REMARK_PRESETS.attitude),
    conduct: normalizePresetGroup(obj.conduct, DEFAULT_REMARK_PRESETS.conduct),
    interest: normalizePresetGroup(obj.interest, DEFAULT_REMARK_PRESETS.interest),
  };
}

interface StoreData {
  schools: StoredSchool[];
  messages: StoredMessage[];
  jobs: StoredJob[];
  jobApplications: StoredJobApplication[];
  claimedAdmin: StoredCredential | null;
  remarkPresets?: RemarkPresetsCollection;
}

interface SessionRecord {
  role: 'superadmin' | 'school' | 'staff' | 'mock-staff';
  schoolId?: string;
  staffRecordId?: string;
  expiresAt: number;
}

interface AuthedRequest extends Request {
  session?: SessionRecord;
  token?: string;
}

const sessions = new Map<string, SessionRecord>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function hashPassword(plain: string): StoredCredential {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(plain: string, cred: StoredCredential): boolean {
  const expected = Buffer.from(cred.hash, 'hex');
  const derived = crypto.scryptSync(plain, cred.salt, expected.length);
  if (expected.length !== derived.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, derived);
}

function verifySecretString(input: string, secret: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(secret, 'utf8');
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB) && a.length === b.length;
}

function normalizeStoreData(parsed: Partial<StoreData> | null | undefined): StoreData {
  const src = parsed && typeof parsed === 'object' ? parsed : {};
  return {
    schools: Array.isArray(src.schools) ? src.schools : [],
    messages: Array.isArray(src.messages) ? src.messages : [],
    jobs: Array.isArray(src.jobs) ? src.jobs : [],
    jobApplications: Array.isArray(src.jobApplications) ? src.jobApplications : [],
    claimedAdmin:
      src.claimedAdmin &&
      typeof src.claimedAdmin.salt === 'string' &&
      typeof src.claimedAdmin.hash === 'string'
        ? src.claimedAdmin
        : null,
    remarkPresets: normalizeRemarkPresets(src.remarkPresets),
  };
}

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return normalizeStoreData(null);
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return normalizeStoreData(parsed);
  } catch {
    return normalizeStoreData(null);
  }
}

function writeLocalStoreFile(data: StoreData): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    if (!isServerless) {
      throw err;
    }
    console.warn(
      '[persistence] Skipping local cache write in serverless environment:',
      err instanceof Error ? err.message : 'Unknown',
    );
  }
}

let cloudStoreChain: Promise<void> = Promise.resolve();
let cloudSessionsChain: Promise<void> = Promise.resolve();
let cloudSessionsTimer: NodeJS.Timeout | null = null;
let cloudReady = false;
let lastCloudStoreUpdatedAt: string | null = null;
let lastCloudSessionsUpdatedAt: string | null = null;

function serializeActiveSessions(): Record<string, SessionRecord> {
  const now = Date.now();
  const out: Record<string, SessionRecord> = {};
  for (const [tok, sess] of sessions.entries()) {
    if (sess.expiresAt > now) {
      out[tok] = sess;
    }
  }
  return out;
}

function queueCloudStoreSave(data: StoreData): void {
  if (!supabaseAdmin || !cloudReady) return;
  const snapshot = JSON.parse(JSON.stringify(data)) as StoreData;
  const updatedAt = new Date().toISOString();
  lastCloudStoreUpdatedAt = updatedAt;
  cloudStoreChain = cloudStoreChain
    .then(async () => {
      const { error } = await supabaseAdmin.from(APP_STATE_TABLE).upsert(
        {
          id: 'store',
          data: snapshot,
          updated_at: updatedAt,
        },
        { onConflict: 'id' },
      );
      if (error) {
        console.error('[supabase-store] Failed to persist store:', error.message);
      }
    })
    .catch((err) => {
      console.error(
        '[supabase-store] Persist error:',
        err instanceof Error ? err.message : 'Unknown',
      );
    });
}

function queueCloudSessionsSaveNow(): void {
  if (!supabaseAdmin || !cloudReady) return;
  const snapshot = serializeActiveSessions();
  const updatedAt = new Date().toISOString();
  lastCloudSessionsUpdatedAt = updatedAt;
  cloudSessionsChain = cloudSessionsChain
    .then(async () => {
      const { error } = await supabaseAdmin.from(APP_STATE_TABLE).upsert(
        {
          id: 'sessions',
          data: snapshot,
          updated_at: updatedAt,
        },
        { onConflict: 'id' },
      );
      if (error) {
        console.error('[supabase-store] Failed to persist sessions:', error.message);
      }
    })
    .catch((err) => {
      console.error(
        '[supabase-store] Session persist error:',
        err instanceof Error ? err.message : 'Unknown',
      );
    });
}

function scheduleCloudSessionsSave(): void {
  if (!supabaseAdmin || !cloudReady) return;
  if (cloudSessionsTimer) {
    clearTimeout(cloudSessionsTimer);
  }
  cloudSessionsTimer = setTimeout(() => {
    cloudSessionsTimer = null;
    queueCloudSessionsSaveNow();
  }, 400);
  cloudSessionsTimer.unref?.();
}

function hasMeaningfulStoreData(data: StoreData): boolean {
  return (
    data.schools.length > 0 ||
    data.messages.length > 0 ||
    data.jobs.length > 0 ||
    data.jobApplications.length > 0 ||
    Boolean(data.claimedAdmin)
  );
}

async function hydrateFromSupabase(): Promise<void> {
  if (!supabaseAdmin) {
    console.warn(
      '[persistence] SUPABASE_SERVICE_ROLE_KEY is not set; using local .data/store.json only (data may reset when container restarts).',
    );
    return;
  }

  try {
    const { data: rows, error } = await supabaseAdmin
      .from(APP_STATE_TABLE)
      .select('id, data, updated_at')
      .in('id', ['store', 'sessions']);

    if (error) {
      console.error(
        `[persistence] Could not load public.${APP_STATE_TABLE} (${error.code || 'ERR'}): ${error.message}`,
      );
      return;
    }

    cloudReady = true;
    const storeRow = rows?.find((r) => r.id === 'store');
    const sessionsRow = rows?.find((r) => r.id === 'sessions');

    if (storeRow && storeRow.data && typeof storeRow.data === 'object') {
      store = normalizeStoreData(storeRow.data as Partial<StoreData>);
      lastCloudStoreUpdatedAt =
        typeof storeRow.updated_at === 'string' ? storeRow.updated_at : null;
      writeLocalStoreFile(store);
      console.log(
        `[persistence] Hydrated ${store.schools.length} school(s) from Supabase public.${APP_STATE_TABLE}.`,
      );
    } else if (hasMeaningfulStoreData(store)) {
      queueCloudStoreSave(store);
      await cloudStoreChain;
      console.log(
        `[persistence] Seeded Supabase public.${APP_STATE_TABLE} with ${store.schools.length} existing school(s).`,
      );
    } else {
      console.log(`[persistence] Supabase public.${APP_STATE_TABLE} connected and ready.`);
    }

    if (sessionsRow && sessionsRow.data && typeof sessionsRow.data === 'object') {
      lastCloudSessionsUpdatedAt =
        typeof sessionsRow.updated_at === 'string' ? sessionsRow.updated_at : null;
      const now = Date.now();
      let restored = 0;
      for (const [tok, raw] of Object.entries(
        sessionsRow.data as Record<string, SessionRecord>,
      )) {
        if (raw && typeof raw === 'object' && typeof raw.expiresAt === 'number' && raw.expiresAt > now) {
          sessions.set(tok, raw);
          restored += 1;
        }
      }
      if (restored > 0) {
        console.log(`[persistence] Restored ${restored} active login session(s).`);
      }
    }
  } catch (err) {
    console.error(
      '[persistence] Failed to hydrate from Supabase:',
      err instanceof Error ? err.message : 'Unknown',
    );
  }
}

let hydratePromise: Promise<void> | null = null;

export async function syncFromSupabase(): Promise<void> {
  if (!hydratePromise) {
    hydratePromise = hydrateFromSupabase();
  }
  await hydratePromise;
  if (!supabaseAdmin || !cloudReady || !isServerless) return;

  try {
    const { data: metaRows, error } = await supabaseAdmin
      .from(APP_STATE_TABLE)
      .select('id, updated_at')
      .in('id', ['store', 'sessions']);
    if (error || !metaRows) return;

    const staleIds: string[] = [];
    const storeMeta = metaRows.find((r) => r.id === 'store');
    const sessMeta = metaRows.find((r) => r.id === 'sessions');

    if (storeMeta?.updated_at && storeMeta.updated_at !== lastCloudStoreUpdatedAt) {
      staleIds.push('store');
    }
    if (sessMeta?.updated_at && sessMeta.updated_at !== lastCloudSessionsUpdatedAt) {
      staleIds.push('sessions');
    }
    if (staleIds.length === 0) return;

    const { data: rows, error: fetchErr } = await supabaseAdmin
      .from(APP_STATE_TABLE)
      .select('id, data, updated_at')
      .in('id', staleIds);
    if (fetchErr || !rows) return;

    const storeRow = rows.find((r) => r.id === 'store');
    if (storeRow && storeRow.data && typeof storeRow.data === 'object') {
      store = normalizeStoreData(storeRow.data as Partial<StoreData>);
      lastCloudStoreUpdatedAt =
        typeof storeRow.updated_at === 'string' ? storeRow.updated_at : lastCloudStoreUpdatedAt;
    }

    const sessionsRow = rows.find((r) => r.id === 'sessions');
    if (sessionsRow && sessionsRow.data && typeof sessionsRow.data === 'object') {
      lastCloudSessionsUpdatedAt =
        typeof sessionsRow.updated_at === 'string'
          ? sessionsRow.updated_at
          : lastCloudSessionsUpdatedAt;
      const now = Date.now();
      sessions.clear();
      for (const [tok, raw] of Object.entries(
        sessionsRow.data as Record<string, SessionRecord>,
      )) {
        if (raw && typeof raw === 'object' && typeof raw.expiresAt === 'number' && raw.expiresAt > now) {
          sessions.set(tok, raw);
        }
      }
    }
  } catch (err) {
    console.error(
      '[persistence] Sync check failed:',
      err instanceof Error ? err.message : 'Unknown',
    );
  }
}

export async function flushCloudState(): Promise<void> {
  if (!supabaseAdmin || !cloudReady) return;
  if (cloudSessionsTimer) {
    clearTimeout(cloudSessionsTimer);
    cloudSessionsTimer = null;
    queueCloudSessionsSaveNow();
  }
  await Promise.all([cloudStoreChain, cloudSessionsChain]);
}

function getRemarkPresets(): RemarkPresetsCollection {
  if (!store.remarkPresets) {
    store.remarkPresets = normalizeRemarkPresets(null);
  }
  return store.remarkPresets;
}

function saveStore(data: StoreData): void {
  writeLocalStoreFile(data);
  queueCloudStoreSave(data);
}

let store: StoreData = loadStore();

const LEVEL_DIVISION_MAP: Record<string, Division> = {
  'Nursery 1': 'Nursery',
  'Nursery 2': 'Nursery',
  'KG 1': 'KG',
  'KG 2': 'KG',
  KG1: 'KG',
  KG2: 'KG',
  'Basic 1': 'Primary',
  'Basic 2': 'Primary',
  'Basic 3': 'Primary',
  'Basic 4': 'Primary',
  'Basic 5': 'Primary',
  'Basic 6': 'Primary',
  'Basic 7': 'JHS',
  'Basic 8': 'JHS',
  'Basic 9': 'JHS',
};

const ALL_DIVISIONS = new Set<Division>(['Nursery', 'KG', 'Primary', 'JHS']);

const DEFAULT_LEVEL_LIST = [
  'Nursery 1',
  'Nursery 2',
  'KG 1',
  'KG 2',
  'Basic 1',
  'Basic 2',
  'Basic 3',
  'Basic 4',
  'Basic 5',
  'Basic 6',
  'Basic 7',
  'Basic 8',
  'Basic 9',
];

const CLASSES_BY_TYPE: Record<SchoolType, string[]> = {
  'Basic (KG–JHS)': DEFAULT_LEVEL_LIST,
  Primary: [
    'Nursery 1',
    'Nursery 2',
    'KG 1',
    'KG 2',
    'Basic 1',
    'Basic 2',
    'Basic 3',
    'Basic 4',
    'Basic 5',
    'Basic 6',
  ],
  JHS: ['Basic 7', 'Basic 8', 'Basic 9'],
  SHS: ['SHS 1', 'SHS 2', 'SHS 3'],
};

const DEFAULT_PRIMARY_JHS_BANDS: GradeBand[] = [
  { minScore: 80, maxScore: 100, grade: '1', remark: 'Highest' },
  { minScore: 70, maxScore: 79, grade: '2', remark: 'Higher' },
  { minScore: 60, maxScore: 69, grade: '3', remark: 'High' },
  { minScore: 55, maxScore: 59, grade: '4', remark: 'High Average' },
  { minScore: 50, maxScore: 54, grade: '5', remark: 'Average' },
  { minScore: 45, maxScore: 49, grade: '6', remark: 'Low Average' },
  { minScore: 40, maxScore: 44, grade: '7', remark: 'Low' },
  { minScore: 35, maxScore: 39, grade: '8', remark: 'Lower' },
  { minScore: 0, maxScore: 34, grade: '9', remark: 'Lowest' },
];

const DEFAULT_EARLY_BANDS: GradeBand[] = [
  { minScore: 80, maxScore: 100, grade: 'A', remark: 'Excellent' },
  { minScore: 70, maxScore: 79, grade: 'B', remark: 'Very Good' },
  { minScore: 60, maxScore: 69, grade: 'C', remark: 'Good' },
  { minScore: 50, maxScore: 59, grade: 'D', remark: 'Satisfactory' },
  { minScore: 0, maxScore: 49, grade: 'E', remark: 'Needs Support' },
];

const ALL_SCHOOL_TYPES = new Set<SchoolType>([
  'Basic (KG–JHS)',
  'Primary',
  'JHS',
  'SHS',
]);

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function clampNum(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function getSchoolType(school: StoredSchool): SchoolType {
  return school.schoolType && ALL_SCHOOL_TYPES.has(school.schoolType)
    ? school.schoolType
    : 'Basic (KG–JHS)';
}

function getDefaultConfig(): SchoolConfig {
  return {
    academicYear: '2026/2027',
    term: 'Term 1',
    reopeningDate: '',
    vacationDate: '',
    signatureDataUrl: null,
    sbaMode: 'split',
    attendanceTotal: 0,
    grading: {
      Nursery: DEFAULT_EARLY_BANDS.map((b) => ({ ...b })),
      KG: DEFAULT_EARLY_BANDS.map((b) => ({ ...b })),
      Primary: DEFAULT_PRIMARY_JHS_BANDS.map((b) => ({ ...b })),
      JHS: DEFAULT_PRIMARY_JHS_BANDS.map((b) => ({ ...b })),
    },
  };
}

function getSchoolConfig(school: StoredSchool): SchoolConfig {
  const base = getDefaultConfig();
  if (!school.config) return base;
  return {
    academicYear: school.config.academicYear || base.academicYear,
    term: school.config.term || base.term,
    reopeningDate: school.config.reopeningDate || '',
    vacationDate: school.config.vacationDate || '',
    signatureDataUrl: school.config.signatureDataUrl || null,
    sbaMode: school.config.sbaMode === 'bulk' ? 'bulk' : 'split',
    attendanceTotal: Math.round(clampNum(school.config.attendanceTotal ?? 0, 0, 300)),
    grading: {
      Nursery:
        Array.isArray(school.config.grading?.Nursery) && school.config.grading.Nursery.length > 0
          ? school.config.grading.Nursery
          : base.grading.Nursery,
      KG:
        Array.isArray(school.config.grading?.KG) && school.config.grading.KG.length > 0
          ? school.config.grading.KG
          : base.grading.KG,
      Primary:
        Array.isArray(school.config.grading?.Primary) && school.config.grading.Primary.length > 0
          ? school.config.grading.Primary
          : base.grading.Primary,
      JHS:
        Array.isArray(school.config.grading?.JHS) && school.config.grading.JHS.length > 0
          ? school.config.grading.JHS
          : base.grading.JHS,
    },
  };
}

function getSchoolClasses(school: StoredSchool): ClassRecord[] {
  return Array.isArray(school.classes) ? school.classes : [];
}

function getSchoolStudents(school: StoredSchool): StudentRecord[] {
  return Array.isArray(school.students) ? school.students : [];
}

function getSchoolSubjects(school: StoredSchool): SubjectRecord[] {
  return Array.isArray(school.subjects) ? school.subjects : [];
}

function getSchoolStaff(school: StoredSchool): StaffRecord[] {
  return Array.isArray(school.staff) ? school.staff : [];
}

function getSchoolScores(school: StoredSchool): ScoreRecord[] {
  return Array.isArray(school.scores) ? school.scores : [];
}

function getSchoolRemarks(school: StoredSchool): RemarkRecord[] {
  return Array.isArray(school.remarks) ? school.remarks : [];
}

function getSchoolAttendance(school: StoredSchool): AttendanceRecord[] {
  return Array.isArray(school.attendance) ? school.attendance : [];
}

function getSchoolFees(school: StoredSchool): FeeRecord[] {
  return Array.isArray(school.fees) ? school.fees : [];
}

function normalizeStudent(student: StudentRecord) {
  return {
    id: student.id,
    studentId: student.studentId || '',
    name: student.name,
    gender: student.gender,
    dateOfBirth: student.dateOfBirth || '',
    className: student.className,
    photoDataUrl: student.photoDataUrl || null,
    createdAt: student.createdAt,
  };
}

function normalizeStaff(member: StaffRecord) {
  const assignedClasses = Array.isArray(member.assignedClasses)
    ? member.assignedClasses
    : member.assignedClass
      ? [member.assignedClass]
      : [];
  const assignedSubjects = Array.isArray(member.assignedSubjects)
    ? member.assignedSubjects
    : [];
  return {
    id: member.id,
    staffId: member.staffId || '',
    name: member.name,
    staffRole: member.staffRole === 'subject' ? ('subject' as const) : ('main' as const),
    assignedClasses,
    assignedSubjects,
    gender: member.gender,
    roleType: member.roleType || 'Teaching',
    assignedClass: assignedClasses[0] || member.assignedClass,
    phone: member.phone,
    createdAt: member.createdAt,
  };
}

function getDivisionForClassName(className: string, classes: ClassRecord[]): Division {
  const match = classes.find((c) => c.name === className);
  if (match) return match.division;
  const lower = className.toLowerCase();
  if (lower.startsWith('nursery')) return 'Nursery';
  if (lower.startsWith('kg')) return 'KG';
  if (lower.startsWith('basic 7') || lower.startsWith('basic 8') || lower.startsWith('basic 9') || lower.startsWith('jhs')) {
    return 'JHS';
  }
  return 'Primary';
}

const DEFAULT_MOCK_SUBJECTS: MockSubject[] = [
  { name: 'English', category: 'core' },
  { name: 'Maths', category: 'core' },
  { name: 'Social Studies', category: 'core' },
  { name: 'Science', category: 'core' },
  { name: 'RME', category: 'elective' },
  { name: 'Computing', category: 'elective' },
  { name: 'Career Technology', category: 'elective' },
  { name: 'Ghanaian Language', category: 'elective' },
  { name: 'French', category: 'elective' },
  { name: 'Arabic', category: 'elective' },
  { name: 'Creative Arts and Design (CAD)', category: 'elective' },
];

const DEFAULT_MOCK_GRADING: MockGradeBand[] = [
  { minScore: 80, maxScore: 100, grade: 1, remark: 'Highest' },
  { minScore: 70, maxScore: 79, grade: 2, remark: 'Higher' },
  { minScore: 65, maxScore: 69, grade: 3, remark: 'High' },
  { minScore: 60, maxScore: 64, grade: 4, remark: 'High Average' },
  { minScore: 55, maxScore: 59, grade: 5, remark: 'Average' },
  { minScore: 50, maxScore: 54, grade: 6, remark: 'Low Average' },
  { minScore: 45, maxScore: 49, grade: 7, remark: 'Low' },
  { minScore: 35, maxScore: 44, grade: 8, remark: 'Lower' },
  { minScore: 0, maxScore: 34, grade: 9, remark: 'Lowest' },
];

function isBasic9ClassName(className: string): boolean {
  const trimmed = (className || '').trim();
  return /^basic\s*9(\b|\s|-)/i.test(trimmed) || /^jhs\s*3(\b|\s|-)/i.test(trimmed);
}

function getSchoolMockConfig(school: StoredSchool): MockConfig {
  const cfg = school.mockConfig;
  return {
    title: cfg?.title?.trim() || 'BECE Mock Examination',
    subjects:
      Array.isArray(cfg?.subjects) && cfg.subjects.length > 0
        ? cfg.subjects
        : DEFAULT_MOCK_SUBJECTS.map((s) => ({ ...s })),
    grading:
      Array.isArray(cfg?.grading) && cfg.grading.length > 0
        ? cfg.grading
        : DEFAULT_MOCK_GRADING.map((b) => ({ ...b })),
  };
}

function getSchoolMockScores(school: StoredSchool): MockScoreRecord[] {
  return Array.isArray(school.mockScores) ? school.mockScores : [];
}

function computeBeceGrade(
  mark: number,
  grading: MockGradeBand[],
): { grade: number; remark: string } {
  const rounded = Math.round(mark);
  const match = grading.find((b) => rounded >= b.minScore && rounded <= b.maxScore);
  if (match) return { grade: match.grade, remark: match.remark };
  const sorted = [...grading].sort((a, b) => b.minScore - a.minScore);
  if (sorted.length > 0) {
    if (rounded >= sorted[0].minScore) {
      return { grade: sorted[0].grade, remark: sorted[0].remark };
    }
    const last = sorted[sorted.length - 1];
    return { grade: last.grade, remark: last.remark };
  }
  return { grade: 9, remark: 'Lowest' };
}

function upsertMockScoreEntries(
  school: StoredSchool,
  subjectName: string,
  entries: Array<{ studentRecordId: string; mark: number }>,
  allowedStudentIds: Set<string>,
  updatedBy: string,
) {
  if (!Array.isArray(school.mockScores)) school.mockScores = [];
  const mockCfg = getSchoolMockConfig(school);
  const studentMap = new Map(getSchoolStudents(school).map((s) => [s.id, s]));
  const now = new Date().toISOString();

  for (const entry of entries) {
    if (!entry || !allowedStudentIds.has(entry.studentRecordId)) continue;
    const student = studentMap.get(entry.studentRecordId);
    if (!student || !isBasic9ClassName(student.className)) continue;

    const mark = round1(clampNum(entry.mark ?? 0, 0, 100));
    const { grade, remark } = computeBeceGrade(mark, mockCfg.grading);
    const existing = school.mockScores.find(
      (sc) =>
        sc.studentRecordId === student.id &&
        sc.subjectName.toLowerCase() === subjectName.toLowerCase(),
    );
    if (existing) {
      existing.className = student.className;
      existing.subjectName = subjectName;
      existing.mark = mark;
      existing.grade = grade;
      existing.remark = remark;
      existing.updatedAt = now;
      existing.updatedBy = updatedBy;
    } else {
      school.mockScores.push({
        studentRecordId: student.id,
        className: student.className,
        subjectName,
        mark,
        grade,
        remark,
        updatedAt: now,
        updatedBy,
      });
    }
  }
}

function getMockWithheldMessage(school: StoredSchool): string {
  const reason = (school.mockWithheldReason || '').trim();
  return reason
    ? `Mock Analyzer access has been withheld by Super Admin. Reason: ${reason}`
    : 'Mock Analyzer access has been withheld by Super Admin. Please contact the administrator.';
}

function getMessagesForSchool(schoolId: string) {
  return [...store.messages]
    .filter((m) => m.targetType === 'all' || m.targetSchoolId === schoolId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((m) => ({
      id: m.id,
      title: m.title,
      body: m.body,
      priority: m.priority,
      targetType: m.targetType,
      targetSchoolId: m.targetType === 'school' ? schoolId : null,
      targetSchoolName: m.targetType === 'school' ? m.targetSchoolName : null,
      readBySchoolIds: [],
      createdAt: m.createdAt,
      isRead: Array.isArray(m.readBySchoolIds) && m.readBySchoolIds.includes(schoolId),
    }));
}

function getUnreadMessageCount(schoolId: string): number {
  return getMessagesForSchool(schoolId).filter((m) => !m.isRead).length;
}

function toPublicSchool(school: StoredSchool): PublicSchool {
  return {
    id: school.id,
    name: school.name,
    username: school.username,
    location: school.location,
    region: school.region?.trim() || '',
    district: school.district?.trim() || school.location,
    schoolType: getSchoolType(school),
    motto: school.motto,
    headteacherName: school.headteacherName,
    email: school.email,
    phone: school.phone,
    logoDataUrl: school.logoDataUrl,
    status: school.status,
    reportsWithheld: Boolean(school.reportsWithheld),
    passportBlocked: Boolean(school.passportBlocked),
    sbaWithheld: Boolean(school.sbaWithheld),
    examsWithheld: Boolean(school.examsWithheld),
    mockWithheld: Boolean(school.mockWithheld),
    mockWithheldReason: school.mockWithheldReason || '',
    mockAccessUpdatedAt: school.mockAccessUpdatedAt || null,
    staffPortalToken: school.staffPortalToken || null,
    mockPortalToken: school.mockPortalToken || null,
    createdAt: school.createdAt,
  };
}

function buildSchoolDashboard(school: StoredSchool) {
  const schoolType = getSchoolType(school);
  const classes = getSchoolClasses(school);
  const students = getSchoolStudents(school).map(normalizeStudent);
  const subjects = getSchoolSubjects(school);
  const staff = getSchoolStaff(school).map(normalizeStaff);
  const config = getSchoolConfig(school);
  const scores = getSchoolScores(school);
  const remarks = getSchoolRemarks(school);
  const fees = getSchoolFees(school);

  const classOrder =
    classes.length > 0 ? classes.map((c) => c.name) : [...CLASSES_BY_TYPE[schoolType]];
  const seen = new Set(classOrder);
  for (const student of students) {
    if (student.className && !seen.has(student.className)) {
      classOrder.push(student.className);
      seen.add(student.className);
    }
  }
  for (const member of staff) {
    for (const cls of member.assignedClasses) {
      if (cls && !seen.has(cls)) {
        classOrder.push(cls);
        seen.add(cls);
      }
    }
  }

  let totalBoys = 0;
  let totalGirls = 0;
  const classBuckets = new Map<string, { boys: number; girls: number }>();
  for (const cls of classOrder) {
    classBuckets.set(cls, { boys: 0, girls: 0 });
  }
  for (const student of students) {
    const bucket = classBuckets.get(student.className) ?? { boys: 0, girls: 0 };
    if (student.gender === 'Boy') {
      bucket.boys += 1;
      totalBoys += 1;
    } else {
      bucket.girls += 1;
      totalGirls += 1;
    }
    classBuckets.set(student.className, bucket);
  }

  const classTeachers = new Map<string, string[]>();
  let teaching = 0;
  let nonTeaching = 0;
  let male = 0;
  let female = 0;
  for (const member of staff) {
    if (member.roleType === 'Non-Teaching') nonTeaching += 1;
    else teaching += 1;
    if (member.gender === 'Female') female += 1;
    else male += 1;

    if (member.staffRole === 'main') {
      for (const cls of member.assignedClasses) {
        const list = classTeachers.get(cls) ?? [];
        if (!list.includes(member.name)) list.push(member.name);
        classTeachers.set(cls, list);
      }
    }
  }

  const classBreakdown = classOrder.map((className) => {
    const counts = classBuckets.get(className) ?? { boys: 0, girls: 0 };
    const teachers = classTeachers.get(className) ?? [];
    return {
      className,
      boys: counts.boys,
      girls: counts.girls,
      total: counts.boys + counts.girls,
      classTeacher: teachers.length > 0 ? teachers.join(', ') : 'Unassigned',
    };
  });

  return {
    school: toPublicSchool(school),
    classes,
    students: [...students].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    subjects: [...subjects].sort((a, b) => a.name.localeCompare(b.name)),
    staff: [...staff].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    config,
    scores,
    remarks,
    attendance: getSchoolAttendance(school),
    fees,
    mockConfig: getSchoolMockConfig(school),
    mockScores: getSchoolMockScores(school),
    availableClasses: classOrder,
    totals: {
      totalStudents: students.length,
      totalBoys,
      totalGirls,
      totalStaff: staff.length,
    },
    staffBreakdown: {
      teaching,
      nonTeaching,
      male,
      female,
      total: staff.length,
    },
    classBreakdown,
    unreadMessages: getUnreadMessageCount(school.id),
  };
}

function getEnvAdminPassword(): string {
  const raw = process.env.SUPER_ADMIN_PASSWORD;
  return typeof raw === 'string' ? raw.trim() : '';
}

function isAdminSetupRequired(): boolean {
  return getEnvAdminPassword().length === 0 && !store.claimedAdmin;
}

const MAX_ACTIVE_SESSIONS = 5000;

function createSession(
  role: 'superadmin' | 'school' | 'staff' | 'mock-staff',
  schoolId?: string,
  staffRecordId?: string,
): string {
  if (sessions.size >= MAX_ACTIVE_SESSIONS) {
    const now = Date.now();
    for (const [tok, sess] of sessions.entries()) {
      if (sess.expiresAt < now) sessions.delete(tok);
    }
    if (sessions.size >= MAX_ACTIVE_SESSIONS) {
      const oldestKey = sessions.keys().next().value;
      if (oldestKey) sessions.delete(oldestKey);
    }
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    role,
    schoolId,
    staffRecordId,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  scheduleCloudSessionsSave();
  return token;
}

function isSafeObjectKey(key: string): boolean {
  return key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
}

const apiRateBuckets = new Map<string, { count: number; resetAt: number }>();
const publicReadBuckets = new Map<string, { count: number; resetAt: number }>();
const forgotBuckets = new Map<string, { count: number; resetAt: number }>();
const globalFailKey = (req: Request) => `${req.ip || 'unknown'}::__global_fail__`;
const MAX_GLOBAL_FAILED_LOGINS = 20;

function makeRateLimiter(
  buckets: Map<string, { count: number; resetAt: number }>,
  maxRequests: number,
  windowMs: number,
  message: string,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: message });
      return;
    }
    bucket.count += 1;
    next();
  };
}

const rateLimitApi = makeRateLimiter(
  apiRateBuckets,
  240,
  60 * 1000,
  'Too many requests. Please slow down and try again shortly.',
);

const rateLimitPublicRead = makeRateLimiter(
  publicReadBuckets,
  90,
  60 * 1000,
  'Too many requests. Please try again in a minute.',
);

const rateLimitForgot = makeRateLimiter(
  forgotBuckets,
  5,
  15 * 60 * 1000,
  'Too many lookup attempts. Please wait 15 minutes before trying again.',
);

function findSchoolByPortalToken(
  token: string,
  field: 'staffPortalToken' | 'mockPortalToken',
): StoredSchool | undefined {
  if (!token || token.length < 16 || token.length > 100) return undefined;
  let matched: StoredSchool | undefined;
  for (const s of store.schools) {
    const stored = s[field];
    if (typeof stored === 'string' && stored.length > 0 && verifySecretString(token, stored)) {
      matched = s;
    }
  }
  return matched;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) sessions.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.session = session;
  req.token = token;
  next();
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.session?.role !== 'superadmin') {
      res.status(403).json({ error: 'Super Admin access required.' });
      return;
    }
    next();
  });
}

const failedLogins = new Map<string, { count: number; lockUntil: number; resetAt: number }>();
const MAX_FAILED_LOGINS = 8;
const FAILED_WINDOW_MS = 1000 * 60 * 15;
const FAILED_LOCK_MS = 1000 * 60 * 10;

// Periodically clear expired sessions and rate-limit entries
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [tok, sess] of sessions.entries()) {
    if (sess.expiresAt < now) sessions.delete(tok);
  }
  for (const [key, bucket] of rateBuckets.entries()) {
    if (bucket.resetAt < now) rateBuckets.delete(key);
  }
  for (const [key, rec] of failedLogins.entries()) {
    if (rec.resetAt < now && rec.lockUntil < now) failedLogins.delete(key);
  }
  for (const map of [apiRateBuckets, publicReadBuckets, forgotBuckets]) {
    for (const [key, bucket] of map.entries()) {
      if (bucket.resetAt < now) map.delete(key);
    }
  }
}, 1000 * 60 * 10);
cleanupTimer.unref?.();

function getFailedLoginKey(req: Request, identifier: string): string {
  return `${req.ip || 'unknown'}::${(identifier || '__admin__').toLowerCase().slice(0, 64)}`;
}

function isLoginLocked(key: string): boolean {
  const rec = failedLogins.get(key);
  if (!rec) return false;
  if (rec.lockUntil > Date.now()) return true;
  if (rec.resetAt < Date.now()) failedLogins.delete(key);
  return false;
}

function recordFailedLogin(key: string, maxAttempts = MAX_FAILED_LOGINS): void {
  const now = Date.now();
  const rec = failedLogins.get(key);
  if (!rec || rec.resetAt < now) {
    failedLogins.set(key, { count: 1, lockUntil: 0, resetAt: now + FAILED_WINDOW_MS });
    return;
  }
  rec.count += 1;
  if (rec.count >= maxAttempts) {
    rec.lockUntil = now + FAILED_LOCK_MS;
  }
}

function clearFailedLogin(key: string): void {
  failedLogins.delete(key);
}

function rateLimitAuth(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    next();
    return;
  }
  if (bucket.count >= RATE_MAX_ATTEMPTS) {
    res.status(429).json({ error: 'Too many attempts. Please try again in a few minutes.' });
    return;
  }
  bucket.count += 1;
  next();
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

function validateLogoDataUrl(value: unknown): { ok: boolean; value: string | null; error?: string } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: null };
  }
  if (typeof value !== 'string') {
    return { ok: false, value: null, error: 'Invalid logo image format.' };
  }
  const match = ALLOWED_LOGO_PREFIX_RE.exec(value);
  if (!match) {
    return { ok: false, value: null, error: 'Logo must be a PNG, JPEG, or WebP image.' };
  }
  const b64 = match[2];
  const byteSize = Math.floor((b64.length * 3) / 4);
  if (byteSize > MAX_LOGO_BYTES) {
    return { ok: false, value: null, error: 'Logo image must be 500 KB or smaller.' };
  }
  return { ok: true, value };
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local[0] : `${local[0]}${local[1]}`;
  return `${visible}***@${domain}`;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Strong HTTP security headers (iframe-safe for preview environments)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Download-Options', 'noopen');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  const scriptSrc = isProduction
    ? "'self'"
    : "'self' 'unsafe-inline'";
  res.setHeader(
    'Content-Security-Policy',
    `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self' https://wa.me`,
  );
  next();
});

// Prevent caching of sensitive API responses and block unexpected cross-origin mutations
app.use('/api', rateLimitApi, (req: Request, res: Response, next: NextFunction) => {
  if (!req.path.startsWith('/public/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string' && originHeader.trim() !== '') {
      try {
        const originHost = new URL(originHeader).host.toLowerCase();
        const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
          .split(',')[0]
          .trim()
          .toLowerCase();
        let appUrlHost = '';
        if (process.env.APP_URL) {
          try {
            const parsedAppUrl = new URL(process.env.APP_URL);
            if (parsedAppUrl.protocol === 'http:' || parsedAppUrl.protocol === 'https:') {
              appUrlHost = parsedAppUrl.host.toLowerCase();
            }
          } catch {
            appUrlHost = '';
          }
        }
        if (originHost !== reqHost && (!appUrlHost || originHost !== appUrlHost)) {
          res.status(403).json({ error: 'Cross-origin request blocked.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
  }
  next();
});

app.use(express.json({ limit: '5mb' }));

// Register a new school (always saved as pending)
app.post('/api/schools/register', rateLimitAuth, (req: Request, res: Response) => {
  const name = cleanText(req.body?.name, 140);
  const username = cleanText(req.body?.username, 32);
  const region = cleanText(req.body?.region, 80);
  const district = cleanText(req.body?.district, 120);
  const locationInput = cleanText(req.body?.location, 180);
  const location = locationInput || (district && region ? `${district}, ${region}` : district || region);
  const motto = cleanText(req.body?.motto, 180);
  const headteacherName = cleanText(req.body?.headteacherName, 140);
  const email = cleanText(req.body?.email, 160).toLowerCase();
  const phone = cleanText(req.body?.phone, 40);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (
    !name ||
    !username ||
    !region ||
    !district ||
    !motto ||
    !headteacherName ||
    !email ||
    !phone ||
    !password
  ) {
    res.status(400).json({ error: 'All required fields must be filled.' });
    return;
  }
  if (!USERNAME_RE.test(username)) {
    res.status(400).json({
      error:
        'Username must be 3 to 32 characters and use only letters, numbers, dots, underscores, or hyphens.',
    });
    return;
  }
  if (!EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please enter a valid school email address.' });
    return;
  }
  if (normalizePhone(phone).length < 7) {
    res.status(400).json({ error: 'Please enter a valid phone number.' });
    return;
  }
  if (password.length < 4 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
    return;
  }

  const duplicateName = store.schools.some(
    (s) => s.name.toLowerCase() === name.toLowerCase(),
  );
  if (duplicateName) {
    res.status(409).json({
      error: 'A school with this name is already registered.',
    });
    return;
  }

  const duplicateUsername = store.schools.some(
    (s) => s.username.toLowerCase() === username.toLowerCase(),
  );
  if (duplicateUsername) {
    res.status(409).json({
      error: 'This username is already taken. Please choose another one.',
    });
    return;
  }

  const logoResult = validateLogoDataUrl(req.body?.logoDataUrl);
  if (!logoResult.ok) {
    res.status(400).json({ error: logoResult.error });
    return;
  }

  const newSchool: StoredSchool = {
    id: crypto.randomUUID(),
    name,
    username,
    location,
    region,
    district,
    motto,
    headteacherName,
    email,
    phone,
    logoDataUrl: logoResult.value,
    status: 'approved',
    reportsWithheld: false,
    passportBlocked: false,
    sbaWithheld: false,
    examsWithheld: false,
    createdAt: new Date().toISOString(),
    password: hashPassword(password),
  };

  store.schools.push(newSchool);
  saveStore(store);

  res.status(201).json({
    school: toPublicSchool(newSchool),
  });
});

// Sign In for approved schools (username + password) or Super Admin (blank username + password)
// One-time Super Admin setup status (true only when SUPER_ADMIN_PASSWORD is unset and no admin hash exists)
app.get('/api/auth/admin-setup-status', (_req: Request, res: Response) => {
  res.json({ setupRequired: isAdminSetupRequired() });
});

// One-time Super Admin credential claim route (locks permanently once claimed or env secret is set)
app.post('/api/auth/claim-admin', rateLimitAuth, (req: Request, res: Response) => {
  if (!isAdminSetupRequired()) {
    res.status(403).json({ error: 'Super Admin password is already configured.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Super Admin password must be between 8 and 128 characters.' });
    return;
  }
  store.claimedAdmin = hashPassword(password);
  saveStore(store);
  const token = createSession('superadmin');
  res.status(201).json({ token, role: 'superadmin' });
});

// Server-side verification for the Inspect Guard clearance modal (never exposes password to client)
app.post('/api/auth/verify-clearance', rateLimitAuth, (req: Request, res: Response) => {
  const key = typeof req.body?.key === 'string' ? req.body.key : '';
  if (!key) {
    res.status(400).json({ error: 'Invalid clearance key' });
    return;
  }

  const failKey = getFailedLoginKey(req, '__inspect_guard__');
  const gFailKey = globalFailKey(req);
  if (isLoginLocked(failKey) || isLoginLocked(gFailKey)) {
    res.status(429).json({
      error: 'Too many invalid attempts. Please wait 10 minutes before trying again.',
    });
    return;
  }

  const envPass = getEnvAdminPassword();
  let ok = false;
  if (envPass.length > 0) {
    ok = verifySecretString(key, envPass);
  } else if (store.claimedAdmin) {
    ok = verifyPassword(key, store.claimedAdmin);
  } else {
    res.status(403).json({ error: 'Super Admin key is not configured yet.' });
    return;
  }

  if (!ok) {
    recordFailedLogin(failKey);
    recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
    console.warn(`[inspect-guard] Denied clearance attempt from ${req.ip || 'unknown'}`);
    res.status(401).json({ error: 'Invalid clearance key' });
    return;
  }

  clearFailedLogin(failKey);
  res.json({ ok: true });
});

app.post('/api/auth/signin', rateLimitAuth, (req: Request, res: Response) => {
  const username = cleanText(req.body?.username, 64);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!password) {
    res.status(400).json({ error: 'Please enter your password.' });
    return;
  }

  const failKey = getFailedLoginKey(req, username);
  const gFailKey = globalFailKey(req);
  if (isLoginLocked(failKey) || isLoginLocked(gFailKey)) {
    res.status(429).json({
      error: 'Too many failed login attempts. Please wait 10 minutes before trying again.',
    });
    return;
  }

  // Super Admin login path (blank username)
  if (!username) {
    const envPass = getEnvAdminPassword();
    let ok = false;

    if (envPass.length > 0) {
      ok = verifySecretString(password, envPass);
    } else if (store.claimedAdmin) {
      ok = verifyPassword(password, store.claimedAdmin);
    } else {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    if (!ok) {
      recordFailedLogin(failKey);
      recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    clearFailedLogin(failKey);
    const token = createSession('superadmin');
    res.json({
      token,
      role: 'superadmin',
    });
    return;
  }

  // School login path
  const school = store.schools.find(
    (s) => s.username.toLowerCase() === username.toLowerCase(),
  );
  if (!school || !verifyPassword(password, school.password)) {
    recordFailedLogin(failKey);
    recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }
  clearFailedLogin(failKey);

  if (school.status !== 'approved') {
    const messages: Record<Exclude<SchoolStatus, 'approved'>, string> = {
      pending:
        'Your school registration is still Pending Approval. Contact admin for approval before signing in.',
      rejected:
        'Your school registration has been rejected. Contact admin for assistance.',
      withheld:
        'Your school account is currently withheld. Contact admin for assistance.',
    };
    res.status(403).json({
      error: messages[school.status],
    });
    return;
  }

  const token = createSession('school', school.id);
  res.json({
    token,
    role: 'school',
    school: toPublicSchool(school),
  });
});

// Forgot credentials: look up school username by registered phone number only (strictly throttled)
// Note: Password resets are restricted to Super Admin to prevent account takeover via a phone number alone.
app.post('/api/auth/forgot-password', rateLimitForgot, (req: Request, res: Response) => {
  const phone = cleanText(req.body?.phone, 40);
  const digits = normalizePhone(phone);

  if (digits.length < 7) {
    res.status(400).json({ error: 'Enter the phone number used during registration.' });
    return;
  }

  const canonical = (value: string) => {
    const d = normalizePhone(value);
    if (d.length === 12 && d.startsWith('233')) return `0${d.slice(3)}`;
    return d;
  };
  const target = canonical(phone);

  const school = store.schools.find((s) => canonical(s.phone) === target);

  if (!school) {
    res.status(404).json({
      error: 'No school found with that phone number.',
    });
    return;
  }

  res.json({
    schoolName: school.name,
    username: school.username,
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.session?.role === 'superadmin') {
    res.json({ role: 'superadmin' });
    return;
  }
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school || school.status !== 'approved') {
    if (req.token) {
      sessions.delete(req.token);
      scheduleCloudSessionsSave();
    }
    res.status(401).json({ error: 'Account is no longer active.' });
    return;
  }
  if (req.session?.role === 'staff' || req.session?.role === 'mock-staff') {
    const staffExists = getSchoolStaff(school).some((st) => st.id === req.session?.staffRecordId);
    if (!staffExists) {
      if (req.token) {
        sessions.delete(req.token);
        scheduleCloudSessionsSave();
      }
      res.status(401).json({ error: 'Staff account no longer exists.' });
      return;
    }
    res.json({ role: req.session.role });
    return;
  }
  res.json({
    role: 'school',
    school: toPublicSchool(school),
  });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.token) {
    sessions.delete(req.token);
    scheduleCloudSessionsSave();
  }
  res.json({ ok: true });
});

// Super Admin: list all registered schools
app.get('/api/admin/schools', requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
  const schools = [...store.schools]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toPublicSchool);
  res.json({ schools });
});

// Super Admin: approve, reject, withhold, or set pending
app.patch(
  '/api/admin/schools/:id/status',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const nextStatus = req.body?.status;
    if (
      nextStatus !== 'pending' &&
      nextStatus !== 'approved' &&
      nextStatus !== 'rejected' &&
      nextStatus !== 'withheld'
    ) {
      res.status(400).json({
        error: 'Status must be pending, approved, rejected, or withheld.',
      });
      return;
    }
    const school = store.schools.find((s) => s.id === id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    school.status = nextStatus;
    saveStore(store);

    // Revoke all active school, staff, and mock-staff sessions whenever status is not approved
    if (nextStatus !== 'approved') {
      for (const [tok, sess] of sessions.entries()) {
        if (sess.schoolId === school.id && sess.role !== 'superadmin') {
          sessions.delete(tok);
        }
      }
    }

    res.json({ school: toPublicSchool(school) });
  },
);

// Super Admin: withhold or release a school's reports
app.patch(
  '/api/admin/schools/:id/reports',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const withheld = req.body?.withheld;
    if (typeof withheld !== 'boolean') {
      res.status(400).json({ error: 'withheld must be true or false.' });
      return;
    }
    const school = store.schools.find((s) => s.id === id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    school.reportsWithheld = withheld;
    saveStore(store);

    res.json({ school: toPublicSchool(school) });
  },
);

// Super Admin: block or allow a school's student passport picture uploads
app.patch(
  '/api/admin/schools/:id/passport',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const blocked = req.body?.blocked;
    if (typeof blocked !== 'boolean') {
      res.status(400).json({ error: 'blocked must be true or false.' });
      return;
    }
    const school = store.schools.find((s) => s.id === id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    school.passportBlocked = blocked;
    saveStore(store);

    res.json({ school: toPublicSchool(school) });
  },
);

// Super Admin: reset a registered school's login password (hashed with scrypt; revokes active sessions)
app.post(
  '/api/admin/schools/:id/reset-password',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 4 and 128 characters.' });
      return;
    }
    const school = store.schools.find((s) => s.id === id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    school.password = hashPassword(newPassword);
    saveStore(store);

    let revokedSessions = 0;
    for (const [tok, sess] of sessions.entries()) {
      if (sess.schoolId === school.id && sess.role !== 'superadmin') {
        sessions.delete(tok);
        revokedSessions += 1;
      }
    }

    res.json({
      school: toPublicSchool(school),
      revokedSessions,
    });
  },
);

// Super Admin: allow or disallow a school from entering SBA or Exams scores
app.patch(
  '/api/admin/schools/:id/scores-access',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const type = req.body?.type;
    const withheld = req.body?.withheld;
    if (type !== 'sba' && type !== 'exams') {
      res.status(400).json({ error: 'type must be "sba" or "exams".' });
      return;
    }
    if (typeof withheld !== 'boolean') {
      res.status(400).json({ error: 'withheld must be true or false.' });
      return;
    }
    const school = store.schools.find((s) => s.id === id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    if (type === 'sba') {
      school.sbaWithheld = withheld;
    } else {
      school.examsWithheld = withheld;
    }
    saveStore(store);

    res.json({ school: toPublicSchool(school) });
  },
);

// Super Admin: allow or withhold a school's Mock Analyzer access with reason
app.patch(
  '/api/admin/schools/:id/mock-access',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const withheld = req.body?.withheld;
    if (typeof withheld !== 'boolean') {
      res.status(400).json({ error: 'withheld must be true or false.' });
      return;
    }
    const school = store.schools.find((s) => s.id === id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const reason = cleanText(req.body?.reason, 400);
    if (withheld && !reason) {
      res.status(400).json({
        error: 'Please enter a reason for withholding Mock Analyzer access.',
      });
      return;
    }

    school.mockWithheld = withheld;
    school.mockWithheldReason = withheld ? reason : '';
    school.mockAccessUpdatedAt = new Date().toISOString();
    saveStore(store);

    if (withheld) {
      for (const [tok, sess] of sessions.entries()) {
        if (sess.role === 'mock-staff' && sess.schoolId === school.id) {
          sessions.delete(tok);
        }
      }
    }

    res.json({ school: toPublicSchool(school) });
  },
);

// Super Admin: list all sent Information messages
app.get('/api/admin/messages', requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
  const messages = [...store.messages].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  res.json({ messages });
});

// Super Admin: send Information message to all schools or a specific school
app.post('/api/admin/messages', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const title = cleanText(req.body?.title, 140);
  const body = cleanText(req.body?.body, 1500);
  const priorityRaw = req.body?.priority;
  const priority: MessagePriority =
    priorityRaw === 'important' || priorityRaw === 'urgent' ? priorityRaw : 'info';
  const targetType: 'all' | 'school' =
    req.body?.targetType === 'school' ? 'school' : 'all';

  if (!title || !body) {
    res.status(400).json({ error: 'Enter both a message subject and message text.' });
    return;
  }

  let targetSchoolId: string | null = null;
  let targetSchoolName: string | null = null;
  if (targetType === 'school') {
    const requestedId = cleanText(req.body?.targetSchoolId, 100);
    const targetSchool = store.schools.find((s) => s.id === requestedId);
    if (!targetSchool) {
      res.status(404).json({ error: 'Selected school was not found.' });
      return;
    }
    targetSchoolId = targetSchool.id;
    targetSchoolName = targetSchool.name;
  }

  const message: StoredMessage = {
    id: crypto.randomUUID(),
    title,
    body,
    priority,
    targetType,
    targetSchoolId,
    targetSchoolName,
    readBySchoolIds: [],
    createdAt: new Date().toISOString(),
  };

  store.messages.push(message);
  saveStore(store);

  res.status(201).json({ message });
});

// Super Admin: delete a sent Information message
app.delete(
  '/api/admin/messages/:id',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const idx = store.messages.findIndex((m) => m.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    store.messages.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  },
);

function computeBackupChecksum(schools: unknown[], messages: unknown[]): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ schools, messages }))
    .digest('hex');
}

function isValidScryptCred(val: unknown): val is StoredCredential {
  if (!val || typeof val !== 'object') return false;
  const c = val as { salt?: unknown; hash?: unknown };
  return (
    typeof c.salt === 'string' &&
    /^[a-f0-9]{32}$/i.test(c.salt) &&
    typeof c.hash === 'string' &&
    /^[a-f0-9]{128}$/i.test(c.hash)
  );
}

function sanitizeImportedSchool(raw: unknown, existing?: StoredSchool): StoredSchool | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const name = cleanText(r.name, 140);
  const username = cleanText(r.username, 32);
  if (!name || !USERNAME_RE.test(username)) return null;

  const statusRaw = r.status;
  const status: SchoolStatus =
    statusRaw === 'approved' || statusRaw === 'rejected' || statusRaw === 'withheld'
      ? statusRaw
      : 'pending';

  const logoRes = validateLogoDataUrl(r.logoDataUrl);
  const safeLogo = logoRes.ok ? logoRes.value : existing?.logoDataUrl ?? null;

  const schoolId = cleanText(r.id, 100) || existing?.id || crypto.randomUUID();

  // Safely sanitize nested collections (max bounded sizes to prevent memory abuse)
  const classes: ClassRecord[] = Array.isArray(r.classes)
    ? r.classes
        .slice(0, 200)
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c) => {
          const level = cleanText(c.level, 40) || 'Basic 1';
          const division: Division = ALL_DIVISIONS.has(c.division as Division)
            ? (c.division as Division)
            : LEVEL_DIVISION_MAP[level] || 'Primary';
          const stream = cleanText(c.stream, 12);
          return {
            id: cleanText(c.id, 100) || crypto.randomUUID(),
            level,
            division,
            stream,
            name: cleanText(c.name, 60) || (stream ? `${level} ${stream}` : level),
            createdAt: cleanText(c.createdAt, 40) || new Date().toISOString(),
          };
        })
    : existing?.classes ?? [];

  const students: StudentRecord[] = Array.isArray(r.students)
    ? r.students
        .slice(0, 5000)
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => {
          const sName = cleanText(s.name, 140);
          const className = cleanText(s.className, 60);
          if (!sName || !className) return null;
          const photoRes = validateLogoDataUrl(s.photoDataUrl);
          const rec: StudentRecord = {
            id: cleanText(s.id, 100) || crypto.randomUUID(),
            studentId: cleanText(s.studentId, 60),
            name: sName,
            gender: s.gender === 'Girl' ? 'Girl' : 'Boy',
            dateOfBirth: cleanText(s.dateOfBirth, 30),
            className,
            photoDataUrl: photoRes.ok ? photoRes.value : null,
            createdAt: cleanText(s.createdAt, 40) || new Date().toISOString(),
          };
          return rec;
        })
        .filter((s): s is StudentRecord => s !== null)
    : existing?.students ?? [];

  const subjects: SubjectRecord[] = Array.isArray(r.subjects)
    ? r.subjects
        .slice(0, 200)
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => ({
          id: cleanText(s.id, 100) || crypto.randomUUID(),
          name: cleanText(s.name, 100),
          divisions: Array.isArray(s.divisions)
            ? s.divisions.filter((d): d is Division => ALL_DIVISIONS.has(d as Division))
            : (['Primary'] as Division[]),
          createdAt: cleanText(s.createdAt, 40) || new Date().toISOString(),
        }))
        .filter((s) => s.name.length > 0 && s.divisions.length > 0)
    : existing?.subjects ?? [];

  const staff: StaffRecord[] = Array.isArray(r.staff)
    ? r.staff
        .slice(0, 500)
        .filter((st): st is Record<string, unknown> => Boolean(st && typeof st === 'object'))
        .map((st) => ({
          id: cleanText(st.id, 100) || crypto.randomUUID(),
          staffId: cleanText(st.staffId, 60),
          name: cleanText(st.name, 140),
          staffRole: st.staffRole === 'subject' ? ('subject' as const) : ('main' as const),
          assignedClasses: Array.isArray(st.assignedClasses)
            ? st.assignedClasses.slice(0, 50).map((c) => cleanText(c, 60)).filter(Boolean)
            : [],
          assignedSubjects: Array.isArray(st.assignedSubjects)
            ? st.assignedSubjects.slice(0, 50).map((sn) => cleanText(sn, 100)).filter(Boolean)
            : [],
          gender: st.gender === 'Female' ? ('Female' as const) : ('Male' as const),
          roleType: st.roleType === 'Non-Teaching' ? ('Non-Teaching' as const) : ('Teaching' as const),
          assignedClass: cleanText(st.assignedClass, 60) || undefined,
          phone: cleanText(st.phone, 40) || undefined,
          createdAt: cleanText(st.createdAt, 40) || new Date().toISOString(),
        }))
        .filter((st) => st.name.length > 0)
    : existing?.staff ?? [];

  const scores: ScoreRecord[] = Array.isArray(r.scores)
    ? r.scores
        .slice(0, 50000)
        .filter((sc): sc is Record<string, unknown> => Boolean(sc && typeof sc === 'object'))
        .map((sc) => ({
          id: cleanText(sc.id, 100) || crypto.randomUUID(),
          studentRecordId: cleanText(sc.studentRecordId, 100),
          className: cleanText(sc.className, 60),
          subjectName: cleanText(sc.subjectName, 100),
          sbaIndividual:
            sc.sbaIndividual !== undefined ? clampNum(sc.sbaIndividual, 0, 15) : undefined,
          sbaGroup: sc.sbaGroup !== undefined ? clampNum(sc.sbaGroup, 0, 15) : undefined,
          sbaTest: sc.sbaTest !== undefined ? clampNum(sc.sbaTest, 0, 15) : undefined,
          sbaProject:
            sc.sbaProject !== undefined ? clampNum(sc.sbaProject, 0, 15) : undefined,
          sbaBulk: sc.sbaBulk !== undefined ? clampNum(sc.sbaBulk, 0, 60) : undefined,
          sbaRaw60: clampNum(sc.sbaRaw60, 0, 60),
          sba50: clampNum(sc.sba50, 0, 50),
          examRaw100:
            sc.examRaw100 !== undefined ? clampNum(sc.examRaw100, 0, 100) : undefined,
          exam50: clampNum(sc.exam50, 0, 50),
          total100: clampNum(sc.total100, 0, 100),
          updatedAt: cleanText(sc.updatedAt, 40) || new Date().toISOString(),
          updatedBy: cleanText(sc.updatedBy, 140) || undefined,
          term: cleanText(sc.term, 40) || undefined,
          academicYear: cleanText(sc.academicYear, 40) || undefined,
        }))
        .filter((sc) => sc.studentRecordId.length > 0 && sc.subjectName.length > 0)
    : existing?.scores ?? [];

  const remarks: RemarkRecord[] = Array.isArray(r.remarks)
    ? r.remarks
        .slice(0, 10000)
        .filter((rm): rm is Record<string, unknown> => Boolean(rm && typeof rm === 'object'))
        .map((rm) => ({
          studentRecordId: cleanText(rm.studentRecordId, 100),
          attitude: cleanText(rm.attitude, 120),
          conduct: cleanText(rm.conduct, 120),
          interest: cleanText(rm.interest, 120),
          teacherRemarks: cleanText(rm.teacherRemarks, 300),
          updatedAt: cleanText(rm.updatedAt, 40) || new Date().toISOString(),
        }))
        .filter((rm) => rm.studentRecordId.length > 0)
    : existing?.remarks ?? [];

  const attendance: AttendanceRecord[] = Array.isArray(r.attendance)
    ? r.attendance
        .slice(0, 10000)
        .filter((att): att is Record<string, unknown> => Boolean(att && typeof att === 'object'))
        .map((att) => {
          const mode: AttendanceMode =
            att.mode === 'daily' || att.mode === 'weekly' || att.mode === 'termly'
              ? att.mode
              : 'termly';
          const dailyRecords: Record<string, boolean> = {};
          if (att.dailyRecords && typeof att.dailyRecords === 'object') {
            for (const [k, v] of Object.entries(att.dailyRecords as Record<string, unknown>).slice(0, 300)) {
              const dateKey = cleanText(k, 20);
              if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
                dailyRecords[dateKey] = Boolean(v);
              }
            }
          }
          const weeklyCounts: Record<string, number> = {};
          if (att.weeklyCounts && typeof att.weeklyCounts === 'object') {
            for (const [k, v] of Object.entries(att.weeklyCounts as Record<string, unknown>).slice(0, 40)) {
              const wk = cleanText(k, 30);
              if (wk) {
                weeklyCounts[wk] = Math.round(clampNum(v, 0, 7));
              }
            }
          }
          return {
            studentRecordId: cleanText(att.studentRecordId, 100),
            className: cleanText(att.className, 60),
            mode,
            presentCount: Math.round(clampNum(att.presentCount, 0, 300)),
            dailyRecords: Object.keys(dailyRecords).length > 0 ? dailyRecords : undefined,
            weeklyCounts: Object.keys(weeklyCounts).length > 0 ? weeklyCounts : undefined,
            updatedAt: cleanText(att.updatedAt, 40) || new Date().toISOString(),
            updatedBy: cleanText(att.updatedBy, 140) || undefined,
          };
        })
        .filter((att) => att.studentRecordId.length > 0)
    : existing?.attendance ?? [];

  const fees: FeeRecord[] = Array.isArray(r.fees)
    ? r.fees
        .slice(0, 10000)
        .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
        .map((f) => ({
          studentRecordId: cleanText(f.studentRecordId, 100),
          previousDebit: round1(clampNum(f.previousDebit, 0, 1000000)),
          newTermFees: round1(clampNum(f.newTermFees, 0, 1000000)),
          otherBills: round1(clampNum(f.otherBills, 0, 1000000)),
          otherBillsNote: cleanText(f.otherBillsNote, 180),
          amountPaid: round1(clampNum(f.amountPaid, 0, 1000000)),
          updatedAt: cleanText(f.updatedAt, 40) || new Date().toISOString(),
        }))
        .filter((f) => f.studentRecordId.length > 0)
    : existing?.fees ?? [];

  const mockScores: MockScoreRecord[] = Array.isArray(r.mockScores)
    ? r.mockScores
        .slice(0, 20000)
        .filter((ms): ms is Record<string, unknown> => Boolean(ms && typeof ms === 'object'))
        .map((ms) => ({
          studentRecordId: cleanText(ms.studentRecordId, 100),
          className: cleanText(ms.className, 60),
          subjectName: cleanText(ms.subjectName, 100),
          mark: round1(clampNum(ms.mark, 0, 100)),
          grade: Math.round(clampNum(ms.grade, 1, 9)),
          remark: cleanText(ms.remark, 60) || '—',
          updatedAt: cleanText(ms.updatedAt, 40) || new Date().toISOString(),
          updatedBy: cleanText(ms.updatedBy, 140) || undefined,
        }))
        .filter((ms) => ms.studentRecordId.length > 0 && ms.subjectName.length > 0)
    : existing?.mockScores ?? [];

  let config: SchoolConfig = existing ? getSchoolConfig(existing) : getDefaultConfig();
  if (r.config && typeof r.config === 'object') {
    const c = r.config as Record<string, unknown>;
    const sigRes = validateLogoDataUrl(c.signatureDataUrl);
    config = {
      academicYear: cleanText(c.academicYear, 40) || config.academicYear,
      term: cleanText(c.term, 40) || config.term,
      reopeningDate: cleanText(c.reopeningDate, 30),
      vacationDate: cleanText(c.vacationDate, 30),
      signatureDataUrl: sigRes.ok ? sigRes.value : config.signatureDataUrl,
      sbaMode: c.sbaMode === 'bulk' ? 'bulk' : 'split',
      attendanceTotal: Math.round(clampNum(c.attendanceTotal ?? config.attendanceTotal ?? 0, 0, 300)),
      grading: config.grading,
    };
    if (c.grading && typeof c.grading === 'object') {
      const gr = c.grading as Record<string, unknown>;
      for (const div of ['Nursery', 'KG', 'Primary', 'JHS'] as Division[]) {
        const bands = gr[div];
        if (Array.isArray(bands) && bands.length > 0) {
          config.grading[div] = bands.slice(0, 15).map((b: GradeBand) => ({
            minScore: clampNum(b?.minScore ?? 0, 0, 100),
            maxScore: clampNum(b?.maxScore ?? 100, 0, 100),
            grade: cleanText(b?.grade, 12) || '-',
            remark: cleanText(b?.remark, 40) || '',
          }));
        }
      }
    }
  }

  let mockConfig: MockConfig = existing ? getSchoolMockConfig(existing) : getSchoolMockConfig({} as StoredSchool);
  if (r.mockConfig && typeof r.mockConfig === 'object') {
    const mc = r.mockConfig as Record<string, unknown>;
    const title = cleanText(mc.title, 120) || mockConfig.title;
    const subjectsList: MockSubject[] = Array.isArray(mc.subjects)
      ? mc.subjects
          .slice(0, 50)
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .map((s) => ({
            name: cleanText(s.name, 80),
            category: s.category === 'core' ? ('core' as const) : ('elective' as const),
          }))
          .filter((s) => s.name.length > 0)
      : mockConfig.subjects;
    const gradingList: MockGradeBand[] = Array.isArray(mc.grading)
      ? mc.grading
          .slice(0, 15)
          .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
          .map((b) => ({
            minScore: Math.round(clampNum(b.minScore ?? 0, 0, 100)),
            maxScore: Math.round(clampNum(b.maxScore ?? 100, 0, 100)),
            grade: Math.round(clampNum(b.grade ?? 9, 1, 9)),
            remark: cleanText(b.remark, 60) || '—',
          }))
      : mockConfig.grading;
    mockConfig = {
      title,
      subjects: subjectsList.length > 0 ? subjectsList : mockConfig.subjects,
      grading: gradingList.length > 0 ? gradingList : mockConfig.grading,
    };
  }

  const password: StoredCredential = isValidScryptCred(r.password)
    ? { salt: r.password.salt, hash: r.password.hash }
    : existing?.password ?? hashPassword(crypto.randomBytes(24).toString('hex'));

  return {
    id: schoolId,
    name,
    username,
    location: cleanText(r.location, 180),
    district: cleanText(r.district, 180) || cleanText(r.location, 180),
    schoolType: ALL_SCHOOL_TYPES.has(r.schoolType as SchoolType)
      ? (r.schoolType as SchoolType)
      : 'Basic (KG–JHS)',
    motto: cleanText(r.motto, 180),
    headteacherName: cleanText(r.headteacherName, 140),
    email: cleanText(r.email, 160).toLowerCase(),
    phone: cleanText(r.phone, 40),
    logoDataUrl: safeLogo,
    status,
    reportsWithheld: Boolean(r.reportsWithheld),
    passportBlocked: Boolean(r.passportBlocked),
    sbaWithheld: Boolean(r.sbaWithheld),
    examsWithheld: Boolean(r.examsWithheld),
    mockWithheld: Boolean(r.mockWithheld),
    mockWithheldReason: cleanText(r.mockWithheldReason, 400),
    mockAccessUpdatedAt: cleanText(r.mockAccessUpdatedAt, 40) || null,
    staffPortalToken: cleanText(r.staffPortalToken, 100) || existing?.staffPortalToken || null,
    mockPortalToken: cleanText(r.mockPortalToken, 100) || existing?.mockPortalToken || null,
    classes,
    students,
    subjects,
    staff,
    config,
    scores,
    remarks,
    attendance,
    fees,
    mockConfig,
    mockScores,
    createdAt: cleanText(r.createdAt, 40) || existing?.createdAt || new Date().toISOString(),
    password,
  };
}

// Super Admin: export full restorable system or single-school backup JSON (excludes Super Admin password)
app.get('/api/admin/backup', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const schoolIdParam = cleanText(req.query?.schoolId, 100);
  let targetSchools = [...store.schools].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  let scope: 'all' | 'school' = 'all';

  if (schoolIdParam) {
    const found = store.schools.find((s) => s.id === schoolIdParam);
    if (!found) {
      res.status(404).json({ error: 'Selected school was not found.' });
      return;
    }
    targetSchools = [found];
    scope = 'school';
  }

  const exportedMessages =
    scope === 'school'
      ? store.messages.filter(
          (m) => m.targetType === 'school' && m.targetSchoolId === schoolIdParam,
        )
      : store.messages;

  const checksum = computeBackupChecksum(targetSchools, exportedMessages);

  const backup = {
    app: 'Admoh Edu Consult',
    format: 'admoh-backup',
    version: 2,
    scope,
    exportedAt: new Date().toISOString(),
    checksum,
    counts: {
      total: targetSchools.length,
      approved: targetSchools.filter((s) => s.status === 'approved').length,
      pending: targetSchools.filter((s) => s.status === 'pending').length,
      rejected: targetSchools.filter((s) => s.status === 'rejected').length,
      withheld: targetSchools.filter((s) => s.status === 'withheld').length,
      reportsWithheld: targetSchools.filter((s) => Boolean(s.reportsWithheld)).length,
      passportBlocked: targetSchools.filter((s) => Boolean(s.passportBlocked)).length,
      sbaWithheld: targetSchools.filter((s) => Boolean(s.sbaWithheld)).length,
      examsWithheld: targetSchools.filter((s) => Boolean(s.examsWithheld)).length,
      mockWithheld: targetSchools.filter((s) => Boolean(s.mockWithheld)).length,
      students: targetSchools.reduce((sum, s) => sum + getSchoolStudents(s).length, 0),
      staff: targetSchools.reduce((sum, s) => sum + getSchoolStaff(s).length, 0),
      scores: targetSchools.reduce((sum, s) => sum + getSchoolScores(s).length, 0),
      mockScores: targetSchools.reduce((sum, s) => sum + getSchoolMockScores(s).length, 0),
      messages: exportedMessages.length,
    },
    schools: targetSchools,
    messages: exportedMessages,
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.json(backup);
});

// Super Admin: import / restore backup JSON (always preserves Super Admin credential)
app.post(
  '/api/admin/backup/import',
  requireSuperAdmin,
  express.json({ limit: '25mb' }),
  (req: AuthedRequest, res: Response) => {
    const mode: 'merge' | 'replace' = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const backup = req.body?.backup;

    if (!backup || typeof backup !== 'object' || !Array.isArray(backup.schools)) {
      res.status(400).json({ error: 'Invalid backup file. Select a valid Admoh JSON backup.' });
      return;
    }
    if (backup.schools.length > 500) {
      res.status(400).json({ error: 'Backup contains too many schools (limit 500).' });
      return;
    }

    const rawSchools = backup.schools as unknown[];
    const rawMessages = Array.isArray(backup.messages) ? (backup.messages as unknown[]) : [];

    // Integrity check if checksum was included by our server export
    if (typeof backup.checksum === 'string' && /^[a-f0-9]{64}$/i.test(backup.checksum)) {
      const expected = computeBackupChecksum(rawSchools, rawMessages);
      const a = Buffer.from(backup.checksum.toLowerCase(), 'utf8');
      const b = Buffer.from(expected.toLowerCase(), 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(400).json({
          error: 'Backup file integrity check failed. The file appears modified or corrupted.',
        });
        return;
      }
    }

    let restoredSchools = 0;
    let updatedSchools = 0;
    let restoredScores = 0;
    let restoredMockScores = 0;
    let generatedPasswordFallback = 0;

    if (mode === 'replace') {
      const nextSchools: StoredSchool[] = [];
      const seenIds = new Set<string>();
      const seenUsers = new Set<string>();
      for (const rawItem of rawSchools) {
        const sanitized = sanitizeImportedSchool(rawItem);
        if (!sanitized) continue;
        if (seenIds.has(sanitized.id) || seenUsers.has(sanitized.username.toLowerCase())) {
          continue;
        }
        if (!isValidScryptCred((rawItem as Record<string, unknown>)?.password)) {
          generatedPasswordFallback += 1;
        }
        seenIds.add(sanitized.id);
        seenUsers.add(sanitized.username.toLowerCase());
        nextSchools.push(sanitized);
        restoredSchools += 1;
        restoredScores += getSchoolScores(sanitized).length;
        restoredMockScores += getSchoolMockScores(sanitized).length;
      }
      store.schools = nextSchools;

      // Clear all non-superadmin sessions when replacing database
      for (const [tok, sess] of sessions.entries()) {
        if (sess.role !== 'superadmin') sessions.delete(tok);
      }
    } else {
      for (const rawItem of rawSchools) {
        const r = rawItem as Record<string, unknown>;
        const rawId = cleanText(r?.id, 100);
        const rawUsername = cleanText(r?.username, 32).toLowerCase();
        const existingIdx = store.schools.findIndex(
          (s) =>
            (rawId && s.id === rawId) ||
            (rawUsername && s.username.toLowerCase() === rawUsername),
        );
        const existing = existingIdx >= 0 ? store.schools[existingIdx] : undefined;
        const sanitized = sanitizeImportedSchool(rawItem, existing);
        if (!sanitized) continue;

        if (!existing && !isValidScryptCred(r?.password)) {
          generatedPasswordFallback += 1;
        }
        restoredScores += getSchoolScores(sanitized).length;
        restoredMockScores += getSchoolMockScores(sanitized).length;

        if (existingIdx >= 0) {
          store.schools[existingIdx] = sanitized;
          updatedSchools += 1;
        } else {
          store.schools.push(sanitized);
          restoredSchools += 1;
        }
      }
    }

    // Safely restore messages
    let restoredMessages = 0;
    const sanitizedMessages: StoredMessage[] = rawMessages
      .slice(0, 2000)
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m) => {
        const prioRaw = m.priority;
        const priority: MessagePriority =
          prioRaw === 'important' || prioRaw === 'urgent' ? prioRaw : 'info';
        const targetType: 'all' | 'school' =
          m.targetType === 'school' ? 'school' : 'all';
        return {
          id: cleanText(m.id, 100) || crypto.randomUUID(),
          title: cleanText(m.title, 140),
          body: cleanText(m.body, 1500),
          priority,
          targetType,
          targetSchoolId: targetType === 'school' ? cleanText(m.targetSchoolId, 100) || null : null,
          targetSchoolName:
            targetType === 'school' ? cleanText(m.targetSchoolName, 140) || null : null,
          readBySchoolIds: Array.isArray(m.readBySchoolIds)
            ? m.readBySchoolIds.slice(0, 500).map((id) => cleanText(id, 100)).filter(Boolean)
            : [],
          createdAt: cleanText(m.createdAt, 40) || new Date().toISOString(),
        };
      })
      .filter((m) => m.title.length > 0 && m.body.length > 0);

    if (mode === 'replace' && backup.scope !== 'school') {
      store.messages = sanitizedMessages;
      restoredMessages = sanitizedMessages.length;
    } else {
      const existingMsgIds = new Set(store.messages.map((m) => m.id));
      for (const msg of sanitizedMessages) {
        if (!existingMsgIds.has(msg.id)) {
          store.messages.push(msg);
          existingMsgIds.add(msg.id);
          restoredMessages += 1;
        }
      }
    }

    saveStore(store);

    res.json({
      mode,
      restoredSchools,
      updatedSchools,
      restoredScores,
      restoredMockScores,
      restoredMessages,
      passwordNote:
        generatedPasswordFallback > 0
          ? `${generatedPasswordFallback} older-format school record(s) did not contain login hashes; use Forgot Password to reset their password.`
          : null,
    });
  },
);

// Super Admin: clean SBA & Exams scores for a specific school and term (keeps all other school details)
app.post('/api/admin/clean/scores', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const schoolId = cleanText(req.body?.schoolId, 100);
  const term = cleanText(req.body?.term, 40);
  if (!schoolId || !term) {
    res.status(400).json({ error: 'Select both a school and a term.' });
    return;
  }
  const school = store.schools.find((s) => s.id === schoolId);
  if (!school) {
    res.status(404).json({ error: 'Selected school was not found.' });
    return;
  }
  const currentScores = getSchoolScores(school);
  const activeTerm = getSchoolConfig(school).term;
  const isAllTerms = term.toLowerCase() === 'all terms';

  let remaining: ScoreRecord[];
  if (isAllTerms) {
    remaining = [];
  } else {
    remaining = currentScores.filter((sc) => {
      const scoreTerm = (sc.term || activeTerm).trim().toLowerCase();
      return scoreTerm !== term.toLowerCase();
    });
  }

  const removedCount = currentScores.length - remaining.length;
  school.scores = remaining;
  saveStore(store);

  res.json({
    schoolId: school.id,
    schoolName: school.name,
    term,
    removedCount,
    remainingCount: remaining.length,
  });
});

// Super Admin: clean records safely (preserves Super Admin credential)
app.post('/api/admin/clean', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const scope = req.body?.scope;
  if (
    scope !== 'rejected' &&
    scope !== 'pending' &&
    scope !== 'sessions' &&
    scope !== 'all'
  ) {
    res.status(400).json({
      error: 'Clean scope must be rejected, pending, sessions, or all.',
    });
    return;
  }

  let removedCount = 0;

  if (scope === 'sessions') {
    for (const [tok, sess] of sessions.entries()) {
      if (sess.role !== 'superadmin') {
        sessions.delete(tok);
        removedCount += 1;
      }
    }
    res.json({ scope, removedCount });
    return;
  }

  if (scope === 'all') {
    removedCount = store.schools.length;
    store.schools = [];
    saveStore(store);
    for (const [tok, sess] of sessions.entries()) {
      if (sess.role !== 'superadmin') {
        sessions.delete(tok);
      }
    }
    res.json({ scope, removedCount });
    return;
  }

  const removedIds = new Set<string>();
  store.schools = store.schools.filter((school) => {
    if (school.status === scope) {
      removedIds.add(school.id);
      return false;
    }
    return true;
  });
  removedCount = removedIds.size;
  if (removedCount > 0) {
    saveStore(store);
    for (const [tok, sess] of sessions.entries()) {
      if (sess.role !== 'superadmin' && sess.schoolId && removedIds.has(sess.schoolId)) {
        sessions.delete(tok);
      }
    }
  }

  res.json({ scope, removedCount });
});

// Super Admin: manage global Attitude, Conduct & Interest options reflected across all registered schools
function parseBehaviorPayload(body: unknown): {
  category: BehaviorCategory;
  sentiment: BehaviorSentiment;
  text: string;
} | null {
  if (!body || typeof body !== 'object') return null;
  const obj = body as { category?: unknown; sentiment?: unknown; text?: unknown };
  const category = obj.category;
  const sentiment = obj.sentiment;
  const text = cleanText(obj.text, 120);
  if (category !== 'attitude' && category !== 'conduct' && category !== 'interest') return null;
  if (sentiment !== 'positive' && sentiment !== 'negative') return null;
  if (!text) return null;
  return { category, sentiment, text };
}

app.get('/api/admin/behaviors', requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
  res.json({ remarkPresets: getRemarkPresets() });
});

app.post('/api/admin/behaviors', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = parseBehaviorPayload(req.body);
  if (!parsed) {
    res.status(400).json({ error: 'Select a valid category, type, and enter behavior text.' });
    return;
  }
  const presets = getRemarkPresets();
  const list = presets[parsed.category][parsed.sentiment];
  if (list.some((item) => item.toLowerCase() === parsed.text.toLowerCase())) {
    res.status(409).json({ error: 'This option already exists in the list.' });
    return;
  }
  if (list.length >= 200) {
    res.status(400).json({ error: 'Maximum limit of 200 items reached for this list.' });
    return;
  }
  list.push(parsed.text);
  saveStore(store);
  res.status(201).json({ remarkPresets: presets });
});

app.delete('/api/admin/behaviors', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = parseBehaviorPayload(req.body);
  if (!parsed) {
    res.status(400).json({ error: 'Invalid behavior option.' });
    return;
  }
  const presets = getRemarkPresets();
  const list = presets[parsed.category][parsed.sentiment];
  const idx = list.findIndex((item) => item.toLowerCase() === parsed.text.toLowerCase());
  if (idx === -1) {
    res.status(404).json({ error: 'Behavior option not found.' });
    return;
  }
  list.splice(idx, 1);
  saveStore(store);
  res.json({ remarkPresets: presets });
});

// School Admin: authenticated helper (also verifies school still exists & is approved)
function requireSchool(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.session?.role !== 'school' || !req.session.schoolId) {
      res.status(403).json({ error: 'School account access required.' });
      return;
    }
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school || school.status !== 'approved') {
      if (req.token) sessions.delete(req.token);
      res.status(403).json({ error: 'This school account is not currently active.' });
      return;
    }
    next();
  });
}

// School Admin: live profile dashboard
app.get('/api/school/dashboard', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  res.json(buildSchoolDashboard(school));
});

// School Admin: fetch Information messages sent by Super Admin
app.get('/api/school/messages', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const messages = getMessagesForSchool(school.id);
  const unreadCount = messages.filter((m) => !m.isRead).length;
  res.json({ messages, unreadCount });
});

// School Admin: mark a specific message as read
app.post('/api/school/messages/:id/read', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const id = cleanText(req.params.id, 100);
  const msg = store.messages.find(
    (m) => m.id === id && (m.targetType === 'all' || m.targetSchoolId === school.id),
  );
  if (!msg) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  if (!Array.isArray(msg.readBySchoolIds)) msg.readBySchoolIds = [];
  if (!msg.readBySchoolIds.includes(school.id)) {
    msg.readBySchoolIds.push(school.id);
    saveStore(store);
  }
  res.json({ ok: true, unreadCount: getUnreadMessageCount(school.id) });
});

// School Admin: mark all visible messages as read
app.post('/api/school/messages/read-all', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  let changed = false;
  for (const msg of store.messages) {
    if (msg.targetType === 'all' || msg.targetSchoolId === school.id) {
      if (!Array.isArray(msg.readBySchoolIds)) msg.readBySchoolIds = [];
      if (!msg.readBySchoolIds.includes(school.id)) {
        msg.readBySchoolIds.push(school.id);
        changed = true;
      }
    }
  }
  if (changed) saveStore(store);
  res.json({ ok: true, unreadCount: 0 });
});

// School Admin: update profile details (district, schoolType, motto, etc.)
app.patch('/api/school/profile', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }

  const location = cleanText(req.body?.location, 180);
  const district = cleanText(req.body?.district, 180);
  const motto = cleanText(req.body?.motto, 180);
  const headteacherName = cleanText(req.body?.headteacherName, 140);
  const email = cleanText(req.body?.email, 160).toLowerCase();
  const phone = cleanText(req.body?.phone, 40);
  const schoolType = cleanText(req.body?.schoolType, 40) as SchoolType;

  if (location) school.location = location;
  if (district) school.district = district;
  if (motto) school.motto = motto;
  if (headteacherName) school.headteacherName = headteacherName;
  if (email) {
    if (!EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'Please enter a valid school email address.' });
      return;
    }
    school.email = email;
  }
  if (phone) {
    if (normalizePhone(phone).length < 7) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }
    school.phone = phone;
  }
  if (schoolType && ALL_SCHOOL_TYPES.has(schoolType)) {
    school.schoolType = schoolType;
  }

  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// Helper: save SBA entries (shared by School Admin and Staff Portal)
function upsertSbaEntries(
  school: StoredSchool,
  className: string,
  subjectName: string,
  entries: Array<{
    studentRecordId: string;
    individual?: number;
    group?: number;
    test?: number;
    project?: number;
    bulk?: number;
  }>,
  mode: SbaMode,
  updatedBy: string,
) {
  if (!Array.isArray(school.scores)) school.scores = [];
  const validStudentIds = new Set(
    getSchoolStudents(school)
      .filter((s) => s.className === className)
      .map((s) => s.id),
  );
  const now = new Date().toISOString();

  for (const entry of entries) {
    if (!entry || !validStudentIds.has(entry.studentRecordId)) continue;

    let sbaIndividual: number | undefined;
    let sbaGroup: number | undefined;
    let sbaTest: number | undefined;
    let sbaProject: number | undefined;
    let sbaBulk: number | undefined;
    let sbaRaw60 = 0;

    if (mode === 'split') {
      sbaIndividual = clampNum(entry.individual ?? 0, 0, 15);
      sbaGroup = clampNum(entry.group ?? 0, 0, 15);
      sbaTest = clampNum(entry.test ?? 0, 0, 15);
      sbaProject = clampNum(entry.project ?? 0, 0, 15);
      sbaRaw60 = round1(sbaIndividual + sbaGroup + sbaTest + sbaProject);
    } else {
      sbaBulk = clampNum(entry.bulk ?? 0, 0, 60);
      sbaRaw60 = round1(sbaBulk);
    }

    const sba50 = round1((sbaRaw60 / 60) * 50);

    const existing = school.scores.find(
      (s) =>
        s.studentRecordId === entry.studentRecordId &&
        s.className === className &&
        s.subjectName.toLowerCase() === subjectName.toLowerCase(),
    );

    const activeCfg = getSchoolConfig(school);
    if (existing) {
      existing.subjectName = subjectName;
      existing.sbaIndividual = sbaIndividual;
      existing.sbaGroup = sbaGroup;
      existing.sbaTest = sbaTest;
      existing.sbaProject = sbaProject;
      existing.sbaBulk = sbaBulk;
      existing.sbaRaw60 = sbaRaw60;
      existing.sba50 = sba50;
      existing.total100 = round1(existing.sba50 + existing.exam50);
      existing.updatedAt = now;
      existing.updatedBy = updatedBy;
      existing.term = activeCfg.term;
      existing.academicYear = activeCfg.academicYear;
    } else {
      school.scores.push({
        id: crypto.randomUUID(),
        studentRecordId: entry.studentRecordId,
        className,
        subjectName,
        sbaIndividual,
        sbaGroup,
        sbaTest,
        sbaProject,
        sbaBulk,
        sbaRaw60,
        sba50,
        exam50: 0,
        total100: sba50,
        updatedAt: now,
        updatedBy,
        term: activeCfg.term,
        academicYear: activeCfg.academicYear,
      });
    }
  }
}

// Helper: save Exams entries (shared by School Admin and Staff Portal)
function upsertExamEntries(
  school: StoredSchool,
  className: string,
  subjectName: string,
  entries: Array<{ studentRecordId: string; examRaw100: number }>,
  updatedBy: string,
) {
  if (!Array.isArray(school.scores)) school.scores = [];
  const validStudentIds = new Set(
    getSchoolStudents(school)
      .filter((s) => s.className === className)
      .map((s) => s.id),
  );
  const now = new Date().toISOString();

  for (const entry of entries) {
    if (!entry || !validStudentIds.has(entry.studentRecordId)) continue;
    const examRaw100 = round1(clampNum(entry.examRaw100 ?? 0, 0, 100));
    const exam50 = round1((examRaw100 / 100) * 50);

    const existing = school.scores.find(
      (s) =>
        s.studentRecordId === entry.studentRecordId &&
        s.className === className &&
        s.subjectName.toLowerCase() === subjectName.toLowerCase(),
    );

    const activeCfg = getSchoolConfig(school);
    if (existing) {
      existing.subjectName = subjectName;
      existing.examRaw100 = examRaw100;
      existing.exam50 = exam50;
      existing.total100 = round1(existing.sba50 + exam50);
      existing.updatedAt = now;
      existing.updatedBy = updatedBy;
      existing.term = activeCfg.term;
      existing.academicYear = activeCfg.academicYear;
    } else {
      school.scores.push({
        id: crypto.randomUUID(),
        studentRecordId: entry.studentRecordId,
        className,
        subjectName,
        sbaRaw60: 0,
        sba50: 0,
        examRaw100,
        exam50,
        total100: exam50,
        updatedAt: now,
        updatedBy,
        term: activeCfg.term,
        academicYear: activeCfg.academicYear,
      });
    }
  }
}

// School Admin: Classes CRUD (single or multiple streams)
app.post('/api/school/classes', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const level = cleanText(req.body?.level, 40);
  const division = LEVEL_DIVISION_MAP[level];
  if (!division) {
    res.status(400).json({ error: 'Select a valid class level (Nursery 1 to Basic 9).' });
    return;
  }
  const streamMode = req.body?.streamMode === 'multiple' ? 'multiple' : 'single';
  const rawStreams = Array.isArray(req.body?.streams) ? req.body.streams : [];
  const streams: string[] =
    streamMode === 'multiple'
      ? rawStreams
          .map((item: unknown) => cleanText(item, 12))
          .filter((s: string) => s.length > 0)
      : [''];

  if (streamMode === 'multiple' && streams.length === 0) {
    res.status(400).json({ error: 'Enter at least one stream (e.g. A, B, C).' });
    return;
  }

  if (!Array.isArray(school.classes)) school.classes = [];
  const now = new Date().toISOString();
  let added = 0;

  for (const st of streams) {
    const name = st ? `${level} ${st}` : level;
    const exists = school.classes.some(
      (c) => c.name.toLowerCase() === name.toLowerCase(),
    );
    if (!exists) {
      school.classes.push({
        id: crypto.randomUUID(),
        level,
        division,
        stream: st,
        name,
        createdAt: now,
      });
      added += 1;
    }
  }

  if (added === 0) {
    res.status(409).json({ error: 'That class already exists.' });
    return;
  }

  saveStore(store);
  res.status(201).json(buildSchoolDashboard(school));
});

app.patch('/api/school/classes/:id', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const id = cleanText(req.params.id, 100);
  const classes = getSchoolClasses(school);
  const cls = classes.find((c) => c.id === id);
  if (!cls) {
    res.status(404).json({ error: 'Class not found.' });
    return;
  }
  const level = cleanText(req.body?.level, 40) || cls.level;
  const division = LEVEL_DIVISION_MAP[level];
  if (!division) {
    res.status(400).json({ error: 'Select a valid class level.' });
    return;
  }
  const stream = typeof req.body?.stream === 'string' ? cleanText(req.body.stream, 12) : cls.stream;
  const nextName = stream ? `${level} ${stream}` : level;
  const oldName = cls.name;

  if (
    classes.some(
      (c) => c.id !== cls.id && c.name.toLowerCase() === nextName.toLowerCase(),
    )
  ) {
    res.status(409).json({ error: 'Another class already has that name.' });
    return;
  }

  cls.level = level;
  cls.division = division;
  cls.stream = stream;
  cls.name = nextName;

  if (oldName !== nextName) {
    for (const s of getSchoolStudents(school)) {
      if (s.className === oldName) s.className = nextName;
    }
    for (const sc of getSchoolScores(school)) {
      if (sc.className === oldName) sc.className = nextName;
    }
    for (const msc of getSchoolMockScores(school)) {
      if (msc.className === oldName) msc.className = nextName;
    }
    for (const stf of getSchoolStaff(school)) {
      if (Array.isArray(stf.assignedClasses)) {
        stf.assignedClasses = stf.assignedClasses.map((c) => (c === oldName ? nextName : c));
      }
      if (stf.assignedClass === oldName) stf.assignedClass = nextName;
    }
  }

  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

app.delete('/api/school/classes/:id', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const id = cleanText(req.params.id, 100);
  const list = getSchoolClasses(school);
  const next = list.filter((c) => c.id !== id);
  if (next.length === list.length) {
    res.status(404).json({ error: 'Class not found.' });
    return;
  }
  school.classes = next;
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: add/edit/delete student (with optional passport picture, DOB, Student ID)
app.post('/api/school/students', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const name = cleanText(req.body?.name, 140);
  const studentId = cleanText(req.body?.studentId, 60);
  const dateOfBirth = cleanText(req.body?.dateOfBirth, 30);
  const gender = req.body?.gender;
  const className = cleanText(req.body?.className, 40);

  if (!name || !className || (gender !== 'Boy' && gender !== 'Girl')) {
    res.status(400).json({ error: 'Enter student full name, gender (Boy/Girl), and class.' });
    return;
  }

  const photoResult = validateLogoDataUrl(req.body?.photoDataUrl);
  if (!photoResult.ok) {
    res.status(400).json({ error: photoResult.error || 'Invalid passport picture.' });
    return;
  }
  if (school.passportBlocked && photoResult.value) {
    res.status(403).json({
      error:
        'Student passport picture uploads are blocked by the Super Admin to save storage space.',
    });
    return;
  }

  if (!Array.isArray(school.students)) school.students = [];
  school.students.push({
    id: crypto.randomUUID(),
    studentId,
    name,
    gender,
    dateOfBirth,
    className,
    photoDataUrl: photoResult.value,
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.status(201).json(buildSchoolDashboard(school));
});

app.patch(
  '/api/school/students/:studentId',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const id = cleanText(req.params.studentId, 100);
    const student = getSchoolStudents(school).find((item) => item.id === id);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const name = cleanText(req.body?.name, 140);
    const studentId = cleanText(req.body?.studentId, 60);
    const dateOfBirth = cleanText(req.body?.dateOfBirth, 30);
    const gender = req.body?.gender;
    const className = cleanText(req.body?.className, 40);

    if (name) student.name = name;
    if (typeof req.body?.studentId === 'string') student.studentId = studentId;
    if (typeof req.body?.dateOfBirth === 'string') student.dateOfBirth = dateOfBirth;
    if (gender === 'Boy' || gender === 'Girl') student.gender = gender;
    if (className) student.className = className;

    if (req.body?.photoDataUrl !== undefined) {
      const photoResult = validateLogoDataUrl(req.body?.photoDataUrl);
      if (!photoResult.ok) {
        res.status(400).json({ error: photoResult.error || 'Invalid passport picture.' });
        return;
      }
      const isNewOrChangedPhoto =
        Boolean(photoResult.value) && photoResult.value !== (student.photoDataUrl || null);
      if (school.passportBlocked && isNewOrChangedPhoto) {
        res.status(403).json({
          error:
            'Student passport picture uploads are blocked by the Super Admin to save storage space.',
        });
        return;
      }
      student.photoDataUrl = photoResult.value;
    }

    saveStore(store);
    res.json(buildSchoolDashboard(school));
  },
);

app.delete(
  '/api/school/students/:studentId',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const studentId = cleanText(req.params.studentId, 100);
    const list = getSchoolStudents(school);
    const next = list.filter((item) => item.id !== studentId);
    if (next.length === list.length) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    school.students = next;
    if (Array.isArray(school.scores)) {
      school.scores = school.scores.filter((s) => s.studentRecordId !== studentId);
    }
    if (Array.isArray(school.remarks)) {
      school.remarks = school.remarks.filter((r) => r.studentRecordId !== studentId);
    }
    if (Array.isArray(school.attendance)) {
      school.attendance = school.attendance.filter((a) => a.studentRecordId !== studentId);
    }
    if (Array.isArray(school.fees)) {
      school.fees = school.fees.filter((f) => f.studentRecordId !== studentId);
    }
    if (Array.isArray(school.mockScores)) {
      school.mockScores = school.mockScores.filter((m) => m.studentRecordId !== studentId);
    }
    saveStore(store);
    res.json(buildSchoolDashboard(school));
  },
);

// School Admin: Subjects CRUD
app.post('/api/school/subjects', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const name = cleanText(req.body?.name, 100);
  const rawDivs = Array.isArray(req.body?.divisions) ? req.body.divisions : [];
  const divisions = rawDivs.filter((d: unknown): d is Division => ALL_DIVISIONS.has(d as Division));

  if (!name || divisions.length === 0) {
    res.status(400).json({ error: 'Enter subject name and select at least one level.' });
    return;
  }
  if (!Array.isArray(school.subjects)) school.subjects = [];
  school.subjects.push({
    id: crypto.randomUUID(),
    name,
    divisions,
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.status(201).json(buildSchoolDashboard(school));
});

app.patch('/api/school/subjects/:id', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const id = cleanText(req.params.id, 100);
  const subject = getSchoolSubjects(school).find((s) => s.id === id);
  if (!subject) {
    res.status(404).json({ error: 'Subject not found.' });
    return;
  }
  const name = cleanText(req.body?.name, 100);
  const rawDivs = Array.isArray(req.body?.divisions) ? req.body.divisions : [];
  const divisions = rawDivs.filter((d: unknown): d is Division => ALL_DIVISIONS.has(d as Division));
  if (name) {
    const oldName = subject.name;
    subject.name = name;
    if (oldName !== name) {
      for (const sc of getSchoolScores(school)) {
        if (sc.subjectName === oldName) sc.subjectName = name;
      }
      for (const stf of getSchoolStaff(school)) {
        if (Array.isArray(stf.assignedSubjects)) {
          stf.assignedSubjects = stf.assignedSubjects.map((sn) =>
            sn === oldName ? name : sn,
          );
        }
      }
    }
  }
  if (divisions.length > 0) subject.divisions = divisions;
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

app.delete('/api/school/subjects/:id', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const id = cleanText(req.params.id, 100);
  const list = getSchoolSubjects(school);
  const next = list.filter((s) => s.id !== id);
  if (next.length === list.length) {
    res.status(404).json({ error: 'Subject not found.' });
    return;
  }
  school.subjects = next;
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: Configure (academic year, term, reopening/vacation dates, signature, SBA mode, grading)
app.patch('/api/school/config', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const current = getSchoolConfig(school);

  if (typeof req.body?.academicYear === 'string') {
    current.academicYear = cleanText(req.body.academicYear, 40) || current.academicYear;
  }
  if (typeof req.body?.term === 'string') {
    current.term = cleanText(req.body.term, 40) || current.term;
  }
  if (typeof req.body?.reopeningDate === 'string') {
    current.reopeningDate = cleanText(req.body.reopeningDate, 30);
  }
  if (typeof req.body?.vacationDate === 'string') {
    current.vacationDate = cleanText(req.body.vacationDate, 30);
  }
  if (req.body?.sbaMode === 'split' || req.body?.sbaMode === 'bulk') {
    current.sbaMode = req.body.sbaMode;
  }
  if (req.body?.attendanceTotal !== undefined) {
    current.attendanceTotal = Math.round(clampNum(req.body.attendanceTotal, 0, 300));
  }
  if (req.body?.signatureDataUrl !== undefined) {
    const sigResult = validateLogoDataUrl(req.body.signatureDataUrl);
    if (!sigResult.ok) {
      res.status(400).json({ error: sigResult.error || 'Invalid signature image.' });
      return;
    }
    current.signatureDataUrl = sigResult.value;
  }
  if (req.body?.grading && typeof req.body.grading === 'object') {
    for (const div of ['Nursery', 'KG', 'Primary', 'JHS'] as Division[]) {
      const bands = req.body.grading[div];
      if (Array.isArray(bands) && bands.length > 0) {
        current.grading[div] = bands.slice(0, 15).map((b: GradeBand) => ({
          minScore: clampNum(b?.minScore ?? 0, 0, 100),
          maxScore: clampNum(b?.maxScore ?? 100, 0, 100),
          grade: cleanText(b?.grade, 12) || '-',
          remark: cleanText(b?.remark, 40) || '',
        }));
      }
    }
  }

  school.config = current;
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: Staff CRUD (Name, Staff ID, Main Class Teacher or Subject Teacher, ticked classes & subjects)
app.post('/api/school/staff', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const name = cleanText(req.body?.name, 140);
  const staffId = cleanText(req.body?.staffId, 60);
  const staffRole = req.body?.staffRole === 'subject' ? 'subject' : 'main';
  const assignedClasses = Array.isArray(req.body?.assignedClasses)
    ? req.body.assignedClasses.map((c: unknown) => cleanText(c, 40)).filter(Boolean)
    : [];
  const assignedSubjects = Array.isArray(req.body?.assignedSubjects)
    ? req.body.assignedSubjects.map((s: unknown) => cleanText(s, 100)).filter(Boolean)
    : [];

  if (!name || !staffId) {
    res.status(400).json({ error: 'Enter staff name and Staff ID.' });
    return;
  }

  if (!Array.isArray(school.staff)) school.staff = [];
  if (
    school.staff.some(
      (st) => (st.staffId || '').toLowerCase() === staffId.toLowerCase(),
    )
  ) {
    res.status(409).json({ error: 'A staff member with this Staff ID already exists.' });
    return;
  }

  school.staff.push({
    id: crypto.randomUUID(),
    staffId,
    name,
    staffRole,
    assignedClasses,
    assignedSubjects,
    gender: req.body?.gender === 'Female' ? 'Female' : 'Male',
    roleType: req.body?.roleType === 'Non-Teaching' ? 'Non-Teaching' : 'Teaching',
    assignedClass: assignedClasses[0] || undefined,
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
  res.status(201).json(buildSchoolDashboard(school));
});

app.patch(
  '/api/school/staff/:staffId',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const id = cleanText(req.params.staffId, 100);
    const list = getSchoolStaff(school);
    const member = list.find((s) => s.id === id);
    if (!member) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    const name = cleanText(req.body?.name, 140);
    const staffId = cleanText(req.body?.staffId, 60);
    if (name) member.name = name;
    if (staffId) {
      if (
        list.some(
          (st) => st.id !== member.id && (st.staffId || '').toLowerCase() === staffId.toLowerCase(),
        )
      ) {
        res.status(409).json({ error: 'Another staff member already uses this Staff ID.' });
        return;
      }
      member.staffId = staffId;
    }
    if (req.body?.staffRole === 'main' || req.body?.staffRole === 'subject') {
      member.staffRole = req.body.staffRole;
    }
    if (Array.isArray(req.body?.assignedClasses)) {
      const nextClasses = req.body.assignedClasses
        .map((c: unknown) => cleanText(c, 40))
        .filter(Boolean);
      member.assignedClasses = nextClasses;
      member.assignedClass = nextClasses[0] || undefined;
    }
    if (Array.isArray(req.body?.assignedSubjects)) {
      member.assignedSubjects = req.body.assignedSubjects
        .map((s: unknown) => cleanText(s, 100))
        .filter(Boolean);
    }

    // Revoke mock-staff sessions if this teacher is no longer assigned to Basic 9
    const stillBasic9 = (member.assignedClasses || []).some(isBasic9ClassName);
    if (!stillBasic9) {
      for (const [tok, sess] of sessions.entries()) {
        if (
          sess.role === 'mock-staff' &&
          sess.schoolId === school.id &&
          sess.staffRecordId === member.id
        ) {
          sessions.delete(tok);
        }
      }
    }

    saveStore(store);
    res.json(buildSchoolDashboard(school));
  },
);

app.delete(
  '/api/school/staff/:staffId',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const staffId = cleanText(req.params.staffId, 100);
    const list = getSchoolStaff(school);
    const next = list.filter((item) => item.id !== staffId);
    if (next.length === list.length) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    school.staff = next;
    for (const [tok, sess] of sessions.entries()) {
      if (
        (sess.role === 'staff' || sess.role === 'mock-staff') &&
        sess.schoolId === school.id &&
        sess.staffRecordId === staffId
      ) {
        sessions.delete(tok);
      }
    }
    saveStore(store);
    res.json(buildSchoolDashboard(school));
  },
);

// School Admin: Generate or regenerate shareable Staff Portal URL token
app.post(
  '/api/school/staff-portal/generate',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const regenerate = Boolean(req.body?.regenerate);
    if (!school.staffPortalToken || regenerate) {
      school.staffPortalToken = crypto.randomBytes(16).toString('hex');
      if (regenerate) {
        for (const [tok, sess] of sessions.entries()) {
          if (sess.role === 'staff' && sess.schoolId === school.id) {
            sessions.delete(tok);
          }
        }
      }
      saveStore(store);
    }
    res.json(buildSchoolDashboard(school));
  },
);

// School Admin: Save SBA scores (60% -> 50%)
app.post('/api/school/scores/sba', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  if (school.sbaWithheld) {
    res.status(403).json({
      error: 'SBA score entry is currently disallowed for your school by the Super Admin.',
    });
    return;
  }
  const className = cleanText(req.body?.className, 40);
  const subjectName = cleanText(req.body?.subjectName, 100);
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (!className || !subjectName) {
    res.status(400).json({ error: 'Select class and subject.' });
    return;
  }
  const mode = getSchoolConfig(school).sbaMode;
  upsertSbaEntries(school, className, subjectName, entries, mode, 'Admin');
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: Save Exams scores (100% -> 50%)
app.post('/api/school/scores/exams', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  if (school.examsWithheld) {
    res.status(403).json({
      error: 'Exams score entry is currently disallowed for your school by the Super Admin.',
    });
    return;
  }
  const className = cleanText(req.body?.className, 40);
  const subjectName = cleanText(req.body?.subjectName, 100);
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (!className || !subjectName) {
    res.status(400).json({ error: 'Select class and subject.' });
    return;
  }
  upsertExamEntries(school, className, subjectName, entries, 'Admin');
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: Save learner attitude, conduct, interest & remarks
app.post('/api/school/remarks', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (!Array.isArray(school.remarks)) school.remarks = [];
  const validStudentIds = new Set(getSchoolStudents(school).map((s) => s.id));
  const now = new Date().toISOString();

  for (const entry of entries) {
    if (!entry || !validStudentIds.has(entry.studentRecordId)) continue;
    const existing = school.remarks.find(
      (r) => r.studentRecordId === entry.studentRecordId,
    );
    const attitude = cleanText(entry.attitude, 120);
    const conduct = cleanText(entry.conduct, 120);
    const interest = cleanText(entry.interest, 120);
    const teacherRemarks = cleanText(entry.teacherRemarks, 300);
    if (existing) {
      existing.attitude = attitude;
      existing.conduct = conduct;
      existing.interest = interest;
      existing.teacherRemarks = teacherRemarks;
      existing.updatedAt = now;
    } else {
      school.remarks.push({
        studentRecordId: entry.studentRecordId,
        attitude,
        conduct,
        interest,
        teacherRemarks,
        updatedAt: now,
      });
    }
  }
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: Set total school days for all levels & optionally update student termly attendance
app.post('/api/school/attendance', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const currentConfig = getSchoolConfig(school);
  if (req.body?.totalDays !== undefined) {
    currentConfig.attendanceTotal = Math.round(clampNum(req.body.totalDays, 0, 300));
    school.config = currentConfig;
  }

  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (entries.length > 0) {
    if (!Array.isArray(school.attendance)) school.attendance = [];
    const studentsById = new Map(getSchoolStudents(school).map((s) => [s.id, s]));
    const now = new Date().toISOString();

    for (const entry of entries) {
      if (!entry || typeof entry.studentRecordId !== 'string') continue;
      const student = studentsById.get(entry.studentRecordId);
      if (!student) continue;
      const presentCount = Math.round(clampNum(entry.presentCount ?? 0, 0, 300));
      const existing = school.attendance.find((a) => a.studentRecordId === student.id);
      if (existing) {
        existing.className = student.className;
        existing.mode = 'termly';
        existing.presentCount = presentCount;
        existing.updatedAt = now;
        existing.updatedBy = 'Admin';
      } else {
        school.attendance.push({
          studentRecordId: student.id,
          className: student.className,
          mode: 'termly',
          presentCount,
          updatedAt: now,
          updatedBy: 'Admin',
        });
      }
    }
  }

  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: Save student fee record
app.post('/api/school/fees', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const studentRecordId = cleanText(req.body?.studentRecordId, 100);
  const exists = getSchoolStudents(school).some((s) => s.id === studentRecordId);
  if (!exists) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const previousDebit = round1(clampNum(req.body?.previousDebit ?? 0, 0, 1000000));
  const newTermFees = round1(clampNum(req.body?.newTermFees ?? 0, 0, 1000000));
  const otherBills = round1(clampNum(req.body?.otherBills ?? 0, 0, 1000000));
  const otherBillsNote = cleanText(req.body?.otherBillsNote, 180);
  const amountPaid = round1(clampNum(req.body?.amountPaid ?? 0, 0, 1000000));
  const now = new Date().toISOString();

  if (!Array.isArray(school.fees)) school.fees = [];
  const existing = school.fees.find((f) => f.studentRecordId === studentRecordId);
  if (existing) {
    existing.previousDebit = previousDebit;
    existing.newTermFees = newTermFees;
    existing.otherBills = otherBills;
    existing.otherBillsNote = otherBillsNote;
    existing.amountPaid = amountPaid;
    existing.updatedAt = now;
  } else {
    school.fees.push({
      studentRecordId,
      previousDebit,
      newTermFees,
      otherBills,
      otherBillsNote,
      amountPaid,
      updatedAt: now,
    });
  }
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// ======================== STAFF PORTAL ROUTES ========================

function requireStaff(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (
      req.session?.role !== 'staff' ||
      !req.session.schoolId ||
      !req.session.staffRecordId
    ) {
      res.status(403).json({ error: 'Staff access required.' });
      return;
    }
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school || school.status !== 'approved') {
      if (req.token) sessions.delete(req.token);
      res.status(403).json({ error: 'This school account is not currently active.' });
      return;
    }
    const exists = getSchoolStaff(school).some((st) => st.id === req.session?.staffRecordId);
    if (!exists) {
      if (req.token) sessions.delete(req.token);
      res.status(403).json({ error: 'Staff account is no longer active.' });
      return;
    }
    next();
  });
}

function buildStaffPortalPayload(school: StoredSchool, rawStaff: StaffRecord) {
  const staff = normalizeStaff(rawStaff);
  const assignedClassSet = new Set(staff.assignedClasses);
  const students = getSchoolStudents(school)
    .map(normalizeStudent)
    .filter((s) => assignedClassSet.has(s.className))
    .sort((a, b) => a.name.localeCompare(b.name));

  const allSubjects = getSchoolSubjects(school);
  const subjects =
    staff.assignedSubjects.length > 0
      ? allSubjects.filter((sub) =>
          staff.assignedSubjects.some(
            (name) => name.toLowerCase() === sub.name.toLowerCase(),
          ),
        )
      : allSubjects;

  const scores = getSchoolScores(school).filter((sc) =>
    assignedClassSet.has(sc.className),
  );
  const validIds = new Set(students.map((s) => s.id));
  const remarks =
    staff.staffRole === 'main'
      ? getSchoolRemarks(school).filter((r) => validIds.has(r.studentRecordId))
      : [];
  const attendance =
    staff.staffRole === 'main'
      ? getSchoolAttendance(school).filter((a) => validIds.has(a.studentRecordId))
      : [];

  const isBasic9Staff = staff.assignedClasses.some(isBasic9ClassName);
  const mockStudents = isBasic9Staff
    ? students.filter((s) => isBasic9ClassName(s.className))
    : [];
  const mockStudentIds = new Set(mockStudents.map((s) => s.id));
  const mockScores = isBasic9Staff
    ? getSchoolMockScores(school).filter((sc) => mockStudentIds.has(sc.studentRecordId))
    : [];

  return {
    school: toPublicSchool(school),
    staff,
    config: getSchoolConfig(school),
    students,
    subjects,
    scores,
    remarks,
    attendance,
    isBasic9Staff,
    mockConfig: getSchoolMockConfig(school),
    mockStudents,
    mockScores,
    remarkPresets: getRemarkPresets(),
  };
}

// Public minimal school info for Staff ID login screen
app.get('/api/staff-portal/:portalToken/info', rateLimitPublicRead, (req: Request, res: Response) => {
  const portalToken = cleanText(req.params.portalToken, 100);
  const school = findSchoolByPortalToken(portalToken, 'staffPortalToken');
  if (!school || school.status !== 'approved') {
    res.status(404).json({ error: 'Invalid or expired staff portal link.' });
    return;
  }
  res.json({
    schoolName: school.name,
    schoolLogo: school.logoDataUrl,
    schoolMotto: school.motto,
  });
});

// Direct Staff login by Staff ID from the portal entry popup (no link token required)
app.post(
  '/api/staff-portal/direct-login',
  rateLimitAuth,
  (req: Request, res: Response) => {
    const staffId = cleanText(req.body?.staffId, 60);
    const schoolUsername = cleanText(req.body?.schoolUsername, 64);
    if (!staffId) {
      res.status(400).json({ error: 'Please enter your Staff ID.' });
      return;
    }

    const failKey = getFailedLoginKey(req, `staff:${staffId.toLowerCase()}`);
    const gFailKey = globalFailKey(req);
    if (isLoginLocked(failKey) || isLoginLocked(gFailKey)) {
      res.status(429).json({
        error: 'Too many failed login attempts. Please wait 10 minutes before trying again.',
      });
      return;
    }

    const needle = staffId.toLowerCase();
    const userNeedle = schoolUsername.toLowerCase();
    const matches: Array<{ school: StoredSchool; member: StaffRecord }> = [];

    for (const school of store.schools) {
      if (school.status !== 'approved') continue;
      if (userNeedle && school.username.toLowerCase() !== userNeedle) continue;
      const member = getSchoolStaff(school).find(
        (st) => (st.staffId || '').trim().toLowerCase() === needle,
      );
      if (member) {
        matches.push({ school, member });
      }
    }

    if (matches.length === 0) {
      recordFailedLogin(failKey);
      recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
      res.status(401).json({
        error: schoolUsername
          ? 'No matching Staff ID found for that school.'
          : 'Staff ID not found. Check with your school administrator.',
      });
      return;
    }

    if (matches.length > 1) {
      res.status(409).json({
        error: 'Multiple schools use this Staff ID. Please enter your school username too.',
        requireSchoolUsername: true,
      });
      return;
    }

    clearFailedLogin(failKey);
    const { school, member } = matches[0];
    const token = createSession('staff', school.id, member.id);
    res.json({
      token,
      portalToken: school.staffPortalToken ?? '',
      school: toPublicSchool(school),
      staff: normalizeStaff(member),
    });
  },
);

// Staff login via shareable link + Staff ID
app.post(
  '/api/staff-portal/:portalToken/login',
  rateLimitAuth,
  (req: Request, res: Response) => {
    const portalToken = cleanText(req.params.portalToken, 100);
    const staffId = cleanText(req.body?.staffId, 60);
    if (!staffId) {
      res.status(400).json({ error: 'Please enter your Staff ID.' });
      return;
    }
    const failKey = getFailedLoginKey(req, `sttok:${portalToken.slice(0, 12)}:${staffId.toLowerCase()}`);
    const gFailKey = globalFailKey(req);
    if (isLoginLocked(failKey) || isLoginLocked(gFailKey)) {
      res.status(429).json({
        error: 'Too many failed login attempts. Please wait 10 minutes before trying again.',
      });
      return;
    }
    const school = findSchoolByPortalToken(portalToken, 'staffPortalToken');
    if (!school) {
      recordFailedLogin(failKey);
      recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
      res.status(404).json({ error: 'Invalid or expired staff portal link.' });
      return;
    }
    if (school.status !== 'approved') {
      res.status(403).json({ error: 'This school account is not currently active.' });
      return;
    }
    const member = getSchoolStaff(school).find(
      (st) => (st.staffId || '').toLowerCase() === staffId.toLowerCase(),
    );
    if (!member) {
      recordFailedLogin(failKey);
      recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
      res.status(401).json({ error: 'Staff ID not found for this school.' });
      return;
    }
    clearFailedLogin(failKey);
    const token = createSession('staff', school.id, member.id);
    res.json({
      token,
      portalToken,
      school: toPublicSchool(school),
      staff: normalizeStaff(member),
    });
  },
);

app.get('/api/staff-portal/dashboard', requireStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  res.json(buildStaffPortalPayload(school, member));
});

app.post('/api/staff-portal/scores/sba', requireStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  if (school.sbaWithheld) {
    res.status(403).json({
      error: 'SBA score entry is currently disallowed for this school by the Super Admin.',
    });
    return;
  }
  const staff = normalizeStaff(member);
  const className = cleanText(req.body?.className, 40);
  const subjectName = cleanText(req.body?.subjectName, 100);
  if (!staff.assignedClasses.includes(className)) {
    res.status(403).json({ error: 'You are not assigned to this class.' });
    return;
  }
  if (!subjectName) {
    res.status(400).json({ error: 'Select a subject.' });
    return;
  }
  if (
    staff.assignedSubjects.length > 0 &&
    !staff.assignedSubjects.some((s) => s.toLowerCase() === subjectName.toLowerCase())
  ) {
    res.status(403).json({ error: 'You are not assigned to this subject.' });
    return;
  }
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  const mode = getSchoolConfig(school).sbaMode;
  upsertSbaEntries(school, className, subjectName, entries, mode, `${staff.name} (${staff.staffId})`);
  saveStore(store);
  res.json(buildStaffPortalPayload(school, member));
});

app.post('/api/staff-portal/scores/exams', requireStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  if (school.examsWithheld) {
    res.status(403).json({
      error: 'Exams score entry is currently disallowed for this school by the Super Admin.',
    });
    return;
  }
  const staff = normalizeStaff(member);
  const className = cleanText(req.body?.className, 40);
  const subjectName = cleanText(req.body?.subjectName, 100);
  if (!staff.assignedClasses.includes(className)) {
    res.status(403).json({ error: 'You are not assigned to this class.' });
    return;
  }
  if (!subjectName) {
    res.status(400).json({ error: 'Select a subject.' });
    return;
  }
  if (
    staff.assignedSubjects.length > 0 &&
    !staff.assignedSubjects.some((s) => s.toLowerCase() === subjectName.toLowerCase())
  ) {
    res.status(403).json({ error: 'You are not assigned to this subject.' });
    return;
  }
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  upsertExamEntries(school, className, subjectName, entries, `${staff.name} (${staff.staffId})`);
  saveStore(store);
  res.json(buildStaffPortalPayload(school, member));
});

app.post('/api/staff-portal/remarks', requireStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  const staff = normalizeStaff(member);
  if (staff.staffRole !== 'main') {
    res.status(403).json({
      error: 'Only Main Class Teachers can enter attitude, conduct, interest, and remarks.',
    });
    return;
  }

  const assignedClassSet = new Set(staff.assignedClasses);
  const validStudentIds = new Set(
    getSchoolStudents(school)
      .filter((s) => assignedClassSet.has(s.className))
      .map((s) => s.id),
  );
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (!Array.isArray(school.remarks)) school.remarks = [];
  const now = new Date().toISOString();

  for (const entry of entries) {
    if (!entry || !validStudentIds.has(entry.studentRecordId)) continue;
    const existing = school.remarks.find(
      (r) => r.studentRecordId === entry.studentRecordId,
    );
    const attitude = cleanText(entry.attitude, 120);
    const conduct = cleanText(entry.conduct, 120);
    const interest = cleanText(entry.interest, 120);
    const teacherRemarks = cleanText(entry.teacherRemarks, 300);
    if (existing) {
      existing.attitude = attitude;
      existing.conduct = conduct;
      existing.interest = interest;
      existing.teacherRemarks = teacherRemarks;
      existing.updatedAt = now;
    } else {
      school.remarks.push({
        studentRecordId: entry.studentRecordId,
        attitude,
        conduct,
        interest,
        teacherRemarks,
        updatedAt: now,
      });
    }
  }
  saveStore(store);
  res.json(buildStaffPortalPayload(school, member));
});

// Staff Portal: Main Class Teacher attendance entry (daily, weekly, or termly)
app.post('/api/staff-portal/attendance', requireStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  const staff = normalizeStaff(member);
  if (staff.staffRole !== 'main') {
    res.status(403).json({
      error: 'Only Main Class Teachers can enter attendance.',
    });
    return;
  }

  const modeRaw = req.body?.mode;
  const mode: AttendanceMode =
    modeRaw === 'daily' || modeRaw === 'weekly' || modeRaw === 'termly'
      ? modeRaw
      : 'termly';

  const dateKey = cleanText(req.body?.date, 20);
  if (mode === 'daily' && !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    res.status(400).json({ error: 'Please select a valid date (YYYY-MM-DD).' });
    return;
  }

  const weekKey = cleanText(req.body?.week, 24);
  if (mode === 'weekly' && (!/^[A-Za-z0-9_-]{1,24}$/.test(weekKey) || !isSafeObjectKey(weekKey))) {
    res.status(400).json({ error: 'Please select a valid week.' });
    return;
  }

  const assignedClassSet = new Set(staff.assignedClasses);
  const studentsById = new Map(
    getSchoolStudents(school)
      .filter((s) => assignedClassSet.has(s.className))
      .map((s) => [s.id, s]),
  );

  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (!Array.isArray(school.attendance)) school.attendance = [];
  const now = new Date().toISOString();

  for (const entry of entries) {
    if (!entry || typeof entry.studentRecordId !== 'string') continue;
    const student = studentsById.get(entry.studentRecordId);
    if (!student) continue;

    let record = school.attendance.find((a) => a.studentRecordId === student.id);
    if (!record) {
      record = {
        studentRecordId: student.id,
        className: student.className,
        mode,
        presentCount: 0,
        updatedAt: now,
        updatedBy: staff.name,
      };
      school.attendance.push(record);
    }

    record.className = student.className;
    record.mode = mode;
    record.updatedAt = now;
    record.updatedBy = staff.name;

    if (mode === 'daily') {
      const daily: Record<string, boolean> = { ...(record.dailyRecords ?? {}) };
      if (isSafeObjectKey(dateKey) && (Object.keys(daily).length < 300 || dateKey in daily)) {
        daily[dateKey] = Boolean(entry.present);
      }
      record.dailyRecords = daily;
      record.presentCount = Math.min(300, Object.values(daily).filter(Boolean).length);
    } else if (mode === 'weekly') {
      const weekly: Record<string, number> = { ...(record.weeklyCounts ?? {}) };
      if (isSafeObjectKey(weekKey) && (Object.keys(weekly).length < 40 || weekKey in weekly)) {
        weekly[weekKey] = Math.round(clampNum(entry.daysPresent ?? 0, 0, 7));
      }
      record.weeklyCounts = weekly;
      record.presentCount = Math.min(
        300,
        Object.values(weekly).reduce((sum, n) => sum + n, 0),
      );
    } else {
      record.presentCount = Math.round(clampNum(entry.presentCount ?? 0, 0, 300));
    }
  }

  saveStore(store);
  res.json(buildStaffPortalPayload(school, member));
});

// Staff Portal: Basic 9 Mock Analyzer scores upload (no SBA, exact mark 0-100 -> BECE 1-9)
app.post('/api/staff-portal/mock/scores', requireStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  if (school.mockWithheld) {
    res.status(403).json({ error: getMockWithheldMessage(school) });
    return;
  }
  const staff = normalizeStaff(member);
  if (!staff.assignedClasses.some(isBasic9ClassName)) {
    res.status(403).json({ error: 'Mock Analyzer is only available to Basic 9 staff.' });
    return;
  }
  const subjectName = cleanText(req.body?.subjectName, 100);
  if (!subjectName) {
    res.status(400).json({ error: 'Select a subject.' });
    return;
  }
  const assignedClassSet = new Set(staff.assignedClasses);
  const allowedIds = new Set(
    getSchoolStudents(school)
      .filter((s) => assignedClassSet.has(s.className) && isBasic9ClassName(s.className))
      .map((s) => s.id),
  );
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  upsertMockScoreEntries(school, subjectName, entries, allowedIds, `${staff.name} (${staff.staffId})`);
  saveStore(store);
  res.json(buildStaffPortalPayload(school, member));
});

// ======================== MOCK ANALYZER ROUTES (BASIC 9 BECE) ========================

// School Admin: Configure Mock title, core/elective subjects, and BECE grading (1-9)
app.patch('/api/school/mock/config', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  if (school.mockWithheld) {
    res.status(403).json({ error: getMockWithheldMessage(school) });
    return;
  }
  const current = getSchoolMockConfig(school);
  const title = cleanText(req.body?.title, 120) || current.title;

  let subjects = current.subjects;
  if (Array.isArray(req.body?.subjects) && req.body.subjects.length > 0) {
    const seen = new Set<string>();
    const cleaned: MockSubject[] = [];
    for (const item of req.body.subjects) {
      const name = cleanText(item?.name, 80);
      const category: 'core' | 'elective' = item?.category === 'core' ? 'core' : 'elective';
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        cleaned.push({ name, category });
      }
    }
    if (cleaned.length > 0) subjects = cleaned;
  }

  let grading = current.grading;
  if (Array.isArray(req.body?.grading) && req.body.grading.length > 0) {
    const cleanedBands: MockGradeBand[] = [];
    for (const b of req.body.grading) {
      const minScore = Math.round(clampNum(b?.minScore ?? 0, 0, 100));
      const maxScore = Math.round(clampNum(b?.maxScore ?? 100, 0, 100));
      const grade = Math.round(clampNum(b?.grade ?? 9, 1, 9));
      const remark = cleanText(b?.remark, 60) || '—';
      cleanedBands.push({ minScore, maxScore, grade, remark });
    }
    if (cleanedBands.length > 0) grading = cleanedBands;
  }

  school.mockConfig = { title, subjects, grading };

  // Re-grade all existing mock scores immediately using the updated BECE grading scale
  if (Array.isArray(school.mockScores)) {
    for (const sc of school.mockScores) {
      const graded = computeBeceGrade(sc.mark, grading);
      sc.grade = graded.grade;
      sc.remark = graded.remark;
    }
  }

  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// School Admin: Generate or regenerate dedicated Mock Portal URL token
app.post(
  '/api/school/mock/portal/generate',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    if (school.mockWithheld) {
      res.status(403).json({ error: getMockWithheldMessage(school) });
      return;
    }
    const regenerate = Boolean(req.body?.regenerate);
    if (!school.mockPortalToken || regenerate) {
      school.mockPortalToken = crypto.randomBytes(16).toString('hex');
      if (regenerate) {
        for (const [tok, sess] of sessions.entries()) {
          if (sess.role === 'mock-staff' && sess.schoolId === school.id) {
            sessions.delete(tok);
          }
        }
      }
      saveStore(store);
    }
    res.json(buildSchoolDashboard(school));
  },
);

// School Admin: Save exact Basic 9 mock marks (no SBA, 0-100 -> BECE 1-9)
app.post('/api/school/mock/scores', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  if (school.mockWithheld) {
    res.status(403).json({ error: getMockWithheldMessage(school) });
    return;
  }
  const subjectName = cleanText(req.body?.subjectName, 100);
  if (!subjectName) {
    res.status(400).json({ error: 'Select a subject.' });
    return;
  }
  const allowedIds = new Set(
    getSchoolStudents(school)
      .filter((s) => isBasic9ClassName(s.className))
      .map((s) => s.id),
  );
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  upsertMockScoreEntries(school, subjectName, entries, allowedIds, 'Admin');
  saveStore(store);
  res.json(buildSchoolDashboard(school));
});

// Dedicated Mock Portal auth helper (strictly Basic 9 staff)
function requireMockStaff(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (
      req.session?.role !== 'mock-staff' ||
      !req.session.schoolId ||
      !req.session.staffRecordId
    ) {
      res.status(403).json({ error: 'Basic 9 Mock portal access required.' });
      return;
    }
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school || school.status !== 'approved') {
      if (req.token) sessions.delete(req.token);
      res.status(403).json({ error: 'This school account is not currently active.' });
      return;
    }
    const member = getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId);
    if (!member || !normalizeStaff(member).assignedClasses.some(isBasic9ClassName)) {
      if (req.token) sessions.delete(req.token);
      res.status(403).json({ error: 'Mock Analyzer access is no longer active for this staff account.' });
      return;
    }
    next();
  });
}

function buildMockPortalPayload(school: StoredSchool, rawStaff: StaffRecord) {
  const staff = normalizeStaff(rawStaff);
  const assignedClassSet = new Set(staff.assignedClasses);
  const students = getSchoolStudents(school)
    .map(normalizeStudent)
    .filter((s) => assignedClassSet.has(s.className) && isBasic9ClassName(s.className))
    .sort((a, b) => a.name.localeCompare(b.name));
  const studentIds = new Set(students.map((s) => s.id));
  const mockScores = getSchoolMockScores(school).filter((sc) =>
    studentIds.has(sc.studentRecordId),
  );

  return {
    school: toPublicSchool(school),
    staff,
    mockConfig: getSchoolMockConfig(school),
    students,
    mockScores,
  };
}

app.get('/api/mock-portal/:portalToken/info', rateLimitPublicRead, (req: Request, res: Response) => {
  const portalToken = cleanText(req.params.portalToken, 100);
  const school = findSchoolByPortalToken(portalToken, 'mockPortalToken');
  if (!school || school.status !== 'approved') {
    res.status(404).json({ error: 'Invalid or expired mock portal link.' });
    return;
  }
  const mockCfg = getSchoolMockConfig(school);
  res.json({
    schoolName: school.name,
    schoolLogo: school.logoDataUrl,
    schoolMotto: school.motto,
    mockTitle: mockCfg.title,
    mockWithheld: Boolean(school.mockWithheld),
    mockWithheldReason: school.mockWithheldReason || '',
  });
});

app.post(
  '/api/mock-portal/:portalToken/login',
  rateLimitAuth,
  (req: Request, res: Response) => {
    const portalToken = cleanText(req.params.portalToken, 100);
    const staffId = cleanText(req.body?.staffId, 60);
    if (!staffId) {
      res.status(400).json({ error: 'Please enter your Staff ID.' });
      return;
    }
    const failKey = getFailedLoginKey(req, `mocktok:${portalToken.slice(0, 12)}:${staffId.toLowerCase()}`);
    const gFailKey = globalFailKey(req);
    if (isLoginLocked(failKey) || isLoginLocked(gFailKey)) {
      res.status(429).json({
        error: 'Too many failed login attempts. Please wait 10 minutes before trying again.',
      });
      return;
    }
    const school = findSchoolByPortalToken(portalToken, 'mockPortalToken');
    if (!school) {
      recordFailedLogin(failKey);
      recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
      res.status(404).json({ error: 'Invalid or expired mock portal link.' });
      return;
    }
    if (school.status !== 'approved') {
      res.status(403).json({ error: 'This school account is not currently active.' });
      return;
    }
    if (school.mockWithheld) {
      res.status(403).json({ error: getMockWithheldMessage(school) });
      return;
    }
    const member = getSchoolStaff(school).find(
      (st) => (st.staffId || '').toLowerCase() === staffId.toLowerCase(),
    );
    if (!member) {
      recordFailedLogin(failKey);
      recordFailedLogin(gFailKey, MAX_GLOBAL_FAILED_LOGINS);
      res.status(401).json({ error: 'Staff ID not found for this school.' });
      return;
    }
    const normalized = normalizeStaff(member);
    if (!normalized.assignedClasses.some(isBasic9ClassName)) {
      res.status(403).json({
        error: 'Mock Analyzer is only for staff assigned to Basic 9 classes.',
      });
      return;
    }
    clearFailedLogin(failKey);
    const token = createSession('mock-staff', school.id, member.id);
    res.json({
      token,
      portalToken,
      school: toPublicSchool(school),
      staff: normalized,
    });
  },
);

app.get('/api/mock-portal/dashboard', requireMockStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  if (school.mockWithheld) {
    res.status(403).json({ error: getMockWithheldMessage(school) });
    return;
  }
  res.json(buildMockPortalPayload(school, member));
});

app.post('/api/mock-portal/scores', requireMockStaff, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  const member = school
    ? getSchoolStaff(school).find((st) => st.id === req.session?.staffRecordId)
    : undefined;
  if (!school || !member) {
    res.status(404).json({ error: 'Staff account not found.' });
    return;
  }
  if (school.mockWithheld) {
    res.status(403).json({ error: getMockWithheldMessage(school) });
    return;
  }
  const staff = normalizeStaff(member);
  const subjectName = cleanText(req.body?.subjectName, 100);
  if (!subjectName) {
    res.status(400).json({ error: 'Select a subject.' });
    return;
  }
  const assignedClassSet = new Set(staff.assignedClasses);
  const allowedIds = new Set(
    getSchoolStudents(school)
      .filter((s) => assignedClassSet.has(s.className) && isBasic9ClassName(s.className))
      .map((s) => s.id),
  );
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  upsertMockScoreEntries(school, subjectName, entries, allowedIds, `${staff.name} (${staff.staffId})`);
  saveStore(store);
  res.json(buildMockPortalPayload(school, member));
});

// Touch getDivisionForClassName so TypeScript doesn't flag unused
void getDivisionForClassName;

// Super Admin: live aggregate analytics overview
app.get('/api/admin/overview', requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
  const schools = [...store.schools].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let totalStudents = 0;
  let totalBoys = 0;
  let totalGirls = 0;
  let totalStaff = 0;
  const locationMap = new Map<string, number>();

  const schoolRows = schools.map((school) => {
    const students = getSchoolStudents(school);
    const staff = getSchoolStaff(school);
    const boys = students.filter((s) => s.gender === 'Boy').length;
    const girls = students.filter((s) => s.gender === 'Girl').length;

    totalStudents += students.length;
    totalBoys += boys;
    totalGirls += girls;
    totalStaff += staff.length;

    const districtLabel = (school.district?.trim() || school.location || 'Unspecified').trim();
    locationMap.set(districtLabel, (locationMap.get(districtLabel) ?? 0) + 1);

    const cfg = getSchoolConfig(school);
    const schoolScores = getSchoolScores(school);
    const scoresByTerm: Record<string, number> = {
      'Term 1': 0,
      'Term 2': 0,
      'Term 3': 0,
    };
    for (const sc of schoolScores) {
      const label = (sc.term || cfg.term || 'Term 1').trim();
      scoresByTerm[label] = (scoresByTerm[label] ?? 0) + 1;
    }

    return {
      id: school.id,
      name: school.name,
      username: school.username,
      location: school.location,
      district: districtLabel,
      schoolType: getSchoolType(school),
      status: school.status,
      reportsWithheld: Boolean(school.reportsWithheld),
      passportBlocked: Boolean(school.passportBlocked),
      passportPhotosCount: students.filter((s) => Boolean(s.photoDataUrl)).length,
      sbaWithheld: Boolean(school.sbaWithheld),
      examsWithheld: Boolean(school.examsWithheld),
      mockWithheld: Boolean(school.mockWithheld),
      mockWithheldReason: school.mockWithheldReason || '',
      phone: school.phone,
      logoDataUrl: school.logoDataUrl,
      students: students.length,
      boys,
      girls,
      staff: staff.length,
      currentTerm: cfg.term,
      academicYear: cfg.academicYear,
      scoresCount: schoolScores.length,
      scoresByTerm,
      mockScoresCount: getSchoolMockScores(school).length,
    };
  });

  const schoolsByLocation = [...locationMap.entries()]
    .map(([location, count]) => ({ location, count }))
    .sort((a, b) => b.count - a.count);

  const studentsPerSchool = schoolRows.map((row) => ({
    id: row.id,
    name: row.name,
    students: row.students,
    boys: row.boys,
    girls: row.girls,
  }));

  res.json({
    totals: {
      totalSchools: schools.length,
      totalStudents,
      totalBoys,
      totalGirls,
      totalStaff,
    },
    studentsPerSchool,
    schoolsByLocation,
    schools: schoolRows,
  });
});

// Super Admin: inspect any school's live profile dashboard
app.get(
  '/api/admin/schools/:id/dashboard',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const school = store.schools.find((s) => s.id === id);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    res.json(buildSchoolDashboard(school));
  },
);

// Super Admin: delete a school
app.delete(
  '/api/admin/schools/:id',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const index = store.schools.findIndex((s) => s.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    store.schools.splice(index, 1);
    const removedJobs = store.jobs.filter((j) => j.schoolId === id);
    const removedJobIds = new Set(removedJobs.map((j) => j.id));
    for (const appRec of store.jobApplications) {
      if (appRec.schoolId === id || removedJobIds.has(appRec.jobId)) {
        deleteCvFile(appRec.cvStoredFile);
      }
    }
    store.jobs = store.jobs.filter((j) => j.schoolId !== id);
    store.jobApplications = store.jobApplications.filter(
      (a) => a.schoolId !== id && !removedJobIds.has(a.jobId),
    );
    saveStore(store);

    for (const [tok, sess] of sessions.entries()) {
      if (sess.role !== 'superadmin' && sess.schoolId === id) {
        sessions.delete(tok);
      }
    }

    res.json({ ok: true });
  },
);

// ============================================================================
// JOB VACANCY MODULE (Public Board + School Admin + Super Admin + OG Previews)
// ============================================================================

const CVS_DIR = path.resolve(DATA_DIR, 'cvs');
const MAX_CV_BYTES = 2 * 1024 * 1024;
const ALLOWED_PDF_PREFIX_RE = /^data:application\/pdf;base64,([A-Za-z0-9+/=\s]+)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const applyRateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimitApply(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = applyRateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    applyRateBuckets.set(key, { count: 1, resetAt: now + 1000 * 60 * 10 });
    next();
    return;
  }
  if (entry.count >= 20) {
    res.status(429).json({
      error: 'Too many applications submitted from this network. Please wait a few minutes and try again.',
    });
    return;
  }
  entry.count += 1;
  next();
}

function slugifyText(input: string, maxLen = 60): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '') || 'item';
}

function getSchoolSlug(school: StoredSchool): string {
  const base = slugifyText(school.name, 48);
  const colliding = store.schools.some(
    (s) => s.id !== school.id && slugifyText(s.name, 48) === base,
  );
  return colliding ? `${base}-${school.id.slice(0, 6)}` : base;
}

function findSchoolBySlug(slug: string): StoredSchool | undefined {
  const normalized = slugifyText(slug, 64);
  return store.schools.find(
    (s) => s.status === 'approved' && getSchoolSlug(s) === normalized,
  );
}

function generateUniqueJobSlug(school: StoredSchool, title: string, excludeJobId?: string): string {
  const schoolPart = slugifyText(school.name, 48);
  const titlePart = slugifyText(title, 48);
  const base = `${schoolPart}-${titlePart}`;
  let candidate = base;
  let counter = 2;
  while (
    store.jobs.some((j) => j.id !== excludeJobId && j.jobSlug === candidate)
  ) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function isJobExpired(deadline: string): boolean {
  if (!DATE_RE.test(deadline)) return false;
  const today = new Date().toISOString().slice(0, 10);
  return today > deadline;
}

function normalizePhoneForMatch(phone: string): string {
  const digits = normalizePhone(phone);
  // Treat GH local 024xxxxxxx and international 23324xxxxxxx consistently for duplicate check
  if (digits.startsWith('233') && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

function isValidApplicantPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return digits.length >= 9 && digits.length <= 15;
}

function sanitizePdfDisplayName(name: string): string {
  const cleaned = path.basename(name || 'cv.pdf').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned || 'cv'}.pdf`;
}

function validateAndDecodePdf(
  rawDataUrl: unknown,
  rawFileName: unknown,
): { ok: boolean; buffer: Buffer | null; fileName: string; error?: string } {
  if (rawDataUrl === undefined || rawDataUrl === null || rawDataUrl === '') {
    return { ok: true, buffer: null, fileName: '' };
  }
  if (typeof rawDataUrl !== 'string') {
    return { ok: false, buffer: null, fileName: '', error: 'Invalid CV file format.' };
  }
  const match = ALLOWED_PDF_PREFIX_RE.exec(rawDataUrl);
  if (!match) {
    return { ok: false, buffer: null, fileName: '', error: 'CV must be uploaded as a PDF file only.' };
  }
  const b64 = match[1].replace(/\s+/g, '');
  const buffer = Buffer.from(b64, 'base64');
  if (buffer.length === 0) {
    return { ok: false, buffer: null, fileName: '', error: 'Uploaded PDF file is empty.' };
  }
  if (buffer.length > MAX_CV_BYTES) {
    return { ok: false, buffer: null, fileName: '', error: 'CV PDF must be 2 MB or smaller.' };
  }
  if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    return { ok: false, buffer: null, fileName: '', error: 'Uploaded file is not a valid PDF document.' };
  }
  return {
    ok: true,
    buffer,
    fileName: sanitizePdfDisplayName(typeof rawFileName === 'string' ? rawFileName : 'cv.pdf'),
  };
}

function safeCvPath(storedFile: string | null): string | null {
  if (!storedFile) return null;
  const base = path.basename(storedFile);
  if (!/^[a-f0-9-]{36}\.pdf$/i.test(base)) return null;
  const resolved = path.resolve(CVS_DIR, base);
  if (!resolved.startsWith(CVS_DIR + path.sep)) return null;
  return resolved;
}

function saveCvBuffer(buffer: Buffer): string {
  fs.mkdirSync(CVS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.pdf`;
  const target = safeCvPath(filename);
  if (!target) throw new Error('Invalid CV target path.');
  fs.writeFileSync(target, buffer, { mode: 0o600 });
  return filename;
}

function deleteCvFile(storedFile: string | null): void {
  const target = safeCvPath(storedFile);
  if (!target) return;
  try {
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch {
    // Ignore unlink failure
  }
}

function parseSalaryValue(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(1_000_000, Math.round(n));
}

function getJobCounts() {
  return {
    pendingJobs: store.jobs.filter((j) => j.status === 'pending').length,
    newApplications: store.jobApplications.filter((a) => a.status === 'new').length,
  };
}

function toJobRecord(job: StoredJob, role: 'school' | 'superadmin') {
  const school = store.schools.find((s) => s.id === job.schoolId);
  const apps = store.jobApplications.filter((a) => a.jobId === job.id);
  const forwarded = apps.filter((a) => a.forwardedAt !== null);
  const newCount = apps.filter((a) => a.status === 'new').length;
  return {
    id: job.id,
    schoolId: job.schoolId,
    schoolName: school?.name || 'School',
    schoolSlug: school ? getSchoolSlug(school) : job.schoolSlug,
    schoolLogoDataUrl: school?.logoDataUrl || null,
    jobSlug: job.jobSlug,
    title: job.title,
    staffType: job.staffType,
    subjectOrClass: job.subjectOrClass,
    qualification: job.qualification,
    experience: job.experience,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    hideSalary: job.hideSalary,
    location: job.location,
    deadline: job.deadline,
    description: job.description,
    requirements: job.requirements,
    status: job.status,
    rejectionReason: job.rejectionReason || '',
    isExpired: isJobExpired(job.deadline),
    applicationsCount: role === 'superadmin' ? apps.length : forwarded.length,
    forwardedCount: forwarded.length,
    ...(role === 'superadmin' ? { newApplicationsCount: newCount } : {}),
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    approvedAt: job.approvedAt,
  };
}

// Public projection: strictly strips school phone, email, headteacher, tokens, and hidden salary
function toPublicJobRecord(job: StoredJob) {
  const school = store.schools.find((s) => s.id === job.schoolId);
  const expired = isJobExpired(job.deadline);
  const closed = job.status === 'closed' || expired;
  return {
    id: job.id,
    schoolSlug: school ? getSchoolSlug(school) : job.schoolSlug,
    schoolName: school?.name || 'School',
    schoolLogoDataUrl: school?.logoDataUrl || null,
    jobSlug: job.jobSlug,
    title: job.title,
    staffType: job.staffType,
    subjectOrClass: job.subjectOrClass,
    qualification: job.qualification,
    experience: job.experience,
    salaryMin: job.hideSalary ? null : job.salaryMin,
    salaryMax: job.hideSalary ? null : job.salaryMax,
    hideSalary: job.hideSalary,
    location: job.location,
    deadline: job.deadline,
    description: job.description,
    requirements: job.requirements,
    status: closed ? ('closed' as const) : ('approved' as const),
    isExpired: expired,
    isClosed: closed,
    createdAt: job.createdAt,
  };
}

function toPublicSchoolJobsInfo(school: StoredSchool) {
  return {
    schoolName: school.name,
    schoolSlug: getSchoolSlug(school),
    schoolLogoDataUrl: school.logoDataUrl || null,
    schoolMotto: school.motto || '',
    location: school.location || '',
    schoolType: getSchoolType(school),
  };
}

function toJobApplicationRecord(appRec: StoredJobApplication) {
  const job = store.jobs.find((j) => j.id === appRec.jobId);
  const school = store.schools.find((s) => s.id === appRec.schoolId);
  return {
    id: appRec.id,
    jobId: appRec.jobId,
    jobSlug: job?.jobSlug || '',
    jobTitle: job?.title || 'Job Post',
    schoolId: appRec.schoolId,
    schoolName: school?.name || 'School',
    schoolSlug: school ? getSchoolSlug(school) : '',
    fullName: appRec.fullName,
    phone: appRec.phone,
    whatsapp: appRec.whatsapp,
    email: appRec.email,
    gender: appRec.gender,
    location: appRec.location,
    specialization: appRec.specialization,
    highestQualification: appRec.highestQualification,
    yearsExperience: appRec.yearsExperience,
    currentSchool: appRec.currentSchool,
    hasCv: Boolean(appRec.cvStoredFile),
    cvFileName: appRec.cvFileName,
    cvSizeBytes: appRec.cvSizeBytes,
    coverNote: appRec.coverNote,
    status: appRec.status,
    interviewDate: appRec.interviewDate || null,
    forwardedAt: appRec.forwardedAt,
    createdAt: appRec.createdAt,
    updatedAt: appRec.updatedAt,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getRequestOrigin(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const proto = protoHeader === 'http' ? 'http' : 'https';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function validateJobBody(body: Record<string, unknown>) {
  const title = cleanText(body?.title, 140);
  const staffType: JobStaffType = body?.staffType === 'Non-Teaching' ? 'Non-Teaching' : 'Teaching';
  const subjectOrClass = staffType === 'Teaching' ? cleanText(body?.subjectOrClass, 120) : '';
  const qualification = cleanText(body?.qualification, 180);
  const experience = cleanText(body?.experience, 100);
  const hideSalary = Boolean(body?.hideSalary);
  const salaryMin = parseSalaryValue(body?.salaryMin);
  const salaryMax = parseSalaryValue(body?.salaryMax);
  const location = cleanText(body?.location, 140);
  const deadline = cleanText(body?.deadline, 20);
  const description = cleanText(body?.description, 4000);
  const requirements = cleanText(body?.requirements, 3000);

  if (!title) return { ok: false as const, error: 'Enter a job title.' };
  if (staffType === 'Teaching' && !subjectOrClass) {
    return { ok: false as const, error: 'Enter the subject or class for a teaching vacancy.' };
  }
  if (!qualification) return { ok: false as const, error: 'Enter the required qualification.' };
  if (!experience) return { ok: false as const, error: 'Enter the required experience.' };
  if (!location) return { ok: false as const, error: 'Enter the job location.' };
  if (!DATE_RE.test(deadline)) return { ok: false as const, error: 'Select a valid application deadline date.' };
  if (!description) return { ok: false as const, error: 'Enter the job description.' };
  if (!requirements) return { ok: false as const, error: 'Enter the job requirements.' };
  if (!hideSalary && salaryMin !== null && salaryMax !== null && salaryMax < salaryMin) {
    return { ok: false as const, error: 'Maximum salary cannot be lower than minimum salary.' };
  }

  return {
    ok: true as const,
    data: {
      title,
      staffType,
      subjectOrClass,
      qualification,
      experience,
      salaryMin,
      salaryMax,
      hideSalary,
      location,
      deadline,
      description,
      requirements,
    },
  };
}

// ---------- PUBLIC JOB ROUTES (NO ACCOUNT REQUIRED) ----------

app.get('/api/public/jobs', rateLimitPublicRead, (req: Request, res: Response) => {
  const q = cleanText(req.query.q, 100).toLowerCase();
  const locationFilter = cleanText(req.query.location, 100).toLowerCase();
  const subjectFilter = cleanText(req.query.subject, 100).toLowerCase();
  const staffTypeFilter = cleanText(req.query.staffType, 30);

  const visibleJobs = store.jobs.filter((job) => {
    if (job.status !== 'approved') return false;
    const school = store.schools.find((s) => s.id === job.schoolId);
    return Boolean(school && school.status === 'approved');
  });

  const locationsSet = new Set<string>();
  const subjectsSet = new Set<string>();
  for (const job of visibleJobs) {
    if (job.location) locationsSet.add(job.location);
    if (job.subjectOrClass) subjectsSet.add(job.subjectOrClass);
  }

  const filtered = visibleJobs
    .filter((job) => {
      if (staffTypeFilter && (staffTypeFilter === 'Teaching' || staffTypeFilter === 'Non-Teaching')) {
        if (job.staffType !== staffTypeFilter) return false;
      }
      if (locationFilter && !job.location.toLowerCase().includes(locationFilter)) return false;
      if (subjectFilter && !job.subjectOrClass.toLowerCase().includes(subjectFilter)) return false;
      if (q) {
        const school = store.schools.find((s) => s.id === job.schoolId);
        const hay = [
          job.title,
          school?.name || '',
          job.location,
          job.subjectOrClass,
          job.qualification,
          job.staffType,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map(toPublicJobRecord)
    .sort((a, b) => {
      if (a.isClosed !== b.isClosed) return a.isClosed ? 1 : -1;
      return b.createdAt.localeCompare(a.createdAt);
    });

  res.json({
    jobs: filtered,
    filters: {
      locations: [...locationsSet].sort((a, b) => a.localeCompare(b)),
      subjects: [...subjectsSet].sort((a, b) => a.localeCompare(b)),
    },
  });
});

app.get('/api/public/schools/:schoolSlug/jobs', rateLimitPublicRead, (req: Request, res: Response) => {
  const school = findSchoolBySlug(String(req.params.schoolSlug || ''));
  if (!school) {
    res.status(404).json({ error: 'School job page not found.' });
    return;
  }
  const jobs = store.jobs
    .filter((j) => j.schoolId === school.id && j.status === 'approved')
    .map(toPublicJobRecord)
    .sort((a, b) => {
      if (a.isClosed !== b.isClosed) return a.isClosed ? 1 : -1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  res.json({
    school: toPublicSchoolJobsInfo(school),
    jobs,
  });
});

// Serves school logo as a real HTTPS image URL for WhatsApp/Open Graph previews
app.get('/api/public/schools/:schoolSlug/og-image', rateLimitPublicRead, (req: Request, res: Response) => {
  const school = findSchoolBySlug(String(req.params.schoolSlug || ''));
  if (school?.logoDataUrl) {
    const match = ALLOWED_LOGO_PREFIX_RE.exec(school.logoDataUrl);
    if (match) {
      const mime = `image/${match[1]}`;
      const buf = Buffer.from(match[2], 'base64');
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
      return;
    }
  }
  const distFallback = path.resolve(appDir, 'dist/assets/aistudio/IMG-20261225-WA8463_89a3192e.jpg');
  const publicFallback = path.resolve(appDir, 'public/assets/aistudio/IMG-20261225-WA8463_89a3192e.jpg');
  const fallback = fs.existsSync(distFallback) ? distFallback : publicFallback;
  if (fs.existsSync(fallback)) {
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(fallback);
    return;
  }
  res.status(404).end();
});

app.get('/api/public/jobs/:jobSlug', rateLimitPublicRead, (req: Request, res: Response) => {
  const slug = cleanText(req.params.jobSlug, 140).toLowerCase();
  const job = store.jobs.find(
    (j) => j.jobSlug.toLowerCase() === slug && (j.status === 'approved' || j.status === 'closed'),
  );
  if (!job) {
    res.status(404).json({ error: 'Job vacancy not found or not yet published.' });
    return;
  }
  const school = store.schools.find((s) => s.id === job.schoolId);
  if (!school || school.status !== 'approved') {
    res.status(404).json({ error: 'Job vacancy not found.' });
    return;
  }
  res.json({
    job: toPublicJobRecord(job),
    school: toPublicSchoolJobsInfo(school),
  });
});

app.post('/api/public/jobs/:jobSlug/apply', rateLimitApply, (req: Request, res: Response) => {
  const slug = cleanText(req.params.jobSlug, 140).toLowerCase();
  const job = store.jobs.find((j) => j.jobSlug.toLowerCase() === slug);
  if (!job || job.status !== 'approved') {
    res.status(404).json({ error: 'This job vacancy is not accepting applications.' });
    return;
  }
  const school = store.schools.find((s) => s.id === job.schoolId);
  if (!school || school.status !== 'approved') {
    res.status(404).json({ error: 'This job vacancy is not accepting applications.' });
    return;
  }
  if (isJobExpired(job.deadline)) {
    res.status(409).json({ error: 'This job vacancy has closed (application deadline has passed).' });
    return;
  }

  const fullName = cleanText(req.body?.fullName, 140);
  const phone = cleanText(req.body?.phone, 40);
  const whatsapp = cleanText(req.body?.whatsapp, 40);
  const email = cleanText(req.body?.email, 160).toLowerCase();
  const gender: 'Male' | 'Female' = req.body?.gender === 'Female' ? 'Female' : 'Male';
  const location = cleanText(req.body?.location, 140);
  const specialization = cleanText(req.body?.specialization, 140);
  const highestQualification = cleanText(req.body?.highestQualification, 140);
  const yearsExperience = cleanText(req.body?.yearsExperience, 60);
  const currentSchool = cleanText(req.body?.currentSchool, 140);
  const coverNote = cleanText(req.body?.coverNote, 2500);

  if (
    !fullName ||
    !phone ||
    !whatsapp ||
    !location ||
    !specialization ||
    !highestQualification ||
    !yearsExperience
  ) {
    res.status(400).json({ error: 'Please fill in all required fields.' });
    return;
  }
  if (!isValidApplicantPhone(phone)) {
    res.status(400).json({ error: 'Please enter a valid phone number (9 to 15 digits).' });
    return;
  }
  if (!isValidApplicantPhone(whatsapp)) {
    res.status(400).json({ error: 'Please enter a valid WhatsApp number (9 to 15 digits).' });
    return;
  }
  if (email && !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' });
    return;
  }

  const phoneNormalized = normalizePhoneForMatch(phone);
  const duplicate = store.jobApplications.some(
    (a) => a.jobId === job.id && a.phoneNormalized === phoneNormalized,
  );
  if (duplicate) {
    res.status(409).json({
      error: 'An application with this phone number has already been submitted for this job.',
    });
    return;
  }

  const pdfResult = validateAndDecodePdf(req.body?.cvDataUrl, req.body?.cvFileName);
  if (!pdfResult.ok) {
    res.status(400).json({ error: pdfResult.error });
    return;
  }

  let cvStoredFile: string | null = null;
  let cvSizeBytes = 0;
  if (pdfResult.buffer) {
    cvStoredFile = saveCvBuffer(pdfResult.buffer);
    cvSizeBytes = pdfResult.buffer.length;
  }

  const now = new Date().toISOString();
  store.jobApplications.push({
    id: crypto.randomUUID(),
    jobId: job.id,
    schoolId: school.id,
    fullName,
    phone,
    phoneNormalized,
    whatsapp,
    email,
    gender,
    location,
    specialization,
    highestQualification,
    yearsExperience,
    currentSchool,
    cvStoredFile,
    cvFileName: pdfResult.fileName,
    cvSizeBytes,
    coverNote,
    status: 'new',
    interviewDate: null,
    forwardedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  saveStore(store);

  res.status(201).json({
    ok: true,
    message: 'Application submitted successfully. The school will contact you if shortlisted.',
  });
});

// ---------- SCHOOL ADMIN JOB ROUTES ----------

app.get('/api/school/jobs', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const jobs = store.jobs
    .filter((j) => j.schoolId === school.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((j) => toJobRecord(j, 'school'));
  res.json({
    schoolSlug: getSchoolSlug(school),
    jobs,
  });
});

app.post('/api/school/jobs', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const parsed = validateJobBody(req.body || {});
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const now = new Date().toISOString();
  const job: StoredJob = {
    id: crypto.randomUUID(),
    schoolId: school.id,
    schoolSlug: getSchoolSlug(school),
    jobSlug: generateUniqueJobSlug(school, parsed.data.title),
    ...parsed.data,
    status: 'pending',
    rejectionReason: '',
    createdAt: now,
    updatedAt: now,
    approvedAt: null,
  };
  store.jobs.push(job);
  saveStore(store);
  res.status(201).json({ job: toJobRecord(job, 'school') });
});

app.patch('/api/school/jobs/:id', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const id = cleanText(req.params.id, 100);
  const job = store.jobs.find((j) => j.id === id && j.schoolId === school.id);
  if (!job) {
    res.status(404).json({ error: 'Job post not found.' });
    return;
  }

  // Allow closing directly without re-approval
  if (req.body?.status === 'closed' && Object.keys(req.body).length === 1) {
    job.status = 'closed';
    job.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ job: toJobRecord(job, 'school') });
    return;
  }

  const parsed = validateJobBody({
    title: req.body?.title ?? job.title,
    staffType: req.body?.staffType ?? job.staffType,
    subjectOrClass: req.body?.subjectOrClass ?? job.subjectOrClass,
    qualification: req.body?.qualification ?? job.qualification,
    experience: req.body?.experience ?? job.experience,
    salaryMin: req.body?.salaryMin !== undefined ? req.body.salaryMin : job.salaryMin,
    salaryMax: req.body?.salaryMax !== undefined ? req.body.salaryMax : job.salaryMax,
    hideSalary: req.body?.hideSalary !== undefined ? req.body.hideSalary : job.hideSalary,
    location: req.body?.location ?? job.location,
    deadline: req.body?.deadline ?? job.deadline,
    description: req.body?.description ?? job.description,
    requirements: req.body?.requirements ?? job.requirements,
  });
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  Object.assign(job, parsed.data);
  if (req.body?.status === 'closed') {
    job.status = 'closed';
  } else if (job.status === 'rejected' || job.status === 'closed') {
    // Re-editing a rejected or closed job puts it back in Pending Approval queue
    job.status = 'pending';
    job.rejectionReason = '';
  }
  job.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ job: toJobRecord(job, 'school') });
});

app.delete('/api/school/jobs/:id', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const id = cleanText(req.params.id, 100);
  const idx = store.jobs.findIndex((j) => j.id === id && j.schoolId === school.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Job post not found.' });
    return;
  }
  for (const appRec of store.jobApplications) {
    if (appRec.jobId === id) deleteCvFile(appRec.cvStoredFile);
  }
  store.jobs.splice(idx, 1);
  store.jobApplications = store.jobApplications.filter((a) => a.jobId !== id);
  saveStore(store);
  res.json({ ok: true });
});

// School Admin can ONLY view applications that Super Admin has forwarded
app.get('/api/school/job-applications', requireSchool, (req: AuthedRequest, res: Response) => {
  const school = store.schools.find((s) => s.id === req.session?.schoolId);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const jobIdFilter = cleanText(req.query.jobId, 100);
  const apps = store.jobApplications
    .filter(
      (a) =>
        a.schoolId === school.id &&
        a.forwardedAt !== null &&
        (!jobIdFilter || a.jobId === jobIdFilter),
    )
    .sort((a, b) => (b.forwardedAt || b.createdAt).localeCompare(a.forwardedAt || a.createdAt))
    .map(toJobApplicationRecord);
  res.json({ applications: apps });
});

app.patch(
  '/api/school/job-applications/:id/status',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const id = cleanText(req.params.id, 100);
    const nextStatus = req.body?.status;
    if (nextStatus !== 'interview' && nextStatus !== 'hired' && nextStatus !== 'rejected') {
      res.status(400).json({ error: 'Status must be Interview, Hired, or Rejected.' });
      return;
    }
    const rawInterviewDate = req.body?.interviewDate;
    let nextInterviewDate: string | null | undefined = undefined;
    if (nextStatus === 'interview') {
      if (rawInterviewDate !== undefined && rawInterviewDate !== null && String(rawInterviewDate).trim() !== '') {
        const cleanedDate = cleanText(rawInterviewDate, 20);
        if (!DATE_RE.test(cleanedDate)) {
          res.status(400).json({ error: 'Please select a valid interview date.' });
          return;
        }
        nextInterviewDate = cleanedDate;
      } else if (rawInterviewDate === '' || rawInterviewDate === null) {
        nextInterviewDate = null;
      }
    } else {
      nextInterviewDate = null;
    }

    const appRec = store.jobApplications.find(
      (a) => a.id === id && a.schoolId === school.id && a.forwardedAt !== null,
    );
    if (!appRec) {
      res.status(404).json({ error: 'Forwarded application not found.' });
      return;
    }
    appRec.status = nextStatus;
    if (nextInterviewDate !== undefined) {
      appRec.interviewDate = nextInterviewDate;
    }
    appRec.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ application: toJobApplicationRecord(appRec) });
  },
);

app.get(
  '/api/school/job-applications/:id/cv',
  requireSchool,
  (req: AuthedRequest, res: Response) => {
    const school = store.schools.find((s) => s.id === req.session?.schoolId);
    if (!school) {
      res.status(404).json({ error: 'School not found.' });
      return;
    }
    const id = cleanText(req.params.id, 100);
    const appRec = store.jobApplications.find(
      (a) => a.id === id && a.schoolId === school.id && a.forwardedAt !== null,
    );
    if (!appRec || !appRec.cvStoredFile) {
      res.status(404).json({ error: 'CV file not found.' });
      return;
    }
    const filePath = safeCvPath(appRec.cvStoredFile);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'CV file not found on server.' });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sanitizePdfDisplayName(appRec.cvFileName)}"`,
    );
    res.sendFile(filePath);
  },
);

// ---------- SUPER ADMIN JOB ROUTES ----------

app.get('/api/admin/jobs/counts', requireSuperAdmin, (_req: AuthedRequest, res: Response) => {
  res.json(getJobCounts());
});

app.get('/api/admin/jobs', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const statusFilter = cleanText(req.query.status, 30);
  const jobs = store.jobs
    .filter((j) => !statusFilter || statusFilter === 'all' || j.status === statusFilter)
    .sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .map((j) => toJobRecord(j, 'superadmin'));
  res.json({ jobs, counts: getJobCounts() });
});

app.patch('/api/admin/jobs/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const id = cleanText(req.params.id, 100);
  const job = store.jobs.find((j) => j.id === id);
  if (!job) {
    res.status(404).json({ error: 'Job post not found.' });
    return;
  }

  // Handle status-only updates cleanly
  if (
    req.body?.status &&
    ['pending', 'approved', 'rejected', 'closed'].includes(String(req.body.status)) &&
    req.body?.title === undefined &&
    req.body?.description === undefined
  ) {
    job.status = req.body.status as JobStatus;
    if (job.status === 'approved') {
      job.approvedAt = job.approvedAt || new Date().toISOString();
      job.rejectionReason = '';
    } else if (job.status === 'rejected') {
      job.rejectionReason = cleanText(req.body?.rejectionReason, 500);
    }
    job.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ job: toJobRecord(job, 'superadmin'), counts: getJobCounts() });
    return;
  }

  const parsed = validateJobBody({
    title: req.body?.title ?? job.title,
    staffType: req.body?.staffType ?? job.staffType,
    subjectOrClass: req.body?.subjectOrClass ?? job.subjectOrClass,
    qualification: req.body?.qualification ?? job.qualification,
    experience: req.body?.experience ?? job.experience,
    salaryMin: req.body?.salaryMin !== undefined ? req.body.salaryMin : job.salaryMin,
    salaryMax: req.body?.salaryMax !== undefined ? req.body.salaryMax : job.salaryMax,
    hideSalary: req.body?.hideSalary !== undefined ? req.body.hideSalary : job.hideSalary,
    location: req.body?.location ?? job.location,
    deadline: req.body?.deadline ?? job.deadline,
    description: req.body?.description ?? job.description,
    requirements: req.body?.requirements ?? job.requirements,
  });
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  Object.assign(job, parsed.data);
  if (req.body?.status && ['pending', 'approved', 'rejected', 'closed'].includes(String(req.body.status))) {
    job.status = req.body.status as JobStatus;
    if (job.status === 'approved') {
      job.approvedAt = job.approvedAt || new Date().toISOString();
      job.rejectionReason = '';
    } else if (job.status === 'rejected') {
      job.rejectionReason = cleanText(req.body?.rejectionReason, 500);
    }
  }
  job.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ job: toJobRecord(job, 'superadmin'), counts: getJobCounts() });
});

app.delete('/api/admin/jobs/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const id = cleanText(req.params.id, 100);
  const idx = store.jobs.findIndex((j) => j.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Job post not found.' });
    return;
  }
  for (const appRec of store.jobApplications) {
    if (appRec.jobId === id) deleteCvFile(appRec.cvStoredFile);
  }
  store.jobs.splice(idx, 1);
  store.jobApplications = store.jobApplications.filter((a) => a.jobId !== id);
  saveStore(store);
  res.json({ ok: true, counts: getJobCounts() });
});

app.get('/api/admin/job-applications', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
  const statusFilter = cleanText(req.query.status, 30);
  const schoolIdFilter = cleanText(req.query.schoolId, 100);
  const jobIdFilter = cleanText(req.query.jobId, 100);

  const applications = store.jobApplications
    .filter((a) => {
      if (statusFilter && statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (schoolIdFilter && a.schoolId !== schoolIdFilter) return false;
      if (jobIdFilter && a.jobId !== jobIdFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.status === 'new' && b.status !== 'new') return -1;
      if (b.status === 'new' && a.status !== 'new') return 1;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .map(toJobApplicationRecord);

  res.json({ applications, counts: getJobCounts() });
});

app.patch(
  '/api/admin/job-applications/:id/status',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const nextStatus = req.body?.status;
    if (!['new', 'forwarded', 'interview', 'hired', 'rejected'].includes(String(nextStatus))) {
      res.status(400).json({ error: 'Invalid application status.' });
      return;
    }
    const appRec = store.jobApplications.find((a) => a.id === id);
    if (!appRec) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    appRec.status = nextStatus as JobApplicationStatus;
    if (nextStatus === 'forwarded' && !appRec.forwardedAt) {
      appRec.forwardedAt = new Date().toISOString();
    }
    appRec.updatedAt = new Date().toISOString();
    saveStore(store);
    res.json({ application: toJobApplicationRecord(appRec), counts: getJobCounts() });
  },
);

app.delete(
  '/api/admin/job-applications/:id',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const idx = store.jobApplications.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    deleteCvFile(store.jobApplications[idx].cvStoredFile);
    store.jobApplications.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true, counts: getJobCounts() });
  },
);

app.get(
  '/api/admin/job-applications/:id/cv',
  requireSuperAdmin,
  (req: AuthedRequest, res: Response) => {
    const id = cleanText(req.params.id, 100);
    const appRec = store.jobApplications.find((a) => a.id === id);
    if (!appRec || !appRec.cvStoredFile) {
      res.status(404).json({ error: 'CV file not found.' });
      return;
    }
    const filePath = safeCvPath(appRec.cvStoredFile);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'CV file not found on server.' });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sanitizePdfDisplayName(appRec.cvFileName)}"`,
    );
    res.sendFile(filePath);
  },
);

function injectOpenGraphMeta(
  html: string,
  meta: { title: string; description: string; image: string; url: string },
): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(meta.description);
  const safeImage = escapeHtml(meta.image);
  const safeUrl = escapeHtml(meta.url);

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`,
    );

  const extraTags = [
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta property="og:image" content="${safeImage}" />`,
    `<meta property="og:site_name" content="Admoh Edu Consult" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImage}" />`,
  ].join('\n    ');

  return out.replace('</head>', `    ${extraTags}\n  </head>`);
}

function buildMetaForPublicJobPath(req: Request): {
  title: string;
  description: string;
  image: string;
  url: string;
} | null {
  const origin = getRequestOrigin(req);
  const urlPath = req.path.replace(/\/+$/, '') || '/';

  if (urlPath === '/jobs') {
    return {
      title: 'School Job Vacancies | Admoh Edu Consult',
      description:
        'Browse approved teaching and non-teaching job vacancies across registered schools. Apply online directly with no account required.',
      image: `${origin}/assets/aistudio/IMG-20261225-WA8463_89a3192e.jpg`,
      url: `${origin}/jobs`,
    };
  }

  const jobPostMatch = /^\/([^/]+)\/job$/.exec(urlPath);
  const legacyJobMatch = /^\/jobs\/([^/]+)$/.exec(urlPath);
  const matchedJobSegment =
    jobPostMatch && !['api', 'assets', 'schools', 'jobs'].includes(jobPostMatch[1].toLowerCase())
      ? jobPostMatch[1]
      : legacyJobMatch
        ? legacyJobMatch[1]
        : null;
  if (matchedJobSegment) {
    const slug = decodeURIComponent(matchedJobSegment).toLowerCase();
    const job = store.jobs.find(
      (j) => j.jobSlug.toLowerCase() === slug && (j.status === 'approved' || j.status === 'closed'),
    );
    const school = job ? store.schools.find((s) => s.id === job.schoolId) : undefined;
    if (job && school && school.status === 'approved') {
      const expired = isJobExpired(job.deadline) || job.status === 'closed';
      const salaryPart =
        !job.hideSalary && (job.salaryMin !== null || job.salaryMax !== null)
          ? ` | Salary: GH₵ ${job.salaryMin ?? '—'}–${job.salaryMax ?? '—'}`
          : '';
      const desc = `${school.name} is hiring a ${job.title} in ${job.location}.${salaryPart} ${expired ? 'Applications closed.' : `Deadline: ${job.deadline}. Apply online now.`}`;
      return {
        title: `${job.title} at ${school.name} | Admoh Edu Consult`,
        description: desc.slice(0, 160),
        image: `${origin}/api/public/schools/${encodeURIComponent(getSchoolSlug(school))}/og-image`,
        url: `${origin}/${encodeURIComponent(job.jobSlug)}/job`,
      };
    }
  }

  const schoolMatch = /^\/schools\/([^/]+)\/jobs$/.exec(urlPath);
  if (schoolMatch) {
    const school = findSchoolBySlug(decodeURIComponent(schoolMatch[1]));
    if (school) {
      const openCount = store.jobs.filter(
        (j) => j.schoolId === school.id && j.status === 'approved' && !isJobExpired(j.deadline),
      ).length;
      return {
        title: `Careers at ${school.name} | Admoh Edu Consult`,
        description: `View ${openCount} open job ${openCount === 1 ? 'vacancy' : 'vacancies'} at ${school.name} (${school.location}). Apply online with no account needed.`,
        image: `${origin}/api/public/schools/${encodeURIComponent(getSchoolSlug(school))}/og-image`,
        url: `${origin}/schools/${encodeURIComponent(getSchoolSlug(school))}/jobs`,
      };
    }
  }

  return null;
}

async function startServer() {
  await hydrateFromSupabase();

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    // Dynamic Open Graph tags for WhatsApp link previews in dev mode
    app.get(['/jobs', '/jobs/:jobSlug', '/:jobSlug/job', '/schools/:schoolSlug/jobs'], async (req: Request, res: Response, next: NextFunction) => {
      const meta = buildMetaForPublicJobPath(req);
      if (!meta) {
        next();
        return;
      }
      try {
        const templatePath = path.resolve(appDir, 'index.html');
        let html = fs.readFileSync(templatePath, 'utf8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        html = injectOpenGraphMeta(html, meta);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(html);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(appDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const meta = buildMetaForPublicJobPath(req);
      const indexFile = path.join(distDir, 'index.html');
      if (meta && fs.existsSync(indexFile)) {
        const rawHtml = fs.readFileSync(indexFile, 'utf8');
        res
          .status(200)
          .setHeader('Content-Type', 'text/html; charset=utf-8')
          .end(injectOpenGraphMeta(rawHtml, meta));
        return;
      }
      res.sendFile(indexFile);
    });
  }

  // Safe error handler — never leak stack traces or internal file paths
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      err && typeof err === 'object' && 'status' in err && Number.isFinite((err as { status: number }).status)
        ? (err as { status: number }).status
        : 500;
    if (status === 413) {
      res.status(413).json({ error: 'Uploaded file or request is too large.' });
      return;
    }
    if (status === 400) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    console.error('Unhandled server error:', err instanceof Error ? err.message : 'Unknown');
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Admoh Edu Consult server running on http://0.0.0.0:${PORT}`);
  });

  const handleShutdown = () => {
    flushCloudState()
      .catch(() => {})
      .finally(() => {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 2500).unref?.();
      });
  };
  process.once('SIGTERM', handleShutdown);
  process.once('SIGINT', handleShutdown);
}

// Safe error handler for serverless API mode — never leak stack traces or internal file paths
if (isServerless) {
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      err && typeof err === 'object' && 'status' in err && Number.isFinite((err as { status: number }).status)
        ? (err as { status: number }).status
        : 500;
    if (status === 413) {
      res.status(413).json({ error: 'Uploaded file or request is too large.' });
      return;
    }
    if (status === 400) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    console.error('Unhandled server error:', err instanceof Error ? err.message : 'Unknown');
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });
}

if (!isServerless) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export { app };
