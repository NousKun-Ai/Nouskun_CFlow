'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Edit2,
  Save,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Clock,
  AlertTriangle,
  Calendar,
  Flag,
  CheckCircle2,
  FolderKanban,
  ClipboardList,
  Pin,
  ArrowUp,
  ArrowDown,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { getTodayIST, formatFriendlyDate, formatTodayHeaderIST } from '@/lib/ist-date';

interface Todo {
  id: string;
  title: string;
  date: string;
  completed: boolean;
  isPriority: boolean;
  order: number;
}

interface ProjectDeadline {
  id: string;
  name: string;
  deadline: string;
  deadlineTime: string | null;
  status: 'RUNNING' | 'DONE';
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  notes: string | null;
  completedAt: string | null;
  createdAt: string;
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function diffDaysIST(targetDate: string, todayDate: string): number {
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const [ny, nm, nd] = todayDate.split('-').map(Number);
  const a = Date.UTC(ty, tm - 1, td);
  const b = Date.UTC(ny, nm - 1, nd);
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

function formatDeadlineBadge(deadline: string, today: string, status: string) {
  if (status === 'DONE') {
    return {
      label: 'Done',
      classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    };
  }
  const diff = diffDaysIST(deadline, today);
  if (diff < 0) {
    const days = Math.abs(diff);
    return {
      label: `${days}d overdue`,
      classes: 'bg-[#FFE0DE] text-[#FC0500] border-[#FFBDB9]',
    };
  }
  if (diff === 0) {
    return {
      label: 'Due today',
      classes: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }
  if (diff === 1) {
    return {
      label: 'Tomorrow',
      classes: 'bg-[#E4EAF7] text-[#093189] border-[#C5D3F0]',
    };
  }
  if (diff <= 7) {
    return {
      label: `In ${diff}d`,
      classes: 'bg-[#E4EAF7] text-[#093189] border-[#C5D3F0]',
    };
  }
  return {
    label: `In ${diff}d`,
    classes: 'bg-[#FAF5E4] text-[#1644A8] border-[#E5DCB8]',
  };
}

function priorityStyle(priority: string) {
  if (priority === 'HIGH') return 'bg-[#FC0500] text-white';
  if (priority === 'LOW') return 'bg-[#E4EAF7] text-[#1644A8]';
  return 'bg-[#093189] text-[#FDF7E1]';
}

export default function MyDeskPage() {
  const [today, setToday] = useState<string>('');
  const [todayHeader, setTodayHeader] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [mobileSection, setMobileSection] = useState<'todo' | 'projects'>('todo');

  // Todos state
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loadingTodos, setLoadingTodos] = useState(true);
  const [newTodoTitle, setNewTodoTitle] = useState('');
  const [completedCollapsed, setCompletedCollapsed] = useState(true);
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editTodoTitle, setEditTodoTitle] = useState('');
  const [movingUnfinished, setMovingUnfinished] = useState(false);

  // Projects state
  const [projects, setProjects] = useState<ProjectDeadline[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectFilter, setProjectFilter] = useState<'RUNNING' | 'WEEK' | 'OVERDUE' | 'DONE' | 'ALL'>('RUNNING');
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDeadline, setNewProjectDeadline] = useState('');
  const [newProjectPriority, setNewProjectPriority] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [newProjectNotes, setNewProjectNotes] = useState('');
  const [projectError, setProjectError] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProjectDraft, setEditProjectDraft] = useState({
    name: '',
    deadline: '',
    priority: 'MEDIUM' as 'HIGH' | 'MEDIUM' | 'LOW',
    notes: '',
  });
  const [showAllDeadlinesInTodo, setShowAllDeadlinesInTodo] = useState(false);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const todoInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  useEffect(() => {
    const t = getTodayIST();
    setToday(t);
    setSelectedDate(t);
    setNewProjectDeadline(t);
    setTodayHeader(formatTodayHeaderIST());
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && selectedDate) {
      todoInputRef.current?.focus();
    }
  }, [selectedDate]);

  const loadTodos = async (date: string) => {
    if (!date) return;
    setLoadingTodos(true);
    try {
      const res = await fetch(`/api/todos?date=${date}`);
      const data = await res.json();
      if (data.todos) setTodos(data.todos);
    } catch (err) {
      console.error('Failed to load todos:', err);
    } finally {
      setLoadingTodos(false);
    }
  };

  const loadProjects = async () => {
    setLoadingProjects(true);
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (data.projects) setProjects(data.projects);
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (selectedDate) loadTodos(selectedDate);
  }, [selectedDate]);

  // --- Todo handlers ---
  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodoTitle.trim() || !selectedDate) return;
    try {
      const res = await fetch('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTodoTitle.trim(),
          date: selectedDate,
        }),
      });
      const data = await res.json();
      if (res.ok && data.todo) {
        setTodos((prev) => [...prev, data.todo]);
        setNewTodoTitle('');
      }
    } catch {
      showToast('Could not add to-do');
    }
  };

  const handleAddDeadlineToTodo = async (project: ProjectDeadline) => {
    const targetDate = selectedDate || today;
    const taskTitle = `${project.name} (due ${formatFriendlyDate(project.deadline)})`;
    try {
      const res = await fetch('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: taskTitle, date: targetDate }),
      });
      const data = await res.json();
      if (res.ok && data.todo) {
        setTodos((prev) => [...prev, data.todo]);
        showToast(
          `Added to ${targetDate === today ? "today's" : formatFriendlyDate(targetDate)} to-do list`
        );
      }
    } catch {
      showToast('Could not add deadline to to-do list');
    }
  };

  const handleToggleTodo = async (todo: Todo) => {
    const next = !todo.completed;
    setTodos((prev) => prev.map((t) => (t.id === todo.id ? { ...t, completed: next } : t)));
    try {
      await fetch(`/api/todos/${todo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: next }),
      });
    } catch {
      loadTodos(selectedDate);
    }
  };

  const handleTogglePriority = async (todo: Todo) => {
    const next = !todo.isPriority;
    try {
      const res = await fetch(`/api/todos/${todo.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPriority: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Max 3 priorities allowed');
        return;
      }
      setTodos((prev) => prev.map((t) => (t.id === todo.id ? { ...t, isPriority: next } : t)));
    } catch {
      showToast('Could not update priority');
    }
  };

  const handleSaveTodoEdit = async (id: string) => {
    const trimmed = editTodoTitle.trim();
    if (!trimmed) {
      setEditingTodoId(null);
      return;
    }
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, title: trimmed } : t)));
    setEditingTodoId(null);
    try {
      await fetch(`/api/todos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed }),
      });
    } catch {
      loadTodos(selectedDate);
    }
  };

  const handleDeleteTodo = async (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      await fetch(`/api/todos/${id}`, { method: 'DELETE' });
    } catch {
      loadTodos(selectedDate);
    }
  };

  const handleMoveTodoOrder = async (index: number, direction: 'up' | 'down') => {
    const active = todos.filter((t) => !t.completed);
    const completed = todos.filter((t) => t.completed);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= active.length) return;

    const swapped = [...active];
    [swapped[index], swapped[target]] = [swapped[target], swapped[index]];
    const updatedActive = swapped.map((item, idx) => ({ ...item, order: idx + 1 }));
    setTodos([...updatedActive, ...completed]);

    try {
      await fetch('/api/todos/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: updatedActive.map((item) => ({ id: item.id, order: item.order })),
        }),
      });
    } catch {
      loadTodos(selectedDate);
    }
  };

  const handleMoveUnfinishedToToday = async () => {
    if (!today || selectedDate === today) return;
    setMovingUnfinished(true);
    try {
      const res = await fetch('/api/todos/move-unfinished', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fromDate: selectedDate, toDate: today }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(
          data.count > 0
            ? `Moved ${data.count} unfinished task${data.count > 1 ? 's' : ''} to today`
            : 'No unfinished tasks to move'
        );
        setSelectedDate(today);
        await loadTodos(today);
      }
    } catch {
      showToast('Could not move unfinished tasks');
    } finally {
      setMovingUnfinished(false);
    }
  };

  // --- Project handlers ---
  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjectError('');
    if (!newProjectName.trim()) {
      setProjectError('Enter a project name.');
      return;
    }
    if (!newProjectDeadline) {
      setProjectError('Choose a deadline date.');
      return;
    }

    setSavingProject(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProjectName.trim(),
          deadline: newProjectDeadline,
          priority: newProjectPriority,
          notes: newProjectNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setProjectError(data.error || 'Could not add project.');
        return;
      }
      setNewProjectName('');
      setNewProjectNotes('');
      await loadProjects();
      showToast(`Added "${data.project.name}"`);
    } catch {
      setProjectError('Network error while adding project.');
    } finally {
      setSavingProject(false);
    }
  };

  const handleToggleProjectDone = async (project: ProjectDeadline) => {
    const nextStatus = project.status === 'DONE' ? 'RUNNING' : 'DONE';
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await loadProjects();
        showToast(nextStatus === 'DONE' ? 'Project marked done' : 'Project reopened');
      }
    } catch {
      showToast('Could not update project');
    }
  };

  const startEditProject = (project: ProjectDeadline) => {
    setEditingProjectId(project.id);
    setEditProjectDraft({
      name: project.name,
      deadline: project.deadline,
      priority: project.priority,
      notes: project.notes || '',
    });
  };

  const handleSaveProjectEdit = async (id: string) => {
    if (!editProjectDraft.name.trim() || !editProjectDraft.deadline) return;
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editProjectDraft),
      });
      if (res.ok) {
        setEditingProjectId(null);
        await loadProjects();
        showToast('Project updated');
      }
    } catch {
      showToast('Could not update project');
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.id !== id));
        showToast('Project removed');
      }
    } catch {
      showToast('Could not delete project');
    }
  };

  // --- Computed metrics ---
  const activeTodos = todos.filter((t) => !t.completed);
  const completedTodos = todos.filter((t) => t.completed);

  const runningProjects = projects.filter((p) => p.status === 'RUNNING');
  const doneProjects = projects.filter((p) => p.status === 'DONE');
  const overdueProjects = today
    ? runningProjects.filter((p) => diffDaysIST(p.deadline, today) < 0)
    : [];
  const dueTodayProjects = today
    ? runningProjects.filter((p) => diffDaysIST(p.deadline, today) === 0)
    : [];
  const dueSoonProjects = today
    ? runningProjects.filter((p) => {
        const d = diffDaysIST(p.deadline, today);
        return d >= 0 && d <= 7;
      })
    : [];

  // Deadlines surfaced directly INSIDE the to-do panel
  const todoDeadlinesList = showAllDeadlinesInTodo
    ? runningProjects
    : today
    ? runningProjects.filter((p) => diffDaysIST(p.deadline, today) <= 7)
    : runningProjects;

  const filteredProjects = projects.filter((p) => {
    if (projectFilter === 'RUNNING') return p.status === 'RUNNING';
    if (projectFilter === 'DONE') return p.status === 'DONE';
    if (projectFilter === 'OVERDUE')
      return p.status === 'RUNNING' && today && diffDaysIST(p.deadline, today) < 0;
    if (projectFilter === 'WEEK') {
      if (p.status !== 'RUNNING' || !today) return false;
      const d = diffDaysIST(p.deadline, today);
      return d <= 7;
    }
    return true;
  });

  const isViewingToday = today !== '' && selectedDate === today;

  return (
    <div className="space-y-5 pb-12">
      {/* Compact Header & Live Summary */}
      <div className="bg-white rounded-3xl border border-[#E5DCB8] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#093189] text-[#FDF7E1] flex items-center justify-center shadow-md shrink-0">
            <ClipboardList size={22} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-dusken font-bold text-[#093189] leading-tight">
              My Desk
            </h1>
            <p className="text-xs sm:text-sm text-[#1644A8] mt-0.5">
              {todayHeader ? `${todayHeader} (IST)` : 'Personal planner'} — Daily to-dos &amp; running project deadlines in one view.
            </p>
          </div>
        </div>

        {/* At-a-glance status pills */}
        <div className="grid grid-cols-4 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setProjectFilter('OVERDUE');
              setMobileSection('projects');
            }}
            className={`rounded-2xl px-2.5 py-2 text-center border transition ${
              overdueProjects.length > 0
                ? 'bg-[#FFE0DE] border-[#FFBDB9] hover:border-[#FC0500]'
                : 'bg-[#FDF7E1] border-[#E5DCB8]'
            }`}
          >
            <div
              className={`text-lg font-anton leading-none ${
                overdueProjects.length > 0 ? 'text-[#FC0500]' : 'text-[#093189]'
              }`}
            >
              {overdueProjects.length}
            </div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mt-1">
              Overdue
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setProjectFilter('WEEK');
              setMobileSection('projects');
            }}
            className={`rounded-2xl px-2.5 py-2 text-center border transition ${
              dueTodayProjects.length > 0
                ? 'bg-amber-50 border-amber-300'
                : 'bg-[#FDF7E1] border-[#E5DCB8]'
            }`}
          >
            <div className="text-lg font-anton text-[#093189] leading-none">
              {dueTodayProjects.length}
            </div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mt-1">
              Due Today
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setProjectFilter('RUNNING');
              setMobileSection('projects');
            }}
            className="bg-[#FDF7E1] border border-[#E5DCB8] rounded-2xl px-2.5 py-2 text-center hover:border-[#093189]/40 transition"
          >
            <div className="text-lg font-anton text-[#093189] leading-none">
              {runningProjects.length}
            </div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mt-1">
              Running
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMobileSection('todo')}
            className="bg-[#FDF7E1] border border-[#E5DCB8] rounded-2xl px-2.5 py-2 text-center hover:border-[#093189]/40 transition"
          >
            <div className="text-lg font-anton text-[#093189] leading-none">
              {activeTodos.length}
            </div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mt-1">
              To-Dos
            </div>
          </button>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden grid grid-cols-2 p-1 rounded-2xl bg-[#E4EAF7] border border-[#C5D3F0] gap-1">
        <button
          type="button"
          onClick={() => setMobileSection('todo')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            mobileSection === 'todo'
              ? 'bg-[#093189] text-[#FDF7E1] shadow-sm'
              : 'text-[#093189]'
          }`}
        >
          <CheckSquare size={14} />
          <span>Daily To-Do ({activeTodos.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSection('projects')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            mobileSection === 'projects'
              ? 'bg-[#093189] text-[#FDF7E1] shadow-sm'
              : 'text-[#093189]'
          }`}
        >
          <FolderKanban size={14} />
          <span>Deadlines ({runningProjects.length})</span>
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#093189] text-[#FDF7E1] px-4 py-2.5 rounded-2xl shadow-xl border border-white/20 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <Sparkles size={14} className="text-[#FC0500]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Split View: Daily To-Do List (Left) | Running Projects & Deadlines (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ================= LEFT: DAILY TO-DO LIST (with Deadlines inside) ================= */}
        <section
          className={`lg:col-span-7 bg-white rounded-3xl border border-[#C5D3F0] p-5 shadow-xs space-y-4 ${
            mobileSection !== 'todo' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Day Navigation Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#F4F1E2]">
            <div className="flex items-center gap-2">
              <CheckSquare size={18} className="text-[#FC0500]" />
              <h2 className="text-lg font-dusken font-bold text-[#093189]">
                Daily To-Do List
              </h2>
              {isViewingToday && (
                <span className="px-2 py-0.5 rounded-full bg-[#E4EAF7] text-[#093189] text-[10px] font-bold uppercase tracking-wider">
                  Today
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => selectedDate && setSelectedDate(shiftDate(selectedDate, -1))}
                className="p-1.5 rounded-lg bg-[#FDF7E1] hover:bg-[#F6ECC8] border border-[#E5DCB8] text-[#093189] transition"
                title="Previous day"
              >
                <ChevronLeft size={14} />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#FDF7E1] border border-[#E5DCB8] text-xs font-mono font-bold text-[#093189] focus:outline-none focus:ring-2 focus:ring-[#093189]"
              />
              <button
                type="button"
                onClick={() => selectedDate && setSelectedDate(shiftDate(selectedDate, 1))}
                className="p-1.5 rounded-lg bg-[#FDF7E1] hover:bg-[#F6ECC8] border border-[#E5DCB8] text-[#093189] transition"
                title="Next day"
              >
                <ChevronRight size={14} />
              </button>
              {!isViewingToday && today && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(today)}
                  className="px-2.5 py-1 rounded-lg bg-[#093189] text-[#FDF7E1] text-[11px] font-bold hover:bg-[#06215E] transition"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {/* Quick-Add To-Do Input */}
          <form onSubmit={handleAddTodo} className="flex items-center gap-2">
            <input
              ref={todoInputRef}
              type="text"
              value={newTodoTitle}
              onChange={(e) => setNewTodoTitle(e.target.value)}
              placeholder={
                isViewingToday
                  ? "Add a task for today and press Enter..."
                  : `Add a task for ${formatFriendlyDate(selectedDate)}...`
              }
              className="flex-1 px-4 py-3 rounded-2xl bg-[#FDF7E1]/70 border border-[#C5D3F0] text-sm text-[#04153B] placeholder:text-[#4B72C9]/70 focus:outline-none focus:ring-2 focus:ring-[#093189]"
            />
            <button
              type="submit"
              className="px-4 py-3 rounded-2xl bg-[#093189] hover:bg-[#06215E] text-[#FDF7E1] font-bold text-sm flex items-center gap-1.5 transition shadow-sm shrink-0"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Add</span>
            </button>
          </form>

          {/* Move Unfinished Banner (only when viewing a past day with open tasks) */}
          {!isViewingToday && today && selectedDate < today && activeTodos.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="text-xs text-amber-900 font-medium">
                {activeTodos.length} unfinished task{activeTodos.length > 1 ? 's' : ''} from{' '}
                {formatFriendlyDate(selectedDate)}
              </span>
              <button
                type="button"
                disabled={movingUnfinished}
                onClick={handleMoveUnfinishedToToday}
                className="px-3 py-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1 shrink-0 transition"
              >
                <span>Move to Today</span>
                <ArrowRight size={12} />
              </button>
            </div>
          )}

          {/* DEADLINES VISIBLE DIRECTLY INSIDE THE TO-DO LIST */}
          <div className="rounded-2xl bg-[#FAF5E4] border border-[#E5DCB8] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-anton uppercase tracking-wider text-[#093189]">
                <Clock size={13} className="text-[#FC0500]" />
                <span>
                  {showAllDeadlinesInTodo
                    ? `All Running Deadlines (${runningProjects.length})`
                    : `Upcoming Deadlines (${todoDeadlinesList.length})`}
                </span>
              </div>
              {runningProjects.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllDeadlinesInTodo((v) => !v)}
                  className="text-[11px] font-bold text-[#1644A8] hover:text-[#FC0500] transition"
                >
                  {showAllDeadlinesInTodo ? 'Show next 7d' : `Show all (${runningProjects.length})`}
                </button>
              )}
            </div>

            {todoDeadlinesList.length === 0 ? (
              <p className="text-xs text-[#4B72C9]">
                {runningProjects.length === 0
                  ? 'No running project deadlines yet. Add one on the right panel.'
                  : 'No deadlines due in the next 7 days.'}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                {todoDeadlinesList.map((project) => {
                  const badge = today
                    ? formatDeadlineBadge(project.deadline, today, project.status)
                    : { label: project.deadline, classes: 'bg-[#E4EAF7] text-[#093189]' };
                  const isOverdue = today && diffDaysIST(project.deadline, today) < 0;
                  return (
                    <div
                      key={project.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border ${
                        isOverdue ? 'border-[#FFBDB9]' : 'border-[#E5DCB8]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isOverdue ? (
                          <AlertTriangle size={13} className="text-[#FC0500] shrink-0" />
                        ) : (
                          <Calendar size={13} className="text-[#1644A8] shrink-0" />
                        )}
                        <span className="text-xs font-bold text-[#04153B] truncate">
                          {project.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        <span className="hidden sm:inline text-[10px] font-mono text-[#4B72C9] shrink-0">
                          {formatFriendlyDate(project.deadline)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddDeadlineToTodo(project)}
                        title="Drop this deadline into your to-do list"
                        className="px-2 py-1 rounded-lg bg-[#E4EAF7] hover:bg-[#093189] text-[#093189] hover:text-[#FDF7E1] text-[10px] font-bold shrink-0 transition"
                      >
                        + To-Do
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active To-Do Items */}
          {loadingTodos ? (
            <div className="py-8 text-center text-xs text-[#4B72C9]">Loading tasks...</div>
          ) : activeTodos.length === 0 && completedTodos.length === 0 ? (
            <div className="py-10 text-center rounded-2xl border border-dashed border-[#C5D3F0] space-y-1">
              <div className="text-sm font-bold text-[#093189]">Clean slate for this day</div>
              <p className="text-xs text-[#4B72C9]">
                Type a task above or click <strong>+ To-Do</strong> on any deadline above.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {activeTodos.map((todo, idx) => (
                <div
                  key={todo.id}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-[#FDF7E1]/40 hover:bg-[#FDF7E1] border border-[#E5DCB8] transition group"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleTodo(todo)}
                    className="text-[#093189] hover:text-[#FC0500] shrink-0"
                    aria-label="Mark complete"
                  >
                    <Square size={18} />
                  </button>

                  {editingTodoId === todo.id ? (
                    <div className="flex-1 flex items-center gap-1.5 min-w-0">
                      <input
                        type="text"
                        value={editTodoTitle}
                        onChange={(e) => setEditTodoTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveTodoEdit(todo.id);
                          if (e.key === 'Escape') setEditingTodoId(null);
                        }}
                        className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#093189] text-sm focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveTodoEdit(todo.id)}
                        className="p-1.5 rounded-lg bg-[#093189] text-[#FDF7E1]"
                      >
                        <Save size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTodoId(null)}
                        className="p-1.5 rounded-lg text-[#4B72C9] hover:bg-[#E4EAF7]"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ) : (
                    <span
                      onDoubleClick={() => {
                        setEditingTodoId(todo.id);
                        setEditTodoTitle(todo.title);
                      }}
                      className="flex-1 text-sm font-medium text-[#04153B] leading-snug break-words"
                    >
                      {todo.title}
                    </span>
                  )}

                  <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => handleMoveTodoOrder(idx, 'up')}
                      disabled={idx === 0}
                      className="p-1 rounded-lg text-[#4B72C9] hover:bg-[#E4EAF7] disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveTodoOrder(idx, 'down')}
                      disabled={idx === activeTodos.length - 1}
                      className="p-1 rounded-lg text-[#4B72C9] hover:bg-[#E4EAF7] disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePriority(todo)}
                      className={`p-1 rounded-lg transition ${
                        todo.isPriority
                          ? 'text-[#FC0500] bg-[#FFE0DE]'
                          : 'text-[#4B72C9] hover:bg-[#E4EAF7]'
                      }`}
                      title="Pin to Home Top 3 Priorities"
                    >
                      <Pin size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTodoId(todo.id);
                        setEditTodoTitle(todo.title);
                      }}
                      className="p-1 rounded-lg text-[#1644A8] hover:bg-[#E4EAF7]"
                      title="Edit"
                    >
                      <Edit2 size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTodo(todo.id)}
                      className="p-1 rounded-lg text-[#FC0500] hover:bg-[#FFE0DE]"
                      title="Delete"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Collapsible Completed Section */}
          {completedTodos.length > 0 && (
            <div className="pt-2 border-t border-[#F4F1E2]">
              <button
                type="button"
                onClick={() => setCompletedCollapsed((c) => !c)}
                className="flex items-center gap-1.5 text-xs font-bold text-[#4B72C9] hover:text-[#093189] transition"
              >
                {completedCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                <span>Completed ({completedTodos.length})</span>
              </button>

              {!completedCollapsed && (
                <div className="mt-2 space-y-1">
                  {completedTodos.map((todo) => (
                    <div
                      key={todo.id}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#F4F1E2]/60 text-[#4B72C9]"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTodo(todo)}
                        className="text-emerald-600 shrink-0"
                        aria-label="Mark incomplete"
                      >
                        <CheckSquare size={16} />
                      </button>
                      <span className="flex-1 text-xs line-through">{todo.title}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteTodo(todo.id)}
                        className="p-1 rounded-lg text-[#FC0500]/70 hover:text-[#FC0500] hover:bg-[#FFE0DE]"
                        title="Delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* ================= RIGHT: RUNNING PROJECTS & DEADLINES ================= */}
        <section
          className={`lg:col-span-5 bg-white rounded-3xl border border-[#E5DCB8] p-5 shadow-xs space-y-4 ${
            mobileSection !== 'projects' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#F4F1E2]">
            <div className="flex items-center gap-2">
              <FolderKanban size={18} className="text-[#093189]" />
              <h2 className="text-lg font-dusken font-bold text-[#093189]">
                Projects &amp; Deadlines
              </h2>
            </div>
            <span className="text-[11px] font-mono font-bold text-[#4B72C9]">
              {runningProjects.length} running
            </span>
          </div>

          {/* Add Running Project Form */}
          <form
            onSubmit={handleAddProject}
            className="rounded-2xl bg-[#FDF7E1]/70 border border-[#E5DCB8] p-3.5 space-y-2.5"
          >
            <input
              type="text"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="Project name (e.g. Nastea Campaign Deck)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#C5D3F0] text-sm text-[#04153B] placeholder:text-[#4B72C9]/70 focus:outline-none focus:ring-2 focus:ring-[#093189]"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mb-1">
                  Deadline
                </label>
                <input
                  type="date"
                  value={newProjectDeadline}
                  onChange={(e) => setNewProjectDeadline(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#C5D3F0] text-xs font-mono text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#1644A8] mb-1">
                  Priority
                </label>
                <select
                  value={newProjectPriority}
                  onChange={(e) =>
                    setNewProjectPriority(e.target.value as 'HIGH' | 'MEDIUM' | 'LOW')
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#C5D3F0] text-xs font-semibold text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                >
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newProjectNotes}
                onChange={(e) => setNewProjectNotes(e.target.value)}
                placeholder="Optional note..."
                className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E5DCB8] text-xs text-[#04153B] placeholder:text-[#4B72C9]/60 focus:outline-none focus:ring-2 focus:ring-[#093189]"
              />
              <button
                type="submit"
                disabled={savingProject}
                className="px-4 py-2 rounded-xl bg-[#093189] hover:bg-[#06215E] disabled:opacity-60 text-[#FDF7E1] text-xs font-bold flex items-center gap-1 shrink-0 transition shadow-sm"
              >
                <Plus size={14} />
                <span>{savingProject ? 'Adding...' : 'Add'}</span>
              </button>
            </div>

            {projectError && (
              <p className="text-[11px] font-semibold text-[#FC0500]">{projectError}</p>
            )}
          </form>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'RUNNING', label: `Running (${runningProjects.length})` },
                { id: 'WEEK', label: `Next 7d (${dueSoonProjects.length})` },
                { id: 'OVERDUE', label: `Overdue (${overdueProjects.length})` },
                { id: 'DONE', label: `Done (${doneProjects.length})` },
                { id: 'ALL', label: `All (${projects.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setProjectFilter(f.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                  projectFilter === f.id
                    ? 'bg-[#093189] text-[#FDF7E1] border-[#093189]'
                    : 'bg-white text-[#093189] border-[#E5DCB8] hover:border-[#093189]/40'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Deadlines List */}
          {loadingProjects ? (
            <div className="py-8 text-center text-xs text-[#4B72C9]">Loading projects...</div>
          ) : filteredProjects.length === 0 ? (
            <div className="py-10 text-center rounded-2xl border border-dashed border-[#C5D3F0] space-y-1">
              <Flag size={24} className="mx-auto text-[#8DA9E3]" />
              <div className="text-sm font-bold text-[#093189]">No projects here</div>
              <p className="text-xs text-[#4B72C9]">
                Add any running project and its deadline above.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-0.5">
              {filteredProjects.map((project) => {
                const isEditing = editingProjectId === project.id;
                const badge = today
                  ? formatDeadlineBadge(project.deadline, today, project.status)
                  : { label: project.deadline, classes: 'bg-[#E4EAF7] text-[#093189] border-[#C5D3F0]' };
                const isDone = project.status === 'DONE';

                return (
                  <div
                    key={project.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      isDone
                        ? 'bg-[#F4F1E2]/60 border-[#E5DCB8]'
                        : today && diffDaysIST(project.deadline, today) < 0
                        ? 'bg-[#FFF2F1]/60 border-[#FFBDB9]'
                        : 'bg-white border-[#E5DCB8] hover:border-[#093189]/40'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editProjectDraft.name}
                          onChange={(e) =>
                            setEditProjectDraft((p) => ({ ...p, name: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[#C5D3F0] text-sm font-semibold"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={editProjectDraft.deadline}
                            onChange={(e) =>
                              setEditProjectDraft((p) => ({ ...p, deadline: e.target.value }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#C5D3F0] text-xs font-mono"
                          />
                          <select
                            value={editProjectDraft.priority}
                            onChange={(e) =>
                              setEditProjectDraft((p) => ({
                                ...p,
                                priority: e.target.value as 'HIGH' | 'MEDIUM' | 'LOW',
                              }))
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#C5D3F0] text-xs"
                          >
                            <option value="HIGH">High</option>
                            <option value="MEDIUM">Medium</option>
                            <option value="LOW">Low</option>
                          </select>
                        </div>
                        <input
                          type="text"
                          value={editProjectDraft.notes}
                          onChange={(e) =>
                            setEditProjectDraft((p) => ({ ...p, notes: e.target.value }))
                          }
                          placeholder="Notes (optional)"
                          className="w-full px-3 py-1.5 rounded-lg border border-[#E5DCB8] text-xs"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingProjectId(null)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[#1644A8] hover:bg-[#E4EAF7]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveProjectEdit(project.id)}
                            className="px-3 py-1 rounded-lg bg-[#093189] text-[#FDF7E1] text-xs font-bold flex items-center gap-1"
                          >
                            <Save size={12} />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleProjectDone(project)}
                              className={`mt-0.5 shrink-0 ${
                                isDone ? 'text-emerald-600' : 'text-[#093189] hover:text-emerald-600'
                              }`}
                              title={isDone ? 'Reopen project' : 'Mark project done'}
                            >
                              {isDone ? <CheckCircle2 size={17} /> : <Square size={17} />}
                            </button>
                            <div className="min-w-0">
                              <div
                                className={`text-sm font-bold leading-snug break-words ${
                                  isDone ? 'line-through text-[#4B72C9]' : 'text-[#04153B]'
                                }`}
                              >
                                {project.name}
                              </div>
                              {project.notes && (
                                <p className="text-[11px] text-[#4B72C9] mt-0.5">
                                  {project.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${priorityStyle(
                              project.priority
                            )}`}
                          >
                            {project.priority}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-[#F4F1E2]">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.classes}`}
                            >
                              {badge.label}
                            </span>
                            <span className="text-[11px] font-mono text-[#1644A8]">
                              {formatFriendlyDate(project.deadline)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            {!isDone && (
                              <button
                                type="button"
                                onClick={() => handleAddDeadlineToTodo(project)}
                                className="px-2 py-1 rounded-lg bg-[#E4EAF7] hover:bg-[#093189] text-[#093189] hover:text-[#FDF7E1] text-[10px] font-bold transition"
                                title="Send to daily to-do list"
                              >
                                → To-Do
                              </button>
                            )}
                            {isDone && (
                              <button
                                type="button"
                                onClick={() => handleToggleProjectDone(project)}
                                className="p-1 rounded-lg text-[#1644A8] hover:bg-[#E4EAF7]"
                                title="Reopen"
                              >
                                <RotateCcw size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditProject(project)}
                              className="p-1 rounded-lg text-[#1644A8] hover:bg-[#E4EAF7]"
                              title="Edit"
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProject(project.id)}
                              className="p-1 rounded-lg text-[#FC0500] hover:bg-[#FFE0DE]"
                              title="Delete"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
