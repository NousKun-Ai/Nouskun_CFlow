'use client';

import React, { useState, useEffect } from 'react';
import { formatTodayHeaderIST, getCurrentTimeIST } from '@/lib/ist-date';
import { TodoListSection } from '@/components/home/TodoListSection';
import { PrioritiesSection } from '@/components/home/PrioritiesSection';
import { PendingTodaySection } from '@/components/home/PendingTodaySection';
import { InstagramTodaySection } from '@/components/home/InstagramTodaySection';
import { Sparkles } from 'lucide-react';


export default function HomePage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [todayFormatted, setTodayFormatted] = useState('Monday, 23 November 2026');
  const [timeFormatted, setTimeFormatted] = useState('18:00');

  useEffect(() => {
    setTodayFormatted(formatTodayHeaderIST());
    setTimeFormatted(getCurrentTimeIST());
    const interval = setInterval(() => {
      setTimeFormatted(getCurrentTimeIST());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleDataChanged = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* Home Greeting & IST Date Header (NousKūn Cobalt + Cream + Red + Mascot) */}
      <div className="bg-[#093189] text-[#FDF7E1] p-5 sm:p-6 rounded-3xl border border-[#06215E] shadow-lg shadow-[#093189]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4 overflow-hidden relative">
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-xs font-anton uppercase tracking-widest text-[#FDF7E1]/90 mb-1">
            <span className="px-2 py-0.5 rounded bg-[#FC0500] text-[#FDF7E1] text-[10px]">
              Brandlabs
            </span>
            <span>NousKūn Daily Operating System</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-anton uppercase tracking-wide text-[#FDF7E1]">
            Today in India
          </h1>
          <p className="text-sm font-medium text-[#FDF7E1]/90 mt-1">
            {todayFormatted} • <span className="font-mono font-semibold text-[#FDF7E1]">{timeFormatted} IST</span>
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center relative z-10">
          <div className="px-3.5 py-1.5 rounded-full bg-[#FDF7E1] text-[#093189] text-xs font-bold shadow-xs">
            Asia/Kolkata (UTC+05:30)
          </div>
          <img
            src="/brand/nouskun-mascot.png"
            alt="NousKūn Brandlabs Mascot"
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-xl -my-2"
          />
        </div>
      </div>

      {/* 1. To-do list (Everyday whiteboard checklist) */}
      <TodoListSection onPrioritiesChanged={handleDataChanged} />

      {/* 2. Priorities (Up to three pinned shortcuts) */}
      <PrioritiesSection
        refreshTrigger={refreshTrigger}
        onItemUpdated={handleDataChanged}
      />

      {/* 3. Pending today (Follow-ups and actions, with overdue clearly marked) */}
      <PendingTodaySection
        refreshTrigger={refreshTrigger}
        onPrioritiesChanged={handleDataChanged}
      />

      {/* 4. Instagram today (Shared block with subheadings for brands) */}
      <InstagramTodaySection refreshTrigger={refreshTrigger} />
    </div>
  );
}
