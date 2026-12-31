import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { forgotPassword, signIn } from '../lib/api';
import type { AuthSession } from '../types/auth';

interface SignInPageProps {
  onSignedIn: (session: AuthSession) => void;
  onBackHome: () => void;
  onGoRegister: () => void;
}

export function SignInPage({ onSignedIn, onBackHome, onGoRegister }: SignInPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Red pop-up error modal
  const [popupError, setPopupError] = useState<string | null>(null);

  // Forgot Password modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotResult, setForgotResult] = useState<{
    schoolName: string;
    username: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!password || submitting) return;

    setPopupError(null);
    setSubmitting(true);

    try {
      const result = await signIn(username.trim(), password);
      onSignedIn({
        token: result.token,
        role: result.role,
        school: result.school,
      });
    } catch (err) {
      setPopupError(
        err instanceof Error ? err.message : 'Invalid username or password.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openForgotModal = () => {
    setForgotPhone('');
    setForgotError(null);
    setForgotResult(null);
    setShowForgotModal(true);
  };

  const handleForgotSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (forgotLoading) return;

    setForgotError(null);
    setForgotResult(null);
    setForgotLoading(true);
    try {
      const result = await forgotPassword({
        phone: forgotPhone.trim(),
      });
      setForgotResult(result);
    } catch (err) {
      setForgotError(
        err instanceof Error ? err.message : 'No school found with that phone number.',
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const labelClass = 'block text-lg font-semibold text-navy-ink sm:text-xl';
  const inputClass =
    'mt-2.5 block h-16 w-full rounded-xl border-2 border-slate-500 bg-white px-5 text-lg font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-brand-blue focus:bg-white focus:ring-2 focus:ring-brand-blue/25 focus:outline-none sm:h-[68px] sm:px-6 sm:text-xl';
  const modalInputClass =
    'mt-1.5 block h-12 w-full rounded-xl border-2 border-slate-500 bg-white px-4 text-base font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-brand-blue focus:bg-white focus:ring-2 focus:ring-brand-blue/25 focus:outline-none';

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-navy-ink px-5 py-10 sm:px-10 sm:py-16">
      <div className="w-full max-w-3xl rounded-3xl bg-white p-8 shadow-2xl ring-1 ring-white/15 sm:p-14 lg:p-16">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2.5 rounded-xl bg-yellow-400 px-4 py-2 text-lg font-bold text-navy-ink shadow-xs transition-colors hover:bg-yellow-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500 sm:text-xl"
          >
            <ArrowLeft className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={onGoRegister}
            className="text-lg font-semibold text-brand-blue transition-colors hover:text-navy-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-blue sm:text-xl"
          >
            Get Started
          </button>
        </div>

        <h1 className="mt-8 font-display text-4xl font-extrabold tracking-[-0.025em] text-navy-ink sm:text-5xl">
          Sign In
        </h1>

        <form onSubmit={handleSubmit} className="mt-10 space-y-8" noValidate>
          <div>
            <label htmlFor="signin-username" className={labelClass}>
              Username
            </label>
            <input
              id="signin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="signin-password" className={labelClass}>
              Password
            </label>
            <div className="relative mt-2.5">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter your password"
                className="block h-16 w-full rounded-xl border-2 border-slate-300 bg-white pr-16 pl-5 text-lg text-slate-900 placeholder:text-slate-500 focus:border-brand-blue focus:outline-2 focus:outline-offset-0 focus:outline-brand-blue/25 sm:h-[68px] sm:pr-20 sm:pl-6 sm:text-xl"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-0 right-0 flex h-16 w-16 items-center justify-center text-slate-700 hover:text-navy-ink sm:h-[68px] sm:w-[68px]"
              >
                {showPassword ? (
                  <EyeOff className="h-6 w-6 sm:h-7 sm:w-7" />
                ) : (
                  <Eye className="h-6 w-6 sm:h-7 sm:w-7" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3">
            <button
              type="button"
              onClick={openForgotModal}
              className="text-lg font-semibold text-brand-blue transition-colors hover:text-navy-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-blue sm:text-xl"
            >
              Forgot Password
            </button>

            <button
              type="submit"
              disabled={!password || submitting}
              className={`inline-flex h-16 items-center justify-center rounded-xl px-12 font-display text-xl font-bold text-white transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue sm:h-[68px] sm:px-14 sm:text-2xl ${
                password && !submitting
                  ? 'cursor-pointer bg-brand-blue shadow-md hover:bg-navy-ink'
                  : 'cursor-not-allowed bg-slate-300 opacity-75'
              }`}
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>

      {/* Red Pop-up Error Modal */}
      {popupError && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="signin-error-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-red-600 p-7 text-white shadow-2xl">
            <div className="flex items-start gap-3.5">
              <AlertCircle className="mt-0.5 h-7 w-7 shrink-0 text-white" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 id="signin-error-title" className="font-display text-xl font-bold">
                  Sign In Error
                </h2>
                <p className="mt-2 text-base leading-relaxed text-red-50">{popupError}</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setPopupError(null)}
                className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-7 text-base font-bold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl sm:p-10">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-6 w-6 text-brand-blue" aria-hidden="true" />
                <h2 id="forgot-title" className="font-display text-2xl font-bold text-navy-ink">
                  Forgot Password
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                aria-label="Close forgot password"
                className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 hover:text-navy-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {forgotResult ? (
              <div className="mt-5 space-y-5">
                <div className="rounded-xl bg-surface-mist p-5 text-base text-slate-700">
                  <p className="text-lg font-bold text-navy-ink">{forgotResult.schoolName}</p>
                  <p className="mt-1.5">
                    Username: <span className="font-semibold text-navy-ink">{forgotResult.username}</span>
                  </p>
                  <p className="mt-3 text-sm text-slate-600">
                    Need a password reset? Contact admin on WhatsApp:{' '}
                    <span className="font-semibold text-navy-ink">0249582934</span>
                  </p>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setUsername(forgotResult.username);
                      setShowForgotModal(false);
                    }}
                    className="inline-flex h-12 items-center rounded-xl bg-navy-ink px-7 text-base font-semibold text-white hover:bg-brand-blue"
                  >
                    Back to Sign In
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
                <p className="text-sm text-slate-600">
                  Enter the phone number used during registration.
                </p>

                <div>
                  <label
                    htmlFor="forgot-phone"
                    className="block text-base font-semibold text-navy-ink"
                  >
                    Phone Number
                  </label>
                  <input
                    id="forgot-phone"
                    type="tel"
                    autoFocus
                    value={forgotPhone}
                    onChange={(e) => setForgotPhone(e.target.value)}
                    required
                    placeholder="e.g. 0249582934"
                    className={modalInputClass}
                  />
                </div>

                {forgotError && (
                  <p role="alert" className="text-sm font-medium text-red-700">
                    {forgotError}
                  </p>
                )}

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="inline-flex h-12 items-center rounded-xl border-2 border-slate-300 bg-white px-5 text-base font-semibold text-navy-ink hover:bg-surface-mist"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading || !forgotPhone.trim()}
                    className="inline-flex h-12 items-center rounded-xl bg-brand-blue px-7 text-base font-bold text-white hover:bg-navy-ink disabled:opacity-60"
                  >
                    {forgotLoading ? 'Checking...' : 'Find Account'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
