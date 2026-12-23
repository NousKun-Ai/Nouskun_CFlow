'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageCircle,
  X,
  Send,
  Reply,
  AtSign,
  CheckCircle2,
  Users,
  Minimize2,
  ChevronDown,
} from 'lucide-react';

interface ChatMember {
  id: string;
  name: string;
  email: string;
  role: 'TEAM' | 'CLIENT';
  title?: string | null;
}

interface ChatMessageItem {
  id: string;
  brandId: string;
  senderEmail: string;
  senderName: string;
  senderRole: string;
  body: string;
  messageType: 'MESSAGE' | 'UPDATE';
  mentions: string[];
  replyToId?: string | null;
  replyTo?: {
    id: string;
    senderName: string;
    senderEmail: string;
    body: string;
    messageType: string;
  } | null;
  createdAt: string;
}

interface BrandChatWidgetProps {
  brandSlug: string;
  brandName: string;
  /** Auto-open as a pop-up on desktop (enabled on Nastea Rituals calendar) */
  defaultOpenDesktop?: boolean;
}

function formatTimeIST(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

function initials(name: string): string {
  return (name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function renderMessageWithMentions(text: string, isMine: boolean) {
  // Highlight @mentions neatly
  const parts = text.split(/(@[A-Za-z0-9._-]+(?:\s[A-Za-z]+)?)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('@') && part.length > 1) {
      return (
        <span
          key={idx}
          className={`font-bold px-1 py-0.5 rounded ${
            isMine ? 'bg-white/25 text-white' : 'bg-pink-100 text-pink-800'
          }`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function BrandChatWidget({
  brandSlug,
  brandName,
  defaultOpenDesktop = false,
}: BrandChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [currentUser, setCurrentUser] = useState<ChatMember | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const [input, setInput] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
  const [pendingMentions, setPendingMentions] = useState<string[]>([]);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const [isSending, setIsSending] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoOpenedRef = useRef(false);

  // Auto-open on desktop when requested (e.g. Nastea Rituals calendar)
  useEffect(() => {
    if (defaultOpenDesktop && !autoOpenedRef.current && typeof window !== 'undefined') {
      autoOpenedRef.current = true;
      if (window.innerWidth >= 1024) {
        setIsOpen(true);
      }
    }
  }, [defaultOpenDesktop, brandSlug]);

  // Listen for notification bell clicks asking to open this chat
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.brandSlug || detail.brandSlug === brandSlug) {
        setIsOpen(true);
        setTimeout(() => inputRef.current?.focus(), 150);
      }
    };
    window.addEventListener('nk:open-chat', handler);
    return () => window.removeEventListener('nk:open-chat', handler);
  }, [brandSlug]);

  const loadCurrentUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth');
      const data = await res.json();
      if (data.authenticated && data.user) {
        setCurrentUser(data.user);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadChat = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat?brandSlug=${encodeURIComponent(brandSlug)}`);
      const data = await res.json();
      if (data.messages) setMessages(data.messages);
      if (data.members) setMembers(data.members);
    } catch {
      // ignore transient network errors
    }
  }, [brandSlug]);

  const loadUnread = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications?brandSlug=${encodeURIComponent(brandSlug)}`);
      const data = await res.json();
      setUnreadCount(data.byBrand?.[brandSlug] || 0);
    } catch {
      // ignore
    }
  }, [brandSlug]);

  const markBrandRead = useCallback(async () => {
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true, brandSlug }),
      });
      setUnreadCount(0);
    } catch {
      // ignore
    }
  }, [brandSlug]);

  useEffect(() => {
    loadCurrentUser();
    loadChat();
    loadUnread();
  }, [loadCurrentUser, loadChat, loadUnread]);

  // Live polling for messages & unread badge
  useEffect(() => {
    const interval = setInterval(() => {
      if (isOpen) {
        loadChat();
      } else {
        loadUnread();
      }
    }, isOpen ? 4000 : 10000);
    return () => clearInterval(interval);
  }, [isOpen, loadChat, loadUnread]);

  // Mark notifications read whenever chat opens
  useEffect(() => {
    if (isOpen && unreadCount > 0) {
      markBrandRead();
    }
  }, [isOpen, unreadCount, markBrandRead]);

  // Scroll to bottom when messages change while open
  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, isOpen]);

  const handleInputChange = (val: string) => {
    setInput(val);
    const match = val.match(/@([A-Za-z0-9._-]*)$/);
    if (match) {
      setShowMentionMenu(true);
      setMentionFilter(match[1].toLowerCase());
    } else {
      setShowMentionMenu(false);
      setMentionFilter('');
    }
  };

  const insertMention = (member: ChatMember) => {
    const first = member.name.split(/\s+/)[0] || member.name;
    const tag = `@${first} `;
    if (input.match(/@([A-Za-z0-9._-]*)$/)) {
      setInput((prev) => prev.replace(/@([A-Za-z0-9._-]*)$/, tag));
    } else {
      setInput((prev) => (prev && !prev.endsWith(' ') ? `${prev} ${tag}` : `${prev}${tag}`));
    }
    setPendingMentions((prev) =>
      prev.includes(member.email) ? prev : [...prev, member.email]
    );
    setShowMentionMenu(false);
    setMentionFilter('');
    inputRef.current?.focus();
  };

  const sendMessage = async (type: 'MESSAGE' | 'UPDATE' = 'MESSAGE') => {
    const trimmed = input.trim();
    const text = trimmed || (type === 'UPDATE' ? 'Updated ✅' : '');
    if (!text || isSending) return;

    setIsSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandSlug,
          body: text,
          messageType: type,
          replyToId: replyTo?.id || null,
          mentions: pendingMentions,
        }),
      });
      const data = await res.json();
      if (data.message) {
        setMessages((prev) => [...prev, data.message]);
        setInput('');
        setReplyTo(null);
        setPendingMentions([]);
        setShowMentionMenu(false);
        setTimeout(() => {
          if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
          }
        }, 50);
      }
    } catch (err) {
      console.error('Failed to send message', err);
    } finally {
      setIsSending(false);
    }
  };

  const filteredMembers = members.filter((m) => {
    if (!mentionFilter) return true;
    return (
      m.name.toLowerCase().includes(mentionFilter) ||
      m.email.toLowerCase().includes(mentionFilter)
    );
  });

  const clientCount = members.filter((m) => m.role === 'CLIENT').length;
  const teamCount = members.filter((m) => m.role === 'TEAM').length;

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3">
      {/* FLOATING WHATSAPP-STYLE CHAT WINDOW */}
      {isOpen && (
        <div className="w-[calc(100vw-2rem)] sm:w-[390px] h-[540px] max-h-[calc(100vh-6rem)] bg-white rounded-3xl border border-pink-300/80 shadow-2xl shadow-pink-500/20 flex flex-col overflow-hidden animate-fadeIn">
          {/* Chat Header with Mascot Face & Cobalt Brandlabs Theme */}
          <div className="bg-[#093189] text-[#FDF7E1] px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b-2 border-[#FC0500]">
            <button
              type="button"
              onClick={() => setShowMembers((v) => !v)}
              className="flex items-center gap-2.5 text-left min-w-0 flex-1"
              title="Tap to see connected team & clients"
            >
              <div className="w-10 h-10 rounded-full bg-[#FDF7E1] flex items-center justify-center shrink-0 border-2 border-[#FDF7E1] overflow-hidden shadow-xs">
                <img
                  src="/brand/nouskun-mascot.png"
                  alt="Chat Mascot"
                  className="w-9 h-9 object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-anton tracking-wide uppercase leading-tight truncate flex items-center gap-1 text-[#FDF7E1]">
                  <span>{brandName}</span>
                  <ChevronDown size={13} className="opacity-80 shrink-0" />
                </div>
                <div className="text-[11px] text-[#FDF7E1]/80 truncate">
                  {teamCount} team • {clientCount} client{clientCount === 1 ? '' : 's'} connected
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowMembers((v) => !v)}
                className="p-1.5 rounded-xl hover:bg-white/20 transition"
                title="View connected members"
              >
                <Users size={16} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/20 transition"
                title="Minimize chat"
              >
                <Minimize2 size={16} />
              </button>
            </div>
          </div>

          {/* Expandable Connected Members Drawer */}
          {showMembers && (
            <div className="bg-pink-50/90 border-b border-pink-200 px-3 py-2.5 max-h-40 overflow-y-auto space-y-1.5 shrink-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-pink-600 px-1">
                Connected in {brandName} Chat (tap to tag)
              </div>
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    insertMention(m);
                    setShowMembers(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-white hover:bg-pink-100 border border-pink-200/70 text-left transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-pink-950 truncate">
                      {m.name}
                    </div>
                    <div className="text-[10px] font-mono text-pink-500 truncate">
                      {m.email}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                      m.role === 'CLIENT'
                        ? 'bg-purple-100 text-purple-800 border border-purple-200'
                        : 'bg-pink-100 text-pink-800 border border-pink-200'
                    }`}
                  >
                    {m.role}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Messages Stream (subtle Cream & Cobalt WhatsApp feel) */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-gradient-to-b from-[#FDF7E1] via-[#F7F1D8] to-[#E4EAF7]/60"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 text-[#093189] space-y-2.5">
                <img
                  src="/brand/nouskun-mascot.png"
                  alt="NousKūn Chat Mascot"
                  className="w-24 h-24 object-contain drop-shadow-md"
                />
                <div className="text-base font-anton uppercase tracking-wide text-[#093189]">
                  Start the {brandName} chat
                </div>
                <p className="text-[11px] text-[#1644A8] leading-relaxed">
                  Type <strong>@</strong> to tag any team member or client, hit <strong>Reply</strong> on a message, or tap <strong>Mark Updated</strong> to notify the whole team.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine =
                  currentUser &&
                  msg.senderEmail.toLowerCase() === currentUser.email.toLowerCase();
                const isUpdate = msg.messageType === 'UPDATE';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group`}
                  >
                    <div
                      className={`max-w-[84%] rounded-2xl px-3 py-2 shadow-xs border relative ${
                        isUpdate
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                          : isMine
                          ? 'bg-gradient-to-br from-pink-500 to-rose-500 text-white border-pink-500 rounded-tr-sm'
                          : 'bg-white text-pink-950 border-pink-200/80 rounded-tl-sm'
                      }`}
                    >
                      {/* Sender Name & Role for others */}
                      {!isMine && (
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span
                            className={`text-[11px] font-bold ${
                              isUpdate ? 'text-emerald-900' : 'text-pink-700'
                            }`}
                          >
                            {msg.senderName}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-full ${
                              msg.senderRole === 'CLIENT'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-pink-100 text-pink-700'
                            }`}
                          >
                            {msg.senderRole === 'CLIENT' ? 'Client' : 'Team'}
                          </span>
                        </div>
                      )}

                      {/* Quoted Reply */}
                      {msg.replyTo && (
                        <div
                          className={`mb-1.5 px-2 py-1 rounded-lg border-l-2 text-[10px] ${
                            isMine && !isUpdate
                              ? 'bg-white/15 border-white text-pink-50'
                              : 'bg-pink-50 border-pink-400 text-pink-800'
                          }`}
                        >
                          <div className="font-bold">{msg.replyTo.senderName}</div>
                          <div className="truncate opacity-90">{msg.replyTo.body}</div>
                        </div>
                      )}

                      {/* Update badge */}
                      {isUpdate && (
                        <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-0.5">
                          <CheckCircle2 size={11} />
                          <span>Status Updated • Team Notified</span>
                        </div>
                      )}

                      {/* Body */}
                      <div className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                        {renderMessageWithMentions(msg.body, Boolean(isMine && !isUpdate))}
                      </div>

                      {/* Footer: Timestamp + Reply */}
                      <div
                        className={`flex items-center justify-end gap-2 mt-1 text-[9px] ${
                          isMine && !isUpdate ? 'text-pink-100' : 'text-pink-400'
                        }`}
                      >
                        <span>{formatTimeIST(msg.createdAt)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(msg);
                            inputRef.current?.focus();
                          }}
                          className={`inline-flex items-center gap-0.5 font-semibold hover:underline ${
                            isMine && !isUpdate ? 'text-white' : 'text-pink-600'
                          }`}
                          title="Reply to this message"
                        >
                          <Reply size={10} />
                          <span>Reply</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* @Mention Autocomplete Dropdown */}
          {showMentionMenu && filteredMembers.length > 0 && (
            <div className="bg-white border-t border-pink-200 max-h-40 overflow-y-auto divide-y divide-pink-100 shrink-0">
              {filteredMembers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => insertMention(m)}
                  className="w-full px-3 py-2 flex items-center justify-between hover:bg-pink-50 text-left transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-pink-950 truncate">{m.name}</div>
                    <div className="text-[10px] font-mono text-pink-500 truncate">{m.email}</div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                      m.role === 'CLIENT'
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-pink-100 text-pink-800'
                    }`}
                  >
                    {m.role}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Reply Preview Bar */}
          {replyTo && (
            <div className="px-3 py-2 bg-pink-50 border-t border-pink-200 flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 border-l-2 border-pink-500 pl-2">
                <div className="text-[10px] font-bold text-pink-800">
                  Replying to {replyTo.senderName}
                </div>
                <div className="text-[11px] text-pink-600 truncate">{replyTo.body}</div>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="p-1 text-pink-400 hover:text-pink-700"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Composer Bar */}
          <div className="p-2.5 bg-white border-t border-pink-200 shrink-0 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowMentionMenu((v) => !v);
                  setMentionFilter('');
                  inputRef.current?.focus();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-[10px] font-semibold transition"
                title="Tag a team member or client"
              >
                <AtSign size={11} />
                <span>Tag</span>
              </button>

              <button
                type="button"
                onClick={() => sendMessage('UPDATE')}
                disabled={isSending}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold transition disabled:opacity-50"
                title="Post an Updated status and notify the whole team"
              >
                <CheckCircle2 size={11} />
                <span>Mark Updated</span>
              </button>

              {currentUser && (
                <span className="text-[9px] font-mono text-pink-400 truncate ml-auto">
                  as {currentUser.name.split(' ')[0]}
                </span>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage('MESSAGE');
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="Message... (type @ to tag)"
                className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-pink-50/70 border border-pink-200 text-xs text-pink-950 placeholder-pink-400 focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                className="w-9 h-9 rounded-full btn-pink-primary flex items-center justify-center shrink-0 disabled:opacity-40"
                title="Send message"
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toggle Button with Mascot Face */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="relative flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-full bg-[#093189] hover:bg-[#06215E] text-[#FDF7E1] border-2 border-[#FDF7E1] shadow-xl shadow-[#093189]/35 text-sm font-anton tracking-wide uppercase transition hover:scale-105"
        aria-label={`Open ${brandName} chat`}
      >
        <div className="w-10 h-10 rounded-full bg-[#FDF7E1] overflow-hidden flex items-center justify-center border border-[#FC0500]/40 shrink-0">
          {isOpen ? (
            <X size={20} className="text-[#093189]" />
          ) : (
            <img
              src="/brand/nouskun-mascot.png"
              alt="Open Chat"
              className="w-9 h-9 object-contain"
            />
          )}
        </div>
        <span className="hidden sm:inline">{isOpen ? 'Close Chat' : `${brandName} Chat`}</span>
        {unreadCount > 0 && !isOpen && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#FC0500] text-[#FDF7E1] text-[10px] font-bold flex items-center justify-center border-2 border-[#FDF7E1] shadow-sm font-sans">
            {unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}
