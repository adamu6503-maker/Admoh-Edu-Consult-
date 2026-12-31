import { useEffect, useState } from 'react';
import { ChevronDown, GraduationCap, X } from 'lucide-react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { RegisterPage } from './components/RegisterPage';
import { PendingApprovalPage } from './components/PendingApprovalPage';
import { SignInPage } from './components/SignInPage';
import { SchoolDashboardShell } from './components/SchoolDashboardShell';
import { SuperAdminShell } from './components/SuperAdminShell';
import { StaffPortalPage } from './components/StaffPortalPage';
import { MockPortalPage } from './components/MockPortalPage';
import { PublicJobsBoardPage } from './components/jobs/PublicJobsBoardPage';
import { PublicSchoolJobsPage } from './components/jobs/PublicSchoolJobsPage';
import { PublicJobDetailPage } from './components/jobs/PublicJobDetailPage';
import { buildJobPath } from './lib/jobs';
import { PortalEntryModal, type PortalEntryTab } from './components/PortalEntryModal';
import { ApiError, fetchCurrentSession, logoutSession } from './lib/api';
import type { AuthSession, StaffPortalSession, ViewMode } from './types/auth';

const SESSION_STORAGE_KEY = 'admoh_auth_session';

function readSavedSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      parsed &&
      typeof parsed.token === 'string' &&
      parsed.token.length > 0 &&
      (parsed.role === 'school' || parsed.role === 'superadmin')
    ) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

function saveAuthSession(next: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (next) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

const BG_IMAGE_SRC = '/assets/aistudio/IMG-20261225-WA8463_89a3192e.jpg';
const STEPS_IMAGE_SRC = '/assets/aistudio/IMG-20261225-WA0999_3_a6653932.jpg';

function getInitialStaffPortalToken(): string | null {
  if (typeof window === 'undefined') return null;
  const tok = new URLSearchParams(window.location.search).get('staffPortal');
  return tok && tok.trim().length > 0 ? tok.trim() : null;
}

function getInitialMockPortalToken(): string | null {
  if (typeof window === 'undefined') return null;
  const tok = new URLSearchParams(window.location.search).get('mockPortal');
  return tok && tok.trim().length > 0 ? tok.trim() : null;
}

type ParsedJobRoute =
  | { view: 'jobs-board' }
  | { view: 'school-jobs'; schoolSlug: string }
  | { view: 'job-detail'; jobSlug: string }
  | null;

function parseJobRouteFromPathname(pathname: string): ParsedJobRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/jobs') return { view: 'jobs-board' };
  const schoolMatch = /^\/schools\/([^/]+)\/jobs$/.exec(clean);
  if (schoolMatch) {
    return { view: 'school-jobs', schoolSlug: decodeURIComponent(schoolMatch[1]) };
  }
  const jobPostMatch = /^\/([^/]+)\/job$/.exec(clean);
  if (jobPostMatch && !['api', 'assets', 'schools', 'jobs'].includes(jobPostMatch[1].toLowerCase())) {
    return { view: 'job-detail', jobSlug: decodeURIComponent(jobPostMatch[1]) };
  }
  const jobMatch = /^\/jobs\/([^/]+)$/.exec(clean);
  if (jobMatch) {
    return { view: 'job-detail', jobSlug: decodeURIComponent(jobMatch[1]) };
  }
  return null;
}

