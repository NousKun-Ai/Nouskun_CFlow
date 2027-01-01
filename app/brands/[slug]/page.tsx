'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Calendar as CalendarIcon,
  Plus,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MoreVertical,
  Layers,
  Film,
  Sparkles,
  Clock,
  List,
  Grid,
  Settings,
  ArrowRight,
  FileText,
  Send,
  CheckCircle2,
  AlertCircle,
  Music,
} from 'lucide-react';
import { Instagram } from '@/components/icons/Instagram';
import { getTodayIST, formatFriendlyDate } from '@/lib/ist-date';
import {
  getMonthDays,
  DAYS_OF_WEEK,
  isDateInFutureMonth,
  MonthData,
} from '@/lib/calendar-utils';
import { StatusBadge } from '@/components/StatusBadge';
import { FormatBadge } from '@/components/FormatBadge';
import { BrandChatWidget } from '@/components/BrandChatWidget';

interface Brand {
  id: string;
  name: string;
  slug: string;
  handle: string;
  notionUrl: string;
  instagramConnected: boolean;
}

interface ContentItem {
  id: string;
  brandId: string;
  title: string;
  format: string;
  entryType?: string | null;
  plannedDate: string;
  plannedTime?: string | null;
  status: string;
  instagramPermalink?: string | null;
  captionDraft?: string | null;
  audioUrl?: string | null;
  pendingChanges?: string | null;
  changeStatus?: string | null;
}


