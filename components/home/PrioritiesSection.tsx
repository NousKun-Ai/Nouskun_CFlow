'use client';

import React, { useState, useEffect } from 'react';
import { Pin, CheckSquare, Square, Check, Sparkles, Tag, ArrowUpRight } from 'lucide-react';

export interface PriorityItem {
  id: string;
  sourceType: 'TODO' | 'PENDING_ACTION';
  title: string;
  completed: boolean;
  date: string;
  actionType?: string;
  brand?: { id: string; name: string; slug: string } | null;
}

interface PrioritiesSectionProps {
  refreshTrigger?: number;
  onItemUpdated?: () => void;
}

export function PrioritiesSection({ refreshTrigger, onItemUpdated }: PrioritiesSectionProps) {
  const [priorities, setPriorities] = useState<PriorityItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadPriorities = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/priorities');
      const data = await res.json();
      if (data.priorities) {
        setPriorities(data.priorities);
      }
    } catch (err) {
      console.error('Failed to load priorities', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPriorities();
  }, [refreshTrigger]);

  const handleToggle = async (item: PriorityItem) => {
    // Check off the original item: checking off here updates both places!
    const endpoint = item.sourceType === 'TODO' ? `/api/todos/${item.id}` : `/api/pending-actions/${item.id}`;

    // Optimistic removal/completion
    setPriorities((prev) => prev.filter((p) => p.id !== item.id));

    try {
      await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: true }),
      });
      if (onItemUpdated) onItemUpdated();
    } catch (err) {
      console.error('Failed to update priority item', err);
      loadPriorities();
    }
  };

  const handleUnpin = async (item: PriorityItem) => {
    const endpoint = item.sourceType === 'TODO' ? `/api/todos/${item.id}` : `/api/pending-actions/${item.id}`;

    setPriorities((prev) => prev.filter((p) => p.id !== item.id));

    try {
      await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPriority: false }),
      });
      if (onItemUpdated) onItemUpdated();
    } catch (err) {
      console.error('Failed to unpin priority item', err);
      loadPriorities();
    }
  };

  return (
    <div className="bg-gradient-to-br from-pink-50/80 via-white to-rose-50/50 rounded-3xl p-5 sm:p-6 border border-pink-200/80 shadow-xs">
      <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-pink-200/60">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-pink-500/10 flex items-center justify-center text-pink-600">
            <Pin size={15} className="fill-pink-500" />
          </div>
          <div>
            <h2 className="text-lg font-serif font-bold text-pink-950">Top 3 Priorities</h2>
            <p className="text-xs text-pink-600/80">Direct shortcuts to critical items.</p>
          </div>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-pink-100 text-pink-800 border border-pink-200">
          {priorities.length} / 3 pinned
        </span>
      </div>

      {priorities.length === 0 ? (
        <div className="py-5 text-center text-sm text-pink-400 bg-white/60 rounded-2xl border border-dashed border-pink-200">
          No items pinned yet. Pin up to 3 high-impact items from your To-do list or Pending actions below!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {priorities.map((item, idx) => (
            <div
              key={`${item.sourceType}-${item.id}`}
              className="bg-white rounded-2xl p-3.5 border border-pink-200/90 shadow-2xs hover:shadow-sm hover:border-pink-300 transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-md bg-pink-100 text-pink-800">
                    <span className="font-mono text-pink-500">#{idx + 1}</span>
                    <span>{item.sourceType === 'TODO' ? 'To-Do' : item.actionType || 'Action'}</span>
                  </span>

                  <button
                    onClick={() => handleUnpin(item)}
                    title="Unpin priority"
                    className="text-[11px] text-pink-400 hover:text-pink-700 opacity-60 group-hover:opacity-100 transition"
                  >
                    Unpin
                  </button>
                </div>

                {item.brand && (
                  <div className="text-[11px] font-semibold text-pink-600 truncate mb-1">
                    {item.brand.name}
                  </div>
                )}

                <div className="text-sm font-semibold text-pink-950 leading-snug mb-3">
                  {item.title}
                </div>
              </div>

              <div className="pt-2 border-t border-pink-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleToggle(item)}
                  className="flex items-center gap-1.5 text-xs font-medium text-pink-700 hover:text-pink-900 group/btn transition"
                >
                  <Square size={16} className="text-pink-400 group-hover/btn:text-pink-600" />
                  <span>Mark Done</span>
                </button>

                <span className="text-[10px] text-pink-400 font-mono">
                  {item.date}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
