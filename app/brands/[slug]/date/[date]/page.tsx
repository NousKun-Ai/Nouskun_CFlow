'use client';

import React, { useState, useEffect, use, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  Plus,
  Send,
  FileText,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Music,
  Check,
  Image as ImageIcon,
  Film,
  Layers,
} from 'lucide-react';
import { FormatBadge } from '@/components/FormatBadge';
import { StatusBadge } from '@/components/StatusBadge';
import {
  PostNotionDetails,
  ChangeStatus,
  PostNotionFields,
  normalizeExternalUrl,
} from '@/components/PostNotionDetails';
import {
  DatePlanWorkspace,
  PlanReference,
  PlanScriptRow,
} from '@/components/DatePlanWorkspace';
import { formatFriendlyDate } from '@/lib/ist-date';

interface BrandInfo {
  id: string;
  slug: string;
  name: string;
  handle: string;
  notionUrl: string;
  instagramConnected: boolean;
}

interface DatePostItem {
  id: string;
  brandId: string;
  title: string;
  format: string;
  plannedDate: string;
  plannedTime?: string | null;
  status: string;
  captionDraft?: string | null;
  captionCta?: string | null;
  audioUrl?: string | null;
  audioNotes?: string | null;
  pendingChanges?: string | null;
  changeStatus?: string | null;
  concept?: string | null;
  conceptDocUrl?: string | null;
  conceptDocName?: string | null;
  referencesJson?: string | null;
  scriptBreakdownJson?: string | null;
  galleryUrlsJson?: string | null;
  mediaUrlsJson: string;
}

