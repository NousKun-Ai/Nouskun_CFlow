'use client';

import React, { useState, useRef } from 'react';
import {
  FileEdit,
  Music,
  AlignLeft,
  Upload,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Trash2,
  MoveLeft,
  MoveRight,
  Image as ImageIcon,
  Film,
  MinusCircle,
  Sparkles,
  Link2,
  Plus,
  Download,
  FileArchive,
  Clock,
  Send,
  ShieldCheck,
} from 'lucide-react';

export type ChangeStatus =
  | 'NONE'
  | 'PENDING_CHANGES'
  | 'CHANGES_UPDATED'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'POSTED';

export type NotionTabKey = 'upload' | 'changes' | 'audio' | 'caption';

export interface PostNotionFields {
  audioUrl: string;
  audioNotes: string;
  pendingChanges: string;
  changeStatus: ChangeStatus;
  captionDraft: string;
  captionCta?: string;
}

interface PostNotionDetailsProps {
  fields: PostNotionFields;
  onFieldChange: <K extends keyof PostNotionFields>(
    key: K,
    value: PostNotionFields[K]
  ) => void;
  mediaUrls: string[];
  format: string;
  isUploading?: boolean;
  onUploadFiles?: (files: FileList) => void;
  onAddMediaUrl?: (url: string) => void | Promise<void>;
  onRemoveMedia?: (index: number) => void;
  onMoveMedia?: (index: number, direction: 'left' | 'right') => void;
  saveStatus?: 'saved' | 'saving' | 'unsaved';
  defaultTab?: NotionTabKey;
  /** Compact mode slightly tightens padding when embedded inside the Composer */
  compact?: boolean;
}

export function normalizeExternalUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isVideoUrl(url: string): boolean {
  return /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(url || '');
}

export function isImageUrl(url: string): boolean {
  if (!url) return false;
  if (/\.(png|jpe?g|webp|gif|svg|heic|avif)(\?.*)?$/i.test(url)) return true;
  if (url.includes('images.unsplash.com')) return true;
  return false;
}

export function isZipUrl(url: string): boolean {
  return /\.zip(\?.*)?$/i.test(url || '');
}

export function getDisplayFileName(url: string): string {
  if (!url) return 'file';
  const raw = url.split('?')[0].split('/').pop() || 'file';
  return decodeURIComponent(raw).replace(/^\d{10,}-/, '') || raw;
}

export function getFullQualityDownloadUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/api/uploads/')) {
    return url.includes('?') ? `${url}&download=1` : `${url}?download=1`;
  }
  if (url.startsWith('/uploads/')) {
    const filename = url.split('/').pop() || '';
    return `/api/uploads/${filename}?download=1`;
  }
  return url;
}

