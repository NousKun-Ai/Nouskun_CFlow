'use client';

import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  ExternalLink,
  Download,
  Trash2,
  Plus,
  Link2,
  Music,
  FileEdit,
  AlertCircle,
  CheckCircle2,
  Images,
  ScrollText,
  ChevronLeft,
  ChevronRight,
  X,
  Paperclip,
  MinusCircle,
  Clock,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  ChangeStatus,
  getFullQualityDownloadUrl,
  normalizeExternalUrl,
  isVideoUrl,
  isImageUrl,
  getDisplayFileName,
} from '@/components/PostNotionDetails';

export interface PlanReference {
  id: string;
  url: string;
  notes: string;
}

export interface PlanScriptRow {
  id: string;
  order: number;
  visual: string;
  dialogue: string;
  onScreenText: string;
  editNotes: string;
}

export interface PlanWorkspaceData {
  id: string;
  title: string;
  concept: string;
  conceptDocUrl: string;
  conceptDocName: string;
  audioUrl: string;
  audioNotes: string;
  pendingChanges: string;
  changeStatus: ChangeStatus;
  references: PlanReference[];
  scriptRows: PlanScriptRow[];
  galleryUrls: string[];
}

interface DatePlanWorkspaceProps {
  data: PlanWorkspaceData;
  onPatch: (patch: Record<string, any>, immediate?: boolean) => void;
  saveStatus: 'saved' | 'saving' | 'unsaved';
}

