import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, LogOut, Megaphone, Menu } from 'lucide-react';
import { fetchSchoolDashboard, fetchSchoolMessages } from '../lib/api';
import type {
  AdminMessageRecord,
  JobRecord,
  SchoolDashboardData,
  SchoolRecord,
} from '../types/auth';
import { SchoolProfileDashboard } from './SchoolProfileDashboard';
import { ClassesModal } from './school/ClassesModal';
import { StudentsModal } from './school/StudentsModal';
import { SubjectsModal } from './school/SubjectsModal';
import { ConfigureModal } from './school/ConfigureModal';
import { StaffModal } from './school/StaffModal';
import { SbaEntryModal } from './school/SbaEntryModal';
import { ExamsEntryModal } from './school/ExamsEntryModal';
import { FeesModal } from './school/FeesModal';
import { ReportCardModal } from './school/ReportCardModal';
import { MockAnalyzerModal } from './school/MockAnalyzerModal';
import { AttendanceModal } from './school/AttendanceModal';
import { InformationModal } from './school/InformationModal';
import { PostJobModal } from './school/PostJobModal';
import { MyJobPostsModal } from './school/MyJobPostsModal';
import { Footer } from './Footer';

interface SchoolDashboardShellProps {
  token: string;
  school: SchoolRecord;
  onSignOut: () => void;
}

const MENU_ITEMS = [
  'Profile',
  'Classes',
  'Students',
  'Subjects',
  'Configure',
  'Staff',
  'SBA Entry',
  'Exams Entry',
  'Attendance',
  'Fees',
  'Report card',
  'Mock Analyzer',
  'Post Job',
  'My Job Posts',
] as const;

type SchoolMenuItem = (typeof MENU_ITEMS)[number] | 'Information';

