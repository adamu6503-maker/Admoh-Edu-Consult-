import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  CheckCheck,
  ExternalLink,
  Megaphone,
  MessageCircle,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  deleteAdminMessage,
  fetchAdminMessages,
  sendAdminMessage,
} from '../../lib/api';
import { insertAdminNotice } from '../../lib/supabaseForms';
import { buildWhatsAppUrl, formatWhatsAppMessage } from '../../lib/whatsapp';
import type {
  AdminMessageRecord,
  MessagePriority,
  SchoolRecord,
} from '../../types/auth';

interface AdminInformationSectionProps {
  token: string;
  schools: SchoolRecord[];
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

const PRIORITY_META: Record<MessagePriority, { label: string; className: string }> = {
  info: { label: 'General Info', className: 'bg-blue-100 text-[#002060]' },
  important: { label: 'Important', className: 'bg-amber-100 text-amber-800' },
  urgent: { label: 'Urgent', className: 'bg-red-100 text-red-700' },
};

export function AdminInformationSection({
  token,
  schools,
  onError,
  onNotice,
}: AdminInformationSectionProps) {
  const [messages, setMessages] = useState<AdminMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [targetType, setTargetType] = useState<'all' | 'school'>('all');
  const [targetSchoolId, setTargetSchoolId] = useState('');
  const [priority, setPriority] = useState<MessagePriority>('info');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const [lastSentMessage, setLastSentMessage] = useState<AdminMessageRecord | null>(null);
  const [expandedWhatsAppId, setExpandedWhatsAppId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminMessages(token);
      setMessages(list);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load sent messages.');
    } finally {
      setLoading(false);
    }
  }, [token, onError]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    if (targetType === 'school' && !targetSchoolId && schools.length > 0) {
      setTargetSchoolId(schools[0].id);
    }
  }, [targetType, targetSchoolId, schools]);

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

  const getTargetSchoolsForMessage = (msg: AdminMessageRecord): SchoolRecord[] => {
    if (msg.targetType === 'school' && msg.targetSchoolId) {
      const found = schools.find((s) => s.id === msg.targetSchoolId);
      return found ? [found] : [];
    }
    return schools;
  };

  const handleSend = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle || !cleanBody) {
      onError('Please enter both a subject and message.');
      return;
    }
    if (targetType === 'school' && !targetSchoolId) {
      onError('Please select a school to send this message to.');
      return;
    }

    setSending(true);
    onError(null);
    onNotice(null);
    try {
      const sent = await sendAdminMessage(token, {
        title: cleanTitle,
        body: cleanBody,
        priority,
        targetType,
        targetSchoolId: targetType === 'school' ? targetSchoolId : null,
      });
      const supa = await insertAdminNotice({
        title: cleanTitle,
        body: cleanBody,
        priority,
        targetType,
        targetSchoolName: sent.targetSchoolName,
      });
      setMessages((prev) => [sent, ...prev]);
      setLastSentMessage(sent);
      setExpandedWhatsAppId(sent.id);
      setTitle('');
      setBody('');
      onNotice(
        sent.targetType === 'school'
          ? `Message sent to ${sent.targetSchoolName}.${supa.ok ? '' : ` (${supa.error})`} Click the WhatsApp button below to deliver it to their WhatsApp number.`
          : `Message sent to all ${schools.length} school dashboard(s).${supa.ok ? '' : ` (${supa.error})`} Use the WhatsApp buttons below to send directly to each school's WhatsApp number.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msgId: string) => {
    setDeletingId(msgId);
    onError(null);
    onNotice(null);
    try {
      await deleteAdminMessage(token, msgId);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      if (lastSentMessage?.id === msgId) setLastSentMessage(null);
      setConfirmDeleteId(null);
      onNotice('Message deleted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete message.');
    } finally {
      setDeletingId(null);
    }
  };

  const selectedSchool =
    targetType === 'school' ? schools.find((s) => s.id === targetSchoolId) : undefined;

  return (
    <div className="space-y-6">
      {/* Compose Message Card */}
      <section className="exec-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <Megaphone className="h-6 w-6 text-[#002060]" aria-hidden="true" />
              <h1 className="font-display text-2xl font-bold text-[#002060] sm:text-3xl">
                Notice
              </h1>
            </div>
            <p className="mt-1 text-lg text-slate-600">
              Send notices to schools and WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={loadMessages}
            disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-4 text-lg font-semibold text-[#002060] hover:bg-surface-mist disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <form onSubmit={handleSend} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="info-target-type" className="block text-lg font-semibold text-slate-700">
                Send To
              </label>
              <select
                id="info-target-type"
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as 'all' | 'school')}
                className="mt-1.5 block h-11 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-lg font-medium text-slate-900 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
              >
                <option value="all">All Schools ({schools.length})</option>
                <option value="school">Specific School</option>
              </select>
            </div>

            {targetType === 'school' && (
              <div>
                <label htmlFor="info-target-school" className="block text-lg font-semibold text-slate-700">
                  Select School
                </label>
                <select
                  id="info-target-school"
                  value={targetSchoolId}
                  onChange={(e) => setTargetSchoolId(e.target.value)}
                  className="mt-1.5 block h-11 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-lg font-medium text-slate-900 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
                >
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.phone || 'No phone'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="info-priority" className="block text-lg font-semibold text-slate-700">
                Priority
              </label>
              <select
                id="info-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as MessagePriority)}
                className="mt-1.5 block h-11 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-lg font-medium text-slate-900 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
              >
                <option value="info">General Info</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="info-title" className="block text-lg font-semibold text-slate-700">
              Subject / Title
            </label>
            <input
              id="info-title"
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Term 2 Fees Reminder or BECE Mock Notice"
              className="mt-1.5 block h-11 w-full rounded-xl border-2 border-slate-500 bg-white px-3.5 text-lg text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
            />
          </div>

          <div>
            <label htmlFor="info-body" className="block text-lg font-semibold text-slate-700">
              Message
            </label>
            <textarea
              id="info-body"
              required
              rows={4}
              maxLength={1500}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the message for the school admin(s)..."
              className="mt-1.5 block w-full rounded-xl border-2 border-slate-500 bg-white px-3.5 py-2.5 text-lg text-slate-900 placeholder:text-slate-500 focus:border-[#002060] focus:outline-2 focus:outline-offset-0 focus:outline-[#002060]/20"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-base text-slate-700">
              {selectedSchool
                ? `Will appear on ${selectedSchool.name}'s dashboard. WhatsApp number: ${selectedSchool.phone || 'Not set'}`
                : `Will appear on all ${schools.length} school dashboard(s), with WhatsApp links for each school.`}
            </p>
            <button
              type="submit"
              disabled={sending || (targetType === 'school' && schools.length === 0)}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-yellow-400 px-6 font-display text-lg font-bold text-[#002060] transition-colors hover:bg-yellow-500 disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{sending ? 'Sending...' : 'Send Message'}</span>
            </button>
          </div>
        </form>

        {/* Instant WhatsApp Delivery Panel right after sending */}
        {lastSentMessage && (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-bold text-emerald-900">
                  Send &ldquo;{lastSentMessage.title}&rdquo; to WhatsApp
                </h2>
                <p className="mt-0.5 text-base text-emerald-800">
                  The message is already live on the school dashboard. Tap a WhatsApp button below to open the pre-filled message for their number and press Send:
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {getTargetSchoolsForMessage(lastSentMessage).map((s) => {
                    const waUrl = buildWhatsAppUrl(
                      s.phone,
                      formatWhatsAppMessage(
                        lastSentMessage.title,
                        lastSentMessage.body,
                        s.name,
                      ),
                    );
                    if (!waUrl) {
                      return (
                        <span
                          key={s.id}
                          className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-3 text-base font-medium text-slate-700"
                        >
                          {s.name} (No valid WhatsApp number)
                        </span>
                      );
                    }
                    return (
                      <a
                        key={s.id}
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 text-base font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#1ebe5d]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{s.name} ({s.phone})</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    );
                  })}
                  {getTargetSchoolsForMessage(lastSentMessage).length === 0 && (
                    <p className="text-base font-medium text-emerald-800">
                      No recipient schools registered yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Sent History */}
      <section className="exec-card rounded-2xl p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-[#002060]">
          Sent Notice History ({messages.length})
        </h2>

        {loading && messages.length === 0 ? (
          <p className="py-12 text-center text-lg text-slate-700">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="py-12 text-center text-lg text-slate-700">
            No messages sent yet. Use the form above to inform schools.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 border-t border-b border-slate-200">
            {messages.map((msg) => {
              const prio = PRIORITY_META[msg.priority] ?? PRIORITY_META.info;
              const targetSchools = getTargetSchoolsForMessage(msg);
              const isExpanded = expandedWhatsAppId === msg.id;

              return (
                <div key={msg.id} className="py-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-md px-2 py-0.5 text-sm font-bold ${prio.className}`}>
                          {prio.label}
                        </span>
                        <span className="text-base font-semibold text-slate-600">
                          To:{' '}
                          <strong className="text-[#002060]">
                            {msg.targetType === 'school'
                              ? msg.targetSchoolName || 'Selected School'
                              : 'All Schools'}
                          </strong>
                        </span>
                        <span className="text-base text-slate-600">·</span>
                        <span className="text-base text-slate-700">{formatDate(msg.createdAt)}</span>
                      </div>

                      <h3 className="mt-1.5 font-display text-base font-bold text-slate-900">
                        {msg.title}
                      </h3>
                      <p className="mt-1 whitespace-pre-line text-lg text-slate-700">
                        {msg.body}
                      </p>

                      <p className="mt-2 inline-flex items-center gap-1 text-base font-medium text-emerald-700">
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Read by {msg.readBySchoolIds.length} school
                          {msg.readBySchoolIds.length === 1 ? '' : 's'}
                        </span>
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedWhatsAppId(isExpanded ? null : msg.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366]/15 px-3 text-base font-bold text-emerald-800 hover:bg-[#25D366]/25"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </button>

                      {confirmDeleteId === msg.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === msg.id}
                            onClick={() => handleDelete(msg.id)}
                            className="inline-flex h-9 items-center rounded-lg bg-red-600 px-3 text-base font-bold text-white hover:bg-red-700 disabled:opacity-60"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-base font-semibold text-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(msg.id)}
                          aria-label={`Delete message ${msg.title}`}
                          className="inline-flex h-11 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                      {targetSchools.map((s) => {
                        const waUrl = buildWhatsAppUrl(
                          s.phone,
                          formatWhatsAppMessage(msg.title, msg.body, s.name),
                        );
                        if (!waUrl) return null;
                        return (
                          <a
                            key={`${msg.id}-${s.id}`}
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-base font-bold text-slate-950 hover:bg-[#1ebe5d]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{s.name} ({s.phone})</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        );
                      })}
                      {targetSchools.every((s) => !buildWhatsAppUrl(s.phone, msg.body)) && (
                        <span className="text-base text-slate-600">
                          No valid school WhatsApp numbers found for this message.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
