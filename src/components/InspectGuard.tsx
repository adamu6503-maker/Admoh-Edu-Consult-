import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Lock, Shield, X } from 'lucide-react';
import { verifyInspectClearance } from '../lib/api';

interface InspectGuardProps {
  children: ReactNode;
}

const SESSION_UNLOCK_KEY = 'unlocked';
const LONG_PRESS_MS = 380;
const LONG_PRESS_MOVE_TOLERANCE_PX = 12;
const LOCKED_HTML_CLASS = 'inspect-guard-locked';

function isSessionUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_UNLOCK_KEY) === 'true';
  } catch {
    return false;
  }
}

function getElementFromTarget(target: EventTarget | null): HTMLElement | null {
  if (target instanceof HTMLElement) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = getElementFromTarget(target);
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest('input, textarea, select, [contenteditable="true"]'));
}

export function InspectGuard({ children }: InspectGuardProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() =>
    typeof window !== 'undefined' ? isSessionUnlocked() : false,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const modalOpenRef = useRef(false);

  modalOpenRef.current = modalOpen;

  const lockGuardAgain = () => {
    try {
      window.sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    } catch {
      // ignore sessionStorage restrictions
    }
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // ignore selection clearing errors
    }
    setUnlocked(false);
    setModalOpen(false);
    setError(null);
    setKeyInput('');
  };

  const openGuardModal = () => {
    if (isSessionUnlocked()) {
      setUnlocked(true);
      setModalOpen(false);
      return;
    }
    try {
      window.getSelection()?.removeAllRanges();
    } catch {
      // ignore selection clearing errors
    }
    if (!modalOpenRef.current) {
      setError(null);
      setKeyInput('');
      setModalOpen(true);
    }
  };

  const closeGuardModal = () => {
    setModalOpen(false);
    setError(null);
    setKeyInput('');
  };

  useEffect(() => {
    const root = document.documentElement;
    if (unlocked) {
      root.classList.remove(LOCKED_HTML_CLASS);
      return;
    }

    root.classList.add(LOCKED_HTML_CLASS);

    const clearLongPress = () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      touchStartRef.current = null;
    };

    const isInsideDialog = (target: EventTarget | null) => {
      const el = getElementFromTarget(target);
      return Boolean(el && dialogRef.current && dialogRef.current.contains(el));
    };

    const handleSelectStart = (e: Event) => {
      if (isSessionUnlocked()) {
        setUnlocked(true);
        return;
      }
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const handleDragStart = (e: DragEvent) => {
      if (isSessionUnlocked()) {
        setUnlocked(true);
        return;
      }
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const handleSelectionChange = () => {
      if (isSessionUnlocked()) {
        setUnlocked(true);
        return;
      }
      if (isEditableTarget(document.activeElement)) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      if (isEditableTarget(sel.anchorNode) || isEditableTarget(sel.focusNode)) return;
      try {
        sel.removeAllRanges();
      } catch {
        // ignore selection clearing errors
      }
    };

    const handleClipboardBlock = (e: ClipboardEvent) => {
      if (isSessionUnlocked()) {
        setUnlocked(true);
        return;
      }
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (isSessionUnlocked()) {
        setUnlocked(true);
        return;
      }
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      openGuardModal();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current && e.key === 'Escape') {
        e.preventDefault();
        closeGuardModal();
        return;
      }

      if (isSessionUnlocked()) {
        setUnlocked(true);
        return;
      }

      const keyLower = e.key ? e.key.toLowerCase() : '';
      const code = e.code || '';
      const hasCtrlOrMeta = e.ctrlKey || e.metaKey;

      // F12
      if (e.key === 'F12' || code === 'F12') {
        e.preventDefault();
        e.stopPropagation();
        openGuardModal();
        return;
      }

      // Ctrl/Cmd + Shift + I / J / C
      if (
        hasCtrlOrMeta &&
        e.shiftKey &&
        (code === 'KeyI' ||
          code === 'KeyJ' ||
          code === 'KeyC' ||
          keyLower === 'i' ||
          keyLower === 'j' ||
          keyLower === 'c')
      ) {
        e.preventDefault();
        e.stopPropagation();
        openGuardModal();
        return;
      }

      // Ctrl/Cmd + U (View Source) or Ctrl/Cmd + S (Save Page)
      if (
        hasCtrlOrMeta &&
        !e.shiftKey &&
        !e.altKey &&
        (code === 'KeyU' || code === 'KeyS' || keyLower === 'u' || keyLower === 's')
      ) {
        e.preventDefault();
        e.stopPropagation();
        openGuardModal();
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || isEditableTarget(e.target) || isInsideDialog(e.target)) {
        clearLongPress();
        return;
      }
      clearLongPress();
      const touch = e.touches[0];
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null;
        touchStartRef.current = null;
        openGuardModal();
      }, LONG_PRESS_MS);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchStartRef.current || e.touches.length !== 1) {
        clearLongPress();
        return;
      }
      const touch = e.touches[0];
      const dx = touch.clientX - touchStartRef.current.x;
      const dy = touch.clientY - touchStartRef.current.y;
      if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_TOLERANCE_PX) {
        clearLongPress();
      }
    };

    const handleTouchEnd = () => {
      clearLongPress();
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    window.addEventListener('selectstart', handleSelectStart, true);
    window.addEventListener('dragstart', handleDragStart, true);
    window.addEventListener('copy', handleClipboardBlock, true);
    window.addEventListener('cut', handleClipboardBlock, true);
    window.addEventListener('contextmenu', handleContextMenu, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('touchstart', handleTouchStart, { capture: true, passive: true });
    window.addEventListener('touchmove', handleTouchMove, { capture: true, passive: true });
    window.addEventListener('touchend', handleTouchEnd, { capture: true, passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { capture: true, passive: true });

    return () => {
      root.classList.remove(LOCKED_HTML_CLASS);
      clearLongPress();
      document.removeEventListener('selectionchange', handleSelectionChange);
      window.removeEventListener('selectstart', handleSelectStart, true);
      window.removeEventListener('dragstart', handleDragStart, true);
      window.removeEventListener('copy', handleClipboardBlock, true);
      window.removeEventListener('cut', handleClipboardBlock, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('touchstart', handleTouchStart, true);
      window.removeEventListener('touchmove', handleTouchMove, true);
      window.removeEventListener('touchend', handleTouchEnd, true);
      window.removeEventListener('touchcancel', handleTouchEnd, true);
    };
  }, [unlocked]);

  useEffect(() => {
    if (modalOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
  }, [modalOpen]);

  const handleUnlock = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (checking) return;

    const value = keyInput;
    if (!value) {
      setError('Invalid clearance key');
      return;
    }

    setChecking(true);
    setError(null);
    try {
      await verifyInspectClearance(value);
      try {
        window.sessionStorage.setItem(SESSION_UNLOCK_KEY, 'true');
      } catch {
        // ignore sessionStorage restrictions
      }
      setUnlocked(true);
      setModalOpen(false);
      setKeyInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid clearance key');
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      {children}

      {unlocked && (
        <button
          type="button"
          onClick={lockGuardAgain}
          className="no-print fixed top-3 left-3 z-[9998] inline-flex items-center gap-1.5 rounded-lg border-2 border-orange-400/90 bg-[#0a1628] px-3 py-1.5 text-xs font-bold text-white shadow-xl transition hover:bg-slate-800"
          title="Re-lock Protected Source & Inspect Guard for this session"
        >
          <Lock className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
          Lock Inspect
        </button>
      )}

      {modalOpen && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-guard-title"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeGuardModal();
          }}
        >
          <div className="relative w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#0a1628] p-6 text-white shadow-2xl sm:p-7">
            <button
              type="button"
              onClick={closeGuardModal}
              aria-label="Close Inspect Guard dialog"
              className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-orange-500 shadow-lg ring-4 ring-red-500/25">
                <Shield className="h-8 w-8 text-white" aria-hidden="true" />
              </div>

              <h2
                id="inspect-guard-title"
                className="mt-4 font-display text-2xl font-extrabold tracking-tight text-white"
              >
                Protected Source &amp; Inspect Guard
              </h2>

              <p className="mt-1.5 text-xs font-bold tracking-[0.14em] text-orange-400 uppercase">
                SUPER ADMIN AUTHORIZATION REQUIRED
              </p>

              <p className="mt-3 text-sm leading-relaxed text-slate-200">
                Inspect mode is locked by the system administrator. Enter the Super Admin clearance
                key to unlock developer inspection for this session.
              </p>
            </div>

            <form onSubmit={handleUnlock} className="mt-5 space-y-4">
              <div>
                <input
                  ref={inputRef}
                  type="password"
                  value={keyInput}
                  onChange={(e) => {
                    setKeyInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter Super Admin Clearance Key..."
                  autoComplete="off"
                  className="h-12 w-full rounded-xl border border-slate-600 bg-slate-900/90 px-4 text-base text-white placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 focus:outline-none"
                />
                {error && (
                  <p role="alert" className="mt-2 text-sm font-semibold text-red-400">
                    {error}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeGuardModal}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-slate-700 px-4 text-sm font-bold text-white transition-colors hover:bg-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={checking}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white transition-colors hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 disabled:opacity-60"
                >
                  {checking ? 'Verifying...' : 'Unlock Inspect Mode'}
                </button>
              </div>
            </form>

            <p className="mt-5 border-t border-slate-800 pt-3 text-center text-xs font-medium text-slate-400">
              Unauthorized inspection attempts are logged.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
