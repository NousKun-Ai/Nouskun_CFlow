'use client';

import React, { useState, useEffect, use, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Save,
  Send,
  Plus,
  Trash2,
  ExternalLink,
  Upload,
  Calendar,
  Clock,
  Sparkles,
  CheckSquare,
  Square,
  ChevronDown,
  Layers,
  Film,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { FormatBadge } from '@/components/FormatBadge';
import { getTodayIST } from '@/lib/ist-date';

interface ScriptRow {
  id: string;
  order: number;
  visual: string;
  dialogue: string;
  onScreenText: string;
  editNotes: string;
}

interface ReferenceItem {
  id: string;
  url: string;
  notes: string;
}

interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}


export default function ContentPlanPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = use(params);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [brand, setBrand] = useState<any>(null);

  // Form Fields
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState('REEL');
  const [contentPillar, setContentPillar] = useState('');
  const [plannedDate, setPlannedDate] = useState(getTodayIST());
  const [plannedTime, setPlannedTime] = useState('18:00');
  const [shootDate, setShootDate] = useState('');
  const [status, setStatus] = useState('IDEA');

  // Idea
  const [objective, setObjective] = useState('');
  const [concept, setConcept] = useState('');
  const [openingHook, setOpeningHook] = useState('');
  const [keyMessage, setKeyMessage] = useState('');
  const [callToAction, setCallToAction] = useState('');

  // References
  const [references, setReferences] = useState<ReferenceItem[]>([]);

  // Shoot plan
  const [location, setLocation] = useState('');
  const [people, setPeople] = useState('');
  const [props, setProps] = useState('');
  const [shotList, setShotList] = useState('');
  const [framing, setFraming] = useState('');
  const [filmingNotes, setFilmingNotes] = useState('');

  // Script or breakdown rows
  const [scriptRows, setScriptRows] = useState<ScriptRow[]>([]);

  // Production
  const [owner, setOwner] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [feedback, setFeedback] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [externalLinks, setExternalLinks] = useState('');

  // Caption Draft
  const [captionDraft, setCaptionDraft] = useState('');
  const [captionCta, setCaptionCta] = useState('');

  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);

  // Load content plan
  useEffect(() => {
    const loadItem = async () => {
      try {
        const res = await fetch(`/api/content-items/${id}`);
        const data = await res.json();
        if (data.item) {
          const item = data.item;
          setBrand(item.brand);
          setTitle(item.title || '');
          setFormat(item.format || 'REEL');
          setContentPillar(item.contentPillar || '');
          setPlannedDate(item.plannedDate || getTodayIST());
          setPlannedTime(item.plannedTime || '18:00');
          setShootDate(item.shootDate || '');
          setStatus(item.status || 'IDEA');

          setObjective(item.objective || '');
          setConcept(item.concept || '');
          setOpeningHook(item.openingHook || '');
          setKeyMessage(item.keyMessage || '');
          setCallToAction(item.callToAction || '');

          setLocation(item.location || '');
          setPeople(item.people || '');
          setProps(item.props || '');
          setShotList(item.shotList || '');
          setFraming(item.framing || '');
          setFilmingNotes(item.filmingNotes || '');

          setOwner(item.owner || '');
          setFeedback(item.feedback || '');
          setApprovalNotes(item.approvalNotes || '');
          setExternalLinks(item.externalLinks || '');

          setCaptionDraft(item.captionDraft || '');
          setCaptionCta(item.captionCta || '');

          try {
            setReferences(JSON.parse(item.referencesJson || '[]'));
          } catch {
            setReferences([]);
          }

          try {
            setScriptRows(JSON.parse(item.scriptBreakdownJson || '[]'));
          } catch {
            setScriptRows([]);
          }

          try {
            setChecklist(JSON.parse(item.checklistJson || '[]'));
          } catch {
            setChecklist([]);
          }
        }
      } catch (err) {
        console.error('Failed to load content plan', err);
      } finally {
        setIsLoading(false);
      }
    };
    loadItem();
  }, [id]);

  // Autosave handler
  const saveData = async () => {
    setSaveStatus('saving');
    try {
      await fetch(`/api/content-items/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          format,
          contentPillar,
          plannedDate,
          plannedTime,
          shootDate,
          status,
          objective,
          concept,
          openingHook,
          keyMessage,
          callToAction,
          location,
          people,
          props,
          shotList,
          framing,
          filmingNotes,
          owner,
          feedback,
          approvalNotes,
          externalLinks,
          captionDraft,
          captionCta,
          referencesJson: JSON.stringify(references),
          scriptBreakdownJson: JSON.stringify(scriptRows),
          checklistJson: JSON.stringify(checklist),
        }),
      });
      setSaveStatus('saved');
    } catch (err) {
      console.error('Autosave error', err);
      setSaveStatus('unsaved');
    }
  };

  // Trigger autosave when fields change (debounced 800ms)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    setSaveStatus('unsaved');
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      saveData();
    }, 800);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [
    title,
    format,
    contentPillar,
    plannedDate,
    plannedTime,
    shootDate,
    status,
    objective,
    concept,
    openingHook,
    keyMessage,
    callToAction,
    location,
    people,
    props,
    shotList,
    framing,
    filmingNotes,
    owner,
    feedback,
    approvalNotes,
    externalLinks,
    captionDraft,
    captionCta,
    references,
    scriptRows,
    checklist,
  ]);

  // Prepare post button -> opens Composer carrying over brand, date, format, caption
  const handlePreparePost = async () => {
    await saveData();
    router.push(`/brands/${slug}/composer/${id}`);
  };

  // Delete entire post/plan permanently
  const handleDeleteItem = async () => {
    if (!confirm(`Delete "${title || 'this post'}" permanently? This cannot be undone.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/content-items/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      router.push(`/brands/${slug}`);
    } catch (err) {
      console.error('Failed to delete item', err);
      alert('Could not delete post. Please try again.');
    }
  };

  // Reference helpers
  const addReference = () => {
    setReferences((prev) => [
      ...prev,
      { id: `ref-${Date.now()}`, url: '', notes: '' },
    ]);
  };
  const removeReference = (refId: string) => {
    setReferences((prev) => prev.filter((r) => r.id !== refId));
  };
  const updateReference = (refId: string, field: 'url' | 'notes', val: string) => {
    setReferences((prev) =>
      prev.map((r) => (r.id === refId ? { ...r, [field]: val } : r))
    );
  };

  // Script row helpers
  const addScriptRow = () => {
    setScriptRows((prev) => [
      ...prev,
      {
        id: `row-${Date.now()}`,
        order: prev.length + 1,
        visual: '',
        dialogue: '',
        onScreenText: '',
        editNotes: '',
      },
    ]);
  };
  const removeScriptRow = (rowId: string) => {
    setScriptRows((prev) => prev.filter((r) => r.id !== rowId));
  };
  const updateScriptRow = (
    rowId: string,
    field: keyof Omit<ScriptRow, 'id' | 'order'>,
    val: string
  ) => {
    setScriptRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: val } : r))
    );
  };

  // Checklist helpers
  const addChecklistItem = () => {
    setChecklist((prev) => [
      ...prev,
      { id: `chk-${Date.now()}`, text: '', checked: false },
    ]);
  };
  const toggleChecklist = (chkId: string) => {
    setChecklist((prev) =>
      prev.map((c) => (c.id === chkId ? { ...c, checked: !c.checked } : c))
    );
  };
  const updateChecklistText = (chkId: string, text: string) => {
    setChecklist((prev) =>
      prev.map((c) => (c.id === chkId ? { ...c, text } : c))
    );
  };
  const removeChecklistItem = (chkId: string) => {
    setChecklist((prev) => prev.filter((c) => c.id !== chkId));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-pink-400 font-medium">
        Loading brief & content plan...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDF7E1] pb-24 text-[#04153B]">
      {/* Sticky Top Bar with Back Link, Save Status, and "Prepare Post" */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-pink-200 px-4 sm:px-8 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href={`/brands/${slug}`}
            className="flex items-center gap-1.5 text-xs font-semibold text-pink-700 hover:text-pink-950 bg-pink-50 hover:bg-pink-100 px-3 py-1.5 rounded-xl border border-pink-200 transition"
          >
            <ArrowLeft size={14} />
            <span className="hidden sm:inline">Back to</span>
            <span>{brand?.name || 'Calendar'}</span>
          </Link>

          <span className="text-pink-300">|</span>

          {/* Prominent Plan (1st) | Post (2nd) Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#FDF7E1] border border-[#093189]/25 gap-1">
            <span className="px-3 py-1 rounded-lg bg-[#093189] text-[#FDF7E1] text-xs font-anton uppercase tracking-wider shadow-xs">
              Plan
            </span>
            <button
              type="button"
              onClick={handlePreparePost}
              className="px-3 py-1 rounded-lg text-[#093189] hover:bg-pink-100 text-xs font-anton uppercase tracking-wider transition"
            >
              Post
            </button>
          </div>

          <StatusBadge status={status} />
        </div>

        <div className="flex items-center gap-3">
          {/* Autosave Indicator */}
          <div className="flex items-center gap-1.5 text-xs text-pink-600 font-medium font-mono">
            {saveStatus === 'saving' && (
              <span className="animate-pulse flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
                <span>Saving...</span>
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="flex items-center gap-1 text-emerald-700">
                <Check size={14} className="text-emerald-500" />
                <span>Saved just now</span>
              </span>
            )}
            {saveStatus === 'unsaved' && (
              <button
                onClick={saveData}
                className="text-pink-600 hover:text-pink-900 underline text-xs"
              >
                Unsaved changes (click to save)
              </button>
            )}
          </div>

          {/* Prepare Post Button */}
          <button
            onClick={handlePreparePost}
            className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs"
          >
            <Send size={13} />
            <span>Prepare post</span>
          </button>

          {/* Prominent Top-Right Delete Button */}
          <button
            type="button"
            onClick={handleDeleteItem}
            className="btn-brand-red px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-md shrink-0"
            title="Delete this post permanently"
          >
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
        </div>
      </header>

      {/* Main Content Plan Canvas */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 space-y-8 animate-fadeIn">
        {/* Title & Brand Headline */}
        <div className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-pink-500 mb-1">
              Content Plan Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Morning Whisk: The 3-Minute Serenity Ritual"
              className="w-full text-2xl sm:text-3xl font-serif font-bold text-pink-950 placeholder-pink-300 border-b border-pink-200 focus:border-pink-500 focus:outline-none pb-2 transition"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-pink-600">
            <span>Brand:</span>
            <span className="font-semibold text-pink-900 bg-pink-50 px-2.5 py-0.5 rounded-full border border-pink-200">
              {brand?.name}
            </span>
          </div>
        </div>

        {/* SECTION 1: OVERVIEW */}
        <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <h2 className="text-base font-serif font-bold text-pink-950 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-pink-500" />
              <span>Overview</span>
            </h2>
            <span className="text-xs text-pink-500">Core parameters & editorial timeline</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs font-medium text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              >
                <option value="REEL">Reel</option>
                <option value="CAROUSEL">Carousel</option>
                <option value="SINGLE_IMAGE">Single Image</option>
                <option value="STATIC">Static Post</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Content Pillar or Series
              </label>
              <input
                type="text"
                value={contentPillar}
                onChange={(e) => setContentPillar(e.target.value)}
                placeholder="e.g. Ritual Education, Founder Note"
                className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Editorial Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs font-medium text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              >
                <option value="IDEA">Idea</option>
                <option value="IN_PRODUCTION">In production</option>
                <option value="NEEDS_APPROVAL">Needs approval</option>
                <option value="APPROVED">Approved (saves to Storage)</option>
                <option value="READY">Ready</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Planned Publish Date (IST)
              </label>
              <input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Planned Time (IST)
              </label>
              <input
                type="time"
                value={plannedTime}
                onChange={(e) => setPlannedTime(e.target.value)}
                className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Production / Shoot Date
              </label>
              <input
                type="date"
                value={shootDate}
                onChange={(e) => setShootDate(e.target.value)}
                className="w-full px-3 py-2 bg-pink-50/50 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-mono"
              />
            </div>
          </div>
        </section>

        {/* SECTION 2: IDEA */}
        <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <h2 className="text-base font-serif font-bold text-pink-950 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-pink-500" />
              <span>Idea & Narrative Hook</span>
            </h2>
            <span className="text-xs text-pink-500">Conceptual foundation</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Objective</label>
              <textarea
                rows={2}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="What is the strategic goal for this post?"
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Concept</label>
              <textarea
                rows={2}
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                placeholder="High-level creative concept..."
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Opening Hook (First 3 Seconds)
              </label>
              <textarea
                rows={2}
                value={openingHook}
                onChange={(e) => setOpeningHook(e.target.value)}
                placeholder="The scroll-stopping visual or spoken hook..."
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Key Message</label>
              <textarea
                rows={2}
                value={keyMessage}
                onChange={(e) => setKeyMessage(e.target.value)}
                placeholder="The single takeaway the audience should remember..."
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-pink-900 mb-1">
              Call to Action (CTA)
            </label>
            <input
              type="text"
              value={callToAction}
              onChange={(e) => setCallToAction(e.target.value)}
              placeholder="e.g. Save this for your morning ritual • Link in bio to shop"
              className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          </div>
        </section>

        {/* SECTION 3: REFERENCES */}
        <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <div>
              <h2 className="text-base font-serif font-bold text-pink-950 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-pink-500" />
                <span>References & Inspiration</span>
              </h2>
              <p className="text-xs text-pink-600/80">
                Instagram URLs, audio clips, and notes on what to borrow from each reference.
              </p>
            </div>
            <button
              onClick={addReference}
              className="btn-pink-secondary px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1"
            >
              <Plus size={13} />
              <span>Add Reference</span>
            </button>
          </div>

          {references.length === 0 ? (
            <div className="py-6 text-center text-xs text-pink-400 italic bg-pink-50/30 rounded-2xl border border-dashed border-pink-200">
              No references added yet. Click "+ Add Reference" to store moodboard links or audio inspirations.
            </div>
          ) : (
            <div className="space-y-3">
              {references.map((ref, idx) => (
                <div
                  key={ref.id}
                  className="p-3.5 rounded-2xl bg-pink-50/50 border border-pink-200/90 space-y-2 group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-pink-500 font-mono">
                      Ref #{idx + 1}
                    </span>
                    <button
                      onClick={() => removeReference(ref.id)}
                      className="p-1 text-pink-400 hover:text-red-600 transition"
                      title="Remove reference"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <input
                        type="url"
                        value={ref.url}
                        onChange={(e) => updateReference(ref.id, 'url', e.target.value)}
                        placeholder="https://instagram.com/p/... or Pinterest URL"
                        className="w-full px-3 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        value={ref.notes}
                        onChange={(e) => updateReference(ref.id, 'notes', e.target.value)}
                        placeholder="What to take from this reference (lighting, transition, audio?)"
                        className="w-full px-3 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 4: SHOOT PLAN */}
        <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <div>
              <h2 className="text-base font-serif font-bold text-pink-950 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-pink-500" />
                <span>Shoot Plan</span>
              </h2>
              <p className="text-xs text-pink-600/80">Logistics, staging, and technical shot breakdown.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Studio kitchen, morning sunlight"
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">People / Talent</label>
              <input
                type="text"
                value={people}
                onChange={(e) => setPeople(e.target.value)}
                placeholder="e.g. Ashwitha (hands), Model"
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Props</label>
              <input
                type="text"
                value={props}
                onChange={(e) => setProps(e.target.value)}
                placeholder="e.g. Chasen whisk, ceramic bowl, oat milk"
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">Framing & Angles</label>
              <textarea
                rows={3}
                value={framing}
                onChange={(e) => setFraming(e.target.value)}
                placeholder="e.g. 9:16 vertical, f/1.8 shallow depth of field, top-down 45-degree angle"
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                How Each Shot Should Be Filmed
              </label>
              <textarea
                rows={3}
                value={filmingNotes}
                onChange={(e) => setFilmingNotes(e.target.value)}
                placeholder="e.g. 120fps slow-motion on pour, ASMR lapel mic close to whisk"
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-pink-900 mb-1">Shot List</label>
            <textarea
              rows={3}
              value={shotList}
              onChange={(e) => setShotList(e.target.value)}
              placeholder="1. Macro whisking\n2. Liquid pour\n3. Steam swirl\n4. Final sip"
              className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-mono"
            />
          </div>
        </section>

        {/* SECTION 5: SCRIPT OR BREAKDOWN */}
        <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <div>
              <h2 className="text-base font-serif font-bold text-pink-950 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-pink-500" />
                <span>
                  {format === 'CAROUSEL'
                    ? 'Ordered Slide Breakdown'
                    : format === 'REEL'
                    ? 'Ordered Scene Script'
                    : 'Layout & Copy Notes'}
                </span>
              </h2>
              <p className="text-xs text-pink-600/80">
                Visuals, dialogue/VO, on-screen text, and editor notes.
              </p>
            </div>
            <button
              onClick={addScriptRow}
              className="btn-pink-secondary px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1"
            >
              <Plus size={13} />
              <span>
                {format === 'CAROUSEL' ? 'Add Slide' : 'Add Scene'}
              </span>
            </button>
          </div>

          {scriptRows.length === 0 ? (
            <div className="py-6 text-center text-xs text-pink-400 italic bg-pink-50/30 rounded-2xl border border-dashed border-pink-200">
              No breakdown rows yet. Tap "+ Add" above to start scripting your scenes or slides!
            </div>
          ) : (
            <div className="space-y-3">
              {scriptRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="p-4 rounded-2xl bg-pink-50/40 border border-pink-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-pink-700 bg-pink-100 px-2.5 py-0.5 rounded-full font-mono">
                      {format === 'CAROUSEL' ? `Slide ${idx + 1}` : `Scene ${idx + 1}`}
                    </span>
                    <button
                      onClick={() => removeScriptRow(row.id)}
                      className="p-1 text-pink-400 hover:text-red-600 transition"
                      title="Remove row"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-pink-800 mb-1">
                        Visual Action / Frame
                      </label>
                      <textarea
                        rows={2}
                        value={row.visual}
                        onChange={(e) => updateScriptRow(row.id, 'visual', e.target.value)}
                        placeholder="What is seen on camera..."
                        className="w-full px-2.5 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-pink-800 mb-1">
                        Dialogue or Voiceover (VO)
                      </label>
                      <textarea
                        rows={2}
                        value={row.dialogue}
                        onChange={(e) => updateScriptRow(row.id, 'dialogue', e.target.value)}
                        placeholder="Audio or spoken narration..."
                        className="w-full px-2.5 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-pink-800 mb-1">
                        On-Screen Text (Typography)
                      </label>
                      <input
                        type="text"
                        value={row.onScreenText}
                        onChange={(e) => updateScriptRow(row.id, 'onScreenText', e.target.value)}
                        placeholder="Exact text overlays..."
                        className="w-full px-2.5 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-pink-800 mb-1">
                        Edit & Color Notes
                      </label>
                      <input
                        type="text"
                        value={row.editNotes}
                        onChange={(e) => updateScriptRow(row.id, 'editNotes', e.target.value)}
                        placeholder="Pacing, transition, color grade..."
                        className="w-full px-2.5 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 6: PRODUCTION & APPROVALS */}
        <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <h2 className="text-base font-serif font-bold text-pink-950 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-pink-500" />
              <span>Production & Approvals</span>
            </h2>
            <span className="text-xs text-pink-500">Ownership & delivery sign-offs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Content Owner / Lead
              </label>
              <input
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="e.g. Ashwitha Reddy"
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                External Assets Link (Google Drive / Figma)
              </label>
              <input
                type="url"
                value={externalLinks}
                onChange={(e) => setExternalLinks(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>

          {/* Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-pink-900">
                Production Checklist
              </label>
              <button
                onClick={addChecklistItem}
                className="text-xs font-semibold text-pink-600 hover:text-pink-800 flex items-center gap-1"
              >
                <Plus size={12} />
                <span>Add Check Item</span>
              </button>
            </div>

            <div className="space-y-1.5">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 p-2 rounded-xl bg-pink-50/50 border border-pink-200 group"
                >
                  <button
                    type="button"
                    onClick={() => toggleChecklist(item.id)}
                    className="text-pink-500 hover:text-pink-700"
                  >
                    {item.checked ? (
                      <CheckSquare size={16} className="text-pink-600" />
                    ) : (
                      <Square size={16} />
                    )}
                  </button>
                  <input
                    type="text"
                    value={item.text}
                    onChange={(e) => updateChecklistText(item.id, e.target.value)}
                    placeholder="Checklist task..."
                    className={`flex-1 bg-transparent text-xs text-pink-950 focus:outline-none ${
                      item.checked ? 'line-through text-pink-400' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => removeChecklistItem(item.id)}
                    className="p-1 text-pink-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Client / Creative Feedback
              </label>
              <textarea
                rows={2}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Feedback points from review rounds..."
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Approval Notes
              </label>
              <textarea
                rows={2}
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                placeholder="Client sign-off details, timestamp, approval conditions..."
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>
        </section>

        {/* SECTION 7: CAPTION DRAFT & CTA */}
        <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-pink-100">
            <div>
              <h2 className="text-base font-serif font-bold text-pink-950 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-pink-500" />
                <span>Caption Draft & Social CTA</span>
              </h2>
              <p className="text-xs text-pink-600/80">
                Will automatically carry across to the Post Composer!
              </p>
            </div>
            <span className="text-xs font-mono text-pink-500">
              {captionDraft.length} characters
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-pink-900 mb-1">
              Caption Body & Hashtags
            </label>
            <textarea
              rows={6}
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              placeholder="Write the editorial caption, line breaks, and hashtags..."
              className="w-full p-3 bg-pink-50/40 border border-pink-200 rounded-2xl text-xs sm:text-sm text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400 font-sans"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-pink-900 mb-1">
              Primary Caption Call-To-Action (CTA)
            </label>
            <input
              type="text"
              value={captionCta}
              onChange={(e) => setCaptionCta(e.target.value)}
              placeholder="e.g. Save for your tomorrow morning ritual ✨"
              className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
            />
          </div>
        </section>

        {/* Bottom Floating Action Card */}
        <div className="bg-gradient-to-r from-pink-500 via-pink-600 to-rose-600 rounded-3xl p-6 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-serif font-bold">Ready to produce or schedule?</h3>
            <p className="text-xs text-pink-100/90 mt-0.5">
              Open the Post Composer for this exact piece. Media, caption, and schedule will sync together without duplicating.
            </p>
          </div>

          <button
            onClick={handlePreparePost}
            className="px-6 py-3 rounded-2xl bg-white text-pink-900 font-bold text-sm hover:bg-pink-50 transition shadow-md flex items-center justify-center gap-2 shrink-0"
          >
            <span>Open Post Composer</span>
            <Send size={15} />
          </button>
        </div>
      </main>
    </div>
  );
}
