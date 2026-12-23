'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Settings,
  ExternalLink,
  ShieldCheck,
  Save,
  Trash2,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Clock,
  Key,
  Database,
  ArrowRight,
  BookOpen,
  Wand2,
  Copy,
  Check,
  Plug,
  Sparkles,
  Upload,
  Download,
} from 'lucide-react';
import { getFullQualityDownloadUrl, isVideoUrl } from '@/components/PostNotionDetails';
import { Instagram } from '@/components/icons/Instagram';
import { AddBrandModal } from '@/components/AddBrandModal';
import { TeamMembersSettings } from '@/components/TeamMembersSettings';


function SettingsContent() {
  const searchParams = useSearchParams();
  const focusParam = searchParams.get('focus');
  const brandParam = searchParams.get('brand');

  const [brands, setBrands] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({
    workspaceName: 'NousKūn Brandlabs',
    userName: 'Ashwitha Reddy',
    userEmail: 'ashwitha@nouskun.com',
    timezone: 'Asia/Kolkata',
    testMode: true,
    metaAppId: '',
    metaAppSecret: '',
    aiProvider: 'openai',
    autoCaption: true,
    hasOpenaiKey: false,
    hasGeminiKey: false,
    openaiKeyMasked: '',
    geminiKeyMasked: '',
    mcpApiKey: '',
  });
  const [openaiKeyInput, setOpenaiKeyInput] = useState('');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [origin, setOrigin] = useState('http://localhost:3001');
  const [allPosts, setAllPosts] = useState<any[]>([]);
  const [genBrandSlug, setGenBrandSlug] = useState('');
  const [genPostId, setGenPostId] = useState('');
  const [genConcept, setGenConcept] = useState('');
  const [genPrompt, setGenPrompt] = useState('');
  const [genResult, setGenResult] = useState<{ text: string; provider?: string; needsApiKey?: boolean } | null>(null);
  const [isGeneratingPrivate, setIsGeneratingPrivate] = useState(false);
  const [isUploadingPrivate, setIsUploadingPrivate] = useState(false);
  const [schedulerInfo, setSchedulerInfo] = useState<any>(null);
  const privateFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [workerOutput, setWorkerOutput] = useState<any>(null);
  const [isRunningWorker, setIsRunningWorker] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // References for focusing Notion input
  const notionInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [brandsRes, settingsRes, postsRes, workerRes] = await Promise.all([
        fetch('/api/brands'),
        fetch('/api/settings'),
        fetch('/api/content-items'),
        fetch('/api/jobs/worker'),
      ]);
      const brandsData = await brandsRes.json();
      const settingsData = await settingsRes.json();
      const postsData = await postsRes.json();
      const workerData = await workerRes.json();

      if (brandsData.brands) {
        setBrands(brandsData.brands);
        if (!genBrandSlug && brandsData.brands[0]?.slug) {
          setGenBrandSlug(brandsData.brands[0].slug);
        }
      }
      if (settingsData.settings) setSettings(settingsData.settings);
      if (postsData.items) {
        setAllPosts(postsData.items);
        const firstSlug = brandsData.brands?.[0]?.slug || '';
        const initialPost =
          postsData.items.find((p: any) => p.brand?.slug === (genBrandSlug || firstSlug)) ||
          postsData.items[0];
        if (!genPostId && initialPost) {
          setGenPostId(initialPost.id);
          setGenConcept(initialPost.concept || '');
        }
      }
      if (workerData) setSchedulerInfo(workerData);
    } catch (err) {
      console.error('Failed to load settings', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Autofocus Notion input if redirected from sidebar
  useEffect(() => {
    if (focusParam === 'notion' && brandParam && notionInputRefs.current[brandParam]) {
      setTimeout(() => {
        notionInputRefs.current[brandParam]?.focus();
      }, 300);
    }
  }, [focusParam, brandParam, brands]);

  const handleUpdateBrand = async (brandId: string, updates: any) => {
    try {
      const res = await fetch(`/api/brands/${brandId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (data.brand) {
        setBrands((prev) => prev.map((b) => (b.id === brandId ? data.brand : b)));
        setSaveSuccess(`Updated brand settings for ${data.brand.name}`);
        setTimeout(() => setSaveSuccess(null), 3000);
      }
    } catch (err) {
      console.error('Failed to update brand', err);
    }
  };

  const handleDeleteBrand = async (brandId: string, brandName: string) => {
    if (!confirm(`Are you sure you want to delete ${brandName} and all its content items?`)) {
      return;
    }
    try {
      await fetch(`/api/brands/${brandId}`, { method: 'DELETE' });
      setBrands((prev) => prev.filter((b) => b.id !== brandId));
      setSaveSuccess(`Deleted brand ${brandName}`);
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch (err) {
      console.error('Failed to delete brand', err);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload: any = {
        ...settings,
      };
      if (openaiKeyInput.trim()) payload.openaiApiKey = openaiKeyInput.trim();
      if (geminiKeyInput.trim()) payload.geminiApiKey = geminiKeyInput.trim();

      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.settings) {
        setSettings(data.settings);
        setOpenaiKeyInput('');
        setGeminiKeyInput('');
        setSaveSuccess('Workspace & AI settings saved successfully!');
        setTimeout(() => setSaveSuccess(null), 3000);
      }
    } catch (err) {
      console.error('Failed to save settings', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerateMcpKey = async () => {
    if (!confirm('Regenerate MCP token? You will need to update it in ChatGPT if already connected.')) {
      return;
    }
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ regenerateMcpKey: true }),
      });
      const data = await res.json();
      if (data.settings) {
        setSettings(data.settings);
        setSaveSuccess('Generated new MCP access token!');
        setTimeout(() => setSaveSuccess(null), 3000);
      }
    } catch (err) {
      console.error('Failed to regenerate MCP key', err);
    }
  };

  const handleClearAiKey = async (provider: 'openai' | 'gemini') => {
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          provider === 'openai' ? { clearOpenaiKey: true } : { clearGeminiKey: true }
        ),
      });
      const data = await res.json();
      if (data.settings) {
        setSettings(data.settings);
        setSaveSuccess(`Cleared ${provider === 'openai' ? 'OpenAI' : 'Gemini'} API key.`);
        setTimeout(() => setSaveSuccess(null), 3000);
      }
    } catch (err) {
      console.error('Failed to clear API key', err);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePrivateUploadAndGenerate = async (files: FileList | null) => {
    if (!files || files.length === 0 || !genPostId) return;
    setIsUploadingPrivate(true);
    try {
      const targetPost = allPosts.find((p) => p.id === genPostId);
      let currentUrls: string[] = [];
      try {
        const parsed = JSON.parse(targetPost?.mediaUrlsJson || '[]');
        currentUrls = Array.isArray(parsed) ? parsed : [];
      } catch {
        currentUrls = [];
      }
      const added: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const fd = new FormData();
        fd.append('file', files[i]);
        const upRes = await fetch('/api/upload', { method: 'POST', body: fd });
        const upData = await upRes.json();
        if (upData.url) added.push(upData.url);
      }
      if (added.length > 0) {
        const nextUrls = [...currentUrls, ...added];
        await fetch(`/api/content-items/${genPostId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaUrlsJson: JSON.stringify(nextUrls),
            concept: genConcept,
          }),
        });
        setAllPosts((prev) =>
          prev.map((p) =>
            p.id === genPostId
              ? { ...p, mediaUrlsJson: JSON.stringify(nextUrls), concept: genConcept }
              : p
          )
        );
        // Auto-generate caption immediately with the uploaded full-quality image + concept
        await handlePrivateGenerateCaption(nextUrls);
      }
    } catch (err: any) {
      alert(err.message || 'Upload failed');
    } finally {
      setIsUploadingPrivate(false);
      if (privateFileRef.current) privateFileRef.current.value = '';
    }
  };

  const handlePrivateGenerateCaption = async (overrideMediaUrls?: string[]) => {
    if (!genPostId) return;
    setIsGeneratingPrivate(true);
    setGenResult(null);
    try {
      // Save concept onto the post first so AI always uses the latest concept
      await fetch(`/api/content-items/${genPostId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ concept: genConcept }),
      });

      const res = await fetch('/api/ai/generate-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentItemId: genPostId,
          extraContext: genPrompt,
          mediaUrls: overrideMediaUrls,
          saveToDb: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate caption');
      setGenResult({
        text: data.caption,
        provider: data.provider,
        needsApiKey: data.needsApiKey,
      });
      setAllPosts((prev) =>
        prev.map((p) =>
          p.id === genPostId ? { ...p, captionDraft: data.caption, concept: genConcept } : p
        )
      );
      setSaveSuccess('Caption generated privately and saved onto the post!');
      setTimeout(() => setSaveSuccess(null), 3500);
    } catch (err: any) {
      alert(err.message || 'Caption generation failed');
    } finally {
      setIsGeneratingPrivate(false);
    }
  };

  const handleTriggerWorker = async () => {
    setIsRunningWorker(true);
    try {
      const res = await fetch('/api/jobs/worker?run=true');
      const data = await res.json();
      setWorkerOutput(data);
      setSchedulerInfo((prev: any) => ({ ...(prev || {}), scheduler: data.scheduler }));
    } catch (err) {
      console.error('Worker run failed', err);
    } finally {
      setIsRunningWorker(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center text-pink-400 font-medium animate-pulse">
        Loading settings & configuration...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-20 animate-fadeIn">
      {/* Settings Header */}
      <div className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-pink-500" />
            <span className="text-xs font-semibold tracking-wider uppercase text-pink-500">
              Control Panel
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-pink-950">
            Settings & Integrations
          </h1>
          <p className="text-xs text-pink-600/80 mt-1">
            Manage client brands, Instagram connections, Notion shortcuts, and Meta publishing rules.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 self-start sm:self-center shadow-xs"
        >
          <Plus size={14} />
          <span>Add New Brand</span>
        </button>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 size={16} className="text-emerald-600" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* 1. BRAND SETTINGS (Notion bookmarks & Instagram handles) */}
      <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-pink-100">
          <div>
            <h2 className="text-lg font-serif font-bold text-pink-950 flex items-center gap-2">
              <Instagram size={17} className="text-pink-600" />
              <span>Client Brand Management</span>
            </h2>
            <p className="text-xs text-pink-600/80">
              Edit Instagram handles and Notion URLs. Adding or updating here syncs the sidebar immediately.
            </p>
          </div>
          <span className="text-xs font-semibold text-pink-700 bg-pink-50 px-2.5 py-1 rounded-full border border-pink-200">
            {brands.length} Brands
          </span>
        </div>

        <div className="space-y-4">
          {brands.map((b) => (
            <div
              key={b.id}
              className={`p-4 sm:p-5 rounded-2xl border transition-all space-y-3 ${
                brandParam === b.slug
                  ? 'bg-pink-50/80 border-pink-400 ring-2 ring-pink-300/60'
                  : 'bg-pink-50/20 border-pink-200/80 hover:bg-pink-50/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-serif font-bold text-base text-pink-950">
                    {b.name}
                  </span>
                  <span className="text-[11px] font-mono text-pink-500 bg-white px-2 py-0.5 rounded-md border border-pink-200">
                    /{b.slug}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDeleteBrand(b.id, b.name)}
                    className="p-1.5 text-pink-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    title="Delete Brand"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Instagram Handle */}
                <div>
                  <label className="block text-[11px] font-semibold text-pink-900 mb-1 flex items-center gap-1">
                    <Instagram size={12} className="text-pink-500" />
                    <span>Instagram Handle</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      defaultValue={b.handle || ''}
                      placeholder="@handle (blank until provided)"
                      onBlur={(e) => handleUpdateBrand(b.id, { handle: e.target.value.trim() })}
                      className="flex-1 px-3 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                    />
                  </div>
                </div>

                {/* Notion Workspace Bookmark URL */}
                <div>
                  <label className="block text-[11px] font-semibold text-pink-900 mb-1 flex items-center gap-1">
                    <ExternalLink size={12} className="text-pink-500" />
                    <span>Notion Bookmark URL</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={(el) => {
                        notionInputRefs.current[b.slug] = el;
                      }}
                      type="url"
                      defaultValue={b.notionUrl || ''}
                      placeholder="https://notion.so/... (paste URL here)"
                      onBlur={(e) => handleUpdateBrand(b.id, { notionUrl: e.target.value.trim() })}
                      className="flex-1 px-3 py-1.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                    />
                    {b.notionUrl && (
                      <a
                        href={b.notionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-pink-600 hover:text-pink-900 bg-white border border-pink-200 rounded-lg"
                        title="Test Notion Link"
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Brand Language / AI Voice Guide */}
              <div className="pt-2 border-t border-pink-100 space-y-1.5">
                <label className="block text-[11px] font-semibold text-pink-900 flex items-center gap-1.5">
                  <Sparkles size={12} className="text-pink-500" />
                  <span>Brand Language & Caption Voice Guide (used by AI Assistant & ChatGPT MCP)</span>
                </label>
                <textarea
                  rows={4}
                  defaultValue={b.brandLanguage || ''}
                  placeholder={`Paste ${b.name}'s tone of voice, vocabulary, emoji rules, hashtag style, CTA format, and words to avoid...`}
                  onBlur={(e) => {
                    if (e.target.value !== (b.brandLanguage || '')) {
                      handleUpdateBrand(b.id, { brandLanguage: e.target.value });
                    }
                  }}
                  className="w-full p-3 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>

              {/* Instagram Connection Status & Toggle */}
              <div className="pt-2 border-t border-pink-100 flex items-center justify-between text-xs flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-pink-600">Instagram API Status:</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-semibold text-[11px] ${
                      b.instagramConnected
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        b.instagramConnected ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    <span>{b.instagramConnected ? 'Connected & Authorized' : 'Not Connected (Sandbox Active)'}</span>
                  </span>
                </div>

                <button
                  onClick={() =>
                    handleUpdateBrand(b.id, {
                      instagramConnected: !b.instagramConnected,
                    })
                  }
                  className="px-3 py-1 text-xs font-semibold text-pink-800 bg-white hover:bg-pink-100 border border-pink-200 rounded-xl transition shadow-2xs"
                >
                  {b.instagramConnected ? 'Disconnect Instagram' : 'Authorize / Connect Instagram'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 1.5 TEAM MEMBERS & CLIENT CHAT ACCESS */}
      <TeamMembersSettings brands={brands} />

      {/* 2. WORKSPACE & ACCOUNT SETTINGS */}
      <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-pink-100">
          <div>
            <h2 className="text-lg font-serif font-bold text-pink-950 flex items-center gap-2">
              <Settings size={17} className="text-pink-600" />
              <span>Workspace Profile</span>
            </h2>
            <p className="text-xs text-pink-600/80">Agency profile and publishing defaults.</p>
          </div>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Workspace Name
              </label>
              <input
                type="text"
                value={settings.workspaceName}
                onChange={(e) =>
                  setSettings({ ...settings, workspaceName: e.target.value })
                }
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Lead Account Name
              </label>
              <input
                type="text"
                value={settings.userName}
                onChange={(e) =>
                  setSettings({ ...settings, userName: e.target.value })
                }
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Account Email
              </label>
              <input
                type="email"
                value={settings.userEmail}
                onChange={(e) =>
                  setSettings({ ...settings, userEmail: e.target.value })
                }
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Timezone (Fixed to IST for India operations)
              </label>
              <input
                type="text"
                disabled
                value="Asia/Kolkata (IST • UTC+05:30)"
                className="w-full px-3 py-2 bg-pink-100/50 border border-pink-200 rounded-xl text-xs text-pink-800 font-mono"
              />
            </div>
          </div>

          {/* Test Mode Toggle */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-amber-700" />
                <span>Test Mode (Sandbox Simulation)</span>
              </div>
              <p className="text-[11px] text-amber-800/80">
                When enabled, publishing simulates container generation and permalink creation safely without sending live API requests to client accounts.
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.testMode}
                onChange={(e) =>
                  setSettings({ ...settings, testMode: e.target.checked })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-pink-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-pink-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-600"></div>
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="btn-pink-primary px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            >
              <Save size={14} />
              <span>{isSaving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2.5 AI CAPTION ASSISTANT & CHATGPT MCP CONNECTOR */}
      <section
        id="ai-mcp"
        className="bg-white rounded-3xl p-6 border border-pink-200 shadow-sm space-y-6 scroll-mt-20"
      >
        <div className="flex items-center justify-between pb-3 border-b border-pink-100 flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-serif font-bold text-pink-950 flex items-center gap-2">
              <Wand2 size={18} className="text-pink-600" />
              <span>AI Caption Assistant & ChatGPT MCP</span>
            </h2>
            <p className="text-xs text-pink-600/80">
              Automatically write captions in each brand&apos;s voice when uploading media, and connect ChatGPT directly via MCP.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-100 text-pink-800 border border-pink-200 text-xs font-semibold">
            <Plug size={12} />
            <span>MCP Streamable HTTP Ready</span>
          </span>
        </div>

        {/* Auto-caption toggle & AI Engine */}
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="p-4 rounded-2xl bg-pink-50/60 border border-pink-200 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-pink-950">
                Auto-update caption when uploading media
              </div>
              <p className="text-[11px] text-pink-700/90">
                Whenever you upload a poster, image, or video in the Composer or Date Page, the AI immediately drafts &amp; saves the caption using that brand&apos;s language guide.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={Boolean(settings.autoCaption)}
                onChange={(e) =>
                  setSettings({ ...settings, autoCaption: e.target.checked })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-pink-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-pink-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-pink-600"></div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1">
                Active AI Provider
              </label>
              <select
                value={settings.aiProvider || 'openai'}
                onChange={(e) =>
                  setSettings({ ...settings, aiProvider: e.target.value })
                }
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs font-semibold text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
              >
                <option value="openai">OpenAI (gpt-4o-mini Vision)</option>
                <option value="gemini">Google Gemini (2.0 Flash Vision)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1 flex items-center justify-between">
                <span>OpenAI API Key</span>
                {settings.hasOpenaiKey && (
                  <button
                    type="button"
                    onClick={() => handleClearAiKey('openai')}
                    className="text-[10px] text-red-600 underline"
                  >
                    Clear
                  </button>
                )}
              </label>
              <input
                type="password"
                value={openaiKeyInput}
                onChange={(e) => setOpenaiKeyInput(e.target.value)}
                placeholder={
                  settings.hasOpenaiKey
                    ? `Saved (${settings.openaiKeyMasked})`
                    : 'sk-...'
                }
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 font-mono focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-pink-900 mb-1 flex items-center justify-between">
                <span>Gemini API Key</span>
                {settings.hasGeminiKey && (
                  <button
                    type="button"
                    onClick={() => handleClearAiKey('gemini')}
                    className="text-[10px] text-red-600 underline"
                  >
                    Clear
                  </button>
                )}
              </label>
              <input
                type="password"
                value={geminiKeyInput}
                onChange={(e) => setGeminiKeyInput(e.target.value)}
                placeholder={
                  settings.hasGeminiKey
                    ? `Saved (${settings.geminiKeyMasked})`
                    : 'AIza...'
                }
                className="w-full px-3 py-2 bg-pink-50/40 border border-pink-200 rounded-xl text-xs text-pink-950 font-mono focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-pink-600">
              {settings.hasOpenaiKey || settings.hasGeminiKey
                ? 'Live vision AI ready — uploaded posters & images are analyzed directly.'
                : 'No API key added yet. Uploads auto-fill a brand-language draft; add a key for full vision AI captions.'}
            </span>
            <button
              type="submit"
              disabled={isSaving}
              className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <Save size={13} />
              <span>{isSaving ? 'Saving...' : 'Save AI Settings'}</span>
            </button>
          </div>
        </form>

        {/* Private Admin Caption Generator (hidden from shared post views) */}
        <div className="pt-5 border-t border-pink-100 space-y-3">
          <div>
            <h3 className="text-sm font-serif font-bold text-pink-950 flex items-center gap-1.5">
              <Sparkles size={14} className="text-pink-600" />
              <span>Private Caption Generator (Your Eyes Only)</span>
            </h3>
            <p className="text-[11px] text-pink-600/90">
              AI generation controls are hidden on Composer &amp; Date Pages. Generate captions here privately — once generated, the finished caption appears directly on the post for everyone else to see.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-pink-50/50 border border-pink-200 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-pink-900 mb-1">
                  Brand
                </label>
                <select
                  value={genBrandSlug}
                  onChange={(e) => {
                    setGenBrandSlug(e.target.value);
                    const first = allPosts.find((p) => p.brand?.slug === e.target.value);
                    setGenPostId(first?.id || '');
                    setGenConcept(first?.concept || '');
                    setGenResult(null);
                  }}
                  className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs font-semibold text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-pink-900 mb-1">
                  Target Post
                </label>
                <select
                  value={genPostId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setGenPostId(nextId);
                    const found = allPosts.find((p) => p.id === nextId);
                    setGenConcept(found?.concept || '');
                    setGenResult(null);
                  }}
                  className="w-full px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 focus:outline-none focus:ring-2 focus:ring-pink-400"
                >
                  <option value="">Select a post...</option>
                  {allPosts
                    .filter((p) => !genBrandSlug || p.brand?.slug === genBrandSlug)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.plannedDate} — {p.title} ({p.format})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Concept of the Image */}
            <div>
              <label className="block text-[11px] font-semibold text-pink-900 mb-1">
                Concept of the Image / Post
              </label>
              <textarea
                rows={2}
                value={genConcept}
                onChange={(e) => setGenConcept(e.target.value)}
                placeholder="Describe what the image shows and the idea behind it (e.g. 'Close-up of iced orange matcha at sunrise — unexpected flavour experiment for The Nastea 101')..."
                className="w-full p-2.5 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>

            {/* Direct Full-Quality Image Upload (auto-generates caption right away) */}
            {genPostId && (() => {
              const selectedPost = allPosts.find((p) => p.id === genPostId);
              let mediaList: string[] = [];
              try {
                const parsed = JSON.parse(selectedPost?.mediaUrlsJson || '[]');
                mediaList = Array.isArray(parsed) ? parsed : [];
              } catch {
                mediaList = [];
              }
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold text-pink-900">
                      Post Media ({mediaList.length} full-quality file{mediaList.length === 1 ? '' : 's'})
                    </span>
                    <div>
                      <input
                        ref={privateFileRef}
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        onChange={(e) => handlePrivateUploadAndGenerate(e.target.files)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => privateFileRef.current?.click()}
                        disabled={isUploadingPrivate}
                        className="btn-pink-secondary px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50"
                      >
                        <Upload size={12} />
                        <span>{isUploadingPrivate ? 'Uploading & Generating...' : 'Upload Image & Auto-Generate'}</span>
                      </button>
                    </div>
                  </div>
                  {mediaList.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {mediaList.map((url, idx) => (
                        <div key={`${url}-${idx}`} className="shrink-0 w-20 rounded-xl overflow-hidden border border-pink-200 bg-white">
                          <div className="h-20 bg-pink-100">
                            {isVideoUrl(url) ? (
                              <video src={url} className="w-full h-full object-cover" />
                            ) : (
                              <img src={url} alt={`Media ${idx + 1}`} className="w-full h-full object-cover" />
                            )}
                          </div>
                          <a
                            href={getFullQualityDownloadUrl(url)}
                            download
                            className="flex items-center justify-center gap-0.5 py-1 text-[9px] font-semibold text-pink-800 hover:bg-pink-50 border-t border-pink-100"
                            title="Download original full-quality file"
                          >
                            <Download size={9} />
                            <span>Save</span>
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={genPrompt}
                onChange={(e) => setGenPrompt(e.target.value)}
                placeholder="Optional feedback to regenerate (e.g. 'shorter hook, less cheeky, mention launch date')..."
                className="flex-1 px-3 py-2 bg-white border border-pink-200 rounded-xl text-xs text-pink-950 placeholder-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
              <button
                type="button"
                onClick={() => handlePrivateGenerateCaption()}
                disabled={!genPostId || isGeneratingPrivate}
                className="btn-pink-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
              >
                <Wand2 size={13} />
                <span>
                  {isGeneratingPrivate
                    ? 'Generating...'
                    : genResult
                    ? 'Regenerate & Save'
                    : 'Generate & Save to Post'}
                </span>
              </button>
            </div>

            {genResult && (
              <div className="p-3 rounded-xl bg-white border border-pink-200 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] flex-wrap gap-1">
                  <span className="font-bold text-emerald-700">
                    Saved directly to post caption ({genResult.provider})
                  </span>
                  {genResult.needsApiKey && (
                    <span className="text-amber-700 font-medium">
                      Add OpenAI/Gemini key above for full vision AI
                    </span>
                  )}
                </div>
                <pre className="text-xs text-pink-950 whitespace-pre-wrap font-sans leading-relaxed">
                  {genResult.text}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* ChatGPT MCP Server Connection Details */}
        <div className="pt-5 border-t border-pink-100 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-serif font-bold text-pink-950 flex items-center gap-1.5">
                <Key size={14} className="text-pink-600" />
                <span>Connect ChatGPT via MCP Server</span>
              </h3>
              <p className="text-[11px] text-pink-600/90">
                Give ChatGPT direct read/write access to your brand language guides, captions, pending changes, and audio links.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRegenerateMcpKey}
              className="px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 text-xs font-semibold text-pink-800 flex items-center gap-1 transition"
            >
              <RefreshCw size={12} />
              <span>Regenerate Token</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {/* Base MCP URL */}
            <div className="p-3 rounded-2xl bg-pink-50/40 border border-pink-200 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-pink-500">
                MCP Server Endpoint URL (Streamable HTTP)
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono text-pink-950 bg-white px-3 py-2 rounded-xl border border-pink-200 truncate">
                  {`${origin}/api/mcp`}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(`${origin}/api/mcp`, 'mcp-url')}
                  className="shrink-0 btn-pink-secondary px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1"
                >
                  {copiedKey === 'mcp-url' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'mcp-url' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Bearer Token */}
            <div className="p-3 rounded-2xl bg-pink-50/40 border border-pink-200 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-pink-500">
                MCP Access Token (Authorization: Bearer ...)
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono text-pink-950 bg-white px-3 py-2 rounded-xl border border-pink-200 truncate">
                  {settings.mcpApiKey || 'Loading...'}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(settings.mcpApiKey || '', 'mcp-token')}
                  className="shrink-0 btn-pink-secondary px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1"
                >
                  {copiedKey === 'mcp-token' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'mcp-token' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* One-paste tokenized URL */}
            <div className="p-3 rounded-2xl bg-pink-50/40 border border-pink-200 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-pink-500">
                Tokenized URL (convenient when ChatGPT asks for one URL)
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs font-mono text-pink-950 bg-white px-3 py-2 rounded-xl border border-pink-200 truncate">
                  {`${origin}/api/mcp?token=${settings.mcpApiKey || ''}`}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      `${origin}/api/mcp?token=${settings.mcpApiKey || ''}`,
                      'mcp-full-url'
                    )
                  }
                  className="shrink-0 btn-pink-secondary px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1"
                >
                  {copiedKey === 'mcp-full-url' ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedKey === 'mcp-full-url' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Setup Guide */}
          <div className="p-4 rounded-2xl bg-rose-50/50 border border-pink-200 text-xs text-pink-900 space-y-2">
            <div className="font-bold text-pink-950">How to connect this MCP to ChatGPT:</div>
            <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
              <li>
                ChatGPT runs in the cloud, so expose your local server via HTTPS (e.g.{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-pink-200 font-mono">
                  cloudflared tunnel --url http://localhost:3001
                </code>{' '}
                or{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-pink-200 font-mono">
                  ngrok http 3001
                </code>
                ) — or deploy this app to Vercel.
              </li>
              <li>
                In ChatGPT, open <strong>Settings → Apps / Connectors → Add custom MCP server</strong>.
              </li>
              <li>
                Paste <code className="bg-white px-1 rounded font-mono">https://&lt;your-public-domain&gt;/api/mcp?token=...</code> (or use the base URL with Bearer token authentication).
              </li>
              <li>
                Ask ChatGPT things like: <em>&ldquo;Read Nastea Rituals&apos; brand language and update the caption for 2026-12-01&rdquo;</em> or <em>&ldquo;Mark changes updated for today&apos;s post.&rdquo;</em>
              </li>
            </ol>

            <div className="pt-2 border-t border-pink-200/70">
              <div className="text-[10px] font-bold uppercase tracking-wider text-pink-600 mb-1.5">
                Available MCP Tools (9)
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {[
                  'list_brands',
                  'get_brand_language',
                  'update_brand_language',
                  'list_posts',
                  'get_post',
                  'update_post_caption',
                  'update_post_changes',
                  'update_post_audio',
                  'update_post_details',
                ].map((tool) => (
                  <span
                    key={tool}
                    className="px-2 py-0.5 rounded-lg bg-white border border-pink-200 text-pink-800"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. META INSTAGRAM GRAPH API SETUP GUIDE */}
      <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-pink-100">
          <div>
            <h2 className="text-lg font-serif font-bold text-pink-950 flex items-center gap-2">
              <BookOpen size={17} className="text-pink-600" />
              <span>Meta Instagram API Setup Guide</span>
            </h2>
            <p className="text-xs text-pink-600/80">
              Requirements, permission scopes, media specifications, and App Review checklist.
            </p>
          </div>
        </div>

        <div className="space-y-4 text-xs text-pink-950">
          <div className="p-4 rounded-2xl bg-pink-50/50 border border-pink-200 space-y-2">
            <h3 className="font-bold text-sm text-pink-900 flex items-center gap-1.5">
              <span>1. Professional Account Prerequisites</span>
            </h3>
            <p className="text-pink-800/90 leading-relaxed">
              Meta requires Instagram accounts to be an <strong>Instagram Creator</strong> or <strong>Instagram Business</strong> account. Personal profiles cannot use the Content Publishing API. The client Instagram account must also be linked to a Facebook Page managed in Meta Business Suite.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-pink-50/50 border border-pink-200 space-y-2">
            <h3 className="font-bold text-sm text-pink-900 flex items-center gap-1.5">
              <span>2. Required OAuth Permission Scopes</span>
            </h3>
            <ul className="list-disc list-inside space-y-1 text-pink-800/90 font-mono text-[11px]">
              <li><strong>instagram_basic</strong>: Read account identity and public media info</li>
              <li><strong>instagram_content_publish</strong>: Create media containers and publish Posts/Reels</li>
              <li><strong>pages_show_list</strong>: Discover connected Facebook Pages</li>
              <li><strong>pages_read_engagement</strong>: Read media metrics and verify permalinks</li>
              <li><strong>business_management</strong>: Access assets across client Business Manager portfolios</li>
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-pink-50/50 border border-pink-200 space-y-2">
            <h3 className="font-bold text-sm text-pink-900 flex items-center gap-1.5">
              <span>3. Media Specifications for Auto-Publishing</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-2.5 bg-white rounded-xl border border-pink-200">
                <div className="font-bold text-pink-900 mb-0.5">Single Image</div>
                <div className="text-[11px] text-pink-600">JPEG/PNG. 1:1, 4:5, or 1.91:1. Max 8MB.</div>
              </div>
              <div className="p-2.5 bg-white rounded-xl border border-pink-200">
                <div className="font-bold text-pink-900 mb-0.5">Reels</div>
                <div className="text-[11px] text-pink-600">MP4 or MOV, H.264/AAC. 9:16 vertical. 3s to 15m.</div>
              </div>
              <div className="p-2.5 bg-white rounded-xl border border-pink-200">
                <div className="font-bold text-pink-900 mb-0.5">Carousels</div>
                <div className="text-[11px] text-pink-600">2 to 10 images/videos. Matching aspect ratios.</div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-pink-50/50 border border-pink-200 space-y-2">
            <h3 className="font-bold text-sm text-pink-900 flex items-center gap-1.5">
              <span>4. App Review & Client Onboarding</span>
            </h3>
            <p className="text-pink-800/90 leading-relaxed">
              In Development mode, only users added as Testers or Developers in your Meta App dashboard can authenticate. For full production access with arbitrary clients without adding them as developers, your Meta App must undergo <strong>App Review</strong> with screen recordings demonstrating the publishing workflow.
            </p>
          </div>
        </div>
      </section>

      {/* 4. PUBLISHING WORKER QUEUE MONITOR */}
      <section className="bg-white rounded-3xl p-6 border border-pink-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-pink-100 flex-wrap gap-3">
          <div>
            <h2 className="text-lg font-serif font-bold text-pink-950 flex items-center gap-2">
              <Clock size={17} className="text-pink-600" />
              <span>Automatic Publishing Scheduler &amp; Queue</span>
            </h2>
            <p className="text-xs text-pink-600/80">
              Runs automatically in the background every 30 seconds and publishes scheduled posts at their exact IST time.
            </p>
          </div>

          <button
            onClick={handleTriggerWorker}
            disabled={isRunningWorker}
            className="btn-pink-secondary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
          >
            <RefreshCw size={13} className={isRunningWorker ? 'animate-spin' : ''} />
            <span>{isRunningWorker ? 'Running Worker...' : 'Run Worker Now'}</span>
          </button>
        </div>

        {schedulerInfo && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between flex-wrap gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>
                {schedulerInfo.scheduler?.running
                  ? `Auto-scheduler active (every ${schedulerInfo.scheduler?.intervalSeconds || 30}s)`
                  : 'Scheduler initializing'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-emerald-800">
              <span>Pending jobs: {schedulerInfo.pendingCount ?? 0}</span>
              {schedulerInfo.scheduler?.lastTickAt && (
                <span>
                  Last check: {new Date(schedulerInfo.scheduler.lastTickAt).toLocaleTimeString('en-IN')} IST
                </span>
              )}
            </div>
          </div>
        )}

        {workerOutput && (
          <div className="p-4 rounded-2xl bg-pink-50 border border-pink-200 font-mono text-xs text-pink-900 space-y-1">
            <div className="font-bold text-pink-950">Worker Execution Report:</div>
            <div>Jobs processed: {workerOutput.summary?.processed ?? 0}</div>
            <pre className="text-[11px] text-pink-700 overflow-x-auto whitespace-pre-wrap">
              {JSON.stringify(workerOutput.summary?.results, null, 2)}
            </pre>
          </div>
        )}
      </section>

      <AddBrandModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onBrandAdded={(newB) => {
          setBrands((prev) => [...prev, newB]);
          setSaveSuccess(`Added brand ${newB.name}!`);
        }}
      />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-pink-400">Loading settings...</div>}>
      <SettingsContent />
    </Suspense>
  );
}