export function SchoolDashboardShell({
  token,
  school: initialSchool,
  onSignOut,
}: SchoolDashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<Exclude<SchoolMenuItem, 'Profile'> | null>(null);

  const [dashboard, setDashboard] = useState<SchoolDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [messages, setMessages] = useState<AdminMessageRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const [editingJob, setEditingJob] = useState<JobRecord | null>(null);
  const [jobsRefreshKey, setJobsRefreshKey] = useState(0);

  const loadMessages = useCallback(async () => {
    setMessagesLoading(true);
    try {
      const res = await fetchSchoolMessages(token);
      setMessages(res.messages);
      setUnreadCount(res.unreadCount);
    } catch {
      // Keep existing message state if fetch temporarily fails
    } finally {
      setMessagesLoading(false);
    }
  }, [token]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSchoolDashboard(token);
      setDashboard(data);
      if (typeof data.unreadMessages === 'number') {
        setUnreadCount(data.unreadMessages);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load school dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
    loadMessages();
  }, [loadDashboard, loadMessages]);

  const currentSchool = dashboard?.school ?? initialSchool;
  const initials = currentSchool.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  const handleMenuClick = (item: SchoolMenuItem) => {
    setSidebarOpen(false);
    setError(null);
    if (item === 'Profile') {
      setActiveModal(null);
      return;
    }
    if (item === 'Post Job') {
      setEditingJob(null);
    }
    setActiveModal(item);
  };

  return (
    <div className="dashboard-canvas relative flex min-h-screen flex-col overflow-x-hidden text-slate-900">
      <header className="dashboard-header no-print fixed inset-x-0 top-0 z-30 text-white">
        <div className="flex h-[88px] w-full items-center justify-between gap-4 px-4 sm:h-[96px] sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3.5">
            {currentSchool.logoDataUrl ? (
              <img
                src={currentSchool.logoDataUrl}
                alt={`${currentSchool.name} logo`}
                className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain p-0.5 sm:h-14 sm:w-14"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white/15 font-display text-base font-bold text-white sm:h-14 sm:w-14 sm:text-lg"
              >
                {initials || 'SC'}
              </div>
            )}
            <span className="truncate font-display text-lg font-bold tracking-[-0.02em] text-white sm:text-2xl">
              {currentSchool.name}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveModal('Information')}
              aria-label={unreadCount > 0 ? `Notice (${unreadCount} unread)` : 'Notice'}
              className="relative inline-flex h-12 shrink-0 items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 font-display text-lg font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-12 sm:px-4 sm:text-xl"
            >
              <Megaphone className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Notice</span>
              {unreadCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-sm font-bold text-white ring-2 ring-[#002060]">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={sidebarOpen}
              aria-controls="school-sidebar"
              aria-label="Open menu"
              className="relative inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Menu className="h-8 w-8 sm:h-9 sm:w-9" />
            </button>
          </div>
        </div>
      </header>

      <main className="no-print flex flex-1 flex-col pt-[91px] pb-[75px] sm:pt-[99px]">
        {error && (
          <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700"
            >
              {error}
            </div>
          </div>
        )}

        {loading && !dashboard ? (
          <div className="flex flex-1 items-center justify-center px-6 py-20 text-base font-medium text-slate-700">
            Loading school dashboard...
          </div>
        ) : dashboard ? (
          <>
            {unreadCount > 0 && (() => {
              const latestUnread = messages.find((m) => !m.isRead);
              if (!latestUnread) return null;
              const isUrgent = latestUnread.priority === 'urgent';
              return (
                <div className="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
                  <div
                    role="status"
                    className={`flex flex-col justify-between gap-3 rounded-2xl border px-5 py-4 shadow-xs sm:flex-row sm:items-center ${
                      isUrgent
                        ? 'border-red-200 bg-red-50 text-red-900'
                        : 'border-blue-200 bg-white text-[#002060]'
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <Megaphone className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-display text-lg font-bold sm:text-xl">
                          New Notice from Super Admin: {latestUnread.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-base opacity-90 sm:text-lg">
                          {latestUnread.body}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveModal('Information')}
                      className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#002060] px-4 text-base font-bold text-white transition-colors hover:bg-brand-blue sm:text-lg"
                    >
                      View {unreadCount > 1 ? `(${unreadCount})` : 'Message'}
                    </button>
                  </div>
                </div>
              );
            })()}
            <SchoolProfileDashboard data={dashboard} />
          </>
        ) : null}
      </main>

      <Footer compact />

      {/* White pop-up modals rendered on top of the live dashboard */}
      {dashboard && (
        <>
          <ClassesModal
            open={activeModal === 'Classes'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <StudentsModal
            open={activeModal === 'Students'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <SubjectsModal
            open={activeModal === 'Subjects'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <ConfigureModal
            open={activeModal === 'Configure'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <StaffModal
            open={activeModal === 'Staff'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <SbaEntryModal
            open={activeModal === 'SBA Entry'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <ExamsEntryModal
            open={activeModal === 'Exams Entry'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <AttendanceModal
            open={activeModal === 'Attendance'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <FeesModal
            open={activeModal === 'Fees'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <ReportCardModal
            open={activeModal === 'Report card'}
            data={dashboard}
            onClose={() => setActiveModal(null)}
          />
          <MockAnalyzerModal
            open={activeModal === 'Mock Analyzer'}
            token={token}
            data={dashboard}
            onUpdated={setDashboard}
            onClose={() => setActiveModal(null)}
          />
          <InformationModal
            open={activeModal === 'Information'}
            token={token}
            schoolPhone={currentSchool.phone}
            messages={messages}
            loading={messagesLoading}
            onRefresh={loadMessages}
            onMessagesChange={(next, count) => {
              setMessages(next);
              setUnreadCount(count);
            }}
            onClose={() => setActiveModal(null)}
          />
          <PostJobModal
            open={activeModal === 'Post Job'}
            token={token}
            defaultLocation={currentSchool.location}
            editingJob={editingJob}
            onSaved={() => {
              setJobsRefreshKey((k) => k + 1);
              if (editingJob) {
                setEditingJob(null);
                setActiveModal('My Job Posts');
              }
            }}
            onClose={() => {
              setEditingJob(null);
              setActiveModal(null);
            }}
          />
          <MyJobPostsModal
            open={activeModal === 'My Job Posts'}
            token={token}
            refreshKey={jobsRefreshKey}
            onCreateNew={() => {
              setEditingJob(null);
              setActiveModal('Post Job');
            }}
            onEditJob={(job) => {
              setEditingJob(job);
              setActiveModal('Post Job');
            }}
            onClose={() => setActiveModal(null)}
          />
        </>
      )}

      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setSidebarOpen(false)}
        className={`no-print fixed inset-0 z-40 bg-black/35 transition-opacity duration-200 ${
          sidebarOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Right Slide-in Blue Sidebar */}
      <aside
        id="school-sidebar"
        aria-label="School navigation"
        aria-hidden={!sidebarOpen}
        className={`no-print fixed top-0 right-0 z-50 flex h-full w-72 max-w-[82vw] flex-col bg-[#002060] text-white shadow-2xl transition-transform duration-200 ease-out sm:w-80 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-[88px] shrink-0 items-center justify-start border-b border-white/15 px-4 sm:h-[96px] sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            tabIndex={sidebarOpen ? 0 : -1}
            className="inline-flex h-12 w-12 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ArrowRight className="h-7 w-7" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-4">
          {MENU_ITEMS.map((item) => {
            const isActive = item === 'Profile' ? activeModal === null : activeModal === item;
            return (
              <button
                key={item}
                type="button"
                tabIndex={sidebarOpen ? 0 : -1}
                onClick={() => handleMenuClick(item)}
                className={`flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left font-display text-xl font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-2xl ${
                  isActive ? 'bg-white/15' : ''
                }`}
              >
                <span>{item}</span>
                {item === 'SBA Entry' && currentSchool.sbaWithheld && (
                  <span className="rounded-md bg-red-500/90 px-2 py-0.5 text-sm font-bold text-white uppercase">
                    Locked
                  </span>
                )}
                {item === 'Exams Entry' && currentSchool.examsWithheld && (
                  <span className="rounded-md bg-red-500/90 px-2 py-0.5 text-sm font-bold text-white uppercase">
                    Locked
                  </span>
                )}
                {item === 'Mock Analyzer' && currentSchool.mockWithheld && (
                  <span className="rounded-md bg-red-500/90 px-2 py-0.5 text-sm font-bold text-white uppercase">
                    Withheld
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-white/15 px-4 py-4">
          <button
            type="button"
            tabIndex={sidebarOpen ? 0 : -1}
            onClick={onSignOut}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-3.5 text-left font-display text-xl font-bold text-yellow-400 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-400 sm:text-2xl"
          >
            <LogOut className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