export function PostNotionDetails({
  fields,
  onFieldChange,
  mediaUrls,
  format,
  isUploading = false,
  onUploadFiles,
  onAddMediaUrl,
  onRemoveMedia,
  onMoveMedia,
  saveStatus,
  defaultTab = 'upload',
  compact = false,
}: PostNotionDetailsProps) {
  const [activeTab, setActiveTab] = useState<NotionTabKey>(defaultTab);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [mediaLinkInput, setMediaLinkInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAddLinkSubmit = async () => {
    const trimmed = mediaLinkInput.trim();
    if (!trimmed || !onAddMediaUrl) return;
    await onAddMediaUrl(normalizeExternalUrl(trimmed));
    setMediaLinkInput('');
  };

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onUploadFiles) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const changeStatus = fields.changeStatus || 'NONE';

  const tabs: Array<{
    id: NotionTabKey;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    badge?: React.ReactNode;
  }> = [
    {
      id: 'upload',
      label: 'Upload',
      icon: Upload,
      badge:
        mediaUrls.length > 0 ? (
          <span className="ml-1 px-1.5 py-0.5 rounded-full bg-pink-200/80 text-pink-900 text-[10px] font-bold">
            {mediaUrls.length}
          </span>
        ) : undefined,
    },
    {
      id: 'changes',
      label: 'Changes',
      icon: FileEdit,
      badge:
        changeStatus === 'PENDING_CHANGES' ? (
          <span className="ml-1 w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        ) : changeStatus === 'CHANGES_UPDATED' ? (
          <span className="ml-1 w-2 h-2 rounded-full bg-emerald-500" />
        ) : changeStatus === 'APPROVED' ? (
          <span className="ml-1 w-2 h-2 rounded-full bg-teal-600" />
        ) : changeStatus === 'SCHEDULED' ? (
          <span className="ml-1 w-2 h-2 rounded-full bg-[#093189]" />
        ) : changeStatus === 'POSTED' ? (
          <span className="ml-1 w-2 h-2 rounded-full bg-green-600" />
        ) : undefined,
    },
    {
      id: 'audio',
      label: 'Audio Link',
      icon: Music,
      badge: fields.audioUrl.trim() ? (
        <span className="ml-1 w-2 h-2 rounded-full bg-pink-500" />
      ) : undefined,
    },
    {
      id: 'caption',
      label: 'Caption',
      icon: AlignLeft,
      badge: fields.captionDraft.trim() ? (
        <span className="ml-1 text-[10px] font-mono text-pink-600">
          {fields.captionDraft.length}
        </span>
      ) : undefined,
    },
  ];

  const cardPadding = compact ? 'p-4 sm:p-5' : 'p-5 sm:p-7';

  return (
    <div className="space-y-5">
      {/* NOTION-STYLE PROPERTIES / COLUMNS TABLE */}
      <div className={`bg-white rounded-3xl border border-pink-200/80 shadow-sm overflow-hidden ${cardPadding}`}>
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-pink-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-pink-100 flex items-center justify-center text-pink-600">
              <Sparkles size={14} />
            </div>
            <div>
              <h3 className="text-sm font-serif font-bold text-pink-950">
                Post Details & Links
              </h3>
              <p className="text-[11px] text-pink-600/80">
                Notion-style columns — synced with Calendar & Composer
              </p>
            </div>
          </div>

          {saveStatus && (
            <div className="text-[11px] font-mono font-medium shrink-0">
              {saveStatus === 'saving' && (
                <span className="text-amber-700 animate-pulse">Saving...</span>
              )}
              {saveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Check size={12} />
                  <span>Saved</span>
                </span>
              )}
              {saveStatus === 'unsaved' && (
                <span className="text-pink-500">Editing...</span>
              )}
            </div>
          )}
        </div>

        {/* Structured Property Columns */}
        <div className="divide-y divide-pink-100 text-xs sm:text-sm">
          {/* Column 1: Changes Status */}
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center">
            <div className="sm:col-span-4 flex items-center gap-2 text-pink-700 font-semibold text-xs">
              <FileEdit size={14} className="text-pink-500 shrink-0" />
              <span>Changes Status</span>
            </div>
            <div className="sm:col-span-8 flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onFieldChange('changeStatus', 'NONE')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                  changeStatus === 'NONE'
                    ? 'bg-pink-100 text-pink-900 border-pink-300 shadow-2xs'
                    : 'bg-white text-pink-500 border-pink-100 hover:bg-pink-50'
                }`}
              >
                <MinusCircle size={12} />
                <span>No changes</span>
              </button>
              <button
                type="button"
                onClick={() => onFieldChange('changeStatus', 'PENDING_CHANGES')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                  changeStatus === 'PENDING_CHANGES'
                    ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-2xs'
                    : 'bg-white text-amber-700 border-amber-100 hover:bg-amber-50'
                }`}
              >
                <AlertCircle size={12} />
                <span>Pending changes</span>
              </button>
              <button
                type="button"
                onClick={() => onFieldChange('changeStatus', 'CHANGES_UPDATED')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                  changeStatus === 'CHANGES_UPDATED'
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300 shadow-2xs'
                    : 'bg-white text-emerald-700 border-emerald-100 hover:bg-emerald-50'
                }`}
              >
                <CheckCircle2 size={12} />
                <span>Changes updated</span>
              </button>
              <button
                type="button"
                onClick={() => onFieldChange('changeStatus', 'APPROVED')}
                title="Approve and auto-save uploaded images/videos to this brand's Storage doc"
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                  changeStatus === 'APPROVED'
                    ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                    : 'bg-white text-teal-700 border-teal-200 hover:bg-teal-50'
                }`}
              >
                <ShieldCheck size={12} />
                <span>Approved</span>
              </button>
              <button
                type="button"
                onClick={() => onFieldChange('changeStatus', 'SCHEDULED')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                  changeStatus === 'SCHEDULED'
                    ? 'bg-[#093189] text-[#FDF7E1] border-[#093189] shadow-2xs'
                    : 'bg-white text-[#093189] border-pink-200 hover:bg-pink-50'
                }`}
              >
                <Clock size={12} />
                <span>Scheduled</span>
              </button>
              <button
                type="button"
                onClick={() => onFieldChange('changeStatus', 'POSTED')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                  changeStatus === 'POSTED'
                    ? 'bg-green-600 text-white border-green-600 shadow-2xs'
                    : 'bg-white text-green-700 border-green-200 hover:bg-green-50'
                }`}
              >
                <Send size={12} />
                <span>Posted</span>
              </button>
            </div>
          </div>

          {/* Column 3: Audio Link */}
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center">
            <div className="sm:col-span-4 flex items-center gap-2 text-pink-700 font-semibold text-xs">
              <Music size={14} className="text-pink-500 shrink-0" />
              <span>Audio Link</span>
            </div>
            <div className="sm:col-span-8 flex items-center gap-2">
              <input
                type="url"
                value={fields.audioUrl}
                onChange={(e) => onFieldChange('audioUrl', e.target.value)}
                placeholder="Paste Instagram audio / Spotify / Drive link..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-pink-50/40 hover:bg-pink-50 border border-pink-200/80 text-xs text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
              />
              {fields.audioUrl.trim() && (
                <a
                  href={normalizeExternalUrl(fields.audioUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-pink-100 hover:bg-pink-200 text-pink-800 text-xs font-semibold transition"
                  title="Open audio link in new tab"
                >
                  <span>Open</span>
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>

          {/* Column 4: Caption (Quick Preview / Inline Column) */}
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-start">
            <div className="sm:col-span-4 flex items-center gap-2 text-pink-700 font-semibold text-xs pt-1.5">
              <AlignLeft size={14} className="text-pink-500 shrink-0" />
              <span>Caption</span>
            </div>
            <div className="sm:col-span-8 flex items-start gap-2">
              <input
                type="text"
                value={fields.captionDraft}
                onChange={(e) => onFieldChange('captionDraft', e.target.value)}
                placeholder="Add caption or open the Caption tab for full editor..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-pink-50/40 hover:bg-pink-50 border border-pink-200/80 text-xs text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
              />
              <button
                type="button"
                onClick={() => setActiveTab('caption')}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 text-pink-700 text-xs font-semibold transition"
              >
                Edit
              </button>
            </div>
          </div>

          {/* Column 5: Poster / Video Upload Status */}
          <div className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-center">
            <div className="sm:col-span-4 flex items-center gap-2 text-pink-700 font-semibold text-xs">
              {format === 'REEL' ? (
                <Film size={14} className="text-pink-500 shrink-0" />
              ) : (
                <ImageIcon size={14} className="text-pink-500 shrink-0" />
              )}
              <span>Poster / Media</span>
            </div>
            <div className="sm:col-span-8 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-medium text-pink-900">
                {mediaUrls.length === 0
                  ? 'No poster or video uploaded yet'
                  : `${mediaUrls.length} file${mediaUrls.length > 1 ? 's' : ''} uploaded`}
              </span>
              {onUploadFiles && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('upload');
                    fileInputRef.current?.click();
                  }}
                  disabled={isUploading}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-pink-100 hover:bg-pink-200 text-pink-800 text-xs font-semibold transition disabled:opacity-50"
                >
                  <Upload size={12} />
                  <span>{isUploading ? 'Uploading...' : 'Upload file'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* TABBED WORKSPACE */}
      <div className="bg-white rounded-3xl border border-pink-200/80 shadow-sm overflow-hidden">
        {/* Tab Bar */}
        <div className="flex items-center gap-1.5 p-2 sm:p-2.5 bg-pink-50/70 border-b border-pink-100 flex-wrap">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-2xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm shadow-pink-500/25'
                    : 'text-pink-800 hover:bg-pink-100/80'
                }`}
              >
                <Icon size={14} className={isActive ? 'text-white' : 'text-pink-500'} />
                <span>{tab.label}</span>
                {tab.badge && !isActive && tab.badge}
                {tab.badge && isActive && tab.id === 'changes' && (
                  <span className="ml-0.5 text-[10px] opacity-90">
                    {changeStatus === 'PENDING_CHANGES'
                      ? '• Pending'
                      : changeStatus === 'CHANGES_UPDATED'
                      ? '• Updated'
                      : changeStatus === 'APPROVED'
                      ? '• Approved'
                      : changeStatus === 'SCHEDULED'
                      ? '• Scheduled'
                      : changeStatus === 'POSTED'
                      ? '• Posted'
                      : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Hidden shared file input */}
        {onUploadFiles && (
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
            className="hidden"
          />
        )}

        {/* TAB CONTENT */}
        <div className={cardPadding}>
          {/* 1. DIRECT UPLOAD TAB */}
          {activeTab === 'upload' && (
            <div className="space-y-5 animate-fadeIn">
              {/* Direct Poster / Image / Video Uploader */}
              {onUploadFiles && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-pink-950">
                        Direct Poster / Image / Video Upload
                      </h4>
                      <p className="text-[11px] text-pink-600/80">
                        Upload the poster, image, carousel slides, or video reel directly here — or paste a direct media link below.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="btn-pink-primary px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Upload size={13} />
                      <span>{isUploading ? 'Uploading...' : 'Upload Poster / Video'}</span>
                    </button>
                  </div>

                  {/* Paste external media link option */}
                  {onAddMediaUrl && (
                    <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-2xl bg-pink-50/50 border border-pink-200/80">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Link2 size={14} className="text-pink-500 shrink-0" />
                        <input
                          type="url"
                          value={mediaLinkInput}
                          onChange={(e) => setMediaLinkInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddLinkSubmit();
                            }
                          }}
                          placeholder="Or paste a direct image / video link (https://...)"
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-white border border-pink-200 text-xs text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddLinkSubmit}
                        disabled={!mediaLinkInput.trim()}
                        className="btn-pink-secondary px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40 shrink-0"
                      >
                        <Plus size={13} />
                        <span>Add link</span>
                      </button>
                    </div>
                  )}

                  {/* Drop zone */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition ${
                      isDragging
                        ? 'border-pink-500 bg-pink-100/70'
                        : 'border-pink-200 bg-pink-50/40 hover:bg-pink-50 hover:border-pink-300'
                    }`}
                  >
                    <Upload size={20} className="mx-auto text-pink-500 mb-1.5" />
                    <div className="text-xs font-semibold text-pink-900">
                      {isUploading
                        ? 'Uploading your file...'
                        : 'Drop image or video here, or click to browse'}
                    </div>
                    <div className="text-[11px] text-pink-500 mt-0.5">
                      Upload multiple images, videos, ZIPs, PDFs, audio, or any file — saved at full original quality
                    </div>
                  </div>

                  {/* Uploaded files preview grid */}
                  {mediaUrls.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                      {mediaUrls.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="rounded-2xl overflow-hidden border border-pink-200 bg-pink-50/40 shadow-2xs"
                        >
                          <div className="aspect-[4/5] bg-pink-100 relative overflow-hidden flex items-center justify-center">
                            {isVideoUrl(url) ? (
                              <video
                                src={url}
                                className="w-full h-full object-cover"
                                controls
                              />
                            ) : isImageUrl(url) ? (
                              <img
                                src={url}
                                alt={`Uploaded asset ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            ) : (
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
                            )}
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-pink-950/70 text-white text-[10px] font-mono">
                              #{idx + 1}
                            </span>
                          </div>
                            <div className="p-2 bg-white border-t border-pink-100 flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1">
                                {onMoveMedia && mediaUrls.length > 1 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onMoveMedia(idx, 'left')}
                                      disabled={idx === 0}
                                      className="p-1 rounded-lg text-pink-600 hover:bg-pink-100 disabled:opacity-30"
                                      title="Move left"
                                    >
                                      <MoveLeft size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onMoveMedia(idx, 'right')}
                                      disabled={idx === mediaUrls.length - 1}
                                      className="p-1 rounded-lg text-pink-600 hover:bg-pink-100 disabled:opacity-30"
                                      title="Move right"
                                    >
                                      <MoveRight size={12} />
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
                                {onRemoveMedia && (
                                  <button
                                    type="button"
                                    onClick={() => onRemoveMedia(idx)}
                                    className="p-1 rounded-lg text-pink-400 hover:text-red-600 hover:bg-red-50 transition"
                                    title="Remove media"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. CHANGES TAB */}
          {activeTab === 'changes' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Status Selector Banner */}
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  changeStatus === 'PENDING_CHANGES'
                    ? 'bg-amber-50 border-amber-200'
                    : changeStatus === 'CHANGES_UPDATED'
                    ? 'bg-emerald-50 border-emerald-200'
                    : changeStatus === 'APPROVED'
                    ? 'bg-teal-50 border-teal-300'
                    : changeStatus === 'SCHEDULED'
                    ? 'bg-[#E4EAF7] border-[#093189]/30'
                    : changeStatus === 'POSTED'
                    ? 'bg-green-50 border-green-300'
                    : 'bg-pink-50/50 border-pink-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {changeStatus === 'PENDING_CHANGES' ? (
                    <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                  ) : changeStatus === 'CHANGES_UPDATED' ? (
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  ) : changeStatus === 'APPROVED' ? (
                    <ShieldCheck size={18} className="text-teal-700 shrink-0 mt-0.5" />
                  ) : changeStatus === 'SCHEDULED' ? (
                    <Clock size={18} className="text-[#093189] shrink-0 mt-0.5" />
                  ) : changeStatus === 'POSTED' ? (
                    <Send size={18} className="text-green-700 shrink-0 mt-0.5" />
                  ) : (
                    <FileEdit size={18} className="text-pink-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-pink-950">
                      {changeStatus === 'PENDING_CHANGES'
                        ? 'Pending Changes'
                        : changeStatus === 'CHANGES_UPDATED'
                        ? 'Changes Have Been Updated'
                        : changeStatus === 'APPROVED'
                        ? 'Approved — Saved to Storage'
                        : changeStatus === 'SCHEDULED'
                        ? 'Scheduled'
                        : changeStatus === 'POSTED'
                        ? 'Posted'
                        : 'No Changes Logged'}
                    </div>
                    <p className="text-[11px] text-pink-700/90 mt-0.5">
                      {changeStatus === 'PENDING_CHANGES'
                        ? 'The calendar shows "Pending changes" under this date until you mark them updated.'
                        : changeStatus === 'CHANGES_UPDATED'
                        ? 'The calendar now displays "Changes updated" below this date number.'
                        : changeStatus === 'APPROVED'
                        ? 'Uploaded images & videos are automatically saved into this account’s Storage doc.'
                        : changeStatus === 'SCHEDULED'
                        ? 'The calendar now displays "Scheduled" below this date number.'
                        : changeStatus === 'POSTED'
                        ? 'The calendar now displays "Posted" below this date number.'
                        : 'Write any edits needed below and choose a status (Pending changes, Changes updated, Approved, Scheduled, or Posted).'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {changeStatus !== 'CHANGES_UPDATED' && (
                    <button
                      type="button"
                      onClick={() => onFieldChange('changeStatus', 'CHANGES_UPDATED')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs"
                    >
                      <CheckCircle2 size={13} />
                      <span>Changes updated</span>
                    </button>
                  )}
                  {changeStatus !== 'PENDING_CHANGES' && (
                    <button
                      type="button"
                      onClick={() => onFieldChange('changeStatus', 'PENDING_CHANGES')}
                      className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <AlertCircle size={13} />
                      <span>Pending changes</span>
                    </button>
                  )}
                  {changeStatus !== 'APPROVED' && (
                    <button
                      type="button"
                      onClick={() => onFieldChange('changeStatus', 'APPROVED')}
                      className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <ShieldCheck size={13} />
                      <span>Approved</span>
                    </button>
                  )}
                  {changeStatus !== 'SCHEDULED' && (
                    <button
                      type="button"
                      onClick={() => onFieldChange('changeStatus', 'SCHEDULED')}
                      className="px-3 py-1.5 rounded-xl bg-[#093189] hover:bg-[#06215E] text-[#FDF7E1] text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Clock size={13} />
                      <span>Scheduled</span>
                    </button>
                  )}
                  {changeStatus !== 'POSTED' && (
                    <button
                      type="button"
                      onClick={() => onFieldChange('changeStatus', 'POSTED')}
                      className="px-3 py-1.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <Send size={13} />
                      <span>Posted</span>
                    </button>
                  )}
                  {changeStatus !== 'NONE' && (
                    <button
                      type="button"
                      onClick={() => onFieldChange('changeStatus', 'NONE')}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-pink-600 hover:bg-pink-100 transition"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Changes Notes Box */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-pink-900">
                  Pending Changes / Revision Notes
                </label>
                <textarea
                  rows={6}
                  value={fields.pendingChanges}
                  onChange={(e) => {
                    const val = e.target.value;
                    onFieldChange('pendingChanges', val);
                    // Helpful auto-flag if user starts typing changes when status is NONE
                    if (val.trim() && changeStatus === 'NONE') {
                      onFieldChange('changeStatus', 'PENDING_CHANGES');
                    }
                  }}
                  placeholder={
                    'Write all pending changes here...\n• Swap slide 2 headline color to rose pink\n• Trim intro by 1.5s\n• Fix brand logo margin on poster'
                  }
                  className="w-full p-3.5 rounded-2xl bg-pink-50/40 border border-pink-200 text-xs sm:text-sm text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
                />
              </div>
            </div>
          )}

          {/* 3. AUDIO LINK TAB */}
          {activeTab === 'audio' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-bold uppercase tracking-wider text-pink-900 flex items-center gap-1.5">
                    <Music size={14} className="text-pink-500" />
                    <span>Audio Link (Instagram / Spotify / Drive)</span>
                  </label>
                  {fields.audioUrl.trim() && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(fields.audioUrl, 'audio')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-pink-50 border border-pink-200 text-[11px] font-semibold text-pink-700 hover:bg-pink-100 transition"
                      >
                        {copiedKey === 'audio' ? <Check size={11} /> : <Copy size={11} />}
                        <span>{copiedKey === 'audio' ? 'Copied' : 'Copy'}</span>
                      </button>
                      <a
                        href={normalizeExternalUrl(fields.audioUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-semibold transition"
                      >
                        <span>Open Audio</span>
                        <ExternalLink size={11} />
                      </a>
                    </div>
                  )}
                </div>
                <input
                  type="url"
                  value={fields.audioUrl}
                  onChange={(e) => onFieldChange('audioUrl', e.target.value)}
                  placeholder="https://www.instagram.com/reels/audio/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-pink-50/40 border border-pink-200 text-xs sm:text-sm text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-pink-900">
                  Audio Notes / Timing Cues
                </label>
                <textarea
                  rows={4}
                  value={fields.audioNotes}
                  onChange={(e) => onFieldChange('audioNotes', e.target.value)}
                  placeholder="Track name, beat drop timestamp, volume level (e.g. 20% under voiceover)..."
                  className="w-full p-3.5 rounded-2xl bg-pink-50/40 border border-pink-200 text-xs sm:text-sm text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
                />
              </div>
            </div>
          )}

          {/* 4. CAPTION TAB (clean caption view — no AI generator shown to viewers) */}
          {activeTab === 'caption' && (
            <div className="space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold uppercase tracking-wider text-pink-900 flex items-center gap-1.5">
                  <AlignLeft size={14} className="text-pink-500" />
                  <span>Post Caption & Hashtags</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-pink-500">
                    {fields.captionDraft.length} / 2200 chars
                  </span>
                  {fields.captionDraft.trim() && (
                    <button
                      type="button"
                      onClick={() => handleCopy(fields.captionDraft, 'caption')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-100 hover:bg-pink-200 text-pink-800 text-[11px] font-semibold transition"
                    >
                      {copiedKey === 'caption' ? <Check size={11} /> : <Copy size={11} />}
                      <span>{copiedKey === 'caption' ? 'Copied' : 'Copy caption'}</span>
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={8}
                value={fields.captionDraft}
                onChange={(e) => onFieldChange('captionDraft', e.target.value)}
                placeholder="Write the full Instagram caption, spacing, CTA, and hashtags here..."
                className="w-full p-3.5 rounded-2xl bg-pink-50/40 border border-pink-200 text-xs sm:text-sm text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400 focus:bg-white transition"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
