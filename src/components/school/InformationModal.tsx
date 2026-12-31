import { useState } from 'react';
import {
  Check,
  CheckCheck,
  Megaphone,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import { markAllSchoolMessagesRead, markSchoolMessageRead } from '../../lib/api';
import type { AdminMessageRecord, MessagePriority } from '../../types/auth';
import { ModalShell } from './ModalShell';

interface InformationModalProps {
  open: boolean;
  token: string;
  schoolPhone: string;
  messages: AdminMessageRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onMessagesChange: (next: AdminMessageRecord[], unreadCount: number) => void;
  onClose: () => void;
}

const PRIORITY_META: Record<MessagePriority, { label: string; className: string; border: string }> = {
  info: {
    label: 'General Info',
    className: 'bg-blue-100 text-[#002060]',
    border: 'border-blue-200',
  },
  important: {
    label: 'Important',
    className: 'bg-amber-100 text-amber-800',
    border: 'border-amber-300',
  },
  urgent: {
    label: 'Urgent',
    className: 'bg-red-100 text-red-700',
    border: 'border-red-300',
  },
};

export function InformationModal({
  open,
  token,
  schoolPhone,
  messages,
  loading,
  onRefresh,
  onMessagesChange,
  onClose,
}: InformationModalProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unreadCount = messages.filter((m) => !m.isRead).length;

  const formatDate = (iso: string) => {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return '';
    return parsed.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleMarkRead = async (msgId: string) => {
    setBusyId(msgId);
    setError(null);
    try {
      const res = await markSchoolMessageRead(token, msgId);
      const next = messages.map((m) => (m.id === msgId ? { ...m, isRead: true } : m));
      onMessagesChange(next, res.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark message as read.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setBusyId('all');
    setError(null);
    try {
      await markAllSchoolMessagesRead(token);
      const next = messages.map((m) => ({ ...m, isRead: true }));
      onMessagesChange(next, 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark messages as read.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Notice"
      subtitle="Notices from Super Admin."
      size="lg"
    >
      <div className="space-y-4">
        {/* WhatsApp delivery number note */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
          <div className="flex items-center gap-2.5 text-lg text-emerald-900">
            <MessageCircle className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              Registered WhatsApp / Phone:{' '}
              <strong className="text-emerald-950">{schoolPhone || 'Not set'}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busyId === 'all'}
                onClick={handleMarkAllRead}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#002060] px-3.5 text-base font-bold text-white hover:bg-brand-blue disabled:opacity-60"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-[#002060] hover:bg-surface-mist disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-lg font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {loading && messages.length === 0 ? (
          <p className="py-14 text-center text-lg text-slate-700">Loading messages...</p>
        ) : messages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-surface-mist/50 px-6 py-14 text-center">
            <Megaphone className="mx-auto h-10 w-10 text-[#002060]/40" aria-hidden="true" />
            <h3 className="mt-3 font-display text-lg font-bold text-[#002060]">
              No messages yet
            </h3>
            <p className="mt-1 text-lg text-slate-600">
              Any notice sent by Super Admin will appear right here and on your dashboard.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => {
              const prio = PRIORITY_META[msg.priority] ?? PRIORITY_META.info;
              return (
                <article
                  key={msg.id}
                  className={`rounded-2xl border p-4 transition-colors sm:p-5 ${
                    msg.isRead
                      ? 'border-slate-200 bg-white'
                      : `${prio.border} bg-blue-50/40 shadow-xs`
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {!msg.isRead && (
                        <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-label="Unread" />
                      )}
                      <span className={`rounded-md px-2 py-0.5 text-sm font-bold ${prio.className}`}>
                        {prio.label}
                      </span>
                      <span className="text-base font-medium text-slate-700">
                        {msg.targetType === 'school' ? 'Direct message' : 'All schools'}
                      </span>
                      <span className="text-base text-slate-600">·</span>
                      <span className="text-base text-slate-700">{formatDate(msg.createdAt)}</span>
                    </div>

                    {!msg.isRead ? (
                      <button
                        type="button"
                        disabled={busyId === msg.id}
                        onClick={() => handleMarkRead(msg.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#002060] px-3 text-base font-semibold text-white hover:bg-brand-blue disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mark read</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-base font-medium text-emerald-700">
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Read</span>
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 font-display text-base font-bold text-[#002060]">
                    {msg.title}
                  </h3>
                  <p className="mt-1 whitespace-pre-line text-lg leading-relaxed text-slate-700">
                    {msg.body}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
