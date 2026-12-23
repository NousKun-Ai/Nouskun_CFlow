'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Menu, Clock, ShieldCheck, Bell, CheckCircle2, AtSign, Reply, MessageCircle, Check } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatTodayHeaderIST, getCurrentTimeIST } from '@/lib/ist-date';

interface NavbarProps {
  onMenuToggle: () => void;
  brandName?: string;
  showCreateQuickModal?: () => void;
}

interface NotificationItem {
  id: string;
  brandSlug?: string | null;
  brandName?: string | null;
  senderName: string;
  type: string;
  preview: string;
  isRead: boolean;
  createdAt: string;
}

export function Navbar({ onMenuToggle, brandName }: NavbarProps) {
  const router = useRouter();
  const [istTime, setIstTime] = useState<string>('');
  const [istDate, setIstDate] = useState<string>('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const updateTime = () => {
      setIstTime(getCurrentTimeIST());
      setIstDate(formatTodayHeaderIST());
    };
    updateTime();
    loadNotifications();
    const timeInt = setInterval(updateTime, 30000);
    const notifInt = setInterval(loadNotifications, 8000);
    return () => {
      clearInterval(timeInt);
      clearInterval(notifInt);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const handleOpenNotification = async (n: NotificationItem) => {
    if (!n.isRead) {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: n.id }),
      });
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setShowNotifs(false);
    if (n.brandSlug) {
      router.push(`/brands/${n.brandSlug}`);
      setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent('nk:open-chat', { detail: { brandSlug: n.brandSlug } })
        );
      }, 250);
    }
  };

  const notifIcon = (type: string) => {
    if (type === 'UPDATE') return <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />;
    if (type === 'MENTION') return <AtSign size={14} className="text-pink-600 shrink-0" />;
    if (type === 'REPLY') return <Reply size={14} className="text-rose-500 shrink-0" />;
    return <MessageCircle size={14} className="text-pink-400 shrink-0" />;
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-[#FDF7E1]/95 backdrop-blur-md border-b border-[#E5DCB8] px-4 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {/* Mobile Hamburger Menu Toggle */}
        <button
          onClick={onMenuToggle}
          className="lg:hidden p-2 rounded-xl text-[#093189] hover:bg-[#E4EAF7] transition"
          aria-label="Open navigation menu"
        >
          <Menu size={22} />
        </button>

        <div className="flex items-center gap-2.5">
          <img
            src="/brand/nouskun-mark.jpg"
            alt="NousKūn"
            className="w-8 h-8 rounded-lg object-cover border border-[#093189]/20 shadow-xs sm:hidden"
          />
          <h1 className="text-lg sm:text-xl font-anton tracking-wide uppercase text-[#093189] truncate">
            {brandName ? `${brandName}` : 'Social Media Organiser'}
          </h1>
          <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-anton tracking-wider uppercase bg-[#FC0500] text-[#FDF7E1]">
            Brandlabs
          </span>
        </div>
      </div>

      {/* Right controls: Notifications, IST Clock & Status */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Live Notification Bell */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifs((v) => !v);
              loadNotifications();
            }}
            className="relative p-2 rounded-full bg-white/90 border border-pink-200 text-pink-700 hover:bg-pink-100 transition shadow-2xs"
            aria-label="Notifications"
            title="Team & client chat notifications"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-pink-600 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-3xl border border-pink-200 shadow-2xl shadow-pink-500/15 overflow-hidden z-50 animate-fadeIn">
              <div className="px-4 py-3 bg-pink-50/80 border-b border-pink-100 flex items-center justify-between">
                <span className="text-xs font-bold text-pink-950">
                  Notifications ({unreadCount} new)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-700 hover:text-pink-950"
                  >
                    <Check size={12} />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-pink-100">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-pink-400">
                    No notifications yet. You&apos;ll see tags, replies, and Updated alerts here.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleOpenNotification(n)}
                      className={`w-full px-4 py-3 text-left flex items-start gap-2.5 hover:bg-pink-50 transition ${
                        !n.isRead ? 'bg-pink-50/60' : 'bg-white'
                      }`}
                    >
                      <div className="mt-0.5">{notifIcon(n.type)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-pink-900 truncate">
                            {n.brandName || 'Workspace'}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
                              n.type === 'UPDATE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : n.type === 'MENTION'
                                ? 'bg-pink-200 text-pink-900'
                                : 'bg-pink-100 text-pink-700'
                            }`}
                          >
                            {n.type}
                          </span>
                        </div>
                        <div className="text-xs text-pink-800/90 mt-0.5 line-clamp-2">
                          {n.preview}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* IST Clock pill */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 border border-pink-200 text-xs font-medium text-pink-900 shadow-xs">
          <Clock size={13} className="text-pink-500" />
          <span>{istDate || 'India Time (IST)'}</span>
          <span className="text-pink-400">•</span>
          <span className="font-mono text-pink-700 font-semibold">{istTime || '12:00'} IST</span>
        </div>

        {/* Test Mode pill */}
        <Link
          href="/settings"
          title="Publishing mode status: click to manage credentials in Settings"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100/80 transition"
        >
          <ShieldCheck size={13} className="text-amber-600" />
          <span className="hidden sm:inline">Sandbox</span>
          <span>Test Mode</span>
        </Link>
      </div>
    </header>
  );
}
