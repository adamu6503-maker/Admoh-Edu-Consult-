import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileJson,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  fetchAdminBackup,
  importAdminBackup,
} from '../../lib/api';
import type { BackupImportResult, BackupPayload } from '../../lib/api';
import type { AdminOverviewSchoolRow, SchoolRecord } from '../../types/auth';

interface AdminBackupSectionProps {
  token: string;
  schools: SchoolRecord[];
  overviewSchools: AdminOverviewSchoolRow[];
  counts: {
    total: number;
    approved: number;
    reportsWithheld: number;
  };
  onRestored: () => Promise<void>;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

export function AdminBackupSection({
  token,
  schools,
  overviewSchools,
  counts,
  onRestored,
  onError,
  onNotice,
}: AdminBackupSectionProps) {
  const [exportScope, setExportScope] = useState<'all' | string>('all');
  const [exporting, setExporting] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsedBackup, setParsedBackup] = useState<BackupPayload | null>(null);
  const [fileName, setFileName] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastImportResult, setLastImportResult] = useState<BackupImportResult | null>(null);

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const totalScores = overviewSchools.reduce((sum, s) => sum + (s.scoresCount ?? 0), 0);
  const totalMockScores = overviewSchools.reduce((sum, s) => sum + (s.mockScoresCount ?? 0), 0);
  const totalStudents = overviewSchools.reduce((sum, s) => sum + s.students, 0);

  const handleExport = async () => {
    setExporting(true);
    onError(null);
    onNotice(null);
    try {
      const targetId = exportScope === 'all' ? undefined : exportScope;
      const payload = await fetchAdminBackup(token, targetId);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const slug = targetId
        ? (schools.find((s) => s.id === targetId)?.username || 'school')
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '')
        : 'all-schools';
      const link = document.createElement('a');
      link.href = url;
      link.download = `admoh-backup-${slug}-${dateStamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setLastBackupAt(payload.exportedAt);
      onNotice(
        `Backup exported (${payload.counts.total} school(s), ${payload.counts.students ?? 0} student(s), ${payload.counts.scores ?? 0} SBA/Exam score record(s)). Keep this file safe to restore anytime.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to export backup.');
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    onError(null);
    onNotice(null);
    setLastImportResult(null);
    setConfirmReplace(false);
    if (!file) {
      setParsedBackup(null);
      setFileName('');
      return;
    }
    if (file.size > 24 * 1024 * 1024) {
      onError('Backup file must be 24 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result || '')) as BackupPayload;
        if (!json || typeof json !== 'object' || !Array.isArray(json.schools)) {
          onError('This file is not a valid Admoh Edu Consult backup JSON.');
          setParsedBackup(null);
          setFileName('');
          return;
        }
        setParsedBackup(json);
        setFileName(file.name);
      } catch {
        onError('Could not read JSON file. Please select a valid exported backup file.');
        setParsedBackup(null);
        setFileName('');
      }
    };
    reader.onerror = () => {
      onError('Unable to read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!parsedBackup || importing) return;
    if (importMode === 'replace' && !confirmReplace) {
      onError('Tick the confirmation box to replace all current school data with this backup.');
      return;
    }
    setImporting(true);
    onError(null);
    onNotice(null);
    try {
      const result = await importAdminBackup(token, parsedBackup, importMode);
      setLastImportResult(result);
      setParsedBackup(null);
      setFileName('');
      setConfirmReplace(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await onRestored();
      onNotice(
        `Backup restored: ${result.restoredSchools} added, ${result.updatedSchools} updated, ${result.restoredScores} SBA/Exam score record(s) and ${result.restoredMockScores} Mock record(s) loaded.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to import backup.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* EXPORT CARD */}
      <section className="exec-card rounded-2xl p-6 sm:p-8">
        <div className="border-b border-slate-200 pb-5">
          <div className="flex items-center gap-2.5">
            <DatabaseBackup className="h-6 w-6 text-[#002060]" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
              Backup — Export &amp; Import
            </h1>
          </div>
          <p className="mt-1 text-lg text-slate-600">
            Export or restore school backup files.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-surface-mist px-4 py-3.5">
            <p className="text-base font-semibold text-slate-700">Schools</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#002060] tabular-nums">
              {counts.total}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-surface-mist px-4 py-3.5">
            <p className="text-base font-semibold text-slate-700">Students</p>
            <p className="mt-1 font-display text-2xl font-bold text-indigo-700 tabular-nums">
              {totalStudents}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-surface-mist px-4 py-3.5">
            <p className="text-base font-semibold text-slate-700">SBA / Exam Scores</p>
            <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
              {totalScores}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-surface-mist px-4 py-3.5">
            <p className="text-base font-semibold text-slate-700">Mock Scores</p>
            <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
              {totalMockScores}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-surface-mist/60 p-5">
          <h2 className="font-display text-base font-bold text-[#002060]">
            1. Export Backup File
          </h2>
          <p className="mt-0.5 text-base text-slate-600">
            Includes tamper check. Keep downloaded files safe.
          </p>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="backup-export-scope" className="block text-base font-semibold uppercase tracking-wide text-slate-600">
                What to Export
              </label>
              <select
                id="backup-export-scope"
                value={exportScope}
                onChange={(e) => setExportScope(e.target.value)}
                className="mt-1.5 block h-11 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-lg font-medium text-slate-900 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
              >
                <option value="all">All Schools (Full System Backup — {counts.total} schools)</option>
                {schools.map((s) => {
                  const row = overviewSchools.find((o) => o.id === s.id);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name} ({row?.students ?? 0} students · {row?.scoresCount ?? 0} scores)
                    </option>
                  );
                })}
              </select>
            </div>

            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#002060] px-6 font-display text-lg font-bold text-white transition-colors hover:bg-brand-blue disabled:opacity-60"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{exporting ? 'Exporting...' : 'Export Backup (JSON)'}</span>
            </button>
          </div>

          {lastBackupAt && (
            <p className="mt-3 flex items-center gap-1.5 text-base font-medium text-emerald-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Last exported: {formatDate(lastBackupAt)}</span>
            </p>
          )}
        </div>
      </section>

      {/* IMPORT / RESTORE CARD */}
      <section className="exec-card rounded-2xl p-6 sm:p-8">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="font-display text-xl font-bold text-[#002060]">
            2. Import &amp; Restore Backup
          </h2>
          <p className="mt-1 text-lg text-slate-600">
            Upload a <code className="rounded bg-surface-mist px-1.5 py-0.5 text-base font-semibold">.json</code> backup to restore data.
          </p>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <input
              ref={fileInputRef}
              id="backup-import-file"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-12 items-center gap-2.5 rounded-xl border-2 border-dashed border-[#002060]/40 bg-surface-mist px-6 text-lg font-bold text-[#002060] transition-colors hover:border-[#002060] hover:bg-blue-50"
            >
              <Upload className="h-5 w-5" aria-hidden="true" />
              <span>{fileName ? `Selected: ${fileName}` : 'Choose Backup File (.json)'}</span>
            </button>
          </div>

          {parsedBackup && (
            <div className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50/50 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-[#002060]">
                  <FileJson className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-display text-lg font-bold">
                      Backup Preview ({parsedBackup.scope === 'school' ? 'Single School' : 'Full Backup'})
                    </p>
                    <p className="text-base text-slate-600">
                      Exported: {formatDate(parsedBackup.exportedAt)} · Version {parsedBackup.version || 1}
                    </p>
                  </div>
                </div>
                {parsedBackup.checksum && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2.5 py-1 text-sm font-bold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Integrity Protected
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-base sm:grid-cols-4">
                <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                  <span className="text-slate-700">Schools</span>
                  <p className="mt-0.5 font-display text-base font-bold text-[#002060]">
                    {parsedBackup.schools.length}
                  </p>
                </div>
                <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                  <span className="text-slate-700">Students</span>
                  <p className="mt-0.5 font-display text-base font-bold text-[#002060]">
                    {parsedBackup.counts?.students ?? 'Included'}
                  </p>
                </div>
                <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                  <span className="text-slate-700">SBA / Exam Scores</span>
                  <p className="mt-0.5 font-display text-base font-bold text-[#002060]">
                    {parsedBackup.counts?.scores ?? 'Included'}
                  </p>
                </div>
                <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                  <span className="text-slate-700">Messages</span>
                  <p className="mt-0.5 font-display text-base font-bold text-[#002060]">
                    {Array.isArray(parsedBackup.messages) ? parsedBackup.messages.length : 0}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-base font-bold uppercase tracking-wide text-slate-600">
                  Restore Mode
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImportMode('merge');
                      setConfirmReplace(false);
                    }}
                    className={`rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                      importMode === 'merge'
                        ? 'border-[#002060] bg-white'
                        : 'border-slate-200 bg-white/70 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-lg font-bold text-[#002060]">
                      Merge / Restore (Recommended)
                    </p>
                    <p className="mt-0.5 text-base text-slate-600">
                      Restores missing or deleted schools and updates matching records without deleting other schools.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                      importMode === 'replace'
                        ? 'border-red-600 bg-red-50'
                        : 'border-slate-200 bg-white/70 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-lg font-bold text-red-700">Replace All School Data</p>
                    <p className="mt-0.5 text-base text-slate-600">
                      Replaces current schools with this backup file. Your Super Admin login is always kept.
                    </p>
                  </button>
                </div>
              </div>

              {importMode === 'replace' && (
                <label className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-base font-medium text-red-800">
                  <input
                    type="checkbox"
                    checked={confirmReplace}
                    onChange={(e) => setConfirmReplace(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-red-600"
                  />
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    I understand this will replace current school records and sign out active school sessions.
                  </span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={importing || (importMode === 'replace' && !confirmReplace)}
                  onClick={handleImport}
                  className={`inline-flex h-11 items-center gap-2 rounded-xl px-6 font-display text-lg font-bold text-white transition-colors disabled:opacity-50 ${
                    importMode === 'replace'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{importing ? 'Restoring...' : 'Import & Restore Now'}</span>
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => {
                    setParsedBackup(null);
                    setFileName('');
                    setConfirmReplace(false);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-lg font-semibold text-slate-700 hover:bg-surface-mist"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {lastImportResult && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-lg text-emerald-900"
            >
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Restore Complete</span>
              </div>
              <p className="mt-1 text-base">
                {lastImportResult.restoredSchools} school(s) added ·{' '}
                {lastImportResult.updatedSchools} updated ·{' '}
                {lastImportResult.restoredScores} SBA/Exam score record(s) ·{' '}
                {lastImportResult.restoredMockScores} Mock score record(s) ·{' '}
                {lastImportResult.restoredMessages} message(s) restored.
              </p>
              {lastImportResult.passwordNote && (
                <p className="mt-1 text-base font-semibold text-amber-800">
                  {lastImportResult.passwordNote}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
