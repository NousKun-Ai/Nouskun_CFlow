'use client';

import React, { useState, useEffect, use, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Upload,
  Calendar,
  Clock,
  Send,
  Save,
  Trash2,
  MoveLeft,
  MoveRight,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Film,
  Layers,
  Image as ImageIcon,
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  RotateCcw,
  Sparkles,
  Download,
  FileArchive,
  Copy,
  Check,
  Music,
} from 'lucide-react';
import { Instagram } from '@/components/icons/Instagram';
import { StatusBadge } from '@/components/StatusBadge';
import { FormatBadge } from '@/components/FormatBadge';
import {
  PostNotionDetails,
  ChangeStatus,
  PostNotionFields,
  isVideoUrl,
  isZipUrl,
  getDisplayFileName,
  getFullQualityDownloadUrl,
} from '@/components/PostNotionDetails';
import { getTodayIST, getCurrentTimeIST, formatFriendlyDate } from '@/lib/ist-date';


export default function PostComposerPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = use(params);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [item, setItem] = useState<any>(null);
  const [brand, setBrand] = useState<any>(null);

  // Composer State
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('REEL');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [coverUrl, setCoverUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [scheduledDate, setScheduledDate] = useState(getTodayIST());
  const [scheduledTime, setScheduledTime] = useState('18:00');
  const [status, setStatus] = useState('IDEA');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [instagramPermalink, setInstagramPermalink] = useState<string | null>(null);

  // Notion-style Date Page & Post Connections state
  const [audioUrl, setAudioUrl] = useState('');
  const [audioNotes, setAudioNotes] = useState('');
  const [pendingChanges, setPendingChanges] = useState('');
  const [changeStatus, setChangeStatus] = useState<ChangeStatus>('NONE');
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [holdForAudio, setHoldForAudio] = useState(false);
  const [captionCopied, setCaptionCopied] = useState(false);
  const [postedPermalinkInput, setPostedPermalinkInput] = useState('');
  const [autoCaptionEnabled, setAutoCaptionEnabled] = useState(true);

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load Content Item & Brand
  const loadData = async () => {
    try {
      const res = await fetch(`/api/content-items/${id}`);
      const data = await res.json();
      if (data.item) {
        const it = data.item;
        setItem(it);
        setBrand(it.brand);
        setTitle(it.title || '');
        setFormat(it.format || 'REEL');
        setCaption(it.captionDraft || '');
        setScheduledDate(it.plannedDate || getTodayIST());
        setScheduledTime(it.plannedTime || '18:00');
        setStatus(it.status || 'IDEA');
        setCoverUrl(it.coverUrl || '');
        setHoldForAudio(Boolean(it.holdForAudio));
        setErrorMessage(it.errorMessage || null);
        setInstagramPermalink(it.instagramPermalink || null);
        setAudioUrl(it.audioUrl || '');
        setAudioNotes(it.audioNotes || '');
        setPendingChanges(it.pendingChanges || '');
        setChangeStatus((it.changeStatus as ChangeStatus) || 'NONE');

        try {
          const parsed = JSON.parse(it.mediaUrlsJson || '[]');
          setMediaUrls(Array.isArray(parsed) ? parsed : []);
        } catch {
          setMediaUrls([]);
        }
      }
    } catch (err) {
      console.error('Failed to load item for composer', err);
    } finally {
      setIsLoading(false);
    }
  };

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
  }, [id]);

  // Persist patch helper for instant & debounced autosave
  const persistComposerPatch = async (patch: Record<string, any>) => {
    setSaveStatus('saving');
    try {
      await fetch(`/api/content-items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      setSaveStatus('saved');
    } catch (err) {
      console.error('Composer autosave failed', err);
      setSaveStatus('unsaved');
    }
  };

  const scheduleComposerPatch = (patch: Record<string, any>, immediate = false) => {
    setSaveStatus('unsaved');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    if (immediate) {
      persistComposerPatch(patch);
    } else {
      autoSaveTimerRef.current = setTimeout(() => {
        persistComposerPatch(patch);
      }, 600);
    }
  };

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  // Silent background auto-caption when media is uploaded (no AI UI exposed on the post page)
  const silentAutoGenerateCaption = async (overrideMediaUrls?: string[]) => {
    try {
      const res = await fetch('/api/ai/generate-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentItemId: id,
          mediaUrls: overrideMediaUrls,
          saveToDb: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.caption) {
        setCaption(data.caption);
        setSaveStatus('saved');
      }
    } catch {
      // Silently ignore so upload never breaks
    }
  };

  // Add a direct external media link/URL (poster/image/video)
  const handleAddMediaUrl = async (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    const nextUrls = [...mediaUrls, trimmed];
    setMediaUrls(nextUrls);
    await persistComposerPatch({ mediaUrlsJson: JSON.stringify(nextUrls) });
    if (autoCaptionEnabled && !caption.trim()) {
      await silentAutoGenerateCaption(nextUrls);
    }
  };

  // Reusable uploader for FileList (works for both Composer uploader and Notion Upload tab)
  const uploadFileList = async (files: FileList) => {
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const added: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (data.url) {
          added.push(data.url);
        }
      }
      if (added.length > 0) {
        const nextUrls = [...mediaUrls, ...added];
        setMediaUrls(nextUrls);
        // Save immediately so uploaded posters/videos persist right away
        await persistComposerPatch({ mediaUrlsJson: JSON.stringify(nextUrls) });
        // Silently auto-populate caption in background if enabled & empty
        if (autoCaptionEnabled && !caption.trim()) {
          await silentAutoGenerateCaption(nextUrls);
        }
      }
    } catch (err) {
      console.error('File upload failed', err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handle Local / Mobile Media Upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await uploadFileList(files);
  };

  // Handle Notion tab field updates with autosave
  const handleNotionFieldChange = <K extends keyof PostNotionFields>(
    key: K,
    value: PostNotionFields[K]
  ) => {
    if (key === 'audioUrl') setAudioUrl(value as string);
    if (key === 'audioNotes') setAudioNotes(value as string);
    if (key === 'pendingChanges') setPendingChanges(value as string);
    if (key === 'changeStatus') setChangeStatus(value as ChangeStatus);
    if (key === 'captionDraft') setCaption(value as string);

    scheduleComposerPatch({ [key]: value }, key === 'changeStatus');
  };

  // Add stock/curated aesthetic asset for instant demo
  const addAestheticSample = (type: 'matcha' | 'fitness' | 'minimal') => {
    const samples: Record<string, string> = {
      matcha:
        'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=1200&q=80',
      fitness:
        'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80',
      minimal:
        'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80',
    };
    setMediaUrls((prev) => [...prev, samples[type]]);
  };

  // Reorder carousel assets (and auto-save)
  const moveMedia = (index: number, direction: 'left' | 'right') => {
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= mediaUrls.length) return;
    const updated = [...mediaUrls];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);
    setMediaUrls(updated);
    persistComposerPatch({ mediaUrlsJson: JSON.stringify(updated) });
  };

  const removeMedia = (index: number) => {
    const updated = mediaUrls.filter((_, i) => i !== index);
    setMediaUrls(updated);
    persistComposerPatch({ mediaUrlsJson: JSON.stringify(updated) });
  };

  // Save Draft action: NEVER automatically publishes
  const handleSaveDraft = async () => {
    setIsSubmitting(true);
    try {
      await fetch(`/api/content-items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          format,
          captionDraft: caption,
          plannedDate: scheduledDate,
          plannedTime: scheduledTime,
          coverUrl,
          audioUrl,
          audioNotes,
          pendingChanges,
          changeStatus,
          holdForAudio,
          mediaUrlsJson: JSON.stringify(mediaUrls),
        }),
      });
      setSaveStatus('saved');
      setActionSuccess('Draft saved successfully! Calendar reflects your editorial date & changes.');
      setTimeout(() => setActionSuccess(null), 3500);
    } catch (err: any) {
      alert(err.message || 'Failed to save draft');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Schedule Post: Explicit schedule action
  const handleSchedulePost = async () => {
    if (mediaUrls.length === 0) {
      alert('Please upload or select at least one media asset before scheduling.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // First save all latest composer edits
      await fetch(`/api/content-items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          format,
          captionDraft: caption,
          coverUrl,
          audioUrl,
          audioNotes,
          pendingChanges,
          changeStatus,
          holdForAudio,
          mediaUrlsJson: JSON.stringify(mediaUrls),
        }),
      });

      // Call schedule API
      const res = await fetch('/api/publish/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentItemId: id,
          scheduledDate,
          scheduledTimeIst: scheduledTime,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to schedule post');
      }

      setStatus('SCHEDULED');
      setActionSuccess(`Post scheduled for ${formatFriendlyDate(scheduledDate)} at ${scheduledTime} IST!`);
      setTimeout(() => setActionSuccess(null), 4000);
      loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Scheduling failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cancel Schedule action
  const handleCancelSchedule = async () => {
    if (!confirm('Are you sure you want to cancel the scheduled publication?')) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/publish/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentItemId: id }),
      });
      const data = await res.json();
      if (data.item) {
        setStatus(data.item.status);
        setActionSuccess('Scheduled publication cancelled. Post reverted to Ready status.');
        setTimeout(() => setActionSuccess(null), 3500);
      }
    } catch (err) {
      console.error('Failed to cancel schedule', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Complete every step up to final publish & save in Drafts for manual audio
  const handleSaveReadyInDrafts = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/content-items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          format,
          captionDraft: caption,
          plannedDate: scheduledDate,
          plannedTime: scheduledTime,
          coverUrl,
          audioUrl,
          audioNotes,
          pendingChanges,
          changeStatus,
          holdForAudio: true,
          status: 'READY_FOR_AUDIO',
          mediaUrlsJson: JSON.stringify(mediaUrls),
        }),
      });
      if (!res.ok) throw new Error('Could not save draft');
      setHoldForAudio(true);
      setStatus('READY_FOR_AUDIO');
      setSaveStatus('saved');
      setActionSuccess(
        'Saved in Drafts — all steps complete! Download full-quality media, copy caption, add audio & post when ready.'
      );
      setTimeout(() => setActionSuccess(null), 5000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to save to drafts');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Mark post as manually published on Instagram after adding audio
  const handleMarkPostedManually = async () => {
    setIsSubmitting(true);
    try {
      const permalink = postedPermalinkInput.trim() || null;
      await fetch(`/api/content-items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'PUBLISHED',
          publishedAt: new Date().toISOString(),
          instagramPermalink: permalink,
        }),
      });
      setStatus('PUBLISHED');
      setInstagramPermalink(permalink);
      setActionSuccess('Marked as Published on Instagram!');
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not mark posted');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete entire post permanently
  const handleDeletePost = async () => {
    if (!confirm(`Delete "${title || 'this post'}" permanently? This cannot be undone.`)) {
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/content-items/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      router.push(`/brands/${slug}`);
    } catch (err) {
      console.error('Failed to delete post', err);
      alert('Could not delete post. Please try again.');
      setIsSubmitting(false);
    }
  };

  // Instant Test Publish action (simulates complete worker run and verifies live result)
  const handleTestPublishNow = async () => {
    if (mediaUrls.length === 0) {
      alert('Please attach media before running test publish.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // Save current edits first
      await fetch(`/api/content-items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          captionDraft: caption,
          coverUrl,
          mediaUrlsJson: JSON.stringify(mediaUrls),
        }),
      });

      const res = await fetch('/api/publish/test-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentItemId: id }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.result?.error || data.error || 'Test publish failed');
      }

      setStatus('PUBLISHED');
      setInstagramPermalink(data.result?.instagramPermalink || 'https://instagram.com');
      setActionSuccess('Published in test mode! Verified Instagram container and permalink.');
      setTimeout(() => setActionSuccess(null), 5000);
      loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Publishing error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-pink-400 font-medium">
        Loading post composer...
      </div>
    );
  }

  const isScheduled = status === 'SCHEDULED';
  const isPublished = status === 'PUBLISHED';
  const isFailed = status === 'FAILED';

  return (
    <div className="min-h-screen bg-[#FDF7E1] pb-24 text-[#04153B]">
      {/* Top Header with Back to Calendar and Content Plan */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-pink-200 px-4 sm:px-8 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href={`/brands/${slug}`}
            className="flex items-center gap-1.5 text-xs font-semibold text-pink-700 hover:text-pink-950 bg-pink-50 hover:bg-pink-100 px-3 py-1.5 rounded-xl border border-pink-200 transition"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Brand</span>
            <span>Calendar</span>
          </Link>

          {/* Prominent Plan (1st) | Post (2nd) Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#FDF7E1] border border-[#093189]/25 gap-1">
            <Link
              href={`/brands/${slug}/plan/${id}`}
              className="px-3 py-1 rounded-lg text-[#093189] hover:bg-pink-100 text-xs font-anton uppercase tracking-wider transition"
            >
              Plan
            </Link>
            <span className="px-3 py-1 rounded-lg bg-[#093189] text-[#FDF7E1] text-xs font-anton uppercase tracking-wider shadow-xs">
              Post
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <StatusBadge status={status} size="md" />

          {/* Test mode indicator */}
          <div className="hidden sm:flex items-center gap-1 text-xs text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 font-medium">
            <ShieldCheck size={13} className="text-amber-600" />
            <span>Sandbox Mode</span>
          </div>

          {/* Prominent Top-Right Delete Button */}
          <button
            type="button"
            onClick={handleDeletePost}
            disabled={isSubmitting}
            className="btn-brand-red px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shrink-0 disabled:opacity-50"
            title="Delete this post permanently"
          >
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
        </div>
      </header>

      {/* Main Composer Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6 animate-fadeIn">
        {/* Destination Brand Info Bar */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-pink-500 to-rose-400 flex items-center justify-center text-white shadow-xs">
              <Instagram size={20} />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-pink-500">
                Destination Instagram Account
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-serif font-bold text-pink-950">
                  {brand?.name}
                </span>
                <span className="text-xs font-mono font-semibold text-pink-600 bg-pink-50 px-2 py-0.5 rounded-md border border-pink-200">
                  {brand?.handle ? (brand.handle.startsWith('@') ? brand.handle : `@${brand.handle}`) : '@unconnected'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/brands/${slug}/plan/${id}`}
              className="btn-pink-secondary px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <span>Edit Content Plan Brief</span>
            </Link>
          </div>
        </div>

        {actionSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium flex items-start gap-2.5 animate-fadeIn">
            <AlertCircle size={18} className="text-red-600 mt-0.5 shrink-0" />
            <div className="flex-1">
              <div className="font-semibold text-red-900">Publishing / Schedule Error</div>
              <div className="text-xs text-red-700 mt-0.5">{errorMessage}</div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  onClick={() => setErrorMessage(null)}
                  className="px-2.5 py-1 text-xs font-medium text-red-800 bg-white border border-red-200 rounded-lg"
                >
                  Dismiss
                </button>
                <Link
                  href="/settings"
                  className="px-2.5 py-1 text-xs font-medium text-red-800 bg-red-100 rounded-lg hover:bg-red-200"
                >
                  Configure Meta Settings
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* 1. STEP 1: Select Post Format at the VERY TOP of the page */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border-2 border-[#093189]/20 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="block text-xs font-anton uppercase tracking-wider text-[#093189]">
              Step 1 • Select Post Format
            </label>
            <span className="text-[11px] text-pink-600">
              Choose your format first, then upload media or a ZIP file below
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {[
              { id: 'SINGLE_IMAGE', label: 'Single Image', icon: ImageIcon },
              { id: 'CAROUSEL', label: 'Carousel (Multi-slide)', icon: Layers },
              { id: 'REEL', label: 'Reel (9:16 Video)', icon: Film },
            ].map((f) => {
              const Icon = f.icon;
              const isSelected = format === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFormat(f.id);
                    persistComposerPatch({ format: f.id });
                  }}
                  className={`p-3.5 rounded-2xl border-2 text-center transition-all flex flex-col items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#093189] border-[#093189] text-[#FDF7E1] font-bold shadow-md'
                      : 'bg-[#FDF7E1] border-pink-200 text-[#093189] hover:bg-pink-100'
                  }`}
                >
                  <Icon
                    size={20}
                    className={isSelected ? 'text-[#FC0500]' : 'text-[#093189]/70'}
                  />
                  <span className="text-xs sm:text-sm font-semibold">{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Post Title */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-pink-500 mb-1">
            Post Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              scheduleComposerPatch({ title: e.target.value });
            }}
            placeholder="Post Title..."
            className="w-full text-xl sm:text-2xl font-serif font-bold text-pink-950 placeholder-pink-300 focus:outline-none"
          />
        </div>

        {/* NOTION-STYLE COLUMNS & TABS (Upload, Changes, Audio Link, Caption) */}
        <PostNotionDetails
          fields={{
            audioUrl,
            audioNotes,
            pendingChanges,
            changeStatus,
            captionDraft: caption,
          }}
          onFieldChange={handleNotionFieldChange}
          mediaUrls={mediaUrls}
          format={format}
          isUploading={isUploading}
          onUploadFiles={uploadFileList}
          onAddMediaUrl={handleAddMediaUrl}
          onRemoveMedia={removeMedia}
          onMoveMedia={moveMedia}
          saveStatus={saveStatus}
          defaultTab="upload"
          compact
        />

        {/* TWO COLUMN WORKSPACE (Beside each other on desktop, stacked on mobile) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Media Workspace & Instagram Live Preview (Col 1-7) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Media Upload & Carousel Rearranging */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-pink-100">
                <div>
                  <h3 className="text-sm font-bold text-pink-950">Media Assets ({mediaUrls.length})</h3>
                  <p className="text-xs text-pink-600/80">
                    {format === 'CAROUSEL'
                      ? 'Upload multiple slides and rearrange order.'
                      : format === 'REEL'
                      ? 'Upload final 9:16 video Reel asset.'
                      : 'Upload high-resolution feed image.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="btn-pink-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
                  >
                    <Upload size={13} />
                    <span>{isUploading ? 'Uploading...' : 'Upload Media'}</span>
                  </button>
                </div>
              </div>

              {/* Sample assets helpers */}
              {mediaUrls.length === 0 && (
                <div className="p-4 rounded-2xl bg-pink-50/50 border border-dashed border-pink-200 text-center space-y-3">
                  <p className="text-xs text-pink-600">
                    No media attached yet. Upload photos/videos from your device, or pick sample agency assets:
                  </p>
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <button
                      onClick={() => addAestheticSample('matcha')}
                      className="px-3 py-1 rounded-xl bg-white border border-pink-200 text-xs text-pink-800 hover:bg-pink-100 transition shadow-2xs"
                    >
                      + Nastea Ceremonial Asset
                    </button>
                    <button
                      onClick={() => addAestheticSample('fitness')}
                      className="px-3 py-1 rounded-xl bg-white border border-pink-200 text-xs text-pink-800 hover:bg-pink-100 transition shadow-2xs"
                    >
                      + The Baseline Movement Asset
                    </button>
                  </div>
                </div>
              )}

              {/* Media Thumbnails & Rearranging */}
              {mediaUrls.length > 0 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {mediaUrls.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative rounded-2xl overflow-hidden border border-pink-200 bg-pink-50/50 group"
                      >
                        <div className="aspect-[4/5] bg-pink-100 relative flex items-center justify-center overflow-hidden">
                          {isZipUrl(url) || (!isVideoUrl(url) && !/\.(png|jpe?g|webp|gif|svg|heic|avif)(\?.*)?$/i.test(url) && !url.includes('images.unsplash.com')) ? (
                            <div className="p-4 text-center space-y-2">
                              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#093189] text-[#FDF7E1] flex items-center justify-center shadow-sm">
                                <FileArchive size={24} />
                              </div>
                              <div className="text-[10px] font-anton uppercase tracking-wider text-[#093189]">
                                {isZipUrl(url) ? 'ZIP Archive' : 'Attached File'}
                              </div>
                              <div className="text-[11px] font-mono text-[#1644A8] break-all line-clamp-2">
                                {getDisplayFileName(url)}
                              </div>
                            </div>
                          ) : isVideoUrl(url) ? (
                            <video src={url} className="w-full h-full object-cover" controls />
                          ) : (
                            <img
                              src={url}
                              alt={`Media slide ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          )}

                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-mono">
                            #{idx + 1}
                          </span>
                        </div>

                        {/* Controls (Move left, Move right, Delete) */}
                        <div className="p-2 bg-white flex items-center justify-between border-t border-pink-100">
                          <div className="flex items-center gap-1">
                            {mediaUrls.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveMedia(idx, 'left')}
                                  title="Move earlier"
                                  className="p-1 text-pink-500 hover:text-pink-900 disabled:opacity-30"
                                >
                                  <MoveLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === mediaUrls.length - 1}
                                  onClick={() => moveMedia(idx, 'right')}
                                  title="Move later"
                                  className="p-1 text-pink-500 hover:text-pink-900 disabled:opacity-30"
                                >
                                  <MoveRight size={13} />
                                </button>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <a
                              href={getFullQualityDownloadUrl(url)}
                              download
                              target={url.startsWith('http') ? '_blank' : undefined}
                              rel={url.startsWith('http') ? 'noopener noreferrer' : undefined}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-pink-50 hover:bg-pink-100 text-pink-800 border border-pink-200 text-[10px] font-semibold transition"
                              title="Download original full-quality file"
                            >
                              <Download size={11} />
                              <span>Download</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => removeMedia(idx)}
                              className="p-1 text-pink-400 hover:text-red-600 transition"
                              title="Remove asset"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Live Mobile Instagram Preview Mockup */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-pink-100">
                <span className="text-xs font-bold uppercase tracking-wider text-pink-500 flex items-center gap-1.5">
                  <Instagram size={14} />
                  <span>Instagram Live Preview</span>
                </span>
                <span className="text-[11px] text-pink-400 font-mono">Feed mockup</span>
              </div>

              {/* Phone Frame Mockup */}
              <div className="max-w-sm mx-auto bg-white rounded-3xl border-2 border-pink-200/90 shadow-md overflow-hidden">
                {/* Account bar */}
                <div className="p-3 flex items-center justify-between border-b border-pink-50">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-pink-500 to-rose-400 text-white font-bold text-xs flex items-center justify-center">
                      {brand?.name?.substring(0, 2).toUpperCase() || 'NK'}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-pink-950 leading-tight">
                        {brand?.handle ? brand.handle.replace('@', '') : 'brand'}
                      </div>
                      <div className="text-[10px] text-pink-400">Sponsored / Original audio</div>
                    </div>
                  </div>
                </div>

                {/* Media frame */}
                <div className="aspect-[4/5] bg-pink-100/50 relative overflow-hidden flex items-center justify-center">
                  {mediaUrls.length > 0 ? (
                    isZipUrl(mediaUrls[0]) ? (
                      <div className="p-6 text-center space-y-2">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#093189] text-[#FDF7E1] flex items-center justify-center shadow-sm">
                          <FileArchive size={28} />
                        </div>
                        <div className="text-xs font-anton uppercase tracking-wider text-[#093189]">
                          ZIP File Attached
                        </div>
                        <div className="text-[11px] font-mono text-[#1644A8] break-all">
                          {getDisplayFileName(mediaUrls[0])}
                        </div>
                      </div>
                    ) : isVideoUrl(mediaUrls[0]) ? (
                      <video
                        src={mediaUrls[0]}
                        className="w-full h-full object-cover"
                        controls
                      />
                    ) : (
                      <img
                        src={mediaUrls[0]}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <div className="text-xs text-pink-400 italic">No media uploaded</div>
                  )}

                  {format === 'CAROUSEL' && mediaUrls.length > 1 && (
                    <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-mono">
                      1/{mediaUrls.length}
                    </span>
                  )}
                </div>

                {/* Engagement bar */}
                <div className="p-3 space-y-2">
                  <div className="flex items-center justify-between text-pink-900">
                    <div className="flex items-center gap-3">
                      <Heart size={18} className="text-pink-600" />
                      <MessageCircle size={18} />
                      <Share2 size={18} />
                    </div>
                    <Bookmark size={18} />
                  </div>

                  {/* Caption preview */}
                  <div className="text-xs text-pink-950 line-clamp-3">
                    <span className="font-bold mr-1.5">
                      {brand?.handle ? brand.handle.replace('@', '') : 'brand'}
                    </span>
                    <span>{caption || 'Your caption will appear here...'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Publishing & Scheduling Controls (Col 8-12) */}
          <div className="lg:col-span-5 space-y-6">
            {/* 1. Caption Editor */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="block text-xs font-semibold text-pink-900">
                  Caption & Hashtags
                </label>
                <span className="text-[11px] font-mono text-pink-400">
                  {caption.length} chars
                </span>
              </div>
              <textarea
                rows={7}
                value={caption}
                onChange={(e) => {
                  setCaption(e.target.value);
                  scheduleComposerPatch({ captionDraft: e.target.value });
                }}
                placeholder="Write caption, spacing, and hashtags..."
                className="w-full p-3 bg-pink-50/40 border border-pink-200 rounded-2xl text-xs sm:text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-sans"
              />
            </div>

            {/* 2. Publishing Schedule (Asia/Kolkata) */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-pink-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-pink-100">
                <div>
                  <h3 className="text-sm font-bold text-pink-950">Scheduled Date & Time</h3>
                  <p className="text-xs text-pink-600/80">India Standard Time (Asia/Kolkata)</p>
                </div>
                <div className="w-7 h-7 rounded-xl bg-pink-100 flex items-center justify-center text-pink-600">
                  <Clock size={15} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-pink-800 mb-1">
                    Scheduled Date
                  </label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs text-pink-950 font-mono focus:outline-none focus:ring-2 focus:ring-pink-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-pink-800 mb-1">
                    Scheduled Time (IST)
                  </label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs text-pink-950 font-mono focus:outline-none focus:ring-2 focus:ring-pink-400"
                  />
                </div>
              </div>
            </div>

            {/* 3. Schedule Summary Box & Explicit Action Buttons */}
            <div className="bg-gradient-to-br from-pink-50 via-white to-pink-100/70 rounded-3xl p-5 sm:p-6 border border-pink-200 shadow-sm space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-pink-500">
                Publishing Queue Summary
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-pink-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-pink-600">Destination Account:</span>
                  <span className="font-semibold text-pink-950">
                    {brand?.handle || brand?.name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-pink-600">Format:</span>
                  <span className="font-semibold text-pink-950">
                    {format === 'REEL'
                      ? 'Reel (9:16 Video)'
                      : format === 'CAROUSEL'
                      ? 'Carousel'
                      : 'Single Image'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-pink-600">Scheduled Date & Time:</span>
                  <span className="font-semibold text-pink-950 font-mono">
                    {formatFriendlyDate(scheduledDate)} at {scheduledTime} IST
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-pink-100">
                  <span className="text-pink-600">Current Status:</span>
                  <StatusBadge status={status} size="sm" />
                </div>
              </div>

              {/* Toggle: Hold in Drafts to add audio manually */}
              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#FDF7E1] border border-[#093189]/25 cursor-pointer">
                <input
                  type="checkbox"
                  checked={holdForAudio}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHoldForAudio(checked);
                    persistComposerPatch({ holdForAudio: checked });
                  }}
                  className="mt-0.5 accent-[#093189] w-4 h-4 rounded shrink-0"
                />
                <span className="text-xs leading-snug">
                  <strong className="text-[#093189] block">
                    Save in Drafts to add audio manually (stop at final step)
                  </strong>
                  <span className="text-[11px] text-pink-700">
                    Completes every step up to publishing, then alerts your team at the scheduled time to add audio &amp; post.
                  </span>
                </span>
              </label>

              {/* Final Step Handoff Card when Ready in Drafts */}
              {(status === 'READY_FOR_AUDIO' || holdForAudio) && !isPublished && (
                <div className="p-4 rounded-2xl bg-white border-2 border-[#093189] space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-anton uppercase tracking-wider text-[#093189]">
                      Final Step • Add Audio &amp; Post
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FC0500] text-[#FDF7E1]">
                      Drafts
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    {/* 1. Download Full Quality */}
                    {mediaUrls.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {mediaUrls.map((url, idx) => (
                          <a
                            key={`dl-${idx}`}
                            href={getFullQualityDownloadUrl(url)}
                            download
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FDF7E1] hover:bg-pink-100 border border-[#093189]/30 text-[#093189] font-semibold"
                          >
                            <Download size={12} />
                            <span>Download File #{idx + 1}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {/* 2. Copy Caption */}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(caption || '');
                          setCaptionCopied(true);
                          setTimeout(() => setCaptionCopied(false), 1800);
                        } catch {
                          // ignore
                        }
                      }}
                      disabled={!caption.trim()}
                      className="w-full py-2 px-3 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 text-[#093189] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
                    >
                      {captionCopied ? <Check size={13} /> : <Copy size={13} />}
                      <span>{captionCopied ? 'Caption Copied!' : 'Copy Final Caption'}</span>
                    </button>

                    {/* 3. Open Audio Link */}
                    {audioUrl.trim() && (
                      <a
                        href={/^https?:\/\//i.test(audioUrl.trim()) ? audioUrl.trim() : `https://${audioUrl.trim()}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 px-3 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 text-[#093189] font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Music size={13} />
                        <span>Open Audio Link</span>
                        <ExternalLink size={12} />
                      </a>
                    )}

                    {/* 4. Mark Posted */}
                    <div className="pt-2 border-t border-pink-100 space-y-2">
                      <input
                        type="url"
                        value={postedPermalinkInput}
                        onChange={(e) => setPostedPermalinkInput(e.target.value)}
                        placeholder="Optional: paste live Instagram post URL"
                        className="w-full px-3 py-1.5 rounded-xl bg-pink-50/50 border border-pink-200 text-xs text-[#04153B]"
                      />
                      <button
                        type="button"
                        onClick={handleMarkPostedManually}
                        disabled={isSubmitting}
                        className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 size={14} />
                        <span>I Added Audio &amp; Posted — Mark Published</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                {/* Save to Drafts (Ready for Audio) Button */}
                <button
                  type="button"
                  onClick={handleSaveReadyInDrafts}
                  disabled={isSubmitting}
                  className="w-full btn-pink-primary py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                >
                  <Save size={16} />
                  <span>Save in Drafts (Ready for Audio)</span>
                </button>

                {/* Main Schedule Button */}
                <button
                  type="button"
                  onClick={handleSchedulePost}
                  disabled={isSubmitting}
                  className="w-full btn-pink-secondary py-2.5 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Send size={14} />
                  <span>
                    {isScheduled
                      ? 'Reschedule Post'
                      : holdForAudio
                      ? 'Schedule Draft Reminder (Stop Before Audio)'
                      : 'Schedule Post (Queue for Publishing)'}
                  </span>
                </button>

                {/* Save Draft Button (Explicitly does NOT publish) */}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={isSubmitting}
                  className="w-full py-2 rounded-2xl font-semibold text-xs text-[#093189] hover:bg-pink-100 transition flex items-center justify-center gap-1.5"
                >
                  <Save size={13} />
                  <span>Save Draft Changes</span>
                </button>

                {/* Cancel Schedule if already scheduled */}
                {isScheduled && (
                  <button
                    type="button"
                    onClick={handleCancelSchedule}
                    disabled={isSubmitting}
                    className="w-full py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                  >
                    Cancel Scheduled Publish
                  </button>
                )}

                {/* Instant Test Mode Publish Button */}
                <div className="pt-2 border-t border-pink-200/80">
                  <button
                    type="button"
                    onClick={handleTestPublishNow}
                    disabled={isSubmitting}
                    className="w-full py-2.5 px-3 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    <Sparkles size={14} className="text-amber-600" />
                    <span>Instant Test Publish (Simulate Worker Now)</span>
                  </button>
                  <p className="text-[11px] text-pink-500 text-center mt-1">
                    Verifies container creation, permalink generation, and database sync.
                  </p>
                </div>

                {/* View on Instagram button if published */}
                {isPublished && (
                  <div className="pt-2">
                    <a
                      href={instagramPermalink || 'https://instagram.com'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 rounded-2xl bg-pink-100 hover:bg-pink-200 text-pink-900 border border-pink-300 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                    >
                      <span>View Published Post on Instagram</span>
                      <ExternalLink size={13} />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