export function DatePlanWorkspace({
  data,
  onPatch,
  saveStatus,
}: DatePlanWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'changes'>('overview');
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [newRefUrl, setNewRefUrl] = useState('');
  const [newRefNotes, setNewRefNotes] = useState('');

  const docInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Upload Concept Document (.pdf, .doc, .docx, .txt, .md, etc.)
  const handleUploadDoc = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploadingDoc(true);
    try {
      const file = files[0];
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const uploaded = await res.json();
      if (uploaded.url) {
        onPatch(
          {
            conceptDocUrl: uploaded.url,
            conceptDocName: uploaded.fileName || file.name,
          },
          true
        );
      }
    } catch (err) {
      console.error('Concept doc upload failed', err);
    } finally {
      setIsUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  // Upload Multiple Images into the Gallery Set (original full quality)
  const handleUploadGallery = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploadingGallery(true);
    try {
      const added: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const fd = new FormData();
        fd.append('file', files[i]);
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const uploaded = await res.json();
        if (uploaded.url) added.push(uploaded.url);
      }
      if (added.length > 0) {
        const next = [...data.galleryUrls, ...added];
        onPatch({ galleryUrlsJson: JSON.stringify(next) }, true);
      }
    } catch (err) {
      console.error('Gallery upload failed', err);
    } finally {
      setIsUploadingGallery(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemoveGalleryImage = (idx: number) => {
    const next = data.galleryUrls.filter((_, i) => i !== idx);
    onPatch({ galleryUrlsJson: JSON.stringify(next) }, true);
    if (lightboxIdx === idx) setLightboxIdx(null);
  };

  // Reference helpers
  const handleAddReference = () => {
    const url = newRefUrl.trim();
    const notes = newRefNotes.trim();
    if (!url && !notes) return;
    const next: PlanReference[] = [
      ...data.references,
      { id: `ref-${Date.now()}`, url, notes },
    ];
    onPatch({ referencesJson: JSON.stringify(next) }, true);
    setNewRefUrl('');
    setNewRefNotes('');
  };

  const handleUpdateReference = (
    id: string,
    field: 'url' | 'notes',
    value: string
  ) => {
    const next = data.references.map((r) =>
      r.id === id ? { ...r, [field]: value } : r
    );
    onPatch({ referencesJson: JSON.stringify(next) });
  };

  const handleRemoveReference = (id: string) => {
    const next = data.references.filter((r) => r.id !== id);
    onPatch({ referencesJson: JSON.stringify(next) }, true);
  };

  // Script helpers (supports both free-flow script text & ordered scenes)
  const handleAddScriptScene = () => {
    const next: PlanScriptRow[] = [
      ...data.scriptRows,
      {
        id: `sc-${Date.now()}`,
        order: data.scriptRows.length + 1,
        visual: '',
        dialogue: '',
        onScreenText: '',
        editNotes: '',
      },
    ];
    onPatch({ scriptBreakdownJson: JSON.stringify(next) }, true);
  };

  const handleUpdateScriptScene = (
    id: string,
    field: keyof Omit<PlanScriptRow, 'id' | 'order'>,
    value: string
  ) => {
    const next = data.scriptRows.map((s) =>
      s.id === id ? { ...s, [field]: value } : s
    );
    onPatch({ scriptBreakdownJson: JSON.stringify(next) });
  };

  const handleRemoveScriptScene = (id: string) => {
    const next = data.scriptRows
      .filter((s) => s.id !== id)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    onPatch({ scriptBreakdownJson: JSON.stringify(next) }, true);
  };

  const changeStatus = data.changeStatus || 'NONE';

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Plan Tabs: Plan Details vs Changes */}
      <div className="flex items-center justify-between gap-2 flex-wrap bg-white p-2 rounded-2xl border border-pink-200 shadow-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              activeTab === 'overview'
                ? 'bg-[#093189] text-[#FDF7E1] shadow-sm'
                : 'text-[#093189] hover:bg-pink-100'
            }`}
          >
            <FileText size={14} />
            <span>Concept, Script, Reference &amp; Gallery</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('changes')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              activeTab === 'changes'
                ? 'bg-[#093189] text-[#FDF7E1] shadow-sm'
                : 'text-[#093189] hover:bg-pink-100'
            }`}
          >
            <FileEdit size={14} />
            <span>Changes</span>
            {changeStatus === 'PENDING_CHANGES' && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
            {changeStatus === 'CHANGES_UPDATED' && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            )}
            {changeStatus === 'APPROVED' && (
              <span className="w-2 h-2 rounded-full bg-teal-400" />
            )}
            {changeStatus === 'SCHEDULED' && (
              <span className="w-2 h-2 rounded-full bg-blue-300" />
            )}
            {changeStatus === 'POSTED' && (
              <span className="w-2 h-2 rounded-full bg-green-400" />
            )}
          </button>
        </div>

        <span className="text-[11px] font-mono px-2.5 text-pink-600">
          {saveStatus === 'saving'
            ? 'Saving...'
            : saveStatus === 'saved'
            ? '✓ Saved'
            : 'Editing...'}
        </span>
      </div>

      {/* CHANGES TAB */}
      {activeTab === 'changes' && (
        <div className="bg-white rounded-3xl border border-pink-200 shadow-sm p-5 sm:p-6 space-y-4">
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              changeStatus === 'PENDING_CHANGES'
                ? 'bg-amber-50 border-amber-200'
                : changeStatus === 'CHANGES_UPDATED'
                ? 'bg-emerald-50 border-emerald-200'
                : 'bg-pink-50 border-pink-200'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {changeStatus === 'PENDING_CHANGES' ? (
                <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
              ) : changeStatus === 'CHANGES_UPDATED' ? (
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <FileEdit size={18} className="text-[#093189] shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-pink-950">
                  {changeStatus === 'PENDING_CHANGES'
                    ? 'Pending Changes'
                    : changeStatus === 'CHANGES_UPDATED'
                    ? 'Changes Have Been Updated'
                    : 'No Changes Logged'}
                </div>
                <p className="text-[11px] text-pink-700 mt-0.5">
                  Updates the status badge shown right below this date number on the calendar.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onPatch({ changeStatus: 'NONE' }, true)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  changeStatus === 'NONE'
                    ? 'bg-[#093189] text-[#FDF7E1] border-[#093189]'
                    : 'bg-white text-pink-700 border-pink-200 hover:bg-pink-50'
                }`}
              >
                <MinusCircle size={12} />
                <span>None</span>
              </button>
              <button
                type="button"
                onClick={() => onPatch({ changeStatus: 'PENDING_CHANGES' }, true)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  changeStatus === 'PENDING_CHANGES'
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                }`}
              >
                <AlertCircle size={12} />
                <span>Pending changes</span>
              </button>
              <button
                type="button"
                onClick={() => onPatch({ changeStatus: 'CHANGES_UPDATED' }, true)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  changeStatus === 'CHANGES_UPDATED'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200'
                }`}
              >
                <CheckCircle2 size={12} />
                <span>Changes updated</span>
              </button>
              <button
                type="button"
                onClick={() => onPatch({ changeStatus: 'APPROVED' }, true)}
                title="Approve and auto-save images/videos to Storage"
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  changeStatus === 'APPROVED'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-teal-50 text-teal-800 border-teal-300 hover:bg-teal-100'
                }`}
              >
                <ShieldCheck size={12} />
                <span>Approved</span>
              </button>
              <button
                type="button"
                onClick={() => onPatch({ changeStatus: 'SCHEDULED' }, true)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  changeStatus === 'SCHEDULED'
                    ? 'bg-[#093189] text-[#FDF7E1] border-[#093189]'
                    : 'bg-white text-[#093189] border-pink-200 hover:bg-pink-50'
                }`}
              >
                <Clock size={12} />
                <span>Scheduled</span>
              </button>
              <button
                type="button"
                onClick={() => onPatch({ changeStatus: 'POSTED' }, true)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  changeStatus === 'POSTED'
                    ? 'bg-green-600 text-white border-green-600'
                    : 'bg-green-100 text-green-800 border-green-300 hover:bg-green-200'
                }`}
              >
                <Send size={12} />
                <span>Posted</span>
              </button>
            </div>
          </div>

          <textarea
            rows={7}
            value={data.pendingChanges}
            onChange={(e) => {
              const val = e.target.value;
              const patch: Record<string, any> = { pendingChanges: val };
              if (val.trim() && changeStatus === 'NONE') {
                patch.changeStatus = 'PENDING_CHANGES';
              }
              onPatch(patch);
            }}
            placeholder="Write all changes needed for the video/plan here..."
            className="w-full p-4 rounded-2xl bg-pink-50/40 border border-pink-200 text-xs sm:text-sm text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-[#093189] focus:bg-white transition"
          />
        </div>
      )}

      {/* PLAN OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* 1. TITLE + CONCEPT (Description OR Document File) */}
          <section className="bg-white rounded-3xl border border-pink-200 shadow-sm p-5 sm:p-6 space-y-4">
            <div>
              <label className="block text-[11px] font-anton uppercase tracking-wider text-[#093189] mb-1">
                Title of the Video / Post
              </label>
              <input
                type="text"
                value={data.title}
                onChange={(e) => onPatch({ title: e.target.value })}
                placeholder="Enter the video or post title..."
                className="w-full text-xl sm:text-2xl font-serif font-bold text-[#04153B] placeholder-pink-300 border-b border-pink-200 pb-2 focus:outline-none focus:border-[#093189]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-anton uppercase tracking-wider text-[#093189]">
                Concept Description
              </label>
              <textarea
                rows={4}
                value={data.concept}
                onChange={(e) => onPatch({ concept: e.target.value })}
                placeholder="Write the concept description here, or upload a concept document file below..."
                className="w-full p-3.5 rounded-2xl bg-pink-50/40 border border-pink-200 text-xs sm:text-sm text-[#04153B] placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-[#093189] focus:bg-white transition"
              />
            </div>

            {/* Concept Document Upload */}
            <div className="p-4 rounded-2xl bg-[#FDF7E1] border border-[#E5DCB8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#093189] text-[#FDF7E1] flex items-center justify-center shrink-0">
                  <Paperclip size={16} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#093189]">
                    Concept Document File
                  </div>
                  {data.conceptDocUrl ? (
                    <div className="text-[11px] font-mono text-[#1644A8] truncate">
                      {data.conceptDocName || 'Uploaded concept document'}
                    </div>
                  ) : (
                    <div className="text-[11px] text-pink-500">
                      Upload PDF, DOC, DOCX, TXT, or MD (full original quality)
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => handleUploadDoc(e.target.files)}
                  className="hidden"
                />
                {data.conceptDocUrl && (
                  <>
                    <a
                      href={data.conceptDocUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-white border border-pink-200 text-xs font-semibold text-[#093189] hover:bg-pink-100 inline-flex items-center gap-1"
                    >
                      <ExternalLink size={12} />
                      <span>Open</span>
                    </a>
                    <a
                      href={getFullQualityDownloadUrl(data.conceptDocUrl)}
                      download
                      className="px-3 py-1.5 rounded-xl bg-white border border-pink-200 text-xs font-semibold text-[#093189] hover:bg-pink-100 inline-flex items-center gap-1"
                    >
                      <Download size={12} />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onPatch({ conceptDocUrl: '', conceptDocName: '' }, true)
                      }
                      className="p-1.5 rounded-xl text-pink-400 hover:text-red-600 hover:bg-red-50"
                      title="Remove document"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  disabled={isUploadingDoc}
                  className="btn-pink-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Upload size={12} />
                  <span>
                    {isUploadingDoc
                      ? 'Uploading...'
                      : data.conceptDocUrl
                      ? 'Replace Doc'
                      : 'Upload Doc'}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* 2. SCRIPT BLOCK */}
          <section className="bg-white rounded-3xl border border-pink-200 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-pink-100 flex-wrap">
              <div>
                <h3 className="text-base font-anton uppercase tracking-wide text-[#093189] flex items-center gap-2">
                  <ScrollText size={16} className="text-[#FC0500]" />
                  <span>Script</span>
                </h3>
                <p className="text-[11px] text-pink-600">
                  Keep your entire video script or slide-by-slide breakdown in one place.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddScriptScene}
                className="btn-pink-secondary px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus size={13} />
                <span>Add Scene / Slide</span>
              </button>
            </div>

            {data.scriptRows.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-pink-200 bg-pink-50/40 text-center space-y-2">
                <p className="text-xs text-pink-600">No script scenes added yet.</p>
                <button
                  type="button"
                  onClick={handleAddScriptScene}
                  className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus size={13} />
                  <span>Start Script</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {data.scriptRows.map((row, idx) => (
                  <div
                    key={row.id}
                    className="p-4 rounded-2xl bg-pink-50/40 border border-pink-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#093189] text-[#FDF7E1] text-[10px] font-anton tracking-wider uppercase">
                        Scene / Slide {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveScriptScene(row.id)}
                        className="p-1 text-pink-400 hover:text-red-600 rounded-lg"
                        title="Remove scene"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#093189] mb-1">
                          Visual / Shot
                        </label>
                        <textarea
                          rows={2}
                          value={row.visual}
                          onChange={(e) =>
                            handleUpdateScriptScene(row.id, 'visual', e.target.value)
                          }
                          placeholder="What we see on screen..."
                          className="w-full p-2.5 bg-white border border-pink-200 rounded-xl text-xs text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#093189] mb-1">
                          Dialogue / Voiceover
                        </label>
                        <textarea
                          rows={2}
                          value={row.dialogue}
                          onChange={(e) =>
                            handleUpdateScriptScene(row.id, 'dialogue', e.target.value)
                          }
                          placeholder="Spoken line or VO..."
                          className="w-full p-2.5 bg-white border border-pink-200 rounded-xl text-xs text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#093189] mb-1">
                          On-Screen Text
                        </label>
                        <input
                          type="text"
                          value={row.onScreenText}
                          onChange={(e) =>
                            handleUpdateScriptScene(row.id, 'onScreenText', e.target.value)
                          }
                          placeholder="Overlay text..."
                          className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-[#093189] mb-1">
                          Edit Notes
                        </label>
                        <input
                          type="text"
                          value={row.editNotes}
                          onChange={(e) =>
                            handleUpdateScriptScene(row.id, 'editNotes', e.target.value)
                          }
                          placeholder="Cuts, transitions, pacing..."
                          className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs text-[#04153B] focus:outline-none focus:ring-2 focus:ring-[#093189]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. REFERENCE LINK + AUDIO LINK (SIDE BY SIDE) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Reference Block */}
            <section className="bg-white rounded-3xl border border-pink-200 shadow-sm p-5 sm:p-6 space-y-3.5">
              <div className="pb-2 border-b border-pink-100">
                <h3 className="text-base font-anton uppercase tracking-wide text-[#093189] flex items-center gap-2">
                  <Link2 size={16} className="text-[#FC0500]" />
                  <span>Reference Link(s)</span>
                </h3>
                <p className="text-[11px] text-pink-600">
                  Keep all inspiration links and notes together.
                </p>
              </div>

              <div className="space-y-2">
                <input
                  type="url"
                  value={newRefUrl}
                  onChange={(e) => setNewRefUrl(e.target.value)}
                  placeholder="Paste Instagram / YouTube / Pinterest link..."
                  className="w-full px-3 py-2 rounded-xl bg-pink-50/40 border border-pink-200 text-xs text-[#04153B] placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-[#093189]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newRefNotes}
                    onChange={(e) => setNewRefNotes(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddReference();
                      }
                    }}
                    placeholder="What to take from this reference..."
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-pink-50/40 border border-pink-200 text-xs text-[#04153B] placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-[#093189]"
                  />
                  <button
                    type="button"
                    onClick={handleAddReference}
                    className="btn-pink-primary px-3 py-2 rounded-xl text-xs font-semibold shrink-0 inline-flex items-center gap-1"
                  >
                    <Plus size={13} />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {data.references.map((ref) => (
                  <div
                    key={ref.id}
                    className="p-3 rounded-2xl bg-[#FDF7E1] border border-[#E5DCB8] space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={ref.url}
                        onChange={(e) =>
                          handleUpdateReference(ref.id, 'url', e.target.value)
                        }
                        placeholder="https://..."
                        className="flex-1 min-w-0 px-2.5 py-1 bg-white border border-pink-200 rounded-lg text-xs text-[#04153B]"
                      />
                      {ref.url.trim() && (
                        <a
                          href={normalizeExternalUrl(ref.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-[#093189] text-[#FDF7E1] hover:bg-[#06215E]"
                          title="Open reference"
                        >
                          <ExternalLink size={12} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveReference(ref.id)}
                        className="p-1 text-pink-400 hover:text-red-600"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={ref.notes}
                      onChange={(e) =>
                        handleUpdateReference(ref.id, 'notes', e.target.value)
                      }
                      placeholder="Reference notes..."
                      className="w-full px-2.5 py-1 bg-white border border-pink-200 rounded-lg text-[11px] text-[#04153B]"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Optional Audio Link Block */}
            <section className="bg-white rounded-3xl border border-pink-200 shadow-sm p-5 sm:p-6 space-y-3.5">
              <div className="pb-2 border-b border-pink-100">
                <h3 className="text-base font-anton uppercase tracking-wide text-[#093189] flex items-center gap-2">
                  <Music size={16} className="text-[#FC0500]" />
                  <span>Audio Link (Optional)</span>
                </h3>
                <p className="text-[11px] text-pink-600">
                  Save the trending Reel audio, Spotify track, or Drive sound link.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={data.audioUrl}
                  onChange={(e) => onPatch({ audioUrl: e.target.value })}
                  placeholder="https://www.instagram.com/reels/audio/..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-pink-50/40 border border-pink-200 text-xs text-[#04153B] placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-[#093189]"
                />
                {data.audioUrl.trim() && (
                  <a
                    href={normalizeExternalUrl(data.audioUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-pink-primary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Open</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>

              <textarea
                rows={4}
                value={data.audioNotes}
                onChange={(e) => onPatch({ audioNotes: e.target.value })}
                placeholder="Audio timing, beat drop, mood, volume level..."
                className="w-full p-3 rounded-2xl bg-pink-50/40 border border-pink-200 text-xs text-[#04153B] placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-[#093189]"
              />
            </section>
          </div>

          {/* 4. GALLERY SET (Multi-Image Set Display with Lightbox & Full-Quality Download) */}
          <section className="bg-white rounded-3xl border border-pink-200 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-pink-100 flex-wrap">
              <div>
                <h3 className="text-base font-anton uppercase tracking-wide text-[#093189] flex items-center gap-2">
                  <Images size={16} className="text-[#FC0500]" />
                  <span>Gallery Set ({data.galleryUrls.length} images)</span>
                </h3>
                <p className="text-[11px] text-pink-600">
                  Upload multiple images together into one gallery set. Click any image to view big or download in full original quality.
                </p>
              </div>
              <div>
                <input
                  ref={galleryInputRef}
                  type="file"
                  multiple
                  onChange={(e) => handleUploadGallery(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  disabled={isUploadingGallery}
                  className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Upload size={13} />
                  <span>
                    {isUploadingGallery ? 'Uploading...' : '+ Add Files / Media'}
                  </span>
                </button>
              </div>
            </div>

            {data.galleryUrls.length === 0 ? (
              <div
                onClick={() => galleryInputRef.current?.click()}
                className="cursor-pointer rounded-2xl border-2 border-dashed border-pink-200 bg-[#FDF7E1] hover:border-[#093189] p-8 text-center transition space-y-1.5"
              >
                <Images size={24} className="mx-auto text-[#093189]" />
                <div className="text-xs font-bold text-[#093189]">
                  Drop or click to upload a set of images
                </div>
                <div className="text-[11px] text-pink-600">
                  Moodboard shots, shoot frames, slide drafts — displayed together right here in full quality
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {data.galleryUrls.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="rounded-2xl overflow-hidden border border-pink-200 bg-[#FDF7E1] shadow-2xs group"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="block w-full aspect-square bg-pink-100 overflow-hidden relative flex items-center justify-center"
                    >
                      {isVideoUrl(url) ? (
                        <video
                          src={url}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                      ) : isImageUrl(url) ? (
                        <img
                          src={url}
                          alt={`Gallery item ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="p-3 text-center space-y-1.5">
                          <FileText size={26} className="mx-auto text-[#093189]" />
                          <div className="text-[10px] font-mono text-[#1644A8] break-all line-clamp-2">
                            {getDisplayFileName(url)}
                          </div>
                        </div>
                      )}
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#093189]/85 text-[#FDF7E1] text-[10px] font-mono font-bold">
                        {idx + 1}/{data.galleryUrls.length}
                      </span>
                    </button>
                    <div className="p-1.5 bg-white border-t border-pink-100 flex items-center justify-between gap-1">
                      <a
                        href={getFullQualityDownloadUrl(url)}
                        download
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FDF7E1] hover:bg-pink-100 text-[#093189] border border-pink-200 text-[10px] font-semibold"
                        title="Download original full-quality image"
                      >
                        <Download size={10} />
                        <span>Download</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveGalleryImage(idx)}
                        className="p-1 text-pink-400 hover:text-red-600 rounded-lg"
                        title="Remove from gallery"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Fullscreen Lightbox for Gallery Set */}
      {lightboxIdx !== null && data.galleryUrls[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 bg-[#04153B]/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-[#FDF7E1]">
              <span className="text-xs font-mono">
                Image {lightboxIdx + 1} of {data.galleryUrls.length}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={getFullQualityDownloadUrl(data.galleryUrls[lightboxIdx])}
                  download
                  className="px-3 py-1.5 rounded-xl bg-[#FDF7E1] text-[#093189] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Download size={13} />
                  <span>Download Full Quality</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  className="p-2 rounded-full bg-white/15 hover:bg-white/25"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="relative w-full flex items-center justify-center">
              {data.galleryUrls.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + data.galleryUrls.length) %
                        data.galleryUrls.length
                    )
                  }
                  className="absolute left-2 p-2 rounded-full bg-[#FDF7E1]/90 text-[#093189] hover:bg-white shadow-lg"
                >
                  <ChevronLeft size={20} />
                </button>
              )}
              <img
                src={data.galleryUrls[lightboxIdx]}
                alt={`Gallery full view ${lightboxIdx + 1}`}
                className="max-h-[80vh] w-auto rounded-2xl shadow-2xl object-contain bg-black/20"
              />
              {data.galleryUrls.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx + 1) % data.galleryUrls.length)
                  }
                  className="absolute right-2 p-2 rounded-full bg-[#FDF7E1]/90 text-[#093189] hover:bg-white shadow-lg"
                >
                  <ChevronRight size={20} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
