import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import {
  ApiError,
  forgotPassword,
  loginStaffDirect,
  signIn,
} from '../lib/api';
import type { AuthSession, StaffPortalSession } from '../types/auth';
import { AdmohLogoMark } from './AdmohLogoMark';

export type PortalEntryTab = 'staff' | 'admin' | null;

interface PortalEntryModalProps {
  open: boolean;
  initialTab?: PortalEntryTab;
  onAdminSignedIn: (session: AuthSession) => void;
  onStaffSignedIn: (session: StaffPortalSession) => void;
  onOpenRegister: () => void;
  onViewHomepage: () => void;
  onOpenJobs?: () => void;
}

const REMEMBER_USER_KEY = 'admoh_remember_username';

export function PortalEntryModal({
  open,
  initialTab = null,
  onAdminSignedIn,
  onStaffSignedIn,
  onOpenRegister,
  onViewHomepage,
  onOpenJobs,
}: PortalEntryModalProps) {
  const [tab, setTab] = useState<PortalEntryTab>(initialTab);

  // Staff tab state
  const [staffId, setStaffId] = useState('');
  const [schoolUsername, setSchoolUsername] = useState('');
  const [requireSchoolUsername, setRequireSchoolUsername] = useState(false);

  // Admin tab state
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_USER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_USER_KEY));
    } catch {
      return false;
    }
  });

  // Forgot password inline phone lookup
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotResult, setForgotResult] = useState<{
    schoolName: string;
    username: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
      setForgotOpen(false);
      setForgotError(null);
      setForgotResult(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const switchTab = (next: PortalEntryTab) => {
    setTab(next);
    setError(null);
    setForgotOpen(false);
    setForgotError(null);
    setForgotResult(null);
  };

  const handleStaffSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!staffId.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const sess = await loginStaffDirect(
        staffId.trim(),
        requireSchoolUsername ? schoolUsername.trim() : undefined,
      );
      onStaffSignedIn(sess);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setRequireSchoolUsername(true);
      }
      setError(err instanceof Error ? err.message : 'Unable to verify Staff ID.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const trimmedUser = username.trim();
      const res = await signIn(trimmedUser, password);
      try {
        if (rememberMe && trimmedUser) {
          localStorage.setItem(REMEMBER_USER_KEY, trimmedUser);
        } else {
          localStorage.removeItem(REMEMBER_USER_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      onAdminSignedIn({
        token: res.token,
        role: res.role,
        school: res.school,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid username or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!forgotPhone.trim() || forgotLoading) return;
    setForgotLoading(true);
    setForgotError(null);
    setForgotResult(null);
    try {
      const res = await forgotPassword({ phone: forgotPhone.trim() });
      setForgotResult({
        schoolName: res.schoolName,
        username: res.username,
      });
      setUsername(res.username);
    } catch (err) {
      setForgotError(err instanceof Error ? err.message : 'No school found.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-entry-title"
      className="portal-backdrop-anim fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#00184a] bg-[radial-gradient(circle_at_top,#0c3582_0%,#00184a_62%,#000f30_100%)] p-3 sm:p-8"
    >
      {/* Expanding circle ripple rings behind the card */}
      <div
        aria-hidden="true"
        className="portal-ring-1 pointer-events-none fixed top-[42%] left-1/2 h-[520px] w-[520px] rounded-full border-4 border-yellow-400/80 sm:h-[680px] sm:w-[680px]"
      />
      <div
        aria-hidden="true"
        className="portal-ring-2 pointer-events-none fixed top-[42%] left-1/2 h-[520px] w-[520px] rounded-full border-[3px] border-white/50 sm:h-[680px] sm:w-[680px]"
      />

      <div className="portal-card-anim relative z-10 my-auto w-full max-w-[880px] overflow-hidden rounded-[36px] bg-white shadow-[0_36px_100px_-14px_rgba(0,0,0,0.62)] ring-1 ring-white/15">
        {/* Golden Curved Arch Header (matches reference) */}
        <div className="relative overflow-hidden bg-[linear-gradient(155deg,#f3c637_0%,#e5a613_52%,#cc8a05_100%)] px-6 pt-10 pb-18 text-center sm:px-14 sm:pt-14 sm:pb-24">
          {/* One-shot soft golden sheen sweep on entrance */}
          <div
            aria-hidden="true"
            className="portal-sheen-anim pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.65),transparent)]"
          />
          {/* Decorative soft translucent curves */}
          <svg
            aria-hidden="true"
            viewBox="0 0 780 340"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
          >
            <path
              d="M490,-20 C625,50 715,150 780,280 L780,-20 Z"
              fill="#fff7cc"
            />
            <circle cx="620" cy="60" r="215" fill="none" stroke="#fff8d6" strokeWidth="3" opacity="0.7" />
            <circle cx="100" cy="280" r="245" fill="none" stroke="#ffffff" strokeWidth="2.5" opacity="0.45" />
          </svg>

          <button
            type="button"
            onClick={onViewHomepage}
            aria-label="Close popup and view homepage"
            className="absolute top-5 right-5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/45 text-[#002060] transition-colors hover:bg-white/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060]"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>

          {/* Circular White Logo Badge */}
          <div className="portal-logo-anim relative z-10 mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-white shadow-[0_12px_32px_rgba(0,32,96,0.22)] ring-4 ring-white/55 sm:h-32 sm:w-32">
            <AdmohLogoMark className="h-16 w-16 sm:h-20 sm:w-20" />
          </div>

          <h1
            id="portal-entry-title"
            className="portal-step-1 relative z-10 mt-6 font-display text-[2.6rem] leading-tight font-extrabold tracking-tight text-[#002060] sm:text-6xl"
          >
            Admoh Edu Consult
          </h1>
          <p className="portal-step-2 relative z-10 mx-auto mt-3.5 max-w-[40ch] text-xl font-semibold leading-snug text-white [text-shadow:0_1px_1px_rgba(0,24,71,0.38)] sm:text-2xl">
            School management portal for attendance, SBA and exam scores, report cards, and fees.
          </p>

          {/* Smooth White Bottom Curve */}
          <svg
            aria-hidden="true"
            viewBox="0 0 780 64"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-14 w-full sm:h-16"
          >
            <path d="M0,14 Q390,78 780,14 L780,64 L0,64 Z" fill="#ffffff" />
          </svg>
        </div>

        {/* Form Body */}
        <div className="px-6 pt-3 pb-9 sm:px-14 sm:pb-12">
          {/* Top 3-Option Selector: Staff | Admin | Register */}
          <div
            role="tablist"
            aria-label="Portal access options"
            className="portal-step-3 grid grid-cols-3 gap-2 rounded-2xl border border-slate-300 bg-slate-50 p-2 shadow-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'staff'}
              onClick={() => switchTab('staff')}
              className={`rounded-xl py-4 font-display text-2xl font-bold transition-colors sm:py-5 sm:text-3xl ${
                tab === 'staff'
                  ? 'bg-[#002060] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-200/70 hover:text-[#002060]'
              }`}
            >
              Staff
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'admin'}
              onClick={() => switchTab('admin')}
              className={`rounded-xl py-4 font-display text-2xl font-bold transition-colors sm:py-5 sm:text-3xl ${
                tab === 'admin'
                  ? 'bg-[#002060] text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-200/70 hover:text-[#002060]'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={false}
              onClick={onOpenRegister}
              className="rounded-xl py-4 font-display text-2xl font-bold text-[#002060] transition-colors hover:bg-amber-100/90 sm:py-5 sm:text-3xl"
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-6 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-lg font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* EMPTY PROMPT BEFORE SELECTION */}
          {tab === null && (
            <div className="portal-step-4 mt-8 space-y-4 text-center">
              <h2 className="font-display text-4xl font-extrabold tracking-tight text-[#002060] sm:text-5xl">
                Welcome
              </h2>
              <div aria-hidden="true" className="mx-auto h-1.5 w-20 rounded-full bg-[#e6ae19]" />
              <p className="text-xl font-medium text-slate-800 sm:text-2xl">
                Tap <strong>Staff</strong>, <strong>Admin</strong>, or <strong>Register</strong> above to continue.
              </p>
            </div>
          )}

          {/* STAFF TAB */}
          {tab === 'staff' && (
            <form key="staff-form" onSubmit={handleStaffSubmit} className="portal-panel-anim mt-7 space-y-6">
              <div>
                <h2 className="font-display text-4xl font-extrabold tracking-tight text-[#002060] sm:text-5xl">
                  Staff Access
                </h2>
                <div aria-hidden="true" className="mt-2.5 h-1.5 w-20 rounded-full bg-[#e6ae19]" />
                <p className="mt-3 text-lg font-medium text-slate-700 sm:text-2xl">
                  Enter your Staff ID to open your dashboard
                </p>
              </div>

              <div>
                <label
                  htmlFor="entry-staff-id"
                  className="mb-2 block text-lg font-bold text-[#002060] sm:text-xl"
                >
                  Staff ID
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-4 h-6 w-6 -translate-y-1/2 text-slate-600"
                    aria-hidden="true"
                  />
                  <input
                    id="entry-staff-id"
                    type="text"
                    required
                    autoFocus
                    autoComplete="off"
                    value={staffId}
                    onChange={(e) => setStaffId(e.target.value)}
                    placeholder="e.g. STF-1001"
                    className="h-16 w-full rounded-xl border-2 border-slate-500 bg-white pr-5 pl-14 text-xl font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-[72px] sm:text-2xl"
                  />
                </div>
              </div>

              {requireSchoolUsername && (
                <div>
                  <label
                    htmlFor="entry-staff-school"
                    className="mb-2 block text-lg font-bold text-[#002060] sm:text-xl"
                  >
                    School Username
                  </label>
                  <div className="relative">
                    <Building2
                      className="pointer-events-none absolute top-1/2 left-4 h-6 w-6 -translate-y-1/2 text-slate-600"
                      aria-hidden="true"
                    />
                    <input
                      id="entry-staff-school"
                      type="text"
                      required
                      autoComplete="organization"
                      value={schoolUsername}
                      onChange={(e) => setSchoolUsername(e.target.value)}
                      placeholder="Enter your school username"
                      className="h-16 w-full rounded-xl border-2 border-slate-500 bg-white pr-5 pl-14 text-xl font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-[72px] sm:text-2xl"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="relative flex h-16 w-full items-center justify-center rounded-xl bg-[linear-gradient(90deg,#0044b5_0%,#002060_100%)] px-16 font-display text-xl font-bold text-white shadow-[0_14px_30px_-8px_rgba(0,32,96,0.55)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060] disabled:opacity-65 sm:h-[72px] sm:text-2xl"
              >
                <span>{submitting ? 'Opening...' : 'Open Dashboard'}</span>
                <span
                  aria-hidden="true"
                  className="absolute right-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/15"
                >
                  <ArrowRight className="h-6 w-6 text-white" />
                </span>
              </button>
            </form>
          )}

          {/* ADMIN SIGN-IN TAB */}
          {tab === 'admin' && !forgotOpen && (
            <form key="admin-form" onSubmit={handleAdminSubmit} className="portal-panel-anim mt-7 space-y-6">
              <div>
                <h2 className="font-display text-4xl font-extrabold tracking-tight text-[#002060] sm:text-5xl">
                  Welcome Back
                </h2>
                <div aria-hidden="true" className="mt-2.5 h-1.5 w-20 rounded-full bg-[#e6ae19]" />
                <p className="mt-3 text-lg font-medium text-slate-700 sm:text-2xl">
                  Please sign in to continue
                </p>
              </div>

              <div>
                <label
                  htmlFor="entry-admin-user"
                  className="mb-2 block text-lg font-bold text-[#002060] sm:text-xl"
                >
                  Username
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-4 h-6 w-6 -translate-y-1/2 text-slate-600"
                    aria-hidden="true"
                  />
                  <input
                    id="entry-admin-user"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    className="h-16 w-full rounded-xl border-2 border-slate-500 bg-white pr-5 pl-14 text-xl font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-[72px] sm:text-2xl"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="entry-admin-pass"
                  className="mb-2 block text-lg font-bold text-[#002060] sm:text-xl"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-4 h-6 w-6 -translate-y-1/2 text-slate-600"
                    aria-hidden="true"
                  />
                  <input
                    id="entry-admin-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-16 w-full rounded-xl border-2 border-slate-500 bg-white pr-14 pl-14 text-xl font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-[72px] sm:text-2xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-2.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#002060]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-6 w-6" aria-hidden="true" />
                    ) : (
                      <Eye className="h-6 w-6" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-lg sm:text-xl">
                <label className="inline-flex cursor-pointer items-center gap-3 font-medium text-slate-600 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-5 w-5 rounded border-slate-300 accent-[#002060]"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true);
                    setError(null);
                    setForgotError(null);
                    setForgotResult(null);
                  }}
                  className="font-bold text-[#003da5] hover:underline"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="relative flex h-16 w-full items-center justify-center rounded-xl bg-[linear-gradient(90deg,#0044b5_0%,#002060_100%)] px-16 font-display text-xl font-bold text-white shadow-[0_14px_30px_-8px_rgba(0,32,96,0.55)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060] disabled:opacity-65 sm:h-[72px] sm:text-2xl"
              >
                <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                <span
                  aria-hidden="true"
                  className="absolute right-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/15"
                >
                  <ArrowRight className="h-6 w-6 text-white" />
                </span>
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD (Phone-only lookup) */}
          {tab === 'admin' && forgotOpen && (
            <form key="forgot-form" onSubmit={handleForgotSubmit} className="portal-panel-anim mt-7 space-y-6">
              <div>
                <h2 className="font-display text-4xl font-extrabold text-[#002060] sm:text-5xl">
                  Find School Username
                </h2>
                <div aria-hidden="true" className="mt-2.5 h-1.5 w-20 rounded-full bg-[#e6ae19]" />
                <p className="mt-3 text-lg text-slate-700 sm:text-2xl">
                  Enter the phone number used during registration.
                </p>
              </div>

              <div>
                <label
                  htmlFor="entry-forgot-phone"
                  className="mb-2 block text-lg font-bold text-[#002060] sm:text-xl"
                >
                  Registered Phone Number
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute top-1/2 left-4 h-6 w-6 -translate-y-1/2 text-slate-600"
                    aria-hidden="true"
                  />
                  <input
                    id="entry-forgot-phone"
                    type="tel"
                    required
                    value={forgotPhone}
                    onChange={(e) => setForgotPhone(e.target.value)}
                    placeholder="e.g. 0240000000"
                    className="h-16 w-full rounded-xl border-2 border-slate-500 bg-white pr-5 pl-14 text-xl font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-[72px] sm:text-2xl"
                  />
                </div>
              </div>

              {forgotError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-lg font-medium text-red-700">
                  {forgotError}
                </p>
              )}

              {forgotResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-lg text-emerald-900">
                  <p className="font-bold">{forgotResult.schoolName}</p>
                  <p className="mt-1">
                    Username: <strong>{forgotResult.username}</strong>
                  </p>
                  <p className="mt-1.5 text-emerald-800">
                    For a password reset, contact WhatsApp <strong>0249582934</strong>.
                  </p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="inline-flex h-15 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-bold text-slate-700 hover:bg-slate-50 sm:h-16 sm:text-xl"
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="inline-flex h-15 flex-1 items-center justify-center rounded-xl bg-[#002060] text-lg font-bold text-white hover:bg-brand-blue disabled:opacity-65 sm:h-16 sm:text-xl"
                >
                  {forgotLoading ? 'Searching...' : 'Find Account'}
                </button>
              </div>
            </form>
          )}

          {/* Register CTA (shown when no tab is selected yet) */}
          {tab === null && (
            <div className="portal-step-5 mt-8 text-center">
              <p className="mb-3.5 text-xl font-bold text-[#002060] sm:text-2xl">New school?</p>
              <button
                type="button"
                onClick={onOpenRegister}
                className="relative flex h-[68px] w-full items-center justify-center rounded-full bg-[linear-gradient(180deg,#f7cf48_0%,#e2a414_100%)] px-16 font-display text-2xl font-extrabold text-[#002060] shadow-[0_12px_26px_-6px_rgba(226,164,20,0.65)] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a414] sm:h-[76px] sm:text-3xl"
              >
                <span>Register</span>
                <span
                  aria-hidden="true"
                  className="absolute right-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-[#002060]"
                >
                  <ArrowRight className="h-6 w-6 text-white" />
                </span>
              </button>
            </div>
          )}

          {/* Secure Portal Divider */}
          <div className="portal-step-5 mt-8 flex items-center gap-4 text-lg font-bold text-slate-700 sm:text-xl">
            <span className="h-px flex-1 bg-slate-300" aria-hidden="true" />
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-[#002d8a]" aria-hidden="true" />
              <span>Secure Portal</span>
            </span>
            <span className="h-px flex-1 bg-slate-300" aria-hidden="true" />
          </div>

          <div className="portal-step-5 mt-4 flex flex-col items-center gap-2.5 text-center">
            <p className="text-base font-semibold text-slate-700 sm:text-xl">
              © 2027 Admoh Edu Consult. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={onViewHomepage}
                className="text-lg font-bold text-slate-800 underline-offset-2 hover:text-[#002060] hover:underline sm:text-xl"
              >
                View homepage
              </button>
              {onOpenJobs && (
                <button
                  type="button"
                  onClick={onOpenJobs}
                  className="text-lg font-bold text-[#002d8a] underline-offset-2 hover:text-[#002060] hover:underline sm:text-xl"
                >
                  Job Vacancies
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
