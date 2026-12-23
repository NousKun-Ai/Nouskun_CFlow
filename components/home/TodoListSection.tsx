'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Check,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Pin,
  Calendar,
  ArrowRight,
  Edit2,
  CheckSquare,
  Square,
  ArrowUpDown,
} from 'lucide-react';
import { getTodayIST, formatFriendlyDate } from '@/lib/ist-date';

export interface Todo {
  id: string;
  title: string;
  date: string;
  completed: boolean;
  isPriority: boolean;
  order: number;
}

interface TodoListSectionProps {
  onPrioritiesChanged?: () => void;
}

export function TodoListSection({ onPrioritiesChanged }: TodoListSectionProps) {
  const [today, setToday] = useState<string>('2026-11-23');
  const [todos, setTodos] = useState<Todo[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('2026-11-23');
  const [newTitle, setNewTitle] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [completedCollapsed, setCompletedCollapsed] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [moveMessage, setMoveMessage] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const isViewingToday = selectedDate === today;

  useEffect(() => {
    const t = getTodayIST();
    setToday(t);
    setSelectedDate(t);
  }, []);

  // Autofocus input on desktop, keep visible without opening keyboard on mobile
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      inputRef.current?.focus();
    }
  }, [selectedDate]);

  const loadTodos = async (date: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/todos?date=${date}`);
      const data = await res.json();
      if (data.todos) {
        setTodos(data.todos);
      }
    } catch (err) {
      console.error('Failed to load todos', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadTodos(selectedDate);
  }, [selectedDate]);

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      const res = await fetch('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          date: selectedDate,
        }),
      });
      const data = await res.json();
      if (data.todo) {
        setTodos((prev) => [...prev, data.todo]);
        setNewTitle('');
      }
    } catch (err) {
      console.error('Failed to add todo', err);
    }
  };

  const handleToggleCompleted = async (todo: Todo) => {
    const nextCompleted = !todo.completed;
    // Optimistic update
    setTodos((prev) =>
      prev.map((t) => (t.id === todo.id ? { ...t, completed: nextCompleted } : t))
    );

    try {
      await fetch(`/api/todos/${todo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: nextCompleted }),
      });
      if (onPrioritiesChanged) onPrioritiesChanged();
    } catch (err) {
      console.error('Failed to toggle todo', err);
      loadTodos(selectedDate);
    }
  };

  const handleTogglePriority = async (todo: Todo) => {
    const nextPriority = !todo.isPriority;
    try {
      const res = await fetch(`/api/todos/${todo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPriority: nextPriority }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Cannot pin priority');
        return;
      }
      setTodos((prev) =>
        prev.map((t) => (t.id === todo.id ? { ...t, isPriority: nextPriority } : t))
      );
      if (onPrioritiesChanged) onPrioritiesChanged();
    } catch (err) {
      console.error('Failed to toggle priority', err);
    }
  };

  const handleSaveEdit = async (id: string) => {
    if (!editTitle.trim()) {
      setEditingId(null);
      return;
    }
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, title: editTitle.trim() } : t))
    );
    setEditingId(null);

    try {
      await fetch(`/api/todos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle.trim() }),
      });
      if (onPrioritiesChanged) onPrioritiesChanged();
    } catch (err) {
      console.error('Failed to update todo', err);
      loadTodos(selectedDate);
    }
  };

  const handleDelete = async (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      await fetch(`/api/todos/${id}`, { method: 'DELETE' });
      if (onPrioritiesChanged) onPrioritiesChanged();
    } catch (err) {
      console.error('Failed to delete todo', err);
      loadTodos(selectedDate);
    }
  };

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= activeTodos.length) return;

    const newActive = [...activeTodos];
    const [moved] = newActive.splice(index, 1);
    newActive.splice(targetIndex, 0, moved);

    const reorderedItems = newActive.map((t, idx) => ({ ...t, order: idx + 1 }));
    setTodos((prev) => {
      const completed = prev.filter((p) => p.completed);
      return [...reorderedItems, ...completed];
    });

    try {
      await fetch('/api/todos/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: reorderedItems.map((t) => ({ id: t.id, order: t.order })),
        }),
      });
    } catch (err) {
      console.error('Failed to reorder todos', err);
    }
  };

  const handleMoveUnfinishedToToday = async () => {
    try {
      const res = await fetch('/api/todos/move-unfinished', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromDate: isViewingToday ? null : selectedDate,
          toDate: today,
        }),
      });
      const data = await res.json();
      if (data.count > 0) {
        setMoveMessage(`Moved ${data.count} unfinished item${data.count > 1 ? 's' : ''} to today.`);
        setTimeout(() => setMoveMessage(null), 4000);
        setSelectedDate(today);
        loadTodos(today);
        if (onPrioritiesChanged) onPrioritiesChanged();
      } else {
        setMoveMessage('No unfinished items from previous days to move.');
        setTimeout(() => setMoveMessage(null), 3000);
      }
    } catch (err) {
      console.error('Failed to move unfinished todos', err);
    }
  };

  const changeDateBy = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() + days);
    const newY = dateObj.getFullYear();
    const newM = String(dateObj.getMonth() + 1).padStart(2, '0');
    const newD = String(dateObj.getDate()).padStart(2, '0');
    setSelectedDate(`${newY}-${newM}-${newD}`);
  };

  const activeTodos = todos.filter((t) => !t.completed);
  const completedTodos = todos.filter((t) => t.completed);

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm transition-all hover:shadow-md">
      {/* Section Header with Date Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-pink-100">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-serif font-bold text-pink-950">Daily Whiteboard</h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-pink-100 text-pink-700">
              {activeTodos.length} pending
            </span>
          </div>
          <p className="text-xs text-pink-600/80">Everyday agency whiteboard checklist.</p>
        </div>

        {/* Date Jump & Move Action */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-pink-50 rounded-xl p-1 border border-pink-200/80">
            <button
              onClick={() => changeDateBy(-1)}
              className="p-1 rounded-lg text-pink-700 hover:bg-pink-200/60 transition"
              title="Previous day"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-2 text-xs font-medium text-pink-900 font-mono">
              {isViewingToday ? 'Today' : formatFriendlyDate(selectedDate)}
            </span>
            <button
              onClick={() => changeDateBy(1)}
              className="p-1 rounded-lg text-pink-700 hover:bg-pink-200/60 transition"
              title="Next day"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {!isViewingToday && (
            <button
              onClick={() => setSelectedDate(today)}
              className="px-2.5 py-1 text-xs font-medium text-pink-700 bg-pink-100 rounded-xl hover:bg-pink-200 transition"
            >
              Jump to Today
            </button>
          )}

          <button
            onClick={handleMoveUnfinishedToToday}
            title="Move unfinished checklist items from previous days to today"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-pink-800 bg-pink-100/80 border border-pink-200 rounded-xl hover:bg-pink-200 transition shadow-2xs"
          >
            <ArrowRight size={12} className="text-pink-600" />
            <span>Move unfinished to today</span>
          </button>
        </div>
      </div>

      {moveMessage && (
        <div className="mb-3 p-2.5 rounded-xl bg-pink-100 border border-pink-300 text-pink-900 text-xs font-medium flex items-center gap-2 animate-fadeIn">
          <Check size={14} className="text-pink-600" />
          <span>{moveMessage}</span>
        </div>
      )}

      {/* 1. Quick-Add Input (autofocused on desktop) */}
      <form onSubmit={handleAddTodo} className="mb-4">
        <div className="relative flex items-center">
          <input
            ref={inputRef}
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add to-do item... (press Enter to add)"
            className="w-full pl-4 pr-12 py-3 bg-pink-50/60 border border-pink-200 rounded-2xl text-pink-950 placeholder-pink-400 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
          />
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="absolute right-2 px-3 py-1.5 rounded-xl bg-pink-500 text-white font-medium text-xs hover:bg-pink-600 transition disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </form>

      {/* Checklist items */}
      <div className="space-y-1.5">
        {activeTodos.length === 0 && (
          <div className="py-6 text-center text-sm text-pink-400 italic">
            No active to-dos for this day. Add something above!
          </div>
        )}

        {activeTodos.map((todo, idx) => {
          const isEditing = editingId === todo.id;
          return (
            <div
              key={todo.id}
              className={`group flex items-center justify-between p-2.5 rounded-2xl border transition-all ${
                todo.isPriority
                  ? 'bg-rose-50/60 border-rose-200'
                  : 'bg-white border-pink-100 hover:border-pink-200 hover:bg-pink-50/30'
              }`}
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                {/* Reorder Up / Down */}
                <div className="flex flex-col shrink-0 opacity-70 group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveOrder(idx, 'up')}
                    title="Move up"
                    className="text-pink-300 hover:text-pink-600 disabled:opacity-20 p-0.5 transition"
                  >
                    <ChevronUp size={11} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === activeTodos.length - 1}
                    onClick={() => handleMoveOrder(idx, 'down')}
                    title="Move down"
                    className="text-pink-300 hover:text-pink-600 disabled:opacity-20 p-0.5 transition"
                  >
                    <ChevronDown size={11} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleCompleted(todo)}
                  className="text-pink-400 hover:text-pink-600 transition shrink-0"
                >
                  <Square size={18} />
                </button>

                {isEditing ? (
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={() => handleSaveEdit(todo.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveEdit(todo.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    autoFocus
                    className="flex-1 px-2 py-1 text-sm bg-white border border-pink-300 rounded-lg text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                  />
                ) : (
                  <span
                    onDoubleClick={() => {
                      setEditingId(todo.id);
                      setEditTitle(todo.title);
                    }}
                    className="text-sm font-medium text-pink-950 truncate cursor-pointer"
                  >
                    {todo.title}
                  </span>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                {/* Pin Priority button */}
                <button
                  type="button"
                  onClick={() => handleTogglePriority(todo)}
                  title={todo.isPriority ? 'Unpin priority' : 'Pin to top 3 priorities'}
                  className={`p-1.5 rounded-lg transition ${
                    todo.isPriority
                      ? 'text-pink-600 bg-pink-100 hover:bg-pink-200'
                      : 'text-pink-400 hover:text-pink-700 hover:bg-pink-50'
                  }`}
                >
                  <Pin size={14} className={todo.isPriority ? 'fill-pink-600' : ''} />
                </button>

                {/* Edit button */}
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(todo.id);
                    setEditTitle(todo.title);
                  }}
                  title="Edit item"
                  className="p-1.5 rounded-lg text-pink-400 hover:text-pink-700 hover:bg-pink-50 transition"
                >
                  <Edit2 size={13} />
                </button>

                {/* Delete button */}
                <button
                  type="button"
                  onClick={() => handleDelete(todo.id)}
                  title="Delete item"
                  className="p-1.5 rounded-lg text-pink-400 hover:text-red-600 hover:bg-red-50 transition"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Completed items collapsible group */}
      {completedTodos.length > 0 && (
        <div className="mt-4 pt-3 border-t border-pink-100">
          <button
            type="button"
            onClick={() => setCompletedCollapsed(!completedCollapsed)}
            className="flex items-center gap-2 text-xs font-semibold text-pink-600/80 hover:text-pink-800 transition py-1"
          >
            {completedCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            <span>Completed ({completedTodos.length})</span>
          </button>

          {!completedCollapsed && (
            <div className="space-y-1.5 mt-2 animate-fadeIn">
              {completedTodos.map((todo) => (
                <div
                  key={todo.id}
                  className="group flex items-center justify-between p-2 rounded-xl bg-pink-50/40 border border-pink-100/60"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleCompleted(todo)}
                      className="text-pink-600 hover:text-pink-700 transition shrink-0"
                    >
                      <CheckSquare size={18} className="fill-pink-100" />
                    </button>
                    <span className="text-sm text-pink-500 line-through truncate">
                      {todo.title}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(todo.id)}
                    title="Delete item"
                    className="p-1.5 rounded-lg text-pink-300 hover:text-red-500 hover:bg-red-50 transition opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
