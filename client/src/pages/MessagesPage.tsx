import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Avatar} from '../components/ui/Avatar';
import {StatusPill} from '../components/ui/StatusPill';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest} from '../lib/api';
import {formatMessageTimestamp, formatRelativeTime} from '../lib/time';
import type {
  ApplicationStatus,
  CoordinatorMessagesInboxResponse,
  MessageItem,
  MessageThreadResponse,
  SendMessageResponse,
  VolunteerMessagesInboxResponse,
} from '../types';

interface UnifiedThreadSummary {
  applicationId: string;
  eventId: string;
  eventTitle: string;
  displayName: string;
  avatar: string;
  subtitle: string;
  lastMessage: string;
  lastMessageAt: string;
  lastMessageFromMe: boolean;
  unreadCount: number;
  status: ApplicationStatus;
}

const MAX_MESSAGE_LENGTH = 1000;

function InboxSkeleton() {
  return (
    <div className="space-y-2 p-3 animate-pulse">
      {Array.from({length: 4}).map((_, idx) => (
        <div key={idx} className="rounded-2xl p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#DBEAFE] shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/3 rounded bg-[#DBEAFE]" />
            <div className="h-2.5 w-1/2 rounded bg-[#EAF4FF]" />
            <div className="h-2.5 w-4/5 rounded bg-[#EAF4FF]" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Shared two-pane Messages inbox for both coordinators (/api/coordinator/messages)
 * and volunteers (/api/messages/mine). Shows one pane at a time on mobile.
 */
export function MessagesPage() {
  const {user, token} = useAuth();
  const {showToast} = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const role = user?.role === 'coordinator' ? 'coordinator' : 'volunteer';
  const requestedAppId = searchParams.get('application') || '';
  const eventFilterId = searchParams.get('event') || '';

  const [threads, setThreads] = useState<UnifiedThreadSummary[]>([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [inboxError, setInboxError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeAppId, setActiveAppId] = useState<string>(requestedAppId);
  const [threadMeta, setThreadMeta] = useState<{
    applicationId: string;
    eventId: string;
    eventTitle: string;
    status: ApplicationStatus;
  } | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState('');

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const activeAppIdRef = useRef<string>(activeAppId);
  activeAppIdRef.current = activeAppId;

  const fetchInbox = useCallback(async () => {
    if (!token) return;
    setInboxLoading(true);
    setInboxError('');
    try {
      if (role === 'coordinator') {
        const res = await apiRequest<CoordinatorMessagesInboxResponse>(
          '/api/coordinator/messages',
          {token},
        );
        const mapped: UnifiedThreadSummary[] = res.items.map((item) => ({
          applicationId: item.applicationId,
          eventId: item.eventId,
          eventTitle: item.eventTitle,
          displayName: item.volunteerName,
          avatar: item.volunteerAvatar,
          subtitle: item.eventTitle,
          lastMessage: item.lastMessage,
          lastMessageAt: item.lastMessageAt,
          lastMessageFromMe: item.lastMessageFromMe,
          unreadCount: item.unreadCount,
          status: item.status,
        }));
        setThreads(mapped);
      } else {
        const res = await apiRequest<VolunteerMessagesInboxResponse>(
          '/api/messages/mine',
          {token},
        );
        const mapped: UnifiedThreadSummary[] = res.items.map((item) => ({
          applicationId: item.applicationId,
          eventId: item.eventId,
          eventTitle: item.eventTitle,
          displayName: item.organiserName || item.coordinatorName,
          avatar: item.organiserLogo,
          subtitle: item.eventTitle,
          lastMessage: item.lastMessage,
          lastMessageAt: item.lastMessageAt,
          lastMessageFromMe: item.lastMessageFromMe,
          unreadCount: item.unreadCount,
          status: item.status,
        }));
        setThreads(mapped);
      }
    } catch (err) {
      setInboxError(
        err instanceof Error ? err.message : 'Could not load your messages.',
      );
    } finally {
      setInboxLoading(false);
    }
  }, [token, role]);

  useEffect(() => {
    void fetchInbox();
  }, [fetchInbox]);

  // Sync URL ?application= parameter into activeAppId
  useEffect(() => {
    if (requestedAppId && requestedAppId !== activeAppId) {
      setActiveAppId(requestedAppId);
    }
  }, [requestedAppId, activeAppId]);

  const loadThread = useCallback(
    async (appId: string) => {
      if (!token || !appId) return;
      setThreadLoading(true);
      setThreadError('');
      setSendError('');
      try {
        const res = await apiRequest<MessageThreadResponse>(
          `/api/applications/${encodeURIComponent(appId)}/messages`,
          {token},
        );
        if (activeAppIdRef.current !== appId) return;
        setThreadMeta({
          applicationId: res.applicationId,
          eventId: res.eventId,
          eventTitle: res.eventTitle,
          status: res.status,
        });
        setMessages(res.items);

        // Mark unread messages from the other side as read
        const hasUnreadFromOther = res.items.some((m) => !m.isMine && !m.read);
        if (hasUnreadFromOther) {
          setThreads((prev) =>
            prev.map((t) => (t.applicationId === appId ? {...t, unreadCount: 0} : t)),
          );
          await apiRequest(
            `/api/applications/${encodeURIComponent(appId)}/messages/read`,
            {method: 'PATCH', token},
          ).catch(() => undefined);
          window.dispatchEvent(new Event('vh:notifications-updated'));
        }
      } catch (err) {
        if (activeAppIdRef.current !== appId) return;
        setThreadError(
          err instanceof Error ? err.message : 'Could not load this conversation.',
        );
      } finally {
        if (activeAppIdRef.current === appId) setThreadLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    if (!activeAppId) {
      setThreadMeta(null);
      setMessages([]);
      setThreadError('');
      return;
    }
    void loadThread(activeAppId);
  }, [activeAppId, loadThread]);

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
    }
  }, [messages.length, activeAppId]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (eventFilterId && t.eventId !== eventFilterId) return false;
      if (!q) return true;
      return (
        t.displayName.toLowerCase().includes(q) ||
        t.eventTitle.toLowerCase().includes(q) ||
        t.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [threads, searchQuery, eventFilterId]);

  const activeThreadSummary = useMemo(
    () => threads.find((t) => t.applicationId === activeAppId) || null,
    [threads, activeAppId],
  );

  const selectThread = (appId: string) => {
    setActiveAppId(appId);
    const next = new URLSearchParams(searchParams);
    next.set('application', appId);
    setSearchParams(next, {replace: true});
  };

  const clearSelectionMobile = () => {
    setActiveAppId('');
    const next = new URLSearchParams(searchParams);
    next.delete('application');
    setSearchParams(next, {replace: true});
  };

  const clearEventFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('event');
    setSearchParams(next, {replace: true});
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!token || !activeAppId || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSending(true);
    setSendError('');
    try {
      const res = await apiRequest<SendMessageResponse>(
        `/api/applications/${encodeURIComponent(activeAppId)}/messages`,
        {
          method: 'POST',
          token,
          body: {text: trimmed},
        },
      );
      setMessages((prev) => [...prev, res.item]);
      setDraft('');

      // Keep thread list synchronized (insert row if it was a brand-new thread)
      setThreads((prev) => {
        const exists = prev.some((t) => t.applicationId === activeAppId);
        if (exists) {
          const updated = prev.map((t) =>
            t.applicationId === activeAppId
              ? {
                  ...t,
                  lastMessage: res.item.text,
                  lastMessageAt: res.item.createdAt,
                  lastMessageFromMe: true,
                }
              : t,
          );
          return updated.sort(
            (a, b) =>
              new Date(b.lastMessageAt).getTime() -
              new Date(a.lastMessageAt).getTime(),
          );
        }
        if (threadMeta) {
          const fresh: UnifiedThreadSummary = {
            applicationId: activeAppId,
            eventId: threadMeta.eventId,
            eventTitle: threadMeta.eventTitle,
            displayName: role === 'coordinator' ? 'Applicant' : 'Coordinator',
            avatar: '',
            subtitle: threadMeta.eventTitle,
            lastMessage: res.item.text,
            lastMessageAt: res.item.createdAt,
            lastMessageFromMe: true,
            unreadCount: 0,
            status: threadMeta.status,
          };
          return [fresh, ...prev];
        }
        return prev;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send message.';
      setSendError(msg);
      showToast(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const totalUnread = useMemo(
    () => threads.reduce((acc, t) => acc + t.unreadCount, 0),
    [threads],
  );

  const counterpartName =
    activeThreadSummary?.displayName ||
    messages.find((m) => !m.isMine)?.fromName ||
    (role === 'coordinator' ? 'Applicant' : 'Coordinator');

  const counterpartAvatar =
    activeThreadSummary?.avatar ||
    messages.find((m) => !m.isMine)?.fromAvatar ||
    '';

  const headerEventId = threadMeta?.eventId || activeThreadSummary?.eventId || '';
  const headerEventTitle =
    threadMeta?.eventTitle || activeThreadSummary?.eventTitle || '';
  const headerStatus = threadMeta?.status || activeThreadSummary?.status;

  return (
    <AppShell role={role} maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="distressed-headline font-display text-4xl sm:text-5xl uppercase text-white tracking-tight leading-none">
              Messages
            </h1>
            <p className="font-body text-sm text-[#CBD5E1] mt-1.5">
              {role === 'coordinator'
                ? 'Direct conversations with event applicants.'
                : 'Questions and shift updates with event coordinators.'}
            </p>
          </div>
          {totalUnread > 0 ? (
            <span className="self-start sm:self-auto rounded-full bg-[#DC2626] text-white px-3.5 py-1 font-mono text-xs font-semibold">
              {totalUnread} unread
            </span>
          ) : null}
        </div>

        {/* Two-Pane Container */}
        <div className="rounded-3xl bg-white text-[#0B1D4D] border border-[#C9D6EA] shadow-[0_22px_50px_-12px_rgba(7,18,46,0.5)] overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[580px] md:h-[calc(100vh-230px)]">
          {/* Left Pane: Thread List */}
          <aside
            className={`md:col-span-4 border-b md:border-b-0 md:border-r border-[#E2E8F0] flex flex-col min-h-0 ${
              activeAppId ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-[#EEF2F7] space-y-2.5 shrink-0">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search conversations..."
                  aria-label="Search conversations"
                  className="w-full rounded-full bg-[#F4F8FF] border border-[#DBEAFE] pl-10 pr-4 py-2 font-body text-xs sm:text-sm text-[#0B1D4D] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>
              {eventFilterId ? (
                <div className="flex items-center justify-between gap-2 rounded-full bg-[#DBEAFE]/60 px-3 py-1">
                  <span className="font-label text-[11px] font-semibold text-[#1D4ED8] truncate">
                    Filtered by event
                  </span>
                  <button
                    type="button"
                    onClick={clearEventFilter}
                    className="font-label text-[11px] font-semibold text-[#0B1D4D] hover:underline cursor-pointer shrink-0"
                  >
                    Show all
                  </button>
                </div>
              ) : null}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#EEF2F7]">
              {inboxLoading ? (
                <InboxSkeleton />
              ) : inboxError ? (
                <div className="p-6 text-center flex flex-col items-center gap-3">
                  <AlertCircle className="w-6 h-6 text-[#B91C1C]" aria-hidden="true" />
                  <p className="font-body text-xs text-[#991B1B]">{inboxError}</p>
                  <button
                    type="button"
                    onClick={() => void fetchInbox()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] px-4 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#DBEAFE] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Try again</span>
                  </button>
                </div>
              ) : filteredThreads.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center gap-2.5">
                  <span className="w-11 h-11 rounded-2xl bg-[#EAF4FF] text-[#1D4ED8] flex items-center justify-center">
                    <MessageSquare className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                    {eventFilterId
                      ? 'No messages for this event yet'
                      : 'No conversations yet'}
                  </p>
                  <p className="font-body text-xs text-[#5B6B8C]">
                    {role === 'coordinator'
                      ? 'Open an applicant drawer and click Send message to start a thread.'
                      : 'Open My applications and click Messages on any card to contact the coordinator.'}
                  </p>
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const selected = thread.applicationId === activeAppId;
                  return (
                    <button
                      key={thread.applicationId}
                      type="button"
                      onClick={() => selectThread(thread.applicationId)}
                      className={`w-full px-4 py-3.5 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#EAF4FF]'
                          : thread.unreadCount > 0
                            ? 'bg-[#F4F9FF] hover:bg-[#EAF4FF]'
                            : 'bg-white hover:bg-[#F8FBFF]'
                      }`}
                    >
                      <Avatar
                        name={thread.displayName}
                        src={thread.avatar}
                        size="md"
                        tone="navy"
                        bordered={false}
                        className="shadow-none shrink-0 mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-title text-sm font-semibold text-[#07122E] truncate">
                            {thread.displayName}
                          </p>
                          <span className="font-mono text-[10px] text-[#5B6B8C] shrink-0">
                            {formatRelativeTime(thread.lastMessageAt)}
                          </span>
                        </div>
                        <p className="font-label text-[11px] font-medium text-[#1D4ED8] truncate mt-0.5">
                          {thread.eventTitle}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <p
                            className={`font-body text-xs truncate ${
                              thread.unreadCount > 0
                                ? 'text-[#0B1D4D] font-semibold'
                                : 'text-[#5B6B8C]'
                            }`}
                          >
                            {thread.lastMessageFromMe ? 'You: ' : ''}
                            {thread.lastMessage}
                          </p>
                          {thread.unreadCount > 0 ? (
                            <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#DC2626] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                              {thread.unreadCount}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Pane: Active Conversation */}
          <section
            className={`md:col-span-8 flex flex-col min-h-0 bg-[#F8FBFF] ${
              !activeAppId ? 'hidden md:flex' : 'flex'
            }`}
          >
            {!activeAppId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center gap-3">
                <span className="w-14 h-14 rounded-3xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
                  <MessageSquare className="w-7 h-7" aria-hidden="true" />
                </span>
                <h2 className="font-display text-2xl uppercase text-[#07122E] tracking-tight">
                  Select a conversation
                </h2>
                <p className="font-body text-sm text-[#5B6B8C] max-w-sm">
                  Choose a thread from the left to read messages, confirm shift details, or reply.
                </p>
              </div>
            ) : (
              <>
                {/* Conversation Header */}
                <div className="px-5 py-3.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={clearSelectionMobile}
                      aria-label="Back to conversations"
                      className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EAF4FF] text-[#0B1D4D] shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <Avatar
                      name={counterpartName}
                      src={counterpartAvatar}
                      size="md"
                      tone="navy"
                      bordered={false}
                      className="shadow-none shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-title text-sm sm:text-base font-semibold text-[#07122E] truncate">
                          {counterpartName}
                        </h2>
                        {headerStatus ? <StatusPill status={headerStatus} /> : null}
                      </div>
                      {headerEventTitle ? (
                        <p className="font-body text-xs text-[#5B6B8C] truncate">
                          {headerEventTitle}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {headerEventId ? (
                    <Link
                      to={
                        role === 'coordinator'
                          ? `/my-events/${headerEventId}/applicants`
                          : `/events/${headerEventId}`
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C9D6EA] bg-white hover:bg-[#EAF4FF] px-3.5 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] shrink-0 transition-colors"
                    >
                      <span className="hidden sm:inline">
                        {role === 'coordinator' ? 'View applicant' : 'View event'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>

                {/* Message Bubbles */}
                <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3">
                  {threadLoading ? (
                    <div className="space-y-3 animate-pulse">
                      <div className="h-14 w-2/3 rounded-2xl bg-[#DBEAFE]/70" />
                      <div className="h-14 w-1/2 rounded-2xl bg-[#0B1D4D]/15 ml-auto" />
                      <div className="h-16 w-3/4 rounded-2xl bg-[#DBEAFE]/70" />
                    </div>
                  ) : threadError ? (
                    <div className="rounded-2xl bg-[#FEE2E2]/70 border border-[#FECACA] p-5 text-center flex flex-col items-center gap-3">
                      <AlertCircle className="w-6 h-6 text-[#B91C1C]" aria-hidden="true" />
                      <p className="font-body text-sm text-[#991B1B]">{threadError}</p>
                      <button
                        type="button"
                        onClick={() => void loadThread(activeAppId)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#C9D6EA] px-4 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Try again</span>
                      </button>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-2">
                      <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                        Start the conversation
                      </p>
                      <p className="font-body text-xs text-[#5B6B8C] max-w-xs">
                        Send a quick note below about check-in details, roles, or timing.
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          msg.isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm font-body leading-relaxed whitespace-pre-wrap shadow-sm ${
                            msg.isMine
                              ? 'bg-[#0B1D4D] text-white rounded-br-md'
                              : 'bg-white border border-[#DBEAFE] text-[#0B1D4D] rounded-bl-md'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="font-mono text-[10px] text-[#5B6B8C] mt-1 px-1">
                          {msg.isMine ? 'You' : msg.fromName} ·{' '}
                          {formatMessageTimestamp(msg.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => void handleSend(e)}
                  className="p-4 bg-white border-t border-[#E2E8F0] shrink-0 flex flex-col gap-2"
                >
                  {sendError ? (
                    <p
                      role="alert"
                      className="font-body text-xs text-[#B91C1C] px-1"
                    >
                      {sendError}
                    </p>
                  ) : null}
                  <div className="flex items-end gap-2.5">
                    <textarea
                      rows={1}
                      maxLength={MAX_MESSAGE_LENGTH}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        if (sendError) setSendError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void handleSend();
                        }
                      }}
                      placeholder="Write a message..."
                      aria-label="Message text"
                      disabled={sending || Boolean(threadError)}
                      className="flex-1 max-h-32 rounded-2xl border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 resize-none disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || sending || Boolean(threadError)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] hover:bg-[#1D4ED8] text-white px-5 py-2.5 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{sending ? 'Sending…' : 'Send'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-[#94A3B8] px-1">
                    <span>Enter to send · Shift+Enter for new line</span>
                    <span className="tabular-nums">
                      {draft.length} / {MAX_MESSAGE_LENGTH}
                    </span>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
