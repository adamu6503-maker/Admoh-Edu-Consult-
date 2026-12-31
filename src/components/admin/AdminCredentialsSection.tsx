import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Shuffle,
  X,
} from 'lucide-react';
import { resetSchoolPasswordByAdmin } from '../../lib/api';
import { buildWhatsAppUrl } from '../../lib/whatsapp';
import type { SchoolRecord, SchoolStatus } from '../../types/auth';

interface AdminCredentialsSectionProps {
  token: string;
  schools: SchoolRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onSchoolUpdated: (school: SchoolRecord) => void;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

const STATUS_META: Record<SchoolStatus, { label: string; className: string }> = {
  approved: { label: 'Approved', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  rejected: { label: 'Rejected', className: 'bg-red-50 text-red-700 ring-red-200' },
  withheld: { label: 'Withheld', className: 'bg-slate-100 text-slate-700 ring-slate-300' },
};

function generateReadablePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function AdminCredentialsSection({
  token,
  schools,
  loading,
  onRefresh,
  onSchoolUpdated,
  onError,
  onNotice,
}: AdminCredentialsSectionProps) {
  const [query, setQuery] = useState('');
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showDraft, setShowDraft] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Kept strictly in React state so newly reset passwords can be copied/shared once.
  const [recentReset, setRecentReset] = useState<{
    schoolId: string;
    schoolName: string;
    username: string;
    phone: string;
    password: string;
    revokedSessions: number;
  } | null>(null);

  const counts = useMemo(() => {
    const approved = schools.filter((s) => s.status === 'approved').length;
    return {
      total: schools.length,
      approved,
      inactive: schools.length - approved,
    };
  }, [schools]);

  const filteredSchools = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q),
    );
  }, [schools, query]);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      onError('Unable to copy to clipboard on this browser.');
    }
  };

  const openReset = (schoolId: string) => {
    setEditingSchoolId(schoolId);
    setNewPassword('');
    setShowDraft(true);
    onError(null);
  };

  const handleResetPassword = async (school: SchoolRecord) => {
    if (newPassword.length < 4 || newPassword.length > 128) {
      onError('New password must be between 4 and 128 characters.');
      return;
    }
    setSavingId(school.id);
    onError(null);
    onNotice(null);
    try {
      const result = await resetSchoolPasswordByAdmin(token, school.id, newPassword);
      onSchoolUpdated(result.school);
      setRecentReset({
        schoolId: result.school.id,
        schoolName: result.school.name,
        username: result.school.username,
        phone: result.school.phone,
        password: newPassword,
        revokedSessions: result.revokedSessions,
      });
      setEditingSchoolId(null);
      setNewPassword('');
      onNotice(
        `Password updated for ${result.school.name}. Copy or send the new login details below before dismissing.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to reset school password.');
    } finally {
      setSavingId(null);
    }
  };

  const buildLoginShareText = (schoolName: string, username: string, password: string) => {
    const signInUrl = `${window.location.origin}/`;
    return [
      `*Admoh Edu Consult — Login Credentials*`,
      `School: ${schoolName}`,
      `Username: ${username}`,
      `Password: ${password}`,
      `Sign in at: ${signInUrl}`,
    ].join('\n');
  };

  return (
    <section className="exec-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
            Login Credentials
          </h1>
          <p className="mt-1 text-lg text-slate-600">
            View usernames and reset school passwords.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] transition-colors hover:bg-surface-mist disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-baseline justify-between rounded-xl border-2 border-slate-200 px-5 py-4">
          <span className="text-lg font-semibold text-slate-600">Total Schools</span>
          <span className="font-display text-3xl font-bold text-[#002060] tabular-nums">
            {counts.total}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-emerald-200 bg-emerald-50/40 px-5 py-4">
          <span className="text-lg font-semibold text-emerald-800">Approved (Can Sign In)</span>
          <span className="font-display text-3xl font-bold text-emerald-700 tabular-nums">
            {counts.approved}
          </span>
        </div>
        <div className="flex items-baseline justify-between rounded-xl border-2 border-amber-200 bg-amber-50/40 px-5 py-4">
          <span className="text-lg font-semibold text-amber-800">Pending / Inactive</span>
          <span className="font-display text-3xl font-bold text-amber-700 tabular-nums">
            {counts.inactive}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-base text-[#002060] sm:text-lg">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#002060]" aria-hidden="true" />
        <p>
          For security, existing passwords are stored as one-way encrypted hashes and cannot be revealed. If a school forgets its password, click <strong>Reset Password</strong> to set or generate a new one and send the login details straight to their WhatsApp number.
        </p>
      </div>

      {recentReset && (
        <div
          role="status"
          className="mt-5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-display text-base font-bold text-emerald-900">
                New Credentials Ready — {recentReset.schoolName}
              </p>
              <p className="mt-0.5 text-base text-emerald-800">
                Shown once for security. Old active sessions revoked: {recentReset.revokedSessions}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRecentReset(null)}
              aria-label="Dismiss credentials banner"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-emerald-200">
              <div className="min-w-0">
                <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                  Username
                </p>
                <p className="truncate font-mono text-lg font-bold text-[#002060]">
                  {recentReset.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('reset-user', recentReset.username)}
                className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-base font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedKey === 'reset-user' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedKey === 'reset-user' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-emerald-200">
              <div className="min-w-0">
                <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                  New Password
                </p>
                <p className="truncate font-mono text-lg font-bold text-[#002060]">
                  {recentReset.password}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('reset-pass', recentReset.password)}
                className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-base font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedKey === 'reset-pass' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedKey === 'reset-pass' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                copyText(
                  'reset-all',
                  buildLoginShareText(
                    recentReset.schoolName,
                    recentReset.username,
                    recentReset.password,
                  ),
                )
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#002060] px-4 text-base font-bold text-white hover:bg-brand-blue"
            >
              {copiedKey === 'reset-all' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'reset-all' ? 'Copied All' : 'Copy Login Message'}</span>
            </button>

            {(() => {
              const waUrl = buildWhatsAppUrl(
                recentReset.phone,
                buildLoginShareText(
                  recentReset.schoolName,
                  recentReset.username,
                  recentReset.password,
                ),
              );
              if (!waUrl) return null;
              return (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-base font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send on WhatsApp</span>
                </a>
              );
            })()}
          </div>
        </div>
      )}

      <div className="relative mt-6">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-600"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by school name, username, email, or phone..."
          aria-label="Search school login credentials"
          className="block h-12 w-full rounded-xl border-2 border-slate-300 bg-white pr-4 pl-12 text-base text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
        />
      </div>

      {loading && schools.length === 0 ? (
        <p className="py-14 text-center text-base text-slate-700">Loading school credentials...</p>
      ) : filteredSchools.length === 0 ? (
        <p className="py-14 text-center text-base text-slate-700">
          {schools.length === 0
            ? 'No schools have registered yet.'
            : 'No schools match your search.'}
        </p>
      ) : (
        <div className="mt-6 divide-y divide-slate-200 border-t border-b border-slate-200">
          {filteredSchools.map((school) => {
            const isEditing = editingSchoolId === school.id;
            const meta = STATUS_META[school.status];
            return (
              <div key={school.id} className="py-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-display text-lg font-bold text-[#002060]">
                        {school.name}
                      </p>
                      <span
                        className={`rounded-md px-2 py-0.5 text-sm font-bold ring-1 ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-lg text-slate-700">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-slate-700">Username:</span>
                        <span className="rounded bg-surface-mist px-2 py-0.5 font-mono text-lg font-bold text-[#002060]">
                          {school.username}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText(`u:${school.id}`, school.username)}
                          aria-label={`Copy username for ${school.name}`}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-base font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          {copiedKey === `u:${school.id}` ? (
                            <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{copiedKey === `u:${school.id}` ? 'Copied' : 'Copy'}</span>
                        </button>
                      </span>
                      <span className="text-base text-slate-700">
                        Password: <strong className="text-slate-700">Encrypted</strong>
                      </span>
                    </div>

                    <p className="text-base text-slate-700">
                      {school.email} · {school.phone} · {school.location}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        isEditing ? setEditingSchoolId(null) : openReset(school.id)
                      }
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#002060] px-4 text-lg font-semibold text-white transition-colors hover:bg-brand-blue"
                    >
                      <KeyRound className="h-4 w-4" aria-hidden="true" />
                      <span>{isEditing ? 'Close' : 'Reset Password'}</span>
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-surface-mist/70 p-4">
                    <p className="text-lg font-bold text-[#002060]">
                      Set a New Password for {school.name}
                    </p>
                    <p className="mt-0.5 text-base text-slate-600">
                      Saving will sign out any active sessions for this school immediately.
                    </p>

                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="relative flex-1">
                        <input
                          type={showDraft ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new password (min 4 characters)"
                          className="block h-11 w-full rounded-xl border-2 border-slate-500 bg-white pr-11 pl-3.5 text-lg font-medium text-slate-900 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowDraft((p) => !p)}
                          aria-label={showDraft ? 'Hide password' : 'Show password'}
                          className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center text-slate-700 hover:text-[#002060]"
                        >
                          {showDraft ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setNewPassword(generateReadablePassword());
                          setShowDraft(true);
                        }}
                        className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] hover:bg-slate-50"
                      >
                        <Shuffle className="h-4 w-4" aria-hidden="true" />
                        <span>Generate</span>
                      </button>

                      <button
                        type="button"
                        disabled={savingId === school.id || newPassword.length < 4}
                        onClick={() => handleResetPassword(school)}
                        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-lg font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <span>
                          {savingId === school.id ? 'Saving...' : 'Save Password'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
