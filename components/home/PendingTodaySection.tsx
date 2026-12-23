'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock,
  AlertCircle,
  CheckCircle2,
  Square,
  Plus,
  Pin,
  Calendar,
  ExternalLink,
  ChevronDown,
  Trash2,
  Tag,
  Briefcase,
  X,
} from 'lucide-react';
import { getTodayIST, formatFriendlyDate, isOverdueIST } from '@/lib/ist-date';

export interface PendingAction {
  id: string;
  title: string;
  actionType: string;
  dueDate: string;
  dueTime?: string | null;
  brandId?: string | null;
  notes?: string | null;
  link?: string | null;
  completed: boolean;
  isPriority: boolean;
  brand?: { id: string; name: string; slug: string } | null;
}

interface PendingTodaySectionProps {
  onPrioritiesChanged?: () => void;
  refreshTrigger?: number;
}

export function PendingTodaySection({
  onPrioritiesChanged,
  refreshTrigger,
}: PendingTodaySectionProps) {
  const [today, setToday] = useState<string>('2026-11-23');
  const [actions, setActions] = useState<PendingAction[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);

  // New action form fields
  const [newTitle, setNewTitle] = useState('');
  const [newActionType, setNewActionType] = useState('Client Call');
  const [newDueDate, setNewDueDate] = useState('2026-11-23');
  const [newDueTime, setNewDueTime] = useState('');
  const [newBrandId, setNewBrandId] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newLink, setNewLink] = useState('');

  useEffect(() => {
    const t = getTodayIST();
    setToday(t);
    setNewDueDate(t);
  }, []);

  const loadActions = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/pending-actions?filter=active');
      const data = await res.json();
      if (data.actions) {
        setActions(data.actions);
      }
    } catch (err) {
      console.error('Failed to load pending actions', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadBrands = async () => {
    try {
      const res = await fetch('/api/brands');
      const data = await res.json();
      if (data.brands) {
        setBrands(data.brands);
      }
    } catch (err) {
      console.error('Failed to load brands', err);
    }
  };

  useEffect(() => {
    loadActions();
    loadBrands();
  }, [refreshTrigger]);

  const handleMarkDone = async (id: string) => {
    setActions((prev) => prev.filter((a) => a.id !== id));
    try {
      await fetch(`/api/pending-actions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: true }),
      });
      if (onPrioritiesChanged) onPrioritiesChanged();
    } catch (err) {
      console.error('Failed to mark action done', err);
      loadActions();
    }
  };

  const handleTogglePriority = async (action: PendingAction) => {
    const nextPriority = !action.isPriority;
    try {
      const res = await fetch(`/api/pending-actions/${action.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPriority: nextPriority }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Cannot pin priority');
        return;
      }
      setActions((prev) =>
        prev.map((a) => (a.id === action.id ? { ...a, isPriority: nextPriority } : a))
      );
      if (onPrioritiesChanged) onPrioritiesChanged();
    } catch (err) {
      console.error('Failed to toggle priority', err);
    }
  };

  const handleReschedule = async (id: string, newDate: string) => {
    try {
      await fetch(`/api/pending-actions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dueDate: newDate }),
      });
      setReschedulingId(null);
      loadActions();
    } catch (err) {
      console.error('Failed to reschedule action', err);
    }
  };

  const handleDelete = async (id: string) => {
    setActions((prev) => prev.filter((a) => a.id !== id));
    try {
      await fetch(`/api/pending-actions/${id}`, { method: 'DELETE' });
      if (onPrioritiesChanged) onPrioritiesChanged();
    } catch (err) {
      console.error('Failed to delete pending action', err);
      loadActions();
    }
  };

  const handleCreateAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const res = await fetch('/api/pending-actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          actionType: newActionType,
          dueDate: newDueDate,
          dueTime: newDueTime || null,
          brandId: newBrandId || null,
          notes: newNotes.trim() || null,
          link: newLink.trim() || null,
        }),
      });
      const data = await res.json();
      if (data.action) {
        setActions((prev) => [data.action, ...prev]);
        setNewTitle('');
        setNewDueTime('');
        setNewNotes('');
        setNewLink('');
        setShowAddForm(false);
      }
    } catch (err) {
      console.error('Failed to create pending action', err);
    }
  };

  const overdueActions = actions.filter((a) => isOverdueIST(a.dueDate, today));
  const todayActions = actions.filter((a) => a.dueDate === today);

  const actionTypeBadgeColor = (type: string) => {
    switch (type) {
      case 'Client Call':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Approval':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Design Revision':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'Manual Post':
        return 'bg-pink-100 text-pink-800 border-pink-200';
      default:
        return 'bg-pink-50 text-pink-700 border-pink-200';
    }
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm transition-all hover:shadow-md">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-pink-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-pink-100 flex items-center justify-center text-pink-600">
            <Clock size={16} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-serif font-bold text-pink-950">Pending Today & Overdue</h2>
              {overdueActions.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200 flex items-center gap-1">
                  <AlertCircle size={11} />
                  <span>{overdueActions.length} overdue</span>
                </span>
              )}
            </div>
            <p className="text-xs text-pink-600/80">Follow-ups, client calls, approvals, and revisions.</p>
          </div>
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn-pink-secondary px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
        >
          {showAddForm ? <X size={14} /> : <Plus size={14} />}
          <span>{showAddForm ? 'Cancel' : 'Add action'}</span>
        </button>
      </div>

      {/* Quick Add Form Drawer */}
      {showAddForm && (
        <form onSubmit={handleCreateAction} className="mb-5 p-4 rounded-2xl bg-pink-50/70 border border-pink-200 space-y-3 animate-fadeIn">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-pink-900 mb-1">Action Title *</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Call client for Reel approval"
                className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Action Type</label>
              <select
                value={newActionType}
                onChange={(e) => setNewActionType(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              >
                <option value="Client Call">Client Call</option>
                <option value="Approval">Approval</option>
                <option value="Design Revision">Design Revision</option>
                <option value="Manual Post">Manual Post</option>
                <option value="Asset Collection">Asset Collection</option>
                <option value="Review">Review</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Due Date</label>
              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Due Time (Optional)</label>
              <input
                type="time"
                value={newDueTime}
                onChange={(e) => setNewDueTime(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Brand (Optional)</label>
              <select
                value={newBrandId}
                onChange={(e) => setNewBrandId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              >
                <option value="">No specific brand</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Notes / Instructions</label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Brief notes..."
                className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">External Link (Drive / Figma / Post)</label>
              <input
                type="url"
                value={newLink}
                onChange={(e) => setNewLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-40"
            >
              Save Action
            </button>
          </div>
        </form>
      )}

      {/* Action Items List */}
      <div className="space-y-2">
        {actions.length === 0 ? (
          <div className="py-6 text-center text-sm text-pink-400 italic">
            All clear! No pending follow-ups or overdue actions today.
          </div>
        ) : (
          actions.map((action) => {
            const isOverdue = isOverdueIST(action.dueDate, today);
            const isRescheduling = reschedulingId === action.id;

            return (
              <div
                key={action.id}
                className={`p-3.5 rounded-2xl border transition-all ${
                  isOverdue
                    ? 'bg-red-50/40 border-red-200/90 hover:bg-red-50/70'
                    : 'bg-pink-50/30 border-pink-100 hover:border-pink-200 hover:bg-pink-50/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleMarkDone(action.id)}
                      title="Mark as done"
                      className="mt-0.5 text-pink-400 hover:text-pink-600 transition shrink-0"
                    >
                      <Square size={18} />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${actionTypeBadgeColor(
                            action.actionType
                          )}`}
                        >
                          {action.actionType}
                        </span>

                        {action.brand && (
                          <span className="text-xs font-semibold text-pink-800 bg-white px-2 py-0.5 rounded-md border border-pink-200">
                            {action.brand.name}
                          </span>
                        )}

                        {isOverdue ? (
                          <span className="text-[11px] font-bold text-red-600 flex items-center gap-1 bg-red-100/80 px-2 py-0.5 rounded-md">
                            <AlertCircle size={12} />
                            <span>Overdue ({formatFriendlyDate(action.dueDate)})</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-pink-600 font-medium">
                            Today {action.dueTime && `at ${action.dueTime}`}
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-semibold text-pink-950">
                        {action.title}
                      </div>

                      {action.notes && (
                        <div className="text-xs text-pink-700/80 mt-0.5">
                          {action.notes}
                        </div>
                      )}

                      {action.link && (
                        <a
                          href={action.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-pink-600 hover:text-pink-800 underline mt-1"
                        >
                          <span>{action.link}</span>
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Actions & Rescheduling */}
                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    {/* Reschedule trigger */}
                    {isRescheduling ? (
                      <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-pink-300">
                        <input
                          type="date"
                          defaultValue={today}
                          onChange={(e) => handleReschedule(action.id, e.target.value)}
                          className="text-xs px-1.5 py-0.5 text-pink-950 border-0 focus:outline-none"
                        />
                        <button
                          onClick={() => setReschedulingId(null)}
                          className="p-1 text-pink-400 hover:text-pink-700"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setReschedulingId(action.id)}
                        className="px-2.5 py-1 text-xs font-medium text-pink-700 bg-white border border-pink-200 rounded-xl hover:bg-pink-100 transition"
                      >
                        Reschedule
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTogglePriority(action)}
                      title={action.isPriority ? 'Unpin priority' : 'Pin to top 3 priorities'}
                      className={`p-1.5 rounded-lg transition ${
                        action.isPriority
                          ? 'text-pink-600 bg-pink-100'
                          : 'text-pink-400 hover:text-pink-600 hover:bg-pink-100/50'
                      }`}
                    >
                      <Pin size={14} className={action.isPriority ? 'fill-pink-600' : ''} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(action.id)}
                      title="Delete action"
                      className="p-1.5 rounded-lg text-pink-400 hover:text-red-600 hover:bg-red-50 transition"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
