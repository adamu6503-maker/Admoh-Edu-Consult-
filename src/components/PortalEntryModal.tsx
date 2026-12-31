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
      className="portal-backdrop-anim fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#00184a] bg-[radial-gradient(circle_at_top,#0c3582_0%,#00184a_62%,#000f30_100%)] p-4 sm:p-6"
    >
      {/* Expanding circle ripple rings behind the card */}
      <div
        aria-hidden="true"
        className="portal-ring-1 pointer-events-none fixed top-1/2 left-1/2 h-[330px] w-[330px] rounded-full border-4 border-yellow-400/80 sm:h-[430px] sm:w-[430px]"
      />
      <div
        aria-hidden="true"
        className="portal-ring-2 pointer-events-none fixed top-1/2 left-1/2 h-[330px] w-[330px] rounded-full border-[3px] border-white/50 sm:h-[430px] sm:w-[430px]"
      />

      <div className="portal-card-anim relative z-10 my-auto w-full max-w-[355px] overflow-hidden rounded-3xl bg-white shadow-[0_28px_70px_-14px_rgba(0,0,0,0.62)] ring-1 ring-white/15 sm:max-w-[415px]">
        {/* Golden Curved Arch Header */}
        <div className="relative overflow-hidden bg-[linear-gradient(155deg,#f3c637_0%,#e5a613_52%,#cc8a05_100%)] px-5 pt-5 pb-9 text-center sm:px-6 sm:pt-7 sm:pb-11">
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
            className="absolute top-3 right-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/50 text-[#002060] transition-colors hover:bg-white/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Circular White Logo Badge */}
          <div className="portal-logo-anim relative z-10 mx-auto flex h-[60px] w-[60px] items-center justify-center rounded-full bg-white shadow-[0_10px_24px_rgba(0,32,96,0.22)] ring-[3px] ring-white/60 sm:h-[68px] sm:w-[68px]">
            <AdmohLogoMark className="h-9 w-9 sm:h-11 sm:w-11" />
          </div>

          <h1
            id="portal-entry-title"
            className="portal-step-1 relative z-10 mt-2.5 font-display text-[22px] leading-tight font-extrabold tracking-tight text-[#002060] sm:text-[26px]"
          >
            Admoh Edu Consult
          </h1>
          <p className="portal-step-2 relative z-10 mx-auto mt-1.5 max-w-[32ch] text-xs leading-snug font-semibold text-white [text-shadow:0_1px_1px_rgba(0,24,71,0.38)] sm:text-[13px]">
            School management portal for attendance, SBA and exam scores, report cards, and fees.
          </p>

          {/* Smooth White Bottom Curve */}
          <svg
            aria-hidden="true"
            viewBox="0 0 780 64"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-8 w-full"
          >
            <path d="M0,14 Q390,78 780,14 L780,64 L0,64 Z" fill="#ffffff" />
          </svg>
        </div>

        {/* Form Body */}
        <div className="px-5 pt-2 pb-5 sm:px-6 sm:pt-2.5 sm:pb-6">
          {/* Top 3-Option Selector: Staff | Admin | Register */}
          <div
            role="tablist"
            aria-label="Portal access options"
            className="portal-step-3 grid grid-cols-3 gap-1 rounded-xl border border-slate-300 bg-slate-50 p-1 shadow-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'staff'}
              onClick={() => switchTab('staff')}
              className={`rounded-lg py-2 font-display text-[13px] font-bold transition-colors sm:text-sm ${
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
              className={`rounded-lg py-2 font-display text-[13px] font-bold transition-colors sm:text-sm ${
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
              className="rounded-lg py-2 font-display text-[13px] font-bold text-[#002060] transition-colors hover:bg-amber-100/90 sm:text-sm"
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700 sm:text-sm"
            >
              {error}
            </div>
          )}

          {/* EMPTY PROMPT BEFORE SELECTION */}
          {tab === null && (
            <div className="portal-step-4 mt-4 space-y-1.5 text-center">
              <h2 className="font-display text-xl font-extrabold tracking-tight text-[#002060] sm:text-[22px]">
                Welcome
              </h2>
              <div aria-hidden="true" className="mx-auto h-1 w-11 rounded-full bg-[#e6ae19]" />
              <p className="text-[13px] font-medium text-slate-800 sm:text-sm">
                Tap <strong>Staff</strong>, <strong>Admin</strong>, or <strong>Register</strong> above to continue.
              </p>
            </div>
          )}

          {/* STAFF TAB */}
          {tab === 'staff' && (
            <form key="staff-form" onSubmit={handleStaffSubmit} className="portal-panel-anim mt-3.5 space-y-3">
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight text-[#002060] sm:text-[22px]">
                  Staff Access
                </h2>
                <div aria-hidden="true" className="mt-1 h-1 w-11 rounded-full bg-[#e6ae19]" />
                <p className="mt-1.5 text-xs font-medium text-slate-700 sm:text-[13px]">
                  Enter your Staff ID to open your dashboard
                </p>
              </div>

              <div>
                <label
                  htmlFor="entry-staff-id"
                  className="mb-1 block text-xs font-bold text-[#002060] sm:text-sm"
                >
                  Staff ID
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-600"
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
                    className="h-[42px] w-full rounded-xl border-2 border-slate-500 bg-white pr-4 pl-10 text-sm font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-11 sm:text-[15px]"
                  />
                </div>
              </div>

              {requireSchoolUsername && (
                <div>
                  <label
                    htmlFor="entry-staff-school"
                    className="mb-1 block text-[13px] font-bold text-[#002060]"
                  >
                    School Username
                  </label>
                  <div className="relative">
                    <Building2
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-600"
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
                      className="h-[42px] w-full rounded-xl border-2 border-slate-500 bg-white pr-4 pl-10 text-sm font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-11 sm:text-[15px]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="relative flex h-[42px] w-full items-center justify-center rounded-xl bg-[linear-gradient(90deg,#0044b5_0%,#002060_100%)] px-10 font-display text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(0,32,96,0.55)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060] disabled:opacity-65 sm:h-11 sm:text-[15px]"
              >
                <span>{submitting ? 'Opening...' : 'Open Dashboard'}</span>
                <span
                  aria-hidden="true"
                  className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/15"
                >
                  <ArrowRight className="h-4 w-4 text-white" />
                </span>
              </button>
            </form>
          )}

          {/* ADMIN SIGN-IN TAB */}
          {tab === 'admin' && !forgotOpen && (
            <form key="admin-form" onSubmit={handleAdminSubmit} className="portal-panel-anim mt-3.5 space-y-3">
              <div>
                <h2 className="font-display text-xl font-extrabold tracking-tight text-[#002060] sm:text-[22px]">
                  Welcome Back
                </h2>
                <div aria-hidden="true" className="mt-1 h-1 w-11 rounded-full bg-[#e6ae19]" />
                <p className="mt-1.5 text-xs font-medium text-slate-700 sm:text-[13px]">
                  Please sign in to continue
                </p>
              </div>

              <div>
                <label
                  htmlFor="entry-admin-user"
                  className="mb-1 block text-xs font-bold text-[#002060] sm:text-sm"
                >
                  Username
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-600"
                    aria-hidden="true"
                  />
                  <input
                    id="entry-admin-user"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your username"
                    className="h-[42px] w-full rounded-xl border-2 border-slate-500 bg-white pr-4 pl-10 text-sm font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-11 sm:text-[15px]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="entry-admin-pass"
                  className="mb-1 block text-[13px] font-bold text-[#002060]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-600"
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
                    className="h-[42px] w-full rounded-xl border-2 border-slate-500 bg-white pr-11 pl-10 text-sm font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-11 sm:text-[15px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-[#002060]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-[13px]">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-600 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#002060]"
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
                className="relative flex h-[42px] w-full items-center justify-center rounded-xl bg-[linear-gradient(90deg,#0044b5_0%,#002060_100%)] px-10 font-display text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(0,32,96,0.55)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002060] disabled:opacity-65 sm:h-11 sm:text-[15px]"
              >
                <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
                <span
                  aria-hidden="true"
                  className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/15"
                >
                  <ArrowRight className="h-4 w-4 text-white" />
                </span>
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD (Phone-only lookup) */}
          {tab === 'admin' && forgotOpen && (
            <form key="forgot-form" onSubmit={handleForgotSubmit} className="portal-panel-anim mt-3.5 space-y-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#002060] sm:text-[22px]">
                  Find School Username
                </h2>
                <div aria-hidden="true" className="mt-1 h-1 w-11 rounded-full bg-[#e6ae19]" />
                <p className="mt-1.5 text-xs text-slate-700 sm:text-[13px]">
                  Enter the phone number used during registration.
                </p>
              </div>

              <div>
                <label
                  htmlFor="entry-forgot-phone"
                  className="mb-1 block text-[13px] font-bold text-[#002060]"
                >
                  Registered Phone Number
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-600"
                    aria-hidden="true"
                  />
                  <input
                    id="entry-forgot-phone"
                    type="tel"
                    required
                    value={forgotPhone}
                    onChange={(e) => setForgotPhone(e.target.value)}
                    placeholder="e.g. 0240000000"
                    className="h-[42px] w-full rounded-xl border-2 border-slate-500 bg-white pr-4 pl-10 text-sm font-medium text-slate-950 placeholder:text-slate-600 shadow-xs transition focus:border-[#002060] focus:bg-white focus:ring-2 focus:ring-[#003da5]/25 focus:outline-none sm:h-11 sm:text-[15px]"
                  />
                </div>
              </div>

              {forgotError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 sm:text-[13px]">
                  {forgotError}
                </p>
              )}

              {forgotResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 sm:text-[13px]">
                  <p className="font-bold">{forgotResult.schoolName}</p>
                  <p className="mt-1">
                    Username: <strong>{forgotResult.username}</strong>
                  </p>
                  <p className="mt-1 text-emerald-800">
                    For a password reset, contact WhatsApp <strong>0249582934</strong>.
                  </p>
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="inline-flex h-[42px] flex-1 items-center justify-center rounded-xl border border-slate-300 bg-white text-[13px] font-bold text-slate-700 hover:bg-slate-50 sm:h-11 sm:text-sm"
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="inline-flex h-[42px] flex-1 items-center justify-center rounded-xl bg-[#002060] text-[13px] font-bold text-white hover:bg-brand-blue disabled:opacity-65 sm:h-11 sm:text-sm"
                >
                  {forgotLoading ? 'Searching...' : 'Find Account'}
                </button>
              </div>
            </form>
          )}

          {/* Register CTA (shown when no tab is selected yet) */}
          {tab === null && (
            <div className="portal-step-5 mt-4 text-center">
              <p className="mb-1.5 text-[13px] font-bold text-[#002060] sm:text-sm">New school?</p>
              <button
                type="button"
                onClick={onOpenRegister}
                className="relative flex h-[44px] w-full items-center justify-center rounded-full bg-[linear-gradient(180deg,#f7cf48_0%,#e2a414_100%)] px-11 font-display text-[15px] font-extrabold text-[#002060] shadow-[0_10px_22px_-6px_rgba(226,164,20,0.65)] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2a414] sm:h-12 sm:text-base"
              >
                <span>Register</span>
                <span
                  aria-hidden="true"
                  className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#002060] sm:h-8 sm:w-8"
                >
                  <ArrowRight className="h-4 w-4 text-white" />
                </span>
              </button>
            </div>
          )}

          {/* Secure Portal Divider */}
          <div className="portal-step-5 mt-4 flex items-center gap-2.5 text-xs font-bold text-slate-700">
            <span className="h-px flex-1 bg-slate-300" aria-hidden="true" />
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#002d8a]" aria-hidden="true" />
              <span>Secure Portal</span>
            </span>
            <span className="h-px flex-1 bg-slate-300" aria-hidden="true" />
          </div>

          <div className="portal-step-5 mt-2.5 flex flex-col items-center gap-1 text-center">
            <p className="text-[11px] font-semibold text-slate-700">
              © 2027 Admoh Edu Consult. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <button
                type="button"
                onClick={onViewHomepage}
                className="text-xs font-bold text-slate-800 underline-offset-2 hover:text-[#002060] hover:underline sm:text-[13px]"
              >
                View homepage
              </button>
              {onOpenJobs && (
                <button
                  type="button"
                  onClick={onOpenJobs}
                  className="text-xs font-bold text-[#002d8a] underline-offset-2 hover:text-[#002060] hover:underline sm:text-[13px]"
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
