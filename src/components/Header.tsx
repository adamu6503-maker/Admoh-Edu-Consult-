import { useEffect, useState } from 'react';
import { ArrowRight, GraduationCap, LogIn, Menu, UserPlus } from 'lucide-react';
import { AdmohLogoMark } from './AdmohLogoMark';

interface HeaderProps {
  onRegister?: () => void;
  onSignIn?: () => void;
  onGes?: () => void;
}

export function Header({ onRegister, onSignIn, onGes }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <>
      <header className="relative z-40 border-b-[3px] border-yellow-400 bg-navy-ink text-white">
        <div className="flex h-[88px] w-full items-center justify-between px-4 sm:h-[96px] sm:px-6 lg:px-8">
          <a
            href="#top"
            className="inline-flex items-center gap-4 transition-opacity duration-150 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            aria-label="Admoh Edu Consult home"
          >
            <AdmohLogoMark className="h-[54px] w-[54px] shrink-0 sm:h-[60px] sm:w-[60px]" />
            <div className="flex flex-col leading-none">
              <span className="font-display text-[28px] font-bold tracking-[-0.03em] text-white sm:text-[32px]">
                Admoh
              </span>
              <span className="mt-1 flex items-center gap-1.5 text-[13px] font-medium tracking-[0.2em] text-amber-300 sm:text-[14px]">
                <span>EDU</span>
                <span className="text-white/95">CONSULT</span>
              </span>
            </div>
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            aria-controls="home-sidebar"
            aria-label="Open menu"
            className="inline-flex h-14 w-14 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Menu className="h-8 w-8 sm:h-9 sm:w-9" />
          </button>
        </div>
      </header>

      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 bg-black/35 transition-opacity duration-200 ${
          menuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Right Slide-in Menu */}
      <aside
        id="home-sidebar"
        aria-label="Homepage menu"
        aria-hidden={!menuOpen}
        className={`fixed top-0 right-0 z-50 flex h-full w-72 max-w-[82vw] flex-col bg-navy-ink text-white shadow-2xl transition-transform duration-200 ease-out sm:w-80 ${
          menuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-[88px] shrink-0 items-center justify-start border-b border-white/15 px-4 sm:h-[96px] sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
            tabIndex={menuOpen ? 0 : -1}
            className="inline-flex h-12 w-12 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ArrowRight className="h-7 w-7" />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-2 px-4 py-6">
          <button
            type="button"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => {
              setMenuOpen(false);
              onRegister?.();
            }}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-4 text-left font-display text-xl font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-2xl"
          >
            <UserPlus className="h-6 w-6 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>Register</span>
          </button>

          <button
            type="button"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => {
              setMenuOpen(false);
              onSignIn?.();
            }}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-4 text-left font-display text-xl font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-2xl"
          >
            <LogIn className="h-6 w-6 shrink-0 text-blue-300" aria-hidden="true" />
            <span>Sign in</span>
          </button>

          <button
            type="button"
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => {
              setMenuOpen(false);
              onGes?.();
            }}
            className="flex w-full items-center gap-3.5 rounded-xl px-4 py-4 text-left font-display text-xl font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-2xl"
          >
            <GraduationCap className="h-6 w-6 shrink-0 text-amber-400" aria-hidden="true" />
            <span>GES</span>
          </button>
        </nav>
      </aside>
    </>
  );
}