export default function App() {
  const initialJobRoute =
    typeof window !== 'undefined' ? parseJobRouteFromPathname(window.location.pathname) : null;

  const [staffPortalToken, setStaffPortalToken] = useState<string | null>(
    () => getInitialStaffPortalToken(),
  );
  const [mockPortalToken, setMockPortalToken] = useState<string | null>(
    () => getInitialMockPortalToken(),
  );
  const [activeJobSlug, setActiveJobSlug] = useState<string>(() =>
    initialJobRoute?.view === 'job-detail' ? initialJobRoute.jobSlug : '',
  );
  const [activeSchoolSlug, setActiveSchoolSlug] = useState<string>(() =>
    initialJobRoute?.view === 'school-jobs' ? initialJobRoute.schoolSlug : '',
  );
  const [view, setView] = useState<ViewMode>(() => {
    if (getInitialMockPortalToken()) return 'mock-portal';
    if (getInitialStaffPortalToken()) return 'staff-portal';
    if (initialJobRoute) return initialJobRoute.view;
    return 'home';
  });
  const [open, setOpen] = useState(false);
  const [gesModalOpen, setGesModalOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState<boolean>(
    () => !getInitialMockPortalToken() && !getInitialStaffPortalToken() && !initialJobRoute,
  );
  const [entryTab, setEntryTab] = useState<PortalEntryTab>(null);
  const [directStaffSession, setDirectStaffSession] = useState<StaffPortalSession | null>(null);
  const [pendingSchoolName, setPendingSchoolName] = useState<string | null>(null);
  const [session, setSession] = useState<AuthSession | null>(() => readSavedSession());

  const applySignedInSession = (nextSession: AuthSession) => {
    saveAuthSession(nextSession);
    setSession(nextSession);
    setEntryOpen(false);
    setPendingSchoolName(null);
    setView(
      nextSession.role === 'superadmin'
        ? 'superadmin-dashboard'
        : 'school-dashboard',
    );
  };

  useEffect(() => {
    if (getInitialMockPortalToken() || getInitialStaffPortalToken() || initialJobRoute) {
      return;
    }
    const saved = readSavedSession();
    if (!saved) return;

    let cancelled = false;
    fetchCurrentSession(saved.token)
      .then((res) => {
        if (cancelled) return;
        if (res.role === 'superadmin') {
          const verified: AuthSession = { token: saved.token, role: 'superadmin' };
          saveAuthSession(verified);
          setSession(verified);
          setEntryOpen(false);
          setView('superadmin-dashboard');
        } else if (res.role === 'school' && res.school) {
          const verified: AuthSession = {
            token: saved.token,
            role: 'school',
            school: res.school,
          };
          saveAuthSession(verified);
          setSession(verified);
          setEntryOpen(false);
          setView('school-dashboard');
        } else {
          saveAuthSession(null);
          setSession(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          saveAuthSession(null);
          setSession(null);
        }
        // Keep saved session on temporary network/offline errors.
      });

    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const route = parseJobRouteFromPathname(window.location.pathname);
      if (route?.view === 'jobs-board') {
        setEntryOpen(false);
        setView('jobs-board');
      } else if (route?.view === 'school-jobs') {
        setEntryOpen(false);
        setActiveSchoolSlug(route.schoolSlug);
        setView('school-jobs');
      } else if (route?.view === 'job-detail') {
        setEntryOpen(false);
        setActiveJobSlug(route.jobSlug);
        setView('job-detail');
      } else {
        setView('home');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushPath = (path: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  };

  const openJobsBoard = () => {
    setEntryOpen(false);
    pushPath('/jobs');
    setView('jobs-board');
  };

  const openSchoolJobs = (schoolSlug: string) => {
    setEntryOpen(false);
    setActiveSchoolSlug(schoolSlug);
    pushPath(`/schools/${encodeURIComponent(schoolSlug)}/jobs`);
    setView('school-jobs');
  };

  const openJobDetail = (jobSlug: string) => {
    setEntryOpen(false);
    setActiveJobSlug(jobSlug);
    pushPath(buildJobPath(jobSlug));
    setView('job-detail');
  };

  const openEntryPopup = (tab: PortalEntryTab = null) => {
    if (typeof window !== 'undefined' && parseJobRouteFromPathname(window.location.pathname)) {
      window.history.pushState({}, '', '/');
    }
    setEntryTab(tab);
    setEntryOpen(true);
    setView('home');
  };

  const handleSignOut = async () => {
    if (session?.token) {
      await logoutSession(session.token);
    }
    saveAuthSession(null);
    setSession(null);
    openEntryPopup('admin');
  };

  const handleLeavePortal = () => {
    setStaffPortalToken(null);
    setMockPortalToken(null);
    setDirectStaffSession(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('staffPortal');
      url.searchParams.delete('mockPortal');
      url.searchParams.delete('school');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
    openEntryPopup('staff');
  };

  if (view === 'mock-portal' && mockPortalToken) {
    return (
      <MockPortalPage
        portalToken={mockPortalToken}
        onBackHome={handleLeavePortal}
      />
    );
  }

  if (view === 'staff-portal' && (directStaffSession || staffPortalToken)) {
    return (
      <StaffPortalPage
        portalToken={directStaffSession?.portalToken || staffPortalToken || ''}
        initialSession={directStaffSession}
        onBackHome={handleLeavePortal}
      />
    );
  }

  if (view === 'jobs-board') {
    return (
      <PublicJobsBoardPage
        onOpenJob={openJobDetail}
        onOpenSchoolJobs={openSchoolJobs}
        onOpenPortal={() => openEntryPopup(null)}
      />
    );
  }

  if (view === 'school-jobs' && activeSchoolSlug) {
    return (
      <PublicSchoolJobsPage
        schoolSlug={activeSchoolSlug}
        onOpenJob={openJobDetail}
        onNavigateAllJobs={openJobsBoard}
        onOpenPortal={() => openEntryPopup(null)}
      />
    );
  }

  if (view === 'job-detail' && activeJobSlug) {
    return (
      <PublicJobDetailPage
        jobSlug={activeJobSlug}
        onNavigateAllJobs={openJobsBoard}
        onOpenSchoolJobs={openSchoolJobs}
        onOpenPortal={() => openEntryPopup(null)}
      />
    );
  }

  if (view === 'register') {
    return (
      <RegisterPage
        onSignedIn={applySignedInSession}
        onBackHome={() => openEntryPopup(null)}
        onGoSignIn={() => openEntryPopup('admin')}
      />
    );
  }

  if (view === 'pending') {
    return (
      <PendingApprovalPage
        schoolName={pendingSchoolName}
        onBackHome={() => setView('home')}
        onGoSignIn={() => setView('signin')}
      />
    );
  }

  if (view === 'signin') {
    return (
      <SignInPage
        onSignedIn={applySignedInSession}
        onBackHome={() => setView('home')}
        onGoRegister={() => setView('register')}
      />
    );
  }

  if (view === 'school-dashboard' && session?.role === 'school' && session.school) {
    return (
      <SchoolDashboardShell
        key={session.school.id}
        token={session.token}
        school={session.school}
        onSignOut={handleSignOut}
      />
    );
  }

  if (view === 'superadmin-dashboard' && session?.role === 'superadmin') {
    return <SuperAdminShell token={session.token} onSignOut={handleSignOut} />;
  }

  return (
    <div id="top" className="flex min-h-screen flex-col bg-white text-slate-900">
      <Header
        onRegister={() => {
          setEntryOpen(false);
          setView('register');
        }}
        onSignIn={() => openEntryPopup('admin')}
        onGes={() => setGesModalOpen(true)}
      />

      <main className="flex flex-1 flex-col">
        {/* Upper half with transparent uploaded background */}
        <section className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-white px-6 pt-10 pb-14 text-center">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={BG_IMAGE_SRC}
              alt=""
              width={1296}
              height={1616}
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              draggable={false}
              className="block h-full w-full select-none object-cover object-[center_20%] opacity-[0.28] sm:opacity-[0.30]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/35 to-white/60" />
          </div>

          <div className="relative z-10 flex w-full max-w-3xl flex-col items-center rounded-2xl bg-white px-6 py-10 shadow-lg sm:px-12 sm:py-12">
            <h1 className="welcome-stroke welcome-blink font-display text-[clamp(3.25rem,6.2vw,5.25rem)] font-extrabold leading-tight tracking-[-0.02em] text-navy-ink">
              Welcome
            </h1>
            <div
              aria-hidden="true"
              className="mt-2.5 h-1 w-20 rounded-full bg-brand-gold"
            />
            <p className="mt-6 max-w-[60ch] text-xl font-semibold leading-relaxed text-slate-800 sm:text-2xl lg:text-[26px]">
              This website allows you to access a variety of services including Mock
              Analyzer, SBA and report cards management, GES Promotion Exams Practice, etc.
            </p>

            <div className="mt-8 grid w-full max-w-[360px] grid-cols-1 gap-3 sm:mt-10 sm:max-w-[540px] sm:grid-cols-3 sm:gap-4">
              <button
                type="button"
                onClick={() => {
                  setEntryOpen(false);
                  setView('register');
                }}
                className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-emerald-600 px-4 font-display text-sm font-bold tracking-wide text-white shadow-md whitespace-nowrap transition-colors duration-150 hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:h-13 sm:text-base"
              >
                GET STARTED
              </button>

              <button
                type="button"
                onClick={() => openEntryPopup('admin')}
                className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-brand-blue px-4 font-display text-sm font-bold tracking-wide text-white shadow-md whitespace-nowrap transition-colors duration-150 hover:bg-navy-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue sm:h-13 sm:text-base"
              >
                SIGN IN
              </button>

              <button
                type="button"
                onClick={() => setGesModalOpen(true)}
                className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-amber-400 px-4 font-display text-sm font-bold tracking-wide text-navy-ink shadow-md whitespace-nowrap transition-colors duration-150 hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 sm:h-13 sm:text-base"
              >
                GES
              </button>
            </div>
          </div>
        </section>

        {/* Lower section with blue button at the top seam and uploaded 4-step guide image */}
        <section className="relative flex flex-1 flex-col items-center justify-start bg-white px-4 pb-24 sm:px-6 sm:pb-28 lg:px-8">
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            className="relative z-20 -mt-6 inline-flex h-12 shrink-0 items-center gap-2 rounded-lg bg-navy-ink px-6 font-display text-base font-semibold text-white shadow-md whitespace-nowrap transition-colors duration-150 hover:bg-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-ink sm:text-lg"
          >
            <span>How to use this website</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          <div className="mt-8 flex w-full max-w-3xl flex-1 items-center justify-center sm:mt-10">
            <img
              src={STEPS_IMAGE_SRC}
              alt="Get started in four simple steps: Register Your School, Get Approved, Add Students and Staff, Enter Scores and Generate Report Cards"
              width={934}
              height={657}
              referrerPolicy="no-referrer"
              loading="eager"
              decoding="async"
              draggable={false}
              className="block h-auto w-full max-w-full select-none object-contain"
            />
          </div>
        </section>
      </main>

      <Footer />

      {gesModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ges-coming-soon-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setGesModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setGesModalOpen(false)}
                aria-label="Close"
                className="-mt-2 -mr-2 rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <GraduationCap className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2
              id="ges-coming-soon-title"
              className="mt-4 font-display text-2xl font-bold text-navy-ink"
            >
              Coming soon
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              GES Promotion Exams Practice will be available soon.
            </p>
            <button
              type="button"
              onClick={() => setGesModalOpen(false)}
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-amber-400 px-6 font-display text-sm font-bold text-navy-ink transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
            >
              OK
            </button>
          </div>
        </div>
      )}

      <PortalEntryModal
        open={entryOpen}
        initialTab={entryTab}
        onAdminSignedIn={applySignedInSession}
        onStaffSignedIn={(nextStaffSession) => {
          setEntryOpen(false);
          setDirectStaffSession(nextStaffSession);
          setView('staff-portal');
        }}
        onOpenRegister={() => {
          setEntryOpen(false);
          setView('register');
        }}
        onViewHomepage={() => setEntryOpen(false)}
        onOpenJobs={openJobsBoard}
      />
    </div>
  );
}