export default function BrandCalendarPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();

  const [brand, setBrand] = useState<Brand | null>(null);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Today in IST
  const [todayStr, setTodayStr] = useState<string>('2026-11-23');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(10); // November (0-indexed)
  const [selectedAgendaDate, setSelectedAgendaDate] = useState<string>('2026-11-23');
  const [stackedMonthsCount, setStackedMonthsCount] = useState<number>(3);
  const [mobileView, setMobileView] = useState<'agenda' | 'grid'>('agenda');

  useEffect(() => {
    const t = getTodayIST();
    setTodayStr(t);
    const [y, m] = t.split('-').map(Number);
    setSelectedYear(y);
    setSelectedMonth(m - 1);
    setSelectedAgendaDate(t);
  }, []);

  // Date cell dropdown menus open state: { [dateStr: string]: boolean }
  const [activeMenuDate, setActiveMenuDate] = useState<string | null>(null);

  // Load Brand and Content Items
  const loadBrandData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/brands/${slug}`);
      const data = await res.json();
      if (data.brand) {
        setBrand(data.brand);
      }

      // Load all content items for this brand
      const itemsRes = await fetch(`/api/content-items?brandSlug=${slug}`);
      const itemsData = await itemsRes.json();
      if (itemsData.items) {
        setContentItems(itemsData.items);
      }
    } catch (err) {
      console.error('Failed to load brand calendar data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBrandData();
  }, [slug]);

  // Jump to Today
  const handleJumpToToday = () => {
    const [y, m] = todayStr.split('-').map(Number);
    setSelectedYear(y);
    setSelectedMonth(m - 1);
    setSelectedAgendaDate(todayStr);
  };

  // Open existing item on this date (never duplicate!), or create one first and open Plan / Post
  const handleOpenWorkflowOnDate = async (
    dateStr: string,
    workflow: 'plan' | 'composer',
    forceNew = false
  ) => {
    setActiveMenuDate(null);
    if (!brand) return;

    if (!forceNew) {
      const existing = itemsByDate[dateStr]?.[0];
      if (existing) {
        if (workflow === 'composer') {
          router.push(`/brands/${brand.slug}/composer/${existing.id}`);
        } else {
          router.push(`/brands/${brand.slug}/plan/${existing.id}`);
        }
        return;
      }
    }

    try {
      const res = await fetch('/api/content-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: brand.id,
          brandSlug: brand.slug,
          title: 'Untitled Post',
          format: 'REEL',
          entryType: workflow === 'composer' ? 'POST' : 'PLAN',
          plannedDate: dateStr,
          plannedTime: '18:00',
          status: 'IDEA',
        }),
      });
      const data = await res.json();
      if (data.item) {
        if (workflow === 'composer') {
          router.push(`/brands/${brand.slug}/composer/${data.item.id}`);
        } else {
          router.push(`/brands/${brand.slug}/plan/${data.item.id}`);
        }
      }
    } catch (err) {
      console.error('Failed to open/create item on date', err);
    }
  };

  // Keep backwards compatibility for "+ New" menu items
  const handleActionOnDate = async (
    dateStr: string,
    workflow: 'composer' | 'plan'
  ) => handleOpenWorkflowOnDate(dateStr, workflow, true);

  // Default + button behavior:
  // - Current month: open Post Composer with brand and chosen date filled in.
  // - Next month and later: open Content Plan with brand and chosen date filled in.
  const handleDefaultAddClick = (dateStr: string) => {
    const isFuture = isDateInFutureMonth(dateStr);
    handleActionOnDate(dateStr, isFuture ? 'plan' : 'composer');
  };

  // Generate stacked months list starting from selectedYear & selectedMonth
  const stackedMonths: MonthData[] = [];
  for (let i = 0; i < stackedMonthsCount; i++) {
    let m = selectedMonth + i;
    let y = selectedYear;
    while (m > 11) {
      m -= 12;
      y += 1;
    }
    stackedMonths.push(getMonthDays(y, m));
  }

  // Items grouped by date
  const itemsByDate: Record<string, ContentItem[]> = {};
  for (const item of contentItems) {
    if (!itemsByDate[item.plannedDate]) {
      itemsByDate[item.plannedDate] = [];
    }
    itemsByDate[item.plannedDate].push(item);
  }

  if (isLoading && !brand) {
    return (
      <div className="py-20 text-center text-pink-400 font-medium animate-pulse">
        Loading brand calendar...
      </div>
    );
  }

  if (!brand) {
    return (
      <div className="py-20 text-center text-pink-600 font-medium">
        Brand not found.{' '}
        <Link href="/" className="underline text-pink-800">
          Go back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 animate-fadeIn">
      {/* Brand Header & Quick Actions */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-3 h-3 rounded-full bg-pink-500 shadow-xs" />
            <span className="text-xs font-semibold tracking-wider uppercase text-pink-500">
              Brand Calendar
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-pink-950">
            {brand.name}
          </h1>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            {brand.handle ? (
              <span className="text-xs font-mono font-medium text-pink-700 bg-pink-50 px-2.5 py-0.5 rounded-full border border-pink-200">
                {brand.handle.startsWith('@') ? brand.handle : `@${brand.handle}`}
              </span>
            ) : (
              <Link
                href={`/settings?brand=${brand.slug}`}
                className="text-xs font-medium text-pink-400 hover:text-pink-600 underline"
              >
                + Add Instagram handle
              </Link>
            )}

            {brand.notionUrl ? (
              <a
                href={brand.notionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-pink-600 hover:text-pink-800 bg-pink-50 px-2 py-0.5 rounded-full border border-pink-200"
              >
                <span>Notion Workspace</span>
                <ExternalLink size={11} />
              </a>
            ) : (
              <Link
                href={`/settings?focus=notion&brand=${brand.slug}`}
                className="text-xs font-medium text-pink-400 hover:text-pink-600 underline"
              >
                + Set Notion link
              </Link>
            )}

            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-pink-100/70 text-pink-800 border border-pink-200">
              {contentItems.length} total posts
            </span>
          </div>
        </div>

        {/* Top Controls: Year/Month Jump, Today Button & Mobile View Toggle */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Mobile Agenda vs Grid Toggle */}
          <div className="lg:hidden flex items-center bg-pink-50 p-1 rounded-2xl border border-pink-200">
            <button
              onClick={() => setMobileView('agenda')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                mobileView === 'agenda'
                  ? 'bg-pink-600 text-white shadow-xs'
                  : 'text-pink-700 hover:text-pink-950'
              }`}
            >
              <List size={14} />
              <span>Agenda</span>
            </button>
            <button
              onClick={() => setMobileView('grid')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                mobileView === 'grid'
                  ? 'bg-pink-600 text-white shadow-xs'
                  : 'text-pink-700 hover:text-pink-950'
              }`}
            >
              <Grid size={14} />
              <span>Grid</span>
            </button>
          </div>

          {/* Month Jump Selector */}
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="px-3 py-2 bg-pink-50/70 border border-pink-200 rounded-xl text-xs font-semibold text-pink-900 focus:outline-none focus:ring-2 focus:ring-pink-400"
          >
            {[
              'January',
              'February',
              'March',
              'April',
              'May',
              'June',
              'July',
              'August',
              'September',
              'October',
              'November',
              'December',
            ].map((mName, i) => (
              <option key={mName} value={i}>
                {mName}
              </option>
            ))}
          </select>

          {/* Year Jump Selector (Supports past and future years dynamically e.g. 2025 through 2030) */}
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3 py-2 bg-pink-50/70 border border-pink-200 rounded-xl text-xs font-semibold text-pink-900 focus:outline-none focus:ring-2 focus:ring-pink-400"
          >
            {[2025, 2026, 2027, 2028, 2029, 2030].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {/* Today Button */}
          <button
            onClick={handleJumpToToday}
            className="px-3 py-2 text-xs font-semibold text-pink-700 bg-pink-100 hover:bg-pink-200 rounded-xl border border-pink-200 transition"
          >
            Today
          </button>
        </div>
      </div>

      {/* MOBILE AGENDA VIEW (Default on mobile devices) */}
      <div className={`lg:hidden ${mobileView === 'agenda' ? 'block' : 'hidden'}`}>
        <div className="bg-white rounded-3xl p-5 border border-pink-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <div>
              <h2 className="text-base font-serif font-bold text-pink-950">Mobile Agenda</h2>
              <p className="text-xs text-pink-600">Select any date to review or add posts.</p>
            </div>

            {/* Quick date picker */}
            <input
              type="date"
              value={selectedAgendaDate}
              onChange={(e) => setSelectedAgendaDate(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-pink-50 border border-pink-200 rounded-xl text-pink-950 font-mono"
            />
          </div>

          {/* Add post for selected date */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-pink-50/60 border border-pink-200">
            <div>
              <div className="text-xs font-bold text-pink-900">
                {selectedAgendaDate === todayStr ? 'Today' : formatFriendlyDate(selectedAgendaDate)}
              </div>
              <div className="text-[11px] text-pink-600">
                {(itemsByDate[selectedAgendaDate] || []).length} scheduled
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenWorkflowOnDate(selectedAgendaDate, 'plan')}
                className="btn-pink-secondary px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"
              >
                <FileText size={13} />
                <span>Plan</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenWorkflowOnDate(selectedAgendaDate, 'composer')}
                className="btn-pink-primary px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shadow-xs"
              >
                <Send size={13} />
                <span>Post</span>
              </button>
            </div>
          </div>

          {/* List of ALL dates in the selected month (including empty dates like Mon 7 Dec) */}
          <div className="space-y-3 pt-2">
            {(stackedMonths[0]?.days || [])
              .filter((d) => d.isCurrentMonth)
              .map((day) => {
                const dateKey = day.dateStr;
                const items = itemsByDate[dateKey] || [];
                return (
                  <div
                    key={dateKey}
                    className={`rounded-2xl border p-3 space-y-2 ${
                      day.isToday
                        ? 'bg-pink-50/70 border-[#093189] ring-1 ring-[#093189]/25'
                        : 'bg-white border-pink-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Link
                        href={`/brands/${brand.slug}/date/${dateKey}`}
                        className="flex items-center gap-2 flex-wrap group"
                      >
                        <span className="text-xs font-bold font-mono text-[#093189] group-hover:underline">
                          {dateKey === todayStr
                            ? `Today (${formatFriendlyDate(dateKey)})`
                            : formatFriendlyDate(dateKey)}
                        </span>
                        {items.some((i) => i.changeStatus === 'POSTED') ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-green-600 text-white text-[10px] font-bold">
                            <Send size={10} />
                            Posted
                          </span>
                        ) : items.some((i) => i.changeStatus === 'SCHEDULED') ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#093189] text-[#FDF7E1] text-[10px] font-bold">
                            <Clock size={10} />
                            Scheduled
                          </span>
                        ) : items.some((i) => i.changeStatus === 'APPROVED') ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold">
                            <CheckCircle2 size={10} />
                            Approved
                          </span>
                        ) : items.some((i) => i.changeStatus === 'PENDING_CHANGES') ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-bold">
                            <AlertCircle size={10} />
                            Pending changes
                          </span>
                        ) : items.some((i) => i.changeStatus === 'CHANGES_UPDATED') ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-[10px] font-bold">
                            <CheckCircle2 size={10} />
                            Changes updated
                          </span>
                        ) : null}
                      </Link>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenWorkflowOnDate(dateKey, 'plan')}
                          className="px-2.5 py-1 rounded-lg bg-[#FDF7E1] hover:bg-pink-100 border border-[#093189]/30 text-[#093189] text-[11px] font-bold flex items-center gap-1"
                        >
                          <FileText size={11} />
                          <span>Plan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenWorkflowOnDate(dateKey, 'composer')}
                          className="px-2.5 py-1 rounded-lg bg-[#093189] hover:bg-[#06215E] text-[#FDF7E1] text-[11px] font-bold flex items-center gap-1"
                        >
                          <Send size={11} />
                          <span>Post</span>
                        </button>
                      </div>
                    </div>

                    {items.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {items.map((item) => {
                          const targetHref =
                            item.entryType === 'POST'
                              ? `/brands/${brand.slug}/composer/${item.id}`
                              : `/brands/${brand.slug}/plan/${item.id}`;
                          return (
                            <Link
                              key={item.id}
                              href={targetHref}
                              className="block p-2.5 bg-pink-50/60 hover:bg-pink-100 rounded-xl border border-pink-200/80 space-y-1 transition"
                            >
                              <FormatBadge format={item.format} />
                              <div className="text-sm font-semibold text-pink-950 truncate">
                                {item.title}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* MONTH GRID VIEW (Desktop Default & Mobile Grid Toggle) */}
      <div className={`space-y-10 ${mobileView === 'grid' ? 'block' : 'hidden lg:block'}`}>
        {stackedMonths.map((m) => (
          <div
            key={`${m.year}-${m.month}`}
            className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm transition-all"
          >
            {/* Month Header */}
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-pink-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-pink-100 flex items-center justify-center text-pink-600">
                  <CalendarIcon size={16} />
                </div>
                <h2 className="text-xl font-serif font-bold text-pink-950">
                  {m.monthName} {m.year}
                </h2>
              </div>

              <div className="text-xs text-pink-600 font-medium">
                {m.days.filter((d) => d.isCurrentMonth && (itemsByDate[d.dateStr] || []).length > 0).length} active days
              </div>
            </div>

            {/* Day of Week Headers */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
              {DAYS_OF_WEEK.map((day) => (
                <div
                  key={day}
                  className="text-center text-xs font-bold text-pink-500 uppercase tracking-wider py-1"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid Cells */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {m.days.map((day) => {
                const dayItems = itemsByDate[day.dateStr] || [];
                const isTodayCell = day.isToday;
                const isMenuOpen = activeMenuDate === day.dateStr;
                const hasPosted = dayItems.some((i) => i.changeStatus === 'POSTED');
                const hasScheduled =
                  !hasPosted && dayItems.some((i) => i.changeStatus === 'SCHEDULED');
                const hasApproved =
                  !hasPosted &&
                  !hasScheduled &&
                  dayItems.some((i) => i.changeStatus === 'APPROVED');
                const hasPendingChanges =
                  !hasPosted &&
                  !hasScheduled &&
                  !hasApproved &&
                  dayItems.some((i) => i.changeStatus === 'PENDING_CHANGES');
                const hasChangesUpdated =
                  !hasPosted &&
                  !hasScheduled &&
                  !hasApproved &&
                  !hasPendingChanges &&
                  dayItems.some((i) => i.changeStatus === 'CHANGES_UPDATED');

                return (
                  <div
                    key={day.dateStr}
                    onClick={() => handleOpenWorkflowOnDate(day.dateStr, 'plan')}
                    title={`Open Plan or Post for ${day.dateStr}`}
                    className={`min-h-[128px] sm:min-h-[152px] p-2 rounded-2xl border transition-all flex flex-col justify-between relative group cursor-pointer ${
                      !day.isCurrentMonth
                        ? 'bg-pink-50/20 border-pink-100/50 opacity-55 hover:opacity-90'
                        : isTodayCell
                        ? 'bg-pink-50/80 border-[#093189] ring-2 ring-[#093189]/25 shadow-xs'
                        : 'bg-white border-pink-100 hover:border-[#093189]/50 hover:bg-pink-50/30'
                    }`}
                  >
                    {/* Top Row: Date Number, Today Badge, and + Action Button */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenWorkflowOnDate(day.dateStr, 'plan');
                          }}
                          title={`Open Plan for ${day.dateStr}`}
                          className={`text-xs sm:text-sm font-semibold font-mono hover:scale-105 transition ${
                            isTodayCell
                              ? 'w-6 h-6 rounded-full bg-[#093189] text-[#FDF7E1] flex items-center justify-center text-xs'
                              : 'text-[#093189] hover:underline'
                          }`}
                        >
                          {day.dayNumber}
                        </button>
                        {isTodayCell && (
                          <span className="hidden sm:inline-block text-[9px] font-bold uppercase tracking-wider text-[#FDF7E1] bg-[#FC0500] px-1 rounded">
                            Today
                          </span>
                        )}
                      </div>

                      {/* Visible + button and Secondary Menu */}
                      <div
                        className="flex items-center gap-0.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* The visible + button */}
                        <button
                          type="button"
                          onClick={() => handleDefaultAddClick(day.dateStr)}
                          title={
                            day.isFutureMonth
                              ? 'Add new Plan'
                              : 'Add new Post'
                          }
                          className="w-6 h-6 rounded-lg bg-pink-100/80 hover:bg-pink-200 text-pink-700 flex items-center justify-center transition shadow-2xs"
                        >
                          <Plus size={13} />
                        </button>

                        {/* Secondary menu trigger */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveMenuDate(isMenuOpen ? null : day.dateStr)
                            }
                            title="More options"
                            className="w-5 h-6 rounded-lg text-pink-400 hover:text-pink-700 hover:bg-pink-100 flex items-center justify-center transition"
                          >
                            <MoreVertical size={12} />
                          </button>

                          {/* Secondary Menu Dropdown (Plan first, Post second) */}
                          {isMenuOpen && (
                            <div className="absolute right-0 top-7 z-30 w-36 bg-white rounded-xl shadow-xl border border-pink-200 py-1 text-xs animate-fadeIn">
                              <button
                                type="button"
                                onClick={() => handleActionOnDate(day.dateStr, 'plan')}
                                className="w-full text-left px-3 py-1.5 text-[#093189] hover:bg-pink-50 font-semibold flex items-center gap-1.5"
                              >
                                <FileText size={12} className="text-[#093189]" />
                                <span>New Plan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleActionOnDate(day.dateStr, 'composer')
                                }
                                className="w-full text-left px-3 py-1.5 text-[#093189] hover:bg-pink-50 font-semibold flex items-center gap-1.5"
                              >
                                <Send size={12} className="text-[#FC0500]" />
                                <span>New Post</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ALWAYS-VISIBLE Plan (1st) | Post (2nd) buttons on EVERY date */}
                    <div
                      className="grid grid-cols-2 gap-1 mt-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenWorkflowOnDate(day.dateStr, 'plan')}
                        className="py-1 rounded-lg bg-[#FDF7E1] hover:bg-pink-100 border border-[#093189]/30 text-[#093189] text-[10px] font-bold flex items-center justify-center gap-0.5 transition"
                        title="Open Content Plan for this date"
                      >
                        <FileText size={10} />
                        <span>Plan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenWorkflowOnDate(day.dateStr, 'composer')}
                        className="py-1 rounded-lg bg-[#093189] hover:bg-[#06215E] text-[#FDF7E1] text-[10px] font-bold flex items-center justify-center gap-0.5 transition"
                        title="Open Post page for this date"
                      >
                        <Send size={10} />
                        <span>Post</span>
                      </button>
                    </div>

                    {/* Status indicator BELOW the date number */}
                    {(hasPosted || hasScheduled || hasApproved || hasPendingChanges || hasChangesUpdated) && (
                      <div className="mt-1">
                        {hasPosted ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-green-600 text-white text-[9px] sm:text-[10px] font-bold leading-tight">
                            <Send size={9} className="shrink-0" />
                            <span className="truncate">Posted</span>
                          </span>
                        ) : hasScheduled ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#093189] text-[#FDF7E1] text-[9px] sm:text-[10px] font-bold leading-tight">
                            <Clock size={9} className="shrink-0" />
                            <span className="truncate">Scheduled</span>
                          </span>
                        ) : hasApproved ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-teal-600 text-white text-[9px] sm:text-[10px] font-bold leading-tight">
                            <CheckCircle2 size={9} className="shrink-0" />
                            <span className="truncate">Approved</span>
                          </span>
                        ) : hasPendingChanges ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200 text-[9px] sm:text-[10px] font-bold leading-tight">
                            <AlertCircle size={9} className="shrink-0" />
                            <span className="truncate">Pending changes</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-200 text-[9px] sm:text-[10px] font-bold leading-tight">
                            <CheckCircle2 size={9} className="shrink-0" />
                            <span className="truncate">Changes updated</span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Posts in Date Cell: Format + Title only, clicking opens directly to Plan or Post */}
                    <div
                      className="space-y-1 my-1 overflow-y-auto max-h-[82px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {dayItems.map((item) => {
                        const targetHref =
                          item.entryType === 'POST'
                            ? `/brands/${brand.slug}/composer/${item.id}`
                            : `/brands/${brand.slug}/plan/${item.id}`;
                        return (
                          <Link
                            key={item.id}
                            href={targetHref}
                            className="block p-1.5 rounded-lg bg-pink-100/75 hover:bg-pink-200/85 border border-pink-200/90 text-left transition space-y-1"
                            title={`Open ${item.entryType === 'POST' ? 'Post' : 'Plan'}: ${item.title}`}
                          >
                            <FormatBadge format={item.format} size="sm" />
                            <div className="text-[11px] font-semibold text-pink-950 truncate leading-tight">
                              {item.title}
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    <div className="h-1" />
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {/* Load more future months dynamically */}
        <div className="text-center pt-2">
          <button
            onClick={() => setStackedMonthsCount((prev) => prev + 2)}
            className="btn-pink-secondary px-5 py-2.5 rounded-2xl text-xs font-semibold shadow-2xs"
          >
            + Load following months
          </button>
        </div>
      </div>

      {/* WhatsApp-style Floating Brand Chat (pops up automatically on Nastea Rituals calendar) */}
      <BrandChatWidget
        brandSlug={brand.slug}
        brandName={brand.name}
        defaultOpenDesktop={brand.slug === 'nastea-rituals'}
      />
    </div>
  );
}