function parseJsonArray<T>(json?: string | null): T[] {
  try {
    const parsed = JSON.parse(json || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseMediaUrls(json?: string | null): string[] {
  try {
    const parsed = JSON.parse(json || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function BrandDateNotionPage({
  params,
}: {
  params: Promise<{ slug: string; date: string }>;
}) {
  const { slug, date } = use(params);
  const router = useRouter();

  const [brand, setBrand] = useState<BrandInfo | null>(null);
  const [items, setItems] = useState<DatePostItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [pageMode, setPageMode] = useState<'plan' | 'post'>('plan');
  const [autoCaptionEnabled, setAutoCaptionEnabled] = useState(true);
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleNotice, setScheduleNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [brandRes, itemsRes] = await Promise.all([
        fetch(`/api/brands/${slug}`),
        fetch(`/api/content-items?brandSlug=${encodeURIComponent(slug)}&date=${encodeURIComponent(date)}`),
      ]);
      const brandData = await brandRes.json();
      const itemsData = await itemsRes.json();

      if (brandData.brand) {
        setBrand(brandData.brand);
      }
      const list: DatePostItem[] = itemsData.items || [];
      setItems(list);
      setSelectedId((prev) => {
        if (prev && list.some((i) => i.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      console.error('Failed to load date page', err);
    } finally {
      setIsLoading(false);
    }
  }, [slug, date]);

  useEffect(() => {
    loadData();
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings && typeof d.settings.autoCaption === 'boolean') {
          setAutoCaptionEnabled(d.settings.autoCaption);
        }
      })
      .catch(() => {});
  }, [loadData]);

  const activeItem = items.find((i) => i.id === selectedId) || items[0] || null;

  const persistPatch = useCallback(async (itemId: string, patch: Record<string, any>) => {
    setSaveStatus('saving');
    try {
      const res = await fetch(`/api/content-items/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data.item) {
        setItems((prev) =>
          prev.map((it) => (it.id === itemId ? { ...it, ...data.item } : it))
        );
      }
      setSaveStatus('saved');
    } catch (err) {
      console.error('Failed to save changes', err);
      setSaveStatus('unsaved');
    }
  }, []);

  const schedulePatch = useCallback(
    (itemId: string, patch: Record<string, any>, immediate = false) => {
      // Optimistically update local state immediately
      setItems((prev) =>
        prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it))
      );
      setSaveStatus('unsaved');

      if (debounceRef.current) clearTimeout(debounceRef.current);

      if (immediate) {
        persistPatch(itemId, patch);
      } else {
        debounceRef.current = setTimeout(() => {
          persistPatch(itemId, patch);
        }, 500);
      }
    },
    [persistPatch]
  );

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleCreatePost = async (format: 'SINGLE_IMAGE' | 'CAROUSEL' | 'REEL' = 'SINGLE_IMAGE') => {
    if (!brand) return;
    setIsCreating(true);
    try {
      const res = await fetch('/api/content-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandId: brand.id,
          brandSlug: brand.slug,
          title: 'Untitled Post',
          format,
          plannedDate: date,
          plannedTime: '18:00',
          status: 'IDEA',
        }),
      });
      const data = await res.json();
      if (data.item) {
        setItems((prev) => [...prev, data.item]);
        setSelectedId(data.item.id);
      }
    } catch (err) {
      console.error('Failed to create post for date', err);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeletePost = async (itemId: string) => {
    if (!confirm('Delete this post from this date?')) return;
    try {
      await fetch(`/api/content-items/${itemId}`, { method: 'DELETE' });
      const remaining = items.filter((i) => i.id !== itemId);
      setItems(remaining);
      setSelectedId(remaining[0]?.id || null);
    } catch (err) {
      console.error('Failed to delete post', err);
    }
  };

  // Silent background auto-caption when media is uploaded (no AI UI exposed on the Date Page)
  const silentAutoGenerateCaption = async (
    itemId: string,
    overrideMediaUrls?: string[]
  ) => {
    try {
      const res = await fetch('/api/ai/generate-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentItemId: itemId,
          mediaUrls: overrideMediaUrls,
          saveToDb: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.caption) {
        setItems((prev) =>
          prev.map((it) => (it.id === itemId ? { ...it, captionDraft: data.caption } : it))
        );
        setSaveStatus('saved');
      }
    } catch {
      // Silently ignore so uploads never fail
    }
  };

  const handleAddMediaUrl = async (url: string) => {
    if (!activeItem || !url.trim()) return;
    const current = parseMediaUrls(activeItem.mediaUrlsJson);
    const nextUrls = [...current, url.trim()];
    await persistPatch(activeItem.id, { mediaUrlsJson: JSON.stringify(nextUrls) });
    if (autoCaptionEnabled && !activeItem.captionDraft?.trim()) {
      await silentAutoGenerateCaption(activeItem.id, nextUrls);
    }
  };

  const handleScheduleFromDatePage = async () => {
    if (!activeItem) return;
    const media = parseMediaUrls(activeItem.mediaUrlsJson);
    if (media.length === 0) {
      setScheduleNotice({
        type: 'err',
        text: 'Upload a poster/video or paste a media link before scheduling.',
      });
      return;
    }
    setIsScheduling(true);
    setScheduleNotice(null);
    try {
      const res = await fetch('/api/publish/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentItemId: activeItem.id,
          scheduledDate: activeItem.plannedDate || date,
          scheduledTimeIst: activeItem.plannedTime || '18:00',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not schedule post');
      if (data.item) {
        setItems((prev) =>
          prev.map((it) => (it.id === activeItem.id ? { ...it, ...data.item } : it))
        );
      }
      setScheduleNotice({
        type: 'ok',
        text: `Scheduled for ${activeItem.plannedDate || date} at ${activeItem.plannedTime || '18:00'} IST. The server scheduler will publish it automatically at that time.`,
      });
    } catch (err: any) {
      setScheduleNotice({ type: 'err', text: err.message || 'Scheduling failed' });
    } finally {
      setIsScheduling(false);
    }
  };

  const handleCancelScheduleFromDatePage = async () => {
    if (!activeItem) return;
    setIsScheduling(true);
    setScheduleNotice(null);
    try {
      const res = await fetch('/api/publish/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentItemId: activeItem.id }),
      });
      const data = await res.json();
      if (data.item) {
        setItems((prev) =>
          prev.map((it) => (it.id === activeItem.id ? { ...it, ...data.item } : it))
        );
      }
      setScheduleNotice({ type: 'ok', text: 'Schedule cancelled.' });
    } catch (err: any) {
      setScheduleNotice({ type: 'err', text: err.message || 'Failed to cancel' });
    } finally {
      setIsScheduling(false);
    }
  };

  const handleUploadFiles = async (files: FileList) => {
    if (!activeItem || !files || files.length === 0) return;
    setIsUploading(true);
    try {
      const currentUrls = parseMediaUrls(activeItem.mediaUrlsJson);
      const addedUrls: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append('file', files[i]);
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (data.url) {
          addedUrls.push(data.url);
        }
      }

      if (addedUrls.length > 0) {
        const nextUrls = [...currentUrls, ...addedUrls];
        await persistPatch(activeItem.id, {
          mediaUrlsJson: JSON.stringify(nextUrls),
        });
        if (autoCaptionEnabled && !activeItem.captionDraft?.trim()) {
          await silentAutoGenerateCaption(activeItem.id, nextUrls);
        }
      }
    } catch (err) {
      console.error('Upload failed', err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveMedia = (index: number) => {
    if (!activeItem) return;
    const current = parseMediaUrls(activeItem.mediaUrlsJson);
    const next = current.filter((_, i) => i !== index);
    schedulePatch(activeItem.id, { mediaUrlsJson: JSON.stringify(next) }, true);
  };

  const handleMoveMedia = (index: number, direction: 'left' | 'right') => {
    if (!activeItem) return;
    const current = parseMediaUrls(activeItem.mediaUrlsJson);
    const target = direction === 'left' ? index - 1 : index + 1;
    if (target < 0 || target >= current.length) return;
    const next = [...current];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    schedulePatch(activeItem.id, { mediaUrlsJson: JSON.stringify(next) }, true);
  };

  // Format readable date heading
  const parsedDate = (() => {
    const [y, m, d] = date.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  })();
  const longDateLabel = parsedDate
    ? parsedDate.toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : formatFriendlyDate(date);

  const changeSummary = (() => {
    if (items.some((i) => i.changeStatus === 'PENDING_CHANGES')) return 'PENDING_CHANGES';
    if (items.some((i) => i.changeStatus === 'CHANGES_UPDATED')) return 'CHANGES_UPDATED';
    return 'NONE';
  })();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FDF7E1] flex items-center justify-center text-[#093189] font-medium">
        Opening date page...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF7E1] text-[#04153B] pb-24">
      {/* Sticky Notion-style Top Breadcrumb Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-pink-200 px-4 sm:px-8 flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href={`/brands/${slug}`}
            className="shrink-0 flex items-center gap-1.5 text-xs font-semibold text-pink-700 hover:text-pink-950 bg-pink-50 hover:bg-pink-100 px-3 py-1.5 rounded-xl border border-pink-200 transition"
          >
            <ArrowLeft size={14} />
            <span className="truncate max-w-[120px] sm:max-w-none">
              {brand?.name || 'Calendar'}
            </span>
          </Link>
          <span className="text-pink-300">/</span>
          <span className="text-xs font-semibold text-pink-900 truncate font-mono">
            {date}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-pink-600">
            {saveStatus === 'saving' && (
              <span className="text-amber-700 animate-pulse">Saving...</span>
            )}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Check size={12} />
                <span>Saved</span>
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => handleCreatePost('SINGLE_IMAGE')}
            disabled={isCreating}
            className="btn-pink-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Plus size={14} />
            <span>Add post</span>
          </button>

          {activeItem && (
            <button
              type="button"
              onClick={() => handleDeletePost(activeItem.id)}
              className="btn-brand-red px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shrink-0"
              title="Delete this post permanently"
            >
              <Trash2 size={16} />
              <span>Delete</span>
            </button>
          )}
        </div>
      </header>

      {/* Notion-like Page Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-7 space-y-6 animate-fadeIn">
        {/* Big Notion Page Header */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-pink-100 text-pink-700 border border-pink-200 text-xs font-semibold">
              <CalendarIcon size={12} />
              <span>{brand?.name}</span>
            </span>

            {changeSummary === 'PENDING_CHANGES' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
                <AlertCircle size={12} />
                <span>Pending changes</span>
              </span>
            )}
            {changeSummary === 'CHANGES_UPDATED' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
                <CheckCircle2 size={12} />
                <span>Changes updated</span>
              </span>
            )}
          </div>

          <h1 className="text-3xl sm:text-4xl font-anton uppercase tracking-wide text-[#093189]">
            {longDateLabel}
          </h1>
          <p className="text-xs sm:text-sm text-pink-600/90">
            Choose <strong>Plan</strong> for video title, concept/doc, script, references, audio link, changes &amp; gallery set — or <strong>Post</strong> to upload media, edit caption, audio link, and schedule.
          </p>

          {/* Prominent Plan | Post Switcher */}
          <div className="inline-flex items-center p-1.5 rounded-2xl bg-white border-2 border-[#093189]/20 shadow-sm gap-1.5">
            <button
              type="button"
              onClick={() => setPageMode('plan')}
              className={`px-6 py-2.5 rounded-xl font-anton uppercase tracking-wider text-sm flex items-center gap-2 transition ${
                pageMode === 'plan'
                  ? 'bg-[#093189] text-[#FDF7E1] shadow-md'
                  : 'text-[#093189] hover:bg-pink-100'
              }`}
            >
              <FileText size={15} className={pageMode === 'plan' ? 'text-[#FC0500]' : ''} />
              <span>Plan</span>
            </button>
            <button
              type="button"
              onClick={() => setPageMode('post')}
              className={`px-6 py-2.5 rounded-xl font-anton uppercase tracking-wider text-sm flex items-center gap-2 transition ${
                pageMode === 'post'
                  ? 'bg-[#093189] text-[#FDF7E1] shadow-md'
                  : 'text-[#093189] hover:bg-pink-100'
              }`}
            >
              <Send size={15} className={pageMode === 'post' ? 'text-[#FC0500]' : ''} />
              <span>Post</span>
            </button>
          </div>
        </div>

        {/* Empty State: Directly Choose Plan or Post */}
        {items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-pink-200 shadow-sm p-8 sm:p-10 text-center space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-anton uppercase tracking-wide text-[#093189]">
                Start this date as a Plan or Post
              </h2>
              <p className="text-xs sm:text-sm text-pink-600 max-w-md mx-auto">
                Pick a workflow for {formatFriendlyDate(date)}. You can switch between Plan and Post anytime later.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
              <button
                type="button"
                disabled={isCreating}
                onClick={async () => {
                  setPageMode('plan');
                  await handleCreatePost('REEL');
                }}
                className="p-5 rounded-3xl bg-[#FDF7E1] hover:bg-pink-100 border-2 border-[#093189]/25 hover:border-[#093189] transition space-y-2 shadow-xs disabled:opacity-50"
              >
                <div className="w-10 h-10 rounded-2xl bg-[#093189] text-[#FDF7E1] flex items-center justify-center">
                  <FileText size={18} />
                </div>
                <div className="text-lg font-anton uppercase tracking-wide text-[#093189]">
                  Plan
                </div>
                <p className="text-xs text-[#1644A8]">
                  Add video title, concept description or doc file, script, reference link, optional audio link, changes tab &amp; image gallery set.
                </p>
              </button>

              <button
                type="button"
                disabled={isCreating}
                onClick={async () => {
                  setPageMode('post');
                  await handleCreatePost('SINGLE_IMAGE');
                }}
                className="p-5 rounded-3xl bg-[#093189] hover:bg-[#06215E] text-[#FDF7E1] border-2 border-[#093189] transition space-y-2 shadow-md disabled:opacity-50"
              >
                <div className="w-10 h-10 rounded-2xl bg-[#FC0500] text-[#FDF7E1] flex items-center justify-center">
                  <Send size={18} />
                </div>
                <div className="text-lg font-anton uppercase tracking-wide text-[#FDF7E1]">
                  Post
                </div>
                <p className="text-xs text-[#FDF7E1]/85">
                  Upload poster/image/video (or paste a link), review caption, add audio link, track changes, and schedule auto-publishing.
                </p>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Overview Table Columns (All Posts on This Date) */}
            <div className="bg-white rounded-3xl border border-pink-200/80 shadow-sm overflow-hidden">
              <div className="px-4 sm:px-5 py-3 bg-pink-50/70 border-b border-pink-100 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-pink-700">
                  Posts on this date ({items.length})
                </span>
                <span className="text-[11px] text-pink-500">
                  Tap a row to edit its tabs & upload files below
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead>
                    <tr className="border-b border-pink-100 text-[11px] font-bold uppercase tracking-wider text-pink-500 bg-pink-50/30">
                      <th className="py-2.5 px-4">Post</th>
                      <th className="py-2.5 px-3">Changes</th>
                      <th className="py-2.5 px-3">Audio Link</th>
                      <th className="py-2.5 px-3">Caption</th>
                      <th className="py-2.5 px-3">Media</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-pink-100">
                    {items.map((it) => {
                      const isSel = activeItem?.id === it.id;
                      const mediaCount = parseMediaUrls(it.mediaUrlsJson).length;
                      const cs = it.changeStatus || 'NONE';
                      return (
                        <tr
                          key={it.id}
                          onClick={() => setSelectedId(it.id)}
                          className={`cursor-pointer transition ${
                            isSel
                              ? 'bg-pink-100/60'
                              : 'hover:bg-pink-50/60'
                          }`}
                        >
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2">
                              <FormatBadge format={it.format} size="sm" />
                              <span className="font-semibold text-pink-950 truncate max-w-[160px]">
                                {it.title}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {cs === 'PENDING_CHANGES' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 font-semibold text-[11px]">
                                <AlertCircle size={10} />
                                Pending changes
                              </span>
                            ) : cs === 'CHANGES_UPDATED' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 font-semibold text-[11px]">
                                <CheckCircle2 size={10} />
                                Changes updated
                              </span>
                            ) : (
                              <span className="text-pink-300">None</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {it.audioUrl ? (
                              <a
                                href={normalizeExternalUrl(it.audioUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-pink-700 hover:text-pink-950 font-semibold underline"
                              >
                                <Music size={11} />
                                <span>Audio</span>
                                <ExternalLink size={10} />
                              </a>
                            ) : (
                              <span className="text-pink-300">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 max-w-[160px] truncate text-pink-800">
                            {it.captionDraft ? it.captionDraft : <span className="text-pink-300">—</span>}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-pink-700">
                            {mediaCount > 0 ? `${mediaCount} file${mediaCount > 1 ? 's' : ''}` : <span className="text-pink-300">0</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Post Editor */}
            {activeItem && (
              <div className="space-y-5">
                {/* Post Title & Meta Controls */}
                <div className="bg-white rounded-3xl border border-pink-200/80 shadow-sm p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-pink-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge status={activeItem.status} />
                      <select
                        value={activeItem.format}
                        onChange={(e) =>
                          schedulePatch(activeItem.id, { format: e.target.value }, true)
                        }
                        className="px-2.5 py-1 rounded-xl bg-pink-50 border border-pink-200 text-xs font-semibold text-pink-900 focus:outline-none focus:ring-2 focus:ring-pink-400"
                      >
                        <option value="SINGLE_IMAGE">Single Image / Poster</option>
                        <option value="CAROUSEL">Carousel</option>
                        <option value="REEL">Reel / Video</option>
                      </select>

                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-50 border border-pink-200 text-xs font-mono text-pink-900">
                        <Clock size={12} className="text-pink-500" />
                        <input
                          type="time"
                          value={activeItem.plannedTime || '18:00'}
                          onChange={(e) =>
                            schedulePatch(activeItem.id, { plannedTime: e.target.value })
                          }
                          className="bg-transparent focus:outline-none text-xs font-mono"
                        />
                        <span className="text-[10px] text-pink-500">IST</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/brands/${slug}/plan/${activeItem.id}`}
                        className="btn-pink-secondary px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1"
                      >
                        <FileText size={12} />
                        <span>Content Plan</span>
                      </Link>
                      <Link
                        href={`/brands/${slug}/composer/${activeItem.id}`}
                        className="btn-pink-primary px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1"
                      >
                        <Send size={12} />
                        <span>Open Composer</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeletePost(activeItem.id)}
                        className="p-1.5 rounded-xl text-pink-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Delete post"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-pink-500 mb-1">
                      Post Title
                    </label>
                    <input
                      type="text"
                      value={activeItem.title}
                      onChange={(e) =>
                        schedulePatch(activeItem.id, { title: e.target.value })
                      }
                      placeholder="Give this post a title..."
                      className="w-full text-xl sm:text-2xl font-serif font-bold text-pink-950 placeholder-pink-300 focus:outline-none"
                    />
                  </div>
                </div>

                {/* MODE-SPECIFIC WORKSPACE: PLAN vs POST */}
                {pageMode === 'plan' ? (
                  <DatePlanWorkspace
                    data={{
                      id: activeItem.id,
                      title: activeItem.title || '',
                      concept: activeItem.concept || '',
                      conceptDocUrl: activeItem.conceptDocUrl || '',
                      conceptDocName: activeItem.conceptDocName || '',
                      audioUrl: activeItem.audioUrl || '',
                      audioNotes: activeItem.audioNotes || '',
                      pendingChanges: activeItem.pendingChanges || '',
                      changeStatus: (activeItem.changeStatus as ChangeStatus) || 'NONE',
                      references: parseJsonArray<PlanReference>(activeItem.referencesJson),
                      scriptRows: parseJsonArray<PlanScriptRow>(activeItem.scriptBreakdownJson),
                      galleryUrls: parseJsonArray<string>(activeItem.galleryUrlsJson),
                    }}
                    onPatch={(patch, immediate) =>
                      schedulePatch(activeItem.id, patch, Boolean(immediate))
                    }
                    saveStatus={saveStatus}
                  />
                ) : (
                  <>
                    {/* POST MODE: Upload, Changes, Audio Link, Caption & Schedule */}
                    <PostNotionDetails
                      fields={{
                        audioUrl: activeItem.audioUrl || '',
                        audioNotes: activeItem.audioNotes || '',
                        pendingChanges: activeItem.pendingChanges || '',
                        changeStatus: (activeItem.changeStatus as ChangeStatus) || 'NONE',
                        captionDraft: activeItem.captionDraft || '',
                        captionCta: activeItem.captionCta || '',
                      }}
                      onFieldChange={(key: keyof PostNotionFields, val) => {
                        const immediate = key === 'changeStatus';
                        schedulePatch(activeItem.id, { [key]: val }, immediate);
                      }}
                      mediaUrls={parseMediaUrls(activeItem.mediaUrlsJson)}
                      format={activeItem.format}
                      isUploading={isUploading}
                      onUploadFiles={handleUploadFiles}
                      onAddMediaUrl={handleAddMediaUrl}
                      onRemoveMedia={handleRemoveMedia}
                      onMoveMedia={handleMoveMedia}
                      saveStatus={saveStatus}
                      defaultTab="upload"
                    />

                    {/* Inline Schedule Bar on Date Page */}
                    <div className="bg-gradient-to-r from-pink-50 via-white to-pink-100/70 rounded-3xl border border-pink-200 shadow-sm p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-pink-600 flex items-center gap-1.5">
                            <Clock size={13} />
                            <span>Schedule Automatic Upload (IST)</span>
                          </div>
                          <p className="text-[11px] text-pink-700/90 mt-0.5">
                            Queue this post for automatic publishing on <strong>{activeItem.plannedDate || date}</strong> at <strong>{activeItem.plannedTime || '18:00'} IST</strong> with your media link, audio link, and caption.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {activeItem.status === 'SCHEDULED' && (
                            <button
                              type="button"
                              onClick={handleCancelScheduleFromDatePage}
                              disabled={isScheduling}
                              className="px-3 py-2 rounded-xl bg-white border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold transition"
                            >
                              Cancel Schedule
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleScheduleFromDatePage}
                            disabled={isScheduling}
                            className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Send size={13} />
                            <span>
                              {isScheduling
                                ? 'Scheduling...'
                                : activeItem.status === 'SCHEDULED'
                                ? 'Update Schedule'
                                : 'Schedule Post'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {scheduleNotice && (
                        <div
                          className={`p-3 rounded-2xl border text-xs font-medium ${
                            scheduleNotice.type === 'ok'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-red-50 border-red-200 text-red-800'
                          }`}
                        >
                          {scheduleNotice.text}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
