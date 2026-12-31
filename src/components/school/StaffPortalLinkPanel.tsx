import { useState } from 'react';
import { Check, Copy, Link2, RefreshCw } from 'lucide-react';
import { generateStaffPortalLink } from '../../lib/api';
import type { SchoolDashboardData } from '../../types/auth';
import { PRIMARY_BTN_CLS, SECONDARY_BTN_CLS } from './constants';

interface StaffPortalLinkPanelProps {
  token: string;
  schoolName: string;
  portalToken: string | null | undefined;
  title?: string;
  description?: string;
  onUpdated: (data: SchoolDashboardData) => void;
}

function slugifySchoolName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'school';
}

export function StaffPortalLinkPanel({
  token,
  schoolName,
  portalToken,
  title = 'Staff Link',
  description = 'Share with staff to sign in with Staff ID.',
  onUpdated,
}: StaffPortalLinkPanelProps) {
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const schoolSlug = slugifySchoolName(schoolName);
  const fullUrl = portalToken
    ? `${window.location.origin}/?school=${encodeURIComponent(schoolSlug)}&staffPortal=${encodeURIComponent(portalToken)}`
    : '';

  const handleGenerate = async (regenerate: boolean) => {
    setWorking(true);
    setError(null);
    setCopied(false);
    try {
      const updated = await generateStaffPortalLink(token, regenerate);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate staff link.');
    } finally {
      setWorking(false);
    }
  };

  const handleCopy = async () => {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.createElement('input');
      input.value = fullUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="exec-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#002060]/[0.07] text-[#002060]">
            <Link2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-bold text-[#002060] sm:text-xl">
              {title}
            </h3>
            <p className="mt-0.5 text-base leading-relaxed text-slate-600 sm:text-lg">
              {description}
            </p>
            <p className="mt-1 text-base font-medium text-slate-700">
              <span className={portalToken ? 'text-emerald-700' : 'text-slate-700'}>
                {portalToken ? 'Active' : 'Not generated'}
              </span>
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {!portalToken ? (
            <button
              type="button"
              disabled={working}
              onClick={() => handleGenerate(false)}
              className={PRIMARY_BTN_CLS}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>{working ? 'Generating...' : 'Generate URL'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={working}
              onClick={() => handleGenerate(true)}
              className={SECONDARY_BTN_CLS}
            >
              <RefreshCw className={`h-4 w-4 ${working ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Regenerate Link</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-base font-semibold text-red-700">
          {error}
        </p>
      )}

      {portalToken && (
        <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            value={fullUrl}
            aria-label="Staff portal URL"
            onFocus={(e) => e.currentTarget.select()}
            className="h-11 flex-1 rounded-xl border-2 border-slate-500 bg-white/90 px-3.5 font-mono text-base text-slate-800 focus:border-[#002060] focus:outline-none sm:text-lg"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#002060] px-5 font-display text-lg font-semibold text-white shadow-xs transition-colors hover:bg-[#0a3580]"
          >
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
