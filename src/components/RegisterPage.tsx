import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Upload, X } from 'lucide-react';
import { registerSchool, signIn } from '../lib/api';
import { insertSchoolRegistration } from '../lib/supabaseForms';
import { GHANA_REGIONS, GHANA_REGIONS_AND_DISTRICTS } from '../data/ghanaLocations';
import type { AuthSession } from '../types/auth';

interface RegisterPageProps {
  onSignedIn: (session: AuthSession) => void;
  onBackHome: () => void;
  onGoSignIn: () => void;
}

const MAX_LOGO_BYTES = 500 * 1024;
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function RegisterPage({ onSignedIn, onBackHome, onGoSignIn }: RegisterPageProps) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [region, setRegion] = useState('');
  const [district, setDistrict] = useState('');
  const [motto, setMotto] = useState('');
  const [headteacherName, setHeadteacherName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoFileName, setLogoFileName] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Registration Success + Sign In popup state
  const [successSchoolName, setSuccessSchoolName] = useState<string | null>(null);
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const districtOptions = region ? (GHANA_REGIONS_AND_DISTRICTS[region] ?? []) : [];

  const allRequiredFilled =
    name.trim().length > 0 &&
    username.trim().length > 0 &&
    region.trim().length > 0 &&
    district.trim().length > 0 &&
    motto.trim().length > 0 &&
    headteacherName.trim().length > 0 &&
    email.trim().length > 0 &&
    phone.trim().length > 0 &&
    password.length > 0;

  const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME.has(file.type)) {
      setError('School logo must be a PNG, JPEG, or WebP image.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError('School logo must be 500 KB or smaller.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setLogoFileName(file.name);
      }
    };
    reader.onerror = () => {
      setError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const clearLogo = () => {
    setLogoDataUrl(null);
    setLogoFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!allRequiredFilled || submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const result = await registerSchool({
        name: name.trim(),
        username: username.trim(),
        region,
        district,
        motto: motto.trim(),
        headteacherName: headteacherName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        logoDataUrl,
        password,
      });
      const supa = await insertSchoolRegistration({
        name: name.trim(),
        username: username.trim(),
        region,
        district,
        motto: motto.trim(),
        headteacherName: headteacherName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        hasLogo: Boolean(logoDataUrl),
      });
      setSyncWarning(supa.ok ? null : supa.error || null);
      setSuccessSchoolName(result.school.name);
      setLoginUsername('');
      setLoginPassword('');
      setLoginError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to register school. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePopupSignIn = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!loginUsername.trim() || !loginPassword || loginSubmitting) return;

    setLoginError(null);
    setLoginSubmitting(true);
    try {
      const result = await signIn(loginUsername.trim(), loginPassword);
      onSignedIn({
        token: result.token,
        role: result.role,
        school: result.school,
      });
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Invalid username or password.',
      );
    } finally {
      setLoginSubmitting(false);
    }
  };

  const labelClass = 'block text-[15px] font-bold text-navy-ink sm:text-[17px]';
  const inputClass =
    'mt-1.5 block h-12 w-full rounded-xl border-2 border-slate-500 bg-white px-4 text-[15px] font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-brand-blue focus:bg-white focus:ring-2 focus:ring-brand-blue/25 focus:outline-none sm:h-[52px] sm:px-4 sm:text-[17px]';

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-navy-ink px-4 py-7 sm:px-6 sm:py-10">
      <div className="w-full max-w-[400px] rounded-3xl bg-white p-6 shadow-2xl sm:max-w-[680px] sm:p-9 lg:max-w-[780px] lg:p-10">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2 text-[15px] font-bold text-navy-ink shadow-xs transition-colors hover:bg-yellow-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500 sm:text-base"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={onGoSignIn}
            className="text-[15px] font-bold text-brand-blue transition-colors hover:text-navy-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-blue sm:text-base"
          >
            Sign In
          </button>
        </div>

        <h1 className="mt-5 font-display text-[28px] font-extrabold tracking-[-0.025em] text-navy-ink sm:text-[34px]">
          New Registration
        </h1>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6">
            <div className="sm:col-span-2">
              <label htmlFor="reg-name" className={labelClass}>
                Name of School <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Enter school name"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="reg-region" className={labelClass}>
                Region <span className="text-red-600">*</span>
              </label>
              <select
                id="reg-region"
                value={region}
                onChange={(e) => {
                  setRegion(e.target.value);
                  setDistrict('');
                }}
                required
                className={inputClass}
              >
                <option value="">Select Region</option>
                {GHANA_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="reg-district" className={labelClass}>
                District / Municipal / Metro <span className="text-red-600">*</span>
              </label>
              <select
                id="reg-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                required
                disabled={!region}
                className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`}
              >
                <option value="">
                  {region ? 'Select District' : 'Select a region first'}
                </option>
                {districtOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-motto" className={labelClass}>
                School Motto <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-motto"
                type="text"
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                required
                placeholder="Enter school motto"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-headteacher" className={labelClass}>
                Headteacher / Administrator Name <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-headteacher"
                type="text"
                value={headteacherName}
                onChange={(e) => setHeadteacherName(e.target.value)}
                required
                placeholder="Full name"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="reg-email" className={labelClass}>
                School Email Address <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="school@example.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className={labelClass}>
                Phone Number <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="e.g. 0249582934"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-logo" className={labelClass}>
                School Logo <span className="font-normal text-slate-700">(optional)</span>
              </label>

              <div className="mt-2 flex flex-wrap items-center gap-3.5">
                <input
                  ref={fileInputRef}
                  id="reg-logo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoChange}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-12 items-center gap-2.5 rounded-xl border-2 border-slate-500 bg-white px-5 text-[15px] font-bold text-navy-ink transition-colors hover:bg-surface-mist focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue sm:h-[52px] sm:px-6 sm:text-[17px]"
                >
                  <Upload className="h-5 w-5" aria-hidden="true" />
                  <span>{logoDataUrl ? 'Change Logo' : 'Upload Logo'}</span>
                </button>

                {logoDataUrl ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-surface-mist px-3.5 py-2">
                    <img
                      src={logoDataUrl}
                      alt="School logo preview"
                      className="h-10 w-10 rounded bg-white object-contain"
                    />
                    <span className="max-w-[180px] truncate text-[13px] text-slate-700 sm:max-w-[240px] sm:text-sm">
                      {logoFileName}
                    </span>
                    <button
                      type="button"
                      onClick={clearLogo}
                      aria-label="Remove logo"
                      className="rounded-lg p-1 text-slate-700 hover:bg-slate-200 hover:text-navy-ink"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[13px] text-slate-700 sm:text-sm">No file chosen</span>
                )}
              </div>
              <p className="mt-1.5 text-[13px] text-slate-700 sm:text-sm">
                PNG, JPEG, or WebP up to 500 KB.
              </p>
            </div>

            <div>
              <label htmlFor="reg-username" className={labelClass}>
                Username <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="Create a username"
                className={inputClass}
              />
              <p className="mt-1.5 text-[13px] text-slate-700 sm:text-sm">
                Letters, numbers, dots, underscores, or hyphens (3–32 characters).
              </p>
            </div>

            <div>
              <label htmlFor="reg-password" className={labelClass}>
                Login Password <span className="text-red-600">*</span>
              </label>
              <div className="relative mt-1.5">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Create a login password"
                  className="block h-12 w-full rounded-xl border-2 border-slate-500 bg-white pr-13 pl-4 text-[15px] font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-brand-blue focus:bg-white focus:ring-2 focus:ring-brand-blue/25 focus:outline-none sm:h-[52px] sm:pr-14 sm:text-[17px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-0 right-0 flex h-12 w-12 items-center justify-center text-slate-700 hover:text-navy-ink sm:h-[52px] sm:w-[52px]"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[15px] font-medium text-red-700 sm:text-base"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end pt-1.5">
            <button
              type="submit"
              disabled={!allRequiredFilled || submitting}
              className={`inline-flex h-12 items-center justify-center rounded-xl px-9 font-display text-[17px] font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-500 sm:h-[52px] sm:px-11 sm:text-lg ${
                allRequiredFilled && !submitting
                  ? 'cursor-pointer bg-yellow-400 text-navy-ink shadow-md hover:bg-yellow-500'
                  : 'cursor-not-allowed bg-slate-300 text-white opacity-75'
              }`}
            >
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>

      {/* Registration Successful + Sign In Popup */}
      {successSchoolName && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
        >
          <div className="w-full max-w-[400px] rounded-3xl bg-white p-6 shadow-2xl sm:max-w-lg sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 sm:h-12 sm:w-12">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="reg-success-title"
                    className="font-display text-xl font-bold text-navy-ink sm:text-2xl"
                  >
                    Registration Successful
                  </h2>
                  <p className="text-[15px] text-slate-600 sm:text-base">{successSchoolName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onBackHome}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-navy-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {syncWarning && (
              <div role="alert" className="mt-3.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] font-semibold text-amber-800 sm:text-sm">
                {syncWarning}
              </div>
            )}

            <form onSubmit={handlePopupSignIn} className="mt-5 space-y-4">
              <p className="text-[15px] text-slate-600 sm:text-base">
                Sign in with your username and password.
              </p>

              <div>
                <label
                  htmlFor="popup-signin-username"
                  className="block text-[15px] font-bold text-navy-ink sm:text-[17px]"
                >
                  Username
                </label>
                <input
                  id="popup-signin-username"
                  type="text"
                  autoFocus
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  required
                  placeholder="Enter your username"
                  className="mt-1.5 block h-12 w-full rounded-xl border-2 border-slate-500 bg-white px-4 text-[15px] font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/25 focus:outline-none sm:h-[52px] sm:text-[17px]"
                />
              </div>

              <div>
                <label
                  htmlFor="popup-signin-password"
                  className="block text-[15px] font-bold text-navy-ink sm:text-[17px]"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="popup-signin-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    placeholder="Enter your password"
                    className="block h-12 w-full rounded-xl border-2 border-slate-500 bg-white pr-13 pl-4 text-[15px] font-medium text-slate-950 shadow-xs placeholder:text-slate-600 transition-colors focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/25 focus:outline-none sm:h-[52px] sm:text-[17px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-0 right-0 flex h-12 w-12 items-center justify-center text-slate-700 hover:text-navy-ink sm:h-[52px] sm:w-[52px]"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              {loginError && (
                <p role="alert" className="text-[15px] font-medium text-red-700">
                  {loginError}
                </p>
              )}

              <div className="flex justify-end gap-3 pt-1.5">
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex h-11 items-center rounded-xl bg-yellow-400 px-5 text-[15px] font-bold text-navy-ink shadow-xs transition-colors hover:bg-yellow-500 sm:h-12 sm:text-base"
                >
                  Home
                </button>
                <button
                  type="submit"
                  disabled={!loginUsername.trim() || !loginPassword || loginSubmitting}
                  className="inline-flex h-11 items-center rounded-xl bg-brand-blue px-7 font-display text-[15px] font-bold text-white shadow-md hover:bg-navy-ink disabled:cursor-not-allowed disabled:opacity-60 sm:h-12 sm:text-base"
                >
                  {loginSubmitting ? 'Signing In...' : 'Sign In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
